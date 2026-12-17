import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { recordContactEvent } from '../../../lib/contactSecurityStore';

export const runtime = 'nodejs';

export async function POST(request) {
  const id = randomUUID();
  const h = request.headers;
  const read = (key, max = 256) => (h.get(key) || '').slice(0, max);
  const forwarded = process.env.VERCEL ? read('x-vercel-forwarded-for').split(',')[0].trim() : '';
  const referrerOrigin = (() => {
    try { return new URL(read('referer', 2048)).origin; } catch { return null; }
  })();
  const audit = {
    id, timestamp: new Date().toISOString(),
    ip: isIP(forwarded) ? forwarded : null,
    country: read('x-vercel-ip-country'),
    region: read('x-vercel-ip-country-region'),
    city: read('x-vercel-ip-city'),
    userAgent: read('user-agent', 512),
    requestId: read('x-vercel-id'),
    timezone: read('x-vercel-ip-timezone'),
    language: read('accept-language'),
    browserHints: read('sec-ch-ua'),
    platform: read('sec-ch-ua-platform'),
    mobile: read('sec-ch-ua-mobile'),
    referrerOrigin,
    fetchSite: read('sec-fetch-site'),
  };
  const log = async (outcome) => {
    const event = { event: 'contact_submission', ...audit, outcome };
    console.info(JSON.stringify(event));
    try { await recordContactEvent(event); }
    catch { console.warn(JSON.stringify({ event: 'contact_security_store_failed', id })); }
  };
  const reply = (status, error) => NextResponse.json({ id, ...(error ? { error } : { ok: true }) }, { status });
  try {
    if (!['https://elmarfitness.com', 'https://www.elmarfitness.com', new URL(request.url).origin].includes(h.get('origin'))) {
      await log('origin_rejected'); return reply(403, 'Forbidden');
    }
    if (!read('content-type').startsWith('application/json')) {
      await log('invalid_type'); return reply(415, 'Invalid content type');
    }
    const reader = request.body?.getReader();
    if (!reader) { await log('missing_body'); return reply(400, 'Missing body'); }
    let size = 0;
    const decoder = new TextDecoder();
    let raw = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16384) { await reader.cancel(); await log('oversize'); return reply(413, 'Message too large'); }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    let data;
    try { data = JSON.parse(raw); } catch { await log('invalid_json'); return reply(400, 'Invalid submission'); }
    const { name, email, message } = data || {};
    if (typeof name !== 'string' || !name.trim() || name.length > 120 ||
        typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof message !== 'string' || !message.trim() || message.length > 5000) {
      await log('validation_rejected'); return reply(400, 'Invalid submission');
    }
    await log('accepted');
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        service_id: 'service_is73und', template_id: 'template_fg06e44',
        user_id: 'ty1KsE0WLO3qwvsZy',
        ...(process.env.EMAILJS_PRIVATE_KEY ? { accessToken: process.env.EMAILJS_PRIVATE_KEY } : {}),
        template_params: {
          from_name: name.trim(), from_email: email.trim(),
          to_name: 'Miguel Ramirez', to_email: 'mramirez@elmarfitness.com',
          message: message.trim() + '\n\nSender email: ' + email.trim() + '\n\nSubmission security metadata:\n' + JSON.stringify(audit, null, 2),
        },
      }),
    });
    if (!response.ok) { await log('delivery_failed'); return reply(502, 'Delivery failed'); }
    await log('delivered'); return reply(200);
  } catch {
    await log('error'); return reply(500, 'Unable to submit');
  }
}
