import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { contactNetworkMetadata, httpOrigin } from '../../../lib/contactNetwork.mjs';
import { recordContactEvent } from '../../../lib/contactSecurityStore';
import { contactTime, contactLocation, contactDevice } from '../../../lib/contactPresentation';

export const runtime = 'nodejs';

export async function POST(request) {
  const id = randomUUID();
  const h = request.headers;
  const read = (key, max = 256) => (h.get(key) || '').replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, max);
  const audit = {
    id, timestamp: new Date().toISOString(),
    ...contactNetworkMetadata(h),
    method: request.method,
    requestPath: '/api/contact',
    requestOrigin: httpOrigin(h.get('origin')),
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
    referrerOrigin: httpOrigin(h.get('referer')),
    fetchSite: read('sec-fetch-site'),
  };
  let submission = null;
  let saved = false;
  const log = async (outcome) => {
    const event = { event: 'contact_submission', ...audit, outcome };
    console.info(JSON.stringify(event));
    try {
      // Keep message content out of runtime logs; persist it only in private admin storage.
      const persisted = await recordContactEvent(submission ? { ...event, submission } : event);
      saved = saved || persisted;
    }
    catch { console.warn(JSON.stringify({ event: 'contact_security_store_failed', id })); }
  };
  const reply = (status, error) => NextResponse.json({ id, ...(error ? { error } : { ok: true }) }, { status });
  const deliveryFailure = async () => {
    await log('delivery_failed');
    // A persisted message is received even if the notification provider fails.
    return saved ? reply(202) : reply(502, 'Delivery failed');
  };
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
    submission = { name: name.trim(), email: email.trim(), message: message.trim() };
    await log('accepted');
    let response;
    try { response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        service_id: 'service_is73und', template_id: 'template_fg06e44',
        user_id: 'ty1KsE0WLO3qwvsZy',
        ...(process.env.EMAILJS_PRIVATE_KEY ? { accessToken: process.env.EMAILJS_PRIVATE_KEY } : {}),
        template_params: {
          name: submission.name, email: submission.email,
          from_name: submission.name, from_email: submission.email,
          reply_to: submission.email,
          to_name: 'Miguel Ramirez', to_email: 'mramirez@elmarfitness.com',
          message: [
            'CONTACT MESSAGE', 'Name: ' + submission.name, 'Email: ' + submission.email, '', submission.message,
            '', 'SECURITY DETAILS', 'Received: ' + contactTime(audit.timestamp),
            'Vercel-observed IP (may be a proxy): ' + (audit.ip || 'Unknown'), 'Approximate IP location: ' + contactLocation(audit),
            'Device: ' + contactDevice(audit), 'Language: ' + (audit.language || 'Unknown'),
            'Incident ID: ' + id, 'Request ID: ' + (audit.requestId || 'Unknown'),
            'More technical details: https://elmarfitness.com/admin?tab=security',
          ].join('\n'),
        },
      }),
    }); } catch { return deliveryFailure(); }
    if (!response.ok) return deliveryFailure();
    await log('delivered'); return reply(200);
  } catch {
    await log('error'); return reply(500, 'Unable to submit');
  }
}
