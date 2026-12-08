import 'server-only';

export type CheckName = 'database' | 'redis' | 'storage';
export interface ReadinessBody {
  status: 'ok' | 'error';
  checks: Record<CheckName, { status: 'up' | 'down'; latencyMs: number }>;
}
export interface InfoBody {
  version: string;
  environment: string;
  features: { publicListings: boolean };
}

export type SystemStatus =
  | { kind: 'ok' | 'degraded'; ready: ReadinessBody; info: InfoBody | null; checkedAt: Date }
  | { kind: 'unreachable'; checkedAt: Date };

const TIMEOUT_MS = 3_000;

/** Sunucu tarafında API'yi doğrudan (iç ağ adresiyle) sorgular. */
export async function getSystemStatus(
  baseUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:4000',
  fetchImpl: typeof fetch = fetch,
): Promise<SystemStatus> {
  const checkedAt = new Date();
  const get = (path: string) =>
    fetchImpl(`${baseUrl}/api/v1/health/${path}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  try {
    const [readyRes, infoRes] = await Promise.all([get('ready'), get('info').catch(() => null)]);
    // 503 da geçerli bir readiness yanıtıdır (bazı bağımlılıklar kapalı).
    if (readyRes.status !== 200 && readyRes.status !== 503)
      return { kind: 'unreachable', checkedAt };
    const ready = (await readyRes.json()) as ReadinessBody;
    const info = infoRes?.ok ? ((await infoRes.json()) as InfoBody) : null;
    return { kind: ready.status === 'ok' ? 'ok' : 'degraded', ready, info, checkedAt };
  } catch {
    return { kind: 'unreachable', checkedAt };
  }
}
