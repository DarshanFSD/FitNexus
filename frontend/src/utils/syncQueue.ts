// ── Offline Sync Queue ────────────────────────────────────
// When API calls fail (offline), the request is stored in
// localStorage. When connectivity returns, queued requests
// are retried automatically in order.
//
// Usage:
//   import { queueOrSend } from "./syncQueue";
//   await queueOrSend("POST", "/nutrition", body);

import { apiRequest } from "./api";

interface QueuedRequest {
  id: string;
  method: string;
  path: string;
  body: unknown;
  timestamp: number;
}

const QUEUE_KEY = "ft_sync_queue";
const MAX_QUEUE  = 200;

function getQueue(): QueuedRequest[] {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); }
  catch { return []; }
}
function saveQueue(q: QueuedRequest[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(0, MAX_QUEUE)));
}

/** Enqueue a request for later retry */
function enqueue(method: string, path: string, body: unknown) {
  const q = getQueue();
  q.push({ id: `${Date.now()}_${Math.random().toString(36).slice(2)}`, method, path, body, timestamp: Date.now() });
  saveQueue(q);
}

/** Try the API; on network failure, queue it instead */
export async function queueOrSend<T = unknown>(method: string, path: string, body?: unknown): Promise<T | null> {
  try {
    return await apiRequest<T>(path, { method, body });
  } catch (err) {
    const isNetworkError = err instanceof TypeError && err.message.includes("fetch");
    if (isNetworkError) {
      enqueue(method, path, body);
      console.info(`📥 Queued offline: ${method} ${path}`);
      return null;
    }
    throw err; // Re-throw non-network errors (4xx etc.)
  }
}

/** Drain the queue — call this when coming back online */
export async function drainQueue(): Promise<{ sent: number; failed: number }> {
  const q = getQueue();
  if (!q.length) return { sent: 0, failed: 0 };

  let sent = 0, failed = 0;
  const remaining: QueuedRequest[] = [];

  for (const req of q) {
    try {
      await apiRequest(req.path, { method: req.method, body: req.body });
      sent++;
    } catch {
      remaining.push(req);
      failed++;
    }
  }

  saveQueue(remaining);
  if (sent) console.info(`📤 Sync: ${sent} sent, ${failed} still queued`);
  return { sent, failed };
}

export function getQueueLength(): number {
  return getQueue().length;
}
