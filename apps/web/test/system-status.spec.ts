import { getSystemStatus } from '@/lib/system-status';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const ready = (s: 'ok' | 'error') => ({
  status: s,
  checks: {
    database: { status: 'up', latencyMs: 3 },
    redis: { status: s === 'ok' ? 'up' : 'down', latencyMs: 2 },
    storage: { status: 'up', latencyMs: 4 },
  },
});
const info = { version: '0.0.0-dev', environment: 'local', features: { publicListings: false } };

function fake(routes: Record<string, () => Response | Promise<Response>>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    const key = Object.keys(routes).find((k) => url.endsWith(k));
    if (!key) throw new Error('beklenmeyen istek ' + url);
    return routes[key]!();
  }) as typeof fetch;
}

describe('getSystemStatus', () => {
  it('tüm servisler çalışıyorsa ok', async () => {
    const s = await getSystemStatus(
      'http://api',
      fake({ ready: () => json(200, ready('ok')), info: () => json(200, info) }),
    );
    expect(s.kind).toBe('ok');
  });

  it('503 readiness yanıtı degraded olarak yorumlanır', async () => {
    const s = await getSystemStatus(
      'http://api',
      fake({ ready: () => json(503, ready('error')), info: () => json(200, info) }),
    );
    expect(s.kind).toBe('degraded');
    if (s.kind === 'degraded') expect(s.ready.checks.redis.status).toBe('down');
  });

  it('bağlantı hatasında unreachable', async () => {
    const s = await getSystemStatus(
      'http://api',
      fake({
        ready: () => Promise.reject(new TypeError('fetch failed')),
        info: () => json(200, info),
      }),
    );
    expect(s.kind).toBe('unreachable');
  });

  it('beklenmeyen HTTP durumunda unreachable', async () => {
    const s = await getSystemStatus(
      'http://api',
      fake({ ready: () => json(502, {}), info: () => json(502, {}) }),
    );
    expect(s.kind).toBe('unreachable');
  });

  it('info alınamazsa readiness yine gösterilir', async () => {
    const s = await getSystemStatus(
      'http://api',
      fake({ ready: () => json(200, ready('ok')), info: () => Promise.reject(new Error('x')) }),
    );
    expect(s.kind).toBe('ok');
    if (s.kind === 'ok') expect(s.info).toBeNull();
  });
});
