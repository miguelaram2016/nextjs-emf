import test from 'node:test';
import assert from 'node:assert/strict';
import { contactNetworkMetadata, httpOrigin } from '../src/lib/contactNetwork.mjs';

test('keeps platform IP separate from alternative proxy claims', () => {
  const h = new Headers({
    'x-vercel-forwarded-for': '104.22.210.7',
    'x-forwarded-for': '198.51.100.10, 104.22.210.7',
    'x-real-ip': '198.51.100.11',
    'cf-connecting-ip': '198.51.100.12',
    'cf-connecting-ipv6': '2001:db8::1',
    'true-client-ip': '198.51.100.13',
    'cf-ray': '0123456789abcdef-DFW',
  });
  const r = contactNetworkMetadata(h, true);
  assert.equal(r.ip, '104.22.210.7');
  assert.equal(r.ipSource, 'x-vercel-forwarded-for');
  assert.equal(r.forwardedFor, '198.51.100.10, 104.22.210.7');
  assert.equal(r.cfConnectingIp, '198.51.100.12');
  assert.equal(r.cfConnectingIpv6, '2001:db8::1');
  assert.equal(r.realIp, '198.51.100.11');
  assert.equal(r.trueClientIp, '198.51.100.13');
  assert.equal(r.cfRay, '0123456789abcdef-DFW');
});
test('supports IPv6 and does not trust platform header outside Vercel', () => {
  const h = new Headers({'x-vercel-forwarded-for':'2001:db8::1'});
  assert.equal(contactNetworkMetadata(h, true).ip, '2001:db8::1');
  assert.equal(contactNetworkMetadata(h, false).ip, null);
});
test('never elevates absent or ambiguous primary header or forged forwarding claims', () => {
  for (const h of [
    new Headers({'cf-connecting-ip':'198.51.100.12','x-forwarded-for':'198.51.100.12'}),
    new Headers({'x-vercel-forwarded-for':'198.51.100.12, 203.0.113.4'}),
    new Headers({'x-vercel-forwarded-for':'not-an-ip','x-real-ip':'203.0.113.4'}),
  ]) {
    assert.equal(contactNetworkMetadata(h, true).ip, null);
    assert.equal(contactNetworkMetadata(h, true).ipSource, null);
  }
});
test('rejects malformed, oversized and excessively long forwarding chains', () => {
  const h = new Headers({
    'x-forwarded-for': '198.51.100.1, arbitrary text',
    'x-vercel-forwarded-for': Array(9).fill('198.51.100.1').join(', '),
    'cf-connecting-ip': 'x'.repeat(1500),
    'cf-connecting-ipv6': 'user@example.test',
    'true-client-ip': '192.0.2.1:443',
    'cf-ray': 'foo@example.test',
  });
  const r = contactNetworkMetadata(h, true);
  for (const v of Object.values(r)) assert.equal(v, null);
});
test('does not retain cookies, authorization, or unrelated headers', () => {
  const r = contactNetworkMetadata(new Headers({
    cookie: 'session=private',
    authorization: 'Bearer private',
    'custom-header':'private',
  }), true);
  assert.equal(Object.values(r).every(v => v === null), true);
  assert.equal(Object.keys(r).length, 9);
});
test('records only HTTP(S) origins, never URL path, query or credentials', () => {
  assert.equal(httpOrigin('https://user:password@elmarfitness.com/page?token=secret#hash'), 'https://elmarfitness.com');
  assert.equal(httpOrigin('javascript:alert(1)'), null);
  assert.equal(httpOrigin('file:///etc/passwd'), null);
  assert.equal(httpOrigin('https://elmarfitness.com/' + 'x'.repeat(2048)), null);
  assert.equal(httpOrigin(null), null);
});
