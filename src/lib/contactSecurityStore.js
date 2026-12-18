import 'server-only';

const PREFIX = 'elmar:contact-security:v1:';
const INDEX = PREFIX + 'index';
const INBOX = PREFIX + 'inbox';
const TTL = 30 * 24 * 60 * 60;

function config() {
  const url = process.env.CONTACT_REDIS_REST_URL || process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.CONTACT_REDIS_REST_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:') throw new Error('Redis requires HTTPS');
  return { url: url.replace(/\/$/, ''), token };
}

export async function redisConfigured() {
  return Boolean(config());
}

export async function commands(items) {
  const cfg = config();
  if (!cfg) throw new Error('Security storage not configured');
  const res = await fetch(cfg.url + '/pipeline', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(3000),
    headers: { Authorization: 'Bearer ' + cfg.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(items),
  });
  if (!res.ok) throw new Error('Security storage unavailable');
  const data = await res.json();
  if (!Array.isArray(data) || data.length !== items.length || data.some(x => x.error)) throw new Error('Security storage command failed');
  return data.map(x => x.result);
}

export async function recordContactEvent(event) {
  if (!config()) return false;
  const key = PREFIX + event.id;
  const time = Date.parse(event.timestamp);
  await commands([
    ['SET', key, JSON.stringify(event), 'EX', TTL],
    ['ZADD', INDEX, time, key],
    ['ZREMRANGEBYSCORE', INDEX, '-inf', Date.now() - TTL * 1000],
    ['ZREMRANGEBYRANK', INDEX, 0, -1001],
    ['EXPIRE', INDEX, TTL],
    ...(event.submission ? [
      ['ZADD', INBOX, time, key],
      ['ZREMRANGEBYSCORE', INBOX, '-inf', Date.now() - TTL * 1000],
      ['ZREMRANGEBYRANK', INBOX, 0, -1001],
      ['EXPIRE', INBOX, TTL],
    ] : []),
  ]);
  return true;
}

export async function recentContactEvents(inbox = false) {
  const [keys] = await commands([['ZREVRANGE', inbox ? INBOX : INDEX, 0, 99]]);
  if (!Array.isArray(keys) || !keys.length) return [];
  const [items] = await commands([['MGET', ...keys.filter(k => typeof k === 'string' && k.startsWith(PREFIX))]]);
  return (items || []).flatMap(item => {
    try {
      const row = typeof item === 'string' ? JSON.parse(item) : item;
      return row && row.event === 'contact_submission' && Date.parse(row.timestamp) >= Date.now() - TTL * 1000 ? [row] : [];
    } catch { return []; }
  });
}
