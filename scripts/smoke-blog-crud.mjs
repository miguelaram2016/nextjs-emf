import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer as httpsServer } from 'node:https';
import { createServer as tcpServer } from 'node:net';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const posts = new Map();
const publicKey = 'sb_publishable_test_only';
const secretKey = 'sb_secret_test_only';
const password = randomBytes(32).toString('hex');
const sessionSecret = randomBytes(48).toString('hex');
const directory = mkdtempSync(join(tmpdir(), 'emf-test-'));
let mock, app;

function respond(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
}
async function fixture(req, res) {
  try {
    const url = new URL(req.url, 'https://127.0.0.1');
    if (url.pathname !== '/rest/v1/posts') return respond(res, 404, {});
    const expected = req.method === 'GET' ? publicKey : secretKey;
    if (req.headers.apikey !== expected) return respond(res, 403, {});
    if (req.method === 'GET') return respond(res, 200, Array.from(posts.values()));
    const parts = [];
    for await (const chunk of req) parts.push(chunk);
    const data = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : {};
    const slugQuery = url.searchParams.get('slug') || '';
    const slug = slugQuery.startsWith('eq.') ? slugQuery.slice(3) : '';
    if (req.method === 'POST') {
      if (posts.has(data.slug)) return respond(res, 409, { code: '23505' });
      const post = { id: posts.size + 1, ...data };
      posts.set(data.slug, post);
      return respond(res, 201, [post]);
    }
    if (req.method === 'PATCH') {
      if (!posts.has(slug)) return respond(res, 200, []);
      const post = { ...posts.get(slug), ...data };
      posts.set(slug, post);
      return respond(res, 200, [post]);
    }
    if (req.method === 'DELETE') {
      if (!posts.has(slug)) return respond(res, 200, []);
      const post = posts.get(slug);
      posts.delete(slug);
      return respond(res, 200, [post]);
    }
    return respond(res, 405, {});
  } catch {
    return respond(res, 400, {});
  }
}
async function port() {
  const server = tcpServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const number = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return number;
}
try {
  const cert = join(directory, 'cert.pem');
  const key = join(directory, 'key.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes',
    '-days', '1', '-subj', '/CN=127.0.0.1',
    '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  mock = httpsServer({ cert: readFileSync(cert), key: readFileSync(key) }, fixture);
  await new Promise(resolve => mock.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + await port();
  app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start',
    '-p', new URL(base).port], {
    env: { ...process.env, NODE_ENV: 'production', NODE_EXTRA_CA_CERTS: cert,
      NEXT_TELEMETRY_DISABLED: '1', ELMAR_ADMIN_PASSWORD: password,
      ELMAR_ADMIN_SESSION_SECRET: sessionSecret,
      SUPABASE_URL: 'https://127.0.0.1:' + mock.address().port,
      SUPABASE_PUBLISHABLE_KEY: publicKey, SUPABASE_SECRET_KEY: secretKey,
      SUPABASE_SERVICE_ROLE_KEY: '', NEXT_PUBLIC_SUPABASE_URL: '',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: '' },
    stdio: 'ignore'
  });
  async function check(path, status, options = {}) {
    const response = await fetch(base + path, {
      cache: 'no-store', signal: AbortSignal.timeout(8000), ...options
    });
    assert.equal(response.status, status, (options.method || 'GET') + ' ' + path);
    return response;
  }
  let ready = false;
  for (let n = 0; n < 100; n++) {
    if (app.exitCode !== null) throw Error('Next server exited');
    try {
      if ((await fetch(base + '/api/admin/session',
        { signal: AbortSignal.timeout(1000) })).ok) { ready = true; break; }
    } catch {}
    await delay(300);
  }
  assert.ok(ready, 'Next server started');
  assert.deepEqual(await (await check('/api/posts', 200)).json(), []);

  const post = { slug: 'synthetic-ci-post', title: 'Synthetic CI',
    excerpt: 'Test only', category: 'Education',
    date: '2026-11-02', content: 'Synthetic article' };
  const headers = { 'content-type': 'application/json' };
  await check('/api/posts', 401, { method: 'POST', headers, body: JSON.stringify(post) });
  await check('/api/posts/synthetic-ci-post', 401,
    { method: 'PUT', headers, body: JSON.stringify(post) });
  await check('/api/posts/synthetic-ci-post', 401, { method: 'DELETE' });

  const login = await check('/api/admin/login', 200,
    { method: 'POST', headers, body: JSON.stringify({ password }) });
  const setCookie = login.headers.get('set-cookie') || '';
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  const auth = { ...headers, cookie: setCookie.split(';')[0] };
  assert.equal((await (await check('/api/admin/session', 200,
    { headers: auth })).json()).authenticated, true);

  const created = await (await check('/api/posts', 201,
    { method: 'POST', headers: auth, body: JSON.stringify(post) })).json();
  assert.equal(created.slug, post.slug);
  await check('/api/posts', 409,
    { method: 'POST', headers: auth, body: JSON.stringify(post) });
  assert.deepEqual((await (await check('/api/posts', 200)).json()).map(p => p.slug), [post.slug]);
  await check('/api/posts/synthetic-ci-post', 400,
    { method: 'PUT', headers: auth, body: JSON.stringify({ ...post, slug: 'wrong' }) });

  const update = { ...post, title: 'Updated synthetic article' };
  assert.equal((await (await check('/api/posts/synthetic-ci-post', 200,
    { method: 'PUT', headers: auth, body: JSON.stringify(update) })).json()).title,
    update.title);
  assert.equal((await (await check('/api/posts', 200)).json())[0].title, update.title);
  await check('/api/posts/absent-post', 404,
    { method: 'PUT', headers: auth, body: JSON.stringify({ ...post, slug: 'absent-post' }) });
  await check('/api/posts/absent-post', 404, { method: 'DELETE', headers: auth });
  await check('/api/posts/synthetic-ci-post', 200, { method: 'DELETE', headers: auth });
  assert.deepEqual(await (await check('/api/posts', 200)).json(), []);
  assert.equal(posts.size, 0);

  const logout = await check('/api/admin/logout', 200, { method: 'POST', headers: auth });
  assert.equal((await logout.json()).authenticated, false);
  assert.match(logout.headers.get('set-cookie') || '', /Max-Age=0/i);
  await check('/blog', 200);
  await check('/blog/synthetic-ci-post', 200); // Server shell only; browser hydration remains to test.
  console.log('PASS: disposable HTTPS Supabase fixture CRUD, admin auth, and blog routes');
} finally {
  if (app) app.kill('SIGTERM');
  if (mock) await new Promise(resolve => mock.close(resolve));
  rmSync(directory, { recursive: true, force: true });
}
