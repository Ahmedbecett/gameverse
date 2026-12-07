import { setupCanvas, rafLoop, W, H, type EngineModule } from '../engine-types';
import { audio as fxAudio, bestScore as fxBest, CREDIT as fxCredit } from '../fx';

/* Tower Blocks 3D — original GameVerse Studio Three.js stacking game.
   Drop moving 3D blocks onto a growing tower; overhang is sliced off.
   Software-projected fallback when WebGL is unavailable (headless tests). */
const audio = fxAudio ?? { unlock() {}, beep() {}, chord() {} };
const bestScore = fxBest ?? { get: () => 0, submit: () => false };
const CREDIT = fxCredit ?? '© GameVerse Studio — Ahmed Becetti';

type Slice = { x: number; y: number; w: number; d: number; color: number };

const engine: EngineModule = {
  start(canvas, hooks) {
    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
      if (typeof canvas.getContext === 'function') {
        gl = (canvas.getContext('webgl2') as WebGLRenderingContext | null)
          || (canvas.getContext('webgl') as WebGLRenderingContext | null);
      }
    } catch { gl = null; }

    let ctx2d: CanvasRenderingContext2D | null = null;
    if (!gl) ctx2d = setupCanvas(canvas);
    canvas.width = W;
    canvas.height = H;

    const BASE = 5.2;
    const COLORS = [0x22d3ee, 0xa855f7, 0xf43f5e, 0xf59e0b, 0x34d399, 0x818cf8];

    let placed: Slice[] = [];
    let cur: Slice | null = null;
    let dir = 1, speed = 3.2;
    let score = 0, best = bestScore.get('tower-blocks-3d');
    let perfects = 0, combo = 0, level = 0;
    let paused = false, ended = false, started = false, stopped = false, disposed = false;
    let elapsed = 0, camY = 0, shake = 0;
    let three: any = null, renderer: any = null, scene: any = null, camera: any = null;
    let curMesh: any = null;
    let placedMeshes: any[] = [];
    let slicesMeshes: any[] = [];

    const reset = () => {
      placed = [];
      cur = null;
      dir = 1; speed = 3.2;
      score = 0; perfects = 0; combo = 0; level = 0;
      paused = false; ended = false; started = false;
      elapsed = 0; camY = 0; shake = 0;
      hooks.onScore(0);
      if (scene) {
        for (const m of placedMeshes) scene.remove(m);
        for (const m of slicesMeshes) scene.remove(m);
        if (curMesh) scene.remove(curMesh);
      }
      placedMeshes = []; slicesMeshes = []; curMesh = null;
      spawn();
    };

    const spawn = () => {
      const top = placed[placed.length - 1];
      const w = top ? top.w : BASE;
      const d = top ? top.d : BASE;
      const y = (placed.length + 1) * 0.85;
      const alongX = placed.length % 2 === 0;
      cur = {
        x: alongX ? -7 : 0,
        y,
        w,
        d,
        color: COLORS[placed.length % COLORS.length]
      };
      dir = 1;
      speed = Math.min(7.5, 3.2 + placed.length * 0.18);
      if (three && scene) {
        if (curMesh) scene.remove(curMesh);
        curMesh = makeBlock(cur);
        scene.add(curMesh);
      }
    };

    const makeBlock = (s: Slice) => {
      const mesh = new three.Mesh(
        new three.BoxGeometry(s.w, 0.8, s.d),
        new three.MeshStandardMaterial({ color: s.color, metalness: 0.35, roughness: 0.4 })
      );
      mesh.position.set(s.x, s.y, 0);
      return mesh;
    };

    const drop = () => {
      if (!started || paused || ended || !cur) return;
      audio.unlock();
      const top = placed[placed.length - 1];
      const alongX = placed.length % 2 === 0;

      if (!top) {
        // first block lands on base
        placed.push({ ...cur, x: 0, y: 0.85 });
        level = 1;
        score += 20;
        audio.beep(520, 0.08, 'triangle', 0.05);
      } else {
        const prev = top;
        // overlap along the moving axis
        let overlap: number, center: number;
        if (alongX) {
          const aMin = cur.x - cur.w / 2, aMax = cur.x + cur.w / 2;
          const bMin = prev.x - prev.w / 2, bMax = prev.x + prev.w / 2;
          const oMin = Math.max(aMin, bMin), oMax = Math.min(aMax, bMax);
          overlap = oMax - oMin;
          center = (oMin + oMax) / 2;
        } else {
          // moving along Z (depth): treat cur.z as its center via x field reused
          const cz = (cur as any).z ?? 0;
          const aMin = cz - cur.d / 2, aMax = cz + cur.d / 2;
          const bMin = (prev as any).z ?? 0 - prev.d / 2, bMax = ((prev as any).z ?? 0) + prev.d / 2;
          const oMin = Math.max(aMin, bMin), oMax = Math.min(aMax, bMax);
          overlap = oMax - oMin;
          center = (oMin + oMax) / 2;
        }

        if (overlap <= 0.15) {
          ended = true;
          shake = 0.5;
          audio.chord([300, 220, 150], 0.2, 'sawtooth', 0.05);
          if (score > best) { best = score; bestScore.submit('tower-blocks-3d', score); }
          hooks.onScore(score);
          hooks.onEnd(score);
          if (curMesh) { scene?.remove(curMesh); curMesh = null; }
          cur = null;
          return;
        }

        // slice off overhang as falling debris
        const newSlice: Slice = { ...cur, y: prev.y + 0.85 };
        let cut: Slice | null = null;
        if (alongX) {
          const prevMin = prev.x - prev.w / 2, prevMax = prev.x + prev.w / 2;
          const newMin = center - overlap / 2, newMax = center + overlap / 2;
          newSlice.x = (newMin + newMax) / 2;
          newSlice.w = overlap;
          if (newMin > prevMin + 0.02) {
            cut = { ...cur, x: (newMin + (cur.x - cur.w / 2)) / 2, w: newMin - (cur.x - cur.w / 2) };
          } else if (newMax < prevMax - 0.02) {
            cut = { ...cur, x: ((cur.x + cur.w / 2) + newMax) / 2, w: (cur.x + cur.w / 2) - newMax };
          }
          // re-center new block relative to prev column for next spawn axis
          newSlice.x = newSlice.x;
        } else {
          const cz = (cur as any).z ?? 0;
          const prevZ = (prev as any).z ?? 0;
          const prevMin = prevZ - prev.d / 2, prevMax = prevZ + prev.d / 2;
          const newMin = center - overlap / 2, newMax = center + overlap / 2;
          (newSlice as any).z = (newMin + newMax) / 2;
          newSlice.d = overlap;
          if (newMin > prevMin + 0.02) {
            cut = { ...cur, x: cur.x, d: newMin - (cz - cur.d / 2) } as any;
            (cut as any).z = (cz - cur.d / 2 + newMin) / 2;
          } else if (newMax < prevMax - 0.02) {
            cut = { ...cur, x: cur.x, d: (cz + cur.d / 2) - newMax } as any;
            (cut as any).z = ((cz + cur.d / 2) + newMax) / 2;
          }
        }

        placed.push(newSlice);
        level = placed.length;

        const delta = Math.abs(overlap - (alongX ? prev.w : prev.d));
        if (delta < 0.06) {
          combo++;
          perfects++;
          score += 35 + Math.min(80, combo * 10);
          audio.beep(720 + Math.min(combo, 10) * 36, 0.08, 'triangle', 0.05, 1080);
        } else {
          combo = 0;
          score += 12;
          audio.beep(440, 0.07, 'square', 0.04, 340);
        }
        hooks.onScore(score);

        if (curMesh) {
          curMesh.position.set(newSlice.x, newSlice.y, (newSlice as any).z ?? 0);
          curMesh.scale.set(newSlice.w / cur.w, 1, newSlice.d / cur.d);
          placedMeshes.push(curMesh);
          curMesh = null;
        }
        if (cut && three && scene) {
          const cm = makeBlock(cut);
          cm.userData.falling = true;
          cm.userData.vy = 0;
          scene.add(cm);
          slicesMeshes.push(cm);
        }
      }

      if (score > best) best = score;
      // camera follows
      const topY = (placed.length + 1) * 0.85;
      if (topY > 6) camY = topY - 6;
      spawn();
    };

    const key = (e: KeyboardEvent) => {
      audio.unlock();
      if (e.type !== 'keydown') return;
      if (ended) { if (e.key === ' ' || e.key === 'Enter') reset(); return; }
      if (!started) { if (e.key === ' ' || e.key === 'Enter') { started = true; return; } }
      if (e.key === 'p' || e.key === 'P') { paused = !paused; return; }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') { drop(); e.preventDefault?.(); }
    };
    const onDown = (e: PointerEvent) => {
      audio.unlock();
      if (ended) { reset(); return; }
      if (!started) { started = true; return; }
      drop();
    };
    window.addEventListener('keydown', key);
    canvas.addEventListener('pointerdown', onDown);

    if (gl) {
      import('three').then((T) => {
        if (disposed || stopped) return;
        try {
          three = T;
          renderer = new T.WebGLRenderer({ canvas, context: gl as any, antialias: true });
          renderer.setSize(W, H, false);
          renderer.setPixelRatio(1);
          scene = new T.Scene();
          scene.background = new T.Color(0x0a0614);
          scene.fog = new T.Fog(0x0a0614, 18, 46);
          camera = new T.PerspectiveCamera(50, W / H, 0.1, 100);
          camera.position.set(0, 5, 13);
          camera.lookAt(0, 3, 0);

          const base = new T.Mesh(
            new T.BoxGeometry(BASE + 1, 0.6, BASE + 1),
            new T.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.7 })
          );
          base.position.y = 0;
          scene.add(base);

          const light = new T.DirectionalLight(0xffffff, 1.4);
          light.position.set(6, 12, 8);
          scene.add(light);
          scene.add(new T.AmbientLight(0x8888ff, 0.5));
        } catch { three = null; renderer = null; }
      }).catch(() => { three = null; });
    }

    const loop = rafLoop((dt) => {
      if (stopped || disposed) return;
      if (!paused && !ended && started && cur) {
        elapsed += dt;
        shake = Math.max(0, shake - dt);
        const alongX = placed.length % 2 === 0;
        const span = alongX ? 7 : 7;
        if (alongX) {
          cur.x += dir * speed * dt;
          if (cur.x > span) { cur.x = span; dir = -1; }
          if (cur.x < -span) { cur.x = -span; dir = 1; }
        } else {
          const z = ((cur as any).z ?? 0) + dir * speed * dt;
          (cur as any).z = z;
          if (z > span) { (cur as any).z = span; dir = -1; }
          if (z < -span) { (cur as any).z = -span; dir = 1; }
        }
        if (curMesh) {
          curMesh.position.set(cur.x, cur.y, (cur as any).z ?? 0);
        }
        // falling slices
        for (const m of slicesMeshes) {
          m.userData.vy -= 22 * dt;
          m.position.y += m.userData.vy * dt;
          m.rotation.x += dt * 2;
          m.rotation.z += dt * 1.4;
        }
        slicesMeshes = slicesMeshes.filter((m) => {
          if (m.position.y < -14) { scene?.remove(m); return false; }
          return true;
        });
        hooks.onScore(score);
      }

      if (renderer && scene && camera) {
        const topY = (placed.length + 1) * 0.85;
        const targetCamY = Math.max(5, topY - 1);
        camera.position.y += (targetCamY + 1.5 - camera.position.y) * Math.min(1, dt * 4);
        camera.position.z = 13;
        camera.lookAt(0, camera.position.y - 2, 0);
        renderer.render(scene, camera);
      } else if (ctx2d) {
        render2D();
      }
    });

    // isometric-ish software projection for fallback
    const project = (x: number, y: number, z: number) => {
      const cy = y - camY;
      const s = 46;
      return {
        x: W / 2 + (x - z * 0.55) * s * 0.85,
        y: H * 0.72 - cy * s * 0.62 + z * s * 0.28,
        s: s * 0.85
      };
    };

    const drawSlice = (c: CanvasRenderingContext2D, sl: Slice, color: string) => {
      const y0 = sl.y - 0.4, y1 = sl.y + 0.4;
      const hw = sl.w / 2, hd = sl.d / 2;
      const zc = (sl as any).z ?? 0;
      const corners = [
        project(sl.x - hw, y0, zc - hd),
        project(sl.x + hw, y0, zc - hd),
        project(sl.x + hw, y0, zc + hd),
        project(sl.x - hw, y0, zc + hd),
        project(sl.x - hw, y1, zc - hd),
        project(sl.x + hw, y1, zc - hd),
        project(sl.x + hw, y1, zc + hd),
        project(sl.x - hw, y1, zc + hd)
      ];
      // top face
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(corners[4].x, corners[4].y);
      c.lineTo(corners[5].x, corners[5].y);
      c.lineTo(corners[6].x, corners[6].y);
      c.lineTo(corners[7].x, corners[7].y);
      c.closePath();
      c.fill();
      // front faces darker
      c.fillStyle = 'rgba(15,23,42,.55)';
      c.beginPath();
      c.moveTo(corners[0].x, corners[0].y);
      c.lineTo(corners[1].x, corners[1].y);
      c.lineTo(corners[5].x, corners[5].y);
      c.lineTo(corners[4].x, corners[4].y);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(15,23,42,.75)';
      c.beginPath();
      c.moveTo(corners[1].x, corners[1].y);
      c.lineTo(corners[2].x, corners[2].y);
      c.lineTo(corners[6].x, corners[6].y);
      c.lineTo(corners[5].x, corners[5].y);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.25)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(corners[4].x, corners[4].y);
      c.lineTo(corners[5].x, corners[5].y);
      c.lineTo(corners[6].x, corners[6].y);
      c.lineTo(corners[7].x, corners[7].y);
      c.closePath();
      c.stroke();
    };

    const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

    const render2D = () => {
      const c = ctx2d!;
      c.fillStyle = '#0a0614';
      c.fillRect(0, 0, W, H);
      // base
      drawSlice(c, { x: 0, y: 0, w: BASE + 1, d: BASE + 1, color: 0x1e293b }, '#334155');
      for (const sl of placed) drawSlice(c, sl, hex(sl.color));
      if (cur) drawSlice(c, cur, hex(cur.color));

      c.fillStyle = '#e2e8f0';
      c.font = '700 17px system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.fillText(`SCORE ${score}`, 18, 32);
      c.textAlign = 'center';
      c.fillStyle = '#94a3b8';
      c.font = '700 14px system-ui, sans-serif';
      c.fillText(`HEIGHT ${placed.length}`, W / 2, 32);
      c.textAlign = 'right';
      c.fillStyle = '#fde047';
      c.font = '700 14px system-ui, sans-serif';
      c.fillText(combo > 1 ? `COMBO x${combo}` : `BEST ${best}`, W - 18, 32);
      c.textAlign = 'right';
      c.font = '500 11px system-ui, sans-serif';
      c.fillStyle = 'rgba(148,163,184,.55)';
      c.fillText(CREDIT, W - 14, H - 10);

      if (!started) {
        c.fillStyle = 'rgba(4,7,20,.7)';
        c.fillRect(0, 0, W, H);
        c.fillStyle = '#fff';
        c.font = 'bold 30px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('TOWER BLOCKS 3D', W / 2, H / 2 - 8);
        c.fillStyle = '#94a3b8';
        c.font = '15px system-ui, sans-serif';
        c.fillText('Space / tap to drop · land centered for perfect combos', W / 2, H / 2 + 26);
      } else if (ended || paused) {
        c.fillStyle = 'rgba(4,7,20,.72)';
        c.fillRect(0, 0, W, H);
        c.fillStyle = '#fff';
        c.font = 'bold 30px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(ended ? `Toppled — Score ${score}` : 'Paused', W / 2, H / 2 - 8);
        c.fillStyle = '#94a3b8';
        c.font = '15px system-ui, sans-serif';
        c.fillText(ended ? `${placed.length} blocks · ${perfects} perfects · Space / Restart` : 'Press P to resume', W / 2, H / 2 + 26);
      }
    };

    let hud: HTMLDivElement | null = null;
    const paintHud = () => {
      if (!three || typeof document === 'undefined') return;
      if (!hud) {
        const parent = canvas.parentElement;
        if (!parent) return;
        if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
        hud = document.createElement('div');
        hud.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:system-ui,sans-serif;color:#e2e8f0';
        parent.appendChild(hud);
      }
      hud.innerHTML = !started
        ? `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(4,7,20,.7);text-align:center"><div style="font:bold 30px system-ui">TOWER BLOCKS 3D</div><div style="color:#94a3b8;font:15px system-ui;margin-top:8px">Space / tap to drop · land centered for perfect combos</div></div>`
        : ended
        ? `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(4,7,20,.72);text-align:center"><div style="font:bold 30px system-ui">Toppled — Score ${score}</div><div style="color:#94a3b8;font:15px system-ui;margin-top:8px">${placed.length} blocks · ${perfects} perfects · tap to restart</div></div>`
        : paused
        ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(4,7,20,.72)"><div style="font:bold 30px system-ui">Paused</div></div>`
        : `<div style="position:absolute;left:18px;top:12px;font:700 17px system-ui">SCORE ${score}</div>
           <div style="position:absolute;left:50%;top:12px;transform:translateX(-50%);color:#94a3b8;font:700 14px system-ui">HEIGHT ${placed.length}</div>
           <div style="position:absolute;right:18px;top:12px;color:#fde047;font:700 14px system-ui">${combo > 1 ? `COMBO x${combo}` : `BEST ${best}`}</div>
           <div style="position:absolute;right:14px;bottom:10px;color:rgba(148,163,184,.55);font:500 11px system-ui">${CREDIT}</div>`;
    };

    reset();
    const hudTimer = setInterval(() => { if (!stopped && three) paintHud(); }, 120);

    return {
      restart: reset,
      stop() {
        stopped = true;
        disposed = true;
        clearInterval(hudTimer);
        loop.stop();
        window.removeEventListener('keydown', key);
        canvas.removeEventListener('pointerdown', onDown);
        try {
          if (renderer) renderer.dispose?.();
          if (hud && hud.parentElement) hud.parentElement.removeChild(hud);
        } catch { /* ignore */ }
      },
      pause() { paused = !paused; },
      input(action, down) {
        if (!down) return;
        if (!started) { if (action === 'jump') started = true; return; }
        if (ended) { if (action === 'jump') reset(); return; }
        if (action === 'jump') drop();
      }
    };
  }
};
export default engine;
