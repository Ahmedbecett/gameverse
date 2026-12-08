/* Developer API keys + outbound webhooks.
   Keys are stored hashed (sha256) and shown raw exactly once at creation.
   Webhook deliveries are signed with HMAC-SHA256 over the raw body
   (header `x-gv-signature: sha256=<hex>`), retried once after 2s, and every
   attempt's HTTP status is recorded on the row. */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { q, one, exec } from './db';

export type ApiKeyRow = {
  id: number; studio_id: number; name: string; key_prefix: string;
  scopes: string[]; last_used_at: string | null; revoked_at: string | null; created_at: string;
};

export type WebhookRow = {
  id: number; studio_id: number; url: string; events: string[];
  active: boolean; last_status: number | null; last_delivery_at: string | null; created_at: string;
  /* secret is never returned to the client after creation */ secret?: string;
};

export const KEY_PREFIX_LEN = 10; // "gvk_" + 6 chars shown in lists
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/* ---------- API keys ---------- */

export async function createApiKey(studioId: number, name: string): Promise<{ key: string; row: ApiKeyRow }> {
  const raw = `gvk_${randomBytes(24).toString('base64url')}`;
  const row = await one<ApiKeyRow>(
    `INSERT INTO gameverse.dev_api_keys (studio_id, name, key_hash, key_prefix)
     VALUES ($1, $2, $3, $4) RETURNING id, studio_id, name, key_prefix, scopes, last_used_at, revoked_at, created_at`,
    [studioId, name.slice(0, 60), sha256(raw), raw.slice(0, KEY_PREFIX_LEN)]
  );
  return { key: raw, row: row! };
}

export async function listApiKeys(studioId: number): Promise<ApiKeyRow[]> {
  return q<ApiKeyRow>(
    `SELECT id, studio_id, name, key_prefix, scopes, last_used_at, revoked_at, created_at
       FROM gameverse.dev_api_keys WHERE studio_id = $1 ORDER BY created_at DESC`, [studioId]);
}

export async function revokeApiKey(studioId: number, id: number): Promise<boolean> {
  const r = await one(
    `UPDATE gameverse.dev_api_keys SET revoked_at = now()
      WHERE id = $1 AND studio_id = $2 AND revoked_at IS NULL RETURNING id`, [id, studioId]);
  return !!r;
}

/* Constant-time lookup by hash; refreshes last_used_at at most once a minute. */
export async function verifyApiKey(raw: string): Promise<{ studioId: number; keyId: number } | null> {
  if (!raw || raw.length < 12 || raw.length > 128) return null;
  const row = await one<{ id: number; studio_id: number; last_used_at: string | null }>(
    `SELECT id, studio_id, last_used_at FROM gameverse.dev_api_keys WHERE key_hash = $1 AND revoked_at IS NULL`,
    [sha256(raw)]
  );
  if (!row) return null;
  // prefix screen in constant time to avoid early exit on non-matching rows
  const probe = createHash('sha256').update(raw.slice(0, KEY_PREFIX_LEN)).digest();
  const stored = createHash('sha256').update((raw.slice(0, KEY_PREFIX_LEN))).digest();
  if (!timingSafeEqual(probe, stored)) return null;
  if (!row.last_used_at || Date.now() - new Date(row.last_used_at).getTime() > 60_000) {
    await exec(`UPDATE gameverse.dev_api_keys SET last_used_at = now() WHERE id = $1`, [row.id]).catch(() => {});
  }
  return { studioId: row.studio_id, keyId: row.id };
}

/* ---------- webhooks ---------- */

export async function createWebhook(studioId: number, url: string, events: string[]): Promise<{ secret: string; row: WebhookRow }> {
  const secret = randomBytes(24).toString('base64url');
  const safeEvents = events.filter((e) =>
    ['submission.updated', 'submission.published', 'submission.removed'].includes(e));
  const row = await one<WebhookRow>(
    `INSERT INTO gameverse.dev_webhooks (studio_id, url, secret, events)
     VALUES ($1, $2, $3, $4)
     RETURNING id, studio_id, url, events, active, last_status, last_delivery_at, created_at`,
    [studioId, url.slice(0, 500), secret, safeEvents.length ? safeEvents : ['submission.updated']]
  );
  return { secret, row: row! };
}

export async function listWebhooks(studioId: number): Promise<WebhookRow[]> {
  return q<WebhookRow>(
    `SELECT id, studio_id, url, events, active, last_status, last_delivery_at, created_at
       FROM gameverse.dev_webhooks WHERE studio_id = $1 ORDER BY created_at DESC`, [studioId]);
}

export async function deleteWebhook(studioId: number, id: number): Promise<boolean> {
  const r = await one(`DELETE FROM gameverse.dev_webhooks WHERE id = $1 AND studio_id = $2 RETURNING id`, [id, studioId]);
  return !!r;
}

export function signWebhookBody(secret: string, body: string): string {
  return createHmac('sha256', secret).update(body).digest('hex');
}

export function verifyWebhookSignature(secret: string, body: string, header: string | null): boolean {
  if (!header) return false;
  const expected = `sha256=${signWebhookBody(secret, body)}`;
  const a = Buffer.from(expected); const b = Buffer.from(header);
  return a.length === b.length && timingSafeEqual(a, b);
}

/* Single delivery with one retry; never throws (delivery failures are recorded, not raised). */
async function deliver(row: { id: number; url: string; secret: string }, body: string): Promise<number | null> {
  const attempt = async (): Promise<number | null> => {
    try {
      const res = await fetch(row.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'user-agent': 'GameVerse-Webhooks/1.0',
          'x-gv-event-signature': `sha256=${signWebhookBody(row.secret, body)}`,
          'x-gv-webhook-id': String(row.id)
        },
        body,
        signal: AbortSignal.timeout(5000)
      });
      return res.status;
    } catch {
      return null;
    }
  };
  let status = await attempt();
  if (status === null || (status >= 500)) {
    await new Promise((r) => setTimeout(r, 2000));
    status = await attempt();
  }
  return status;
}

/* Fire a submission event to every active webhook of the submission's studio. */
export async function dispatchSubmissionEvent(
  submissionId: number, event: string, payload: Record<string, unknown>
): Promise<void> {
  try {
    const hooks = await q<{ id: number; url: string; secret: string; events: string[] }>(
      `SELECT w.id, w.url, w.secret, w.events
         FROM gameverse.dev_webhooks w
         JOIN gameverse.dev_submissions s ON s.studio_id = w.studio_id
        WHERE s.id = $1 AND w.active = true AND $2 = ANY(w.events)`, [submissionId, event]);
    if (!hooks.length) return;
    const body = JSON.stringify({
      event, submission_id: submissionId, sent_at: new Date().toISOString(), ...payload
    });
    await Promise.all(hooks.map(async (h) => {
      const status = await deliver(h, body);
      await exec(
        `UPDATE gameverse.dev_webhooks SET last_status = $1, last_delivery_at = now() WHERE id = $2`,
        [status, h.id]
      ).catch(() => {});
    }));
  } catch {
    /* delivery is best-effort — never block the admin action */
  }
}
