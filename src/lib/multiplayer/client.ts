/* Browser-side realtime client: queue → match → input pump → snapshot stream.
   Reconnects with backoff; never trusts the server for input generation. */
import type { ClientMsg, ServerMsg } from './protocol';
import { DEFAULT_REALTIME_URL } from './protocol';

export type RealtimeState =
  | { phase: 'idle' }
  | { phase: 'connecting' }
  | { phase: 'queued'; position: number }
  | { phase: 'matched'; roomId: string; warmupMs: number }
  | { phase: 'playing' }
  | { phase: 'ended'; winnerId: string | null }
  | { phase: 'error'; message: string };

type Handlers = {
  onState: (s: RealtimeState) => void;
  onSnapshot: (s: Extract<ServerMsg, { type: 'state' }>) => void;
  onResults: (s: Extract<ServerMsg, { type: 'results' }>) => void;
};

export class RealtimeClient {
  private ws: WebSocket | null = null;
  private seq = 0;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private retries = 0;
  private closedByUser = false;
  state: RealtimeState = { phase: 'idle' };

  constructor(
    private readonly url: string = DEFAULT_REALTIME_URL,
    private readonly handlers: Handlers
  ) {}

  private setState(s: RealtimeState) {
    this.state = s;
    this.handlers.onState(s);
  }

  connect(id: string, name: string, elo = 1200): void {
    this.closedByUser = false;
    this.setState({ phase: 'connecting' });
    try {
      this.ws = new WebSocket(this.url);
    } catch (e) {
      this.setState({ phase: 'error', message: String(e) });
      return;
    }
    this.ws.onopen = () => {
      this.retries = 0;
      this.send({ type: 'hello', id, name, elo });
      this.pingTimer = setInterval(() => {
        this.send({ type: 'ping', t: Date.now() });
      }, 5000);
    };
    this.ws.onmessage = (ev) => {
      let msg: ServerMsg;
      try { msg = JSON.parse(String(ev.data)); } catch { return; }
      switch (msg.type) {
        case 'welcome': break;
        case 'queued':
          this.setState({ phase: 'queued', position: msg.position });
          break;
        case 'matched':
          this.setState({ phase: 'matched', roomId: msg.roomId, warmupMs: msg.warmupMs });
          setTimeout(() => {
            if (this.state.phase === 'matched') this.setState({ phase: 'playing' });
          }, msg.warmupMs);
          break;
        case 'state':
          this.handlers.onSnapshot(msg);
          break;
        case 'results':
          this.setState({ phase: 'ended', winnerId: msg.winnerId });
          this.handlers.onResults(msg);
          break;
        default: break;
      }
    };
    this.ws.onclose = () => {
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = null;
      if (this.closedByUser) return;
      this.retries++;
      if (this.retries <= 5) {
        const delay = Math.min(8000, 500 * 2 ** this.retries);
        setTimeout(() => {
          if (!this.closedByUser) this.connect(id, name, elo);
        }, delay);
      } else {
        this.setState({ phase: 'error', message: 'connection lost' });
      }
    };
    this.ws.onerror = () => {
      /* onclose handles retry */
    };
  }

  queue(): void {
    this.send({ type: 'queue' });
  }

  leaveQueue(): void {
    this.send({ type: 'leave_queue' });
  }

  sendInput(move: -1 | 0 | 1, action: 'none' | 'jump' | 'fire'): void {
    this.seq++;
    this.send({ type: 'input', seq: this.seq, move, action });
  }

  forfeit(): void {
    this.send({ type: 'forfeit' });
  }

  private send(msg: ClientMsg): void {
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(msg));
  }

  close(): void {
    this.closedByUser = true;
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
    try { this.ws?.close(); } catch { /* ignore */ }
    this.ws = null;
    this.setState({ phase: 'idle' });
  }
}
