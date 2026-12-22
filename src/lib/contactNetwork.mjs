// Server-side security diagnostics for the contact endpoint.
//
// Vercel's x-vercel-forwarded-for is the platform-observed public IP.
// Other forwarding headers are evidence only: callers may forge them unless
// an authenticated proxy configuration guarantees their provenance.
import { isIP } from 'node:net';

const MAX_CHAIN_LENGTH = 1024;
const MAX_HOPS = 8;

function singleIp(headers, name) {
  const value = headers.get(name);
  if (!value || value.length > 64) return null;
  const candidate = value.trim();
  return isIP(candidate) ? candidate : null;
}

function ipChain(headers, name) {
  const value = headers.get(name);
  if (!value || value.length > MAX_CHAIN_LENGTH) return null;
  const members = value.split(',');
  if (members.length > MAX_HOPS) return null;
  const ips = members.map(member => member.trim());
  // Do not silently remove malformed entries or accidentally log arbitrary text.
  if (!ips.every(ip => isIP(ip))) return null;
  return ips.join(', ');
}

function cloudflareRay(headers) {
  const value = headers.get('cf-ray');
  if (!value || value.length > 64) return null;
  return /^[0-9a-f]{16,32}(?:-[A-Z]{3})?$/i.test(value.trim()) ? value.trim() : null;
}

export function httpOrigin(value) {
  if (!value || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.origin : null;
  } catch { return null; }
}

export function contactNetworkMetadata(headers, onVercel = process.env.VERCEL === '1') {
  // Never assign a caller-provided fallback to the primary IP, including
  // x-forwarded-for or cf-connecting-ip. Off Vercel, the peer is unknown.
  const ip = onVercel ? singleIp(headers, 'x-vercel-forwarded-for') : null;
  return {
    ip,
    ipSource: ip ? 'x-vercel-forwarded-for' : null,
    vercelForwardedFor: ipChain(headers, 'x-vercel-forwarded-for'),
    forwardedFor: ipChain(headers, 'x-forwarded-for'),
    realIp: singleIp(headers, 'x-real-ip'),
    cfConnectingIp: singleIp(headers, 'cf-connecting-ip'),
    cfConnectingIpv6: singleIp(headers, 'cf-connecting-ipv6'),
    trueClientIp: singleIp(headers, 'true-client-ip'),
    cfRay: cloudflareRay(headers),
  };
}
