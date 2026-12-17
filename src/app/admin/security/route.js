import { createHash, timingSafeEqual } from 'node:crypto';
import { redisConfigured, recentContactEvents } from '../../../lib/contactSecurityStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const headers = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};
const escape = value => String(value ?? '—').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const digest = value => createHash('sha256').update(value).digest();
function auth(request, password) {
  const raw = request.headers.get('authorization') || '';
  if (!raw.startsWith('Basic ') || raw.length > 4096) return false;
  try {
    const supplied = Buffer.from(raw.slice(6), 'base64').toString('utf8');
    return timingSafeEqual(digest(supplied), digest('admin:' + password));
  } catch { return false; }
}
function page(body) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Contact security | El Mar Fitness</title><style>body{background:#101827;color:#e5e7eb;font:15px system-ui;margin:0}main{max-width:1000px;margin:0 auto;padding:32px 20px}h1{font-size:30px;margin:12px 0}a{color:#93c5fd}p{color:#aab5c5;line-height:1.6}.card{background:#1c2737;border:1px solid #354357;border-radius:12px;padding:18px;margin:12px 0}summary{cursor:pointer;font-weight:600;overflow-wrap:anywhere}dl{display:grid;grid-template-columns:150px minmax(0,1fr);gap:9px 12px}dt{color:#aab5c5}dd{margin:0;overflow-wrap:anywhere}input,button{font:inherit;border-radius:7px;padding:10px;border:1px solid #53647c;background:#101827;color:white}button{background:#2459ad;cursor:pointer}form{display:flex;gap:8px;flex-wrap:wrap}input{flex:1;min-width:180px}.badge{color:#9fdbaf}@media(max-width:500px){dl{grid-template-columns:1fr}dd{margin-bottom:6px}}</style></head><body><main><a href="/admin">← Blog admin</a><h1>Contact security</h1>'+body+'</main></body></html>';
}
export async function GET(request) {
  const password = process.env.CONTACT_SECURITY_ADMIN_PASSWORD;
  if (!password || password.length < 20) return new Response(page('<p>Security dashboard is not configured. Set a separate server-only admin password in hosting settings.</p>'), {status:503,headers});
  if (!auth(request,password)) return new Response(page('<p>Administrator authentication required.</p>'), {status:401,headers:{...headers,'WWW-Authenticate':'Basic realm="El Mar Fitness Security", charset="UTF-8"'}});
  try {
    if (!(await redisConfigured())) return new Response(page('<p>Security storage is not connected. Contact logs remain available in Vercel runtime logs.</p>'), {status:503,headers});
    const events = await recentContactEvents();
    const q = (new URL(request.url).searchParams.get('q') || '').slice(0,200);
    const visible = events.filter(row => !q || [row.id,row.ip,row.country,row.region,row.city,row.outcome,row.userAgent].some(v => String(v || '').toLowerCase().includes(q.toLowerCase())));
    const fields = [['Incident ID','id'],['Time (UTC)','timestamp'],['Source IP','ip'],['Country','country'],['Region','region'],['City','city'],['Time zone','timezone'],['Browser / OS','userAgent'],['Platform','platform'],['Browser hints','browserHints'],['Mobile','mobile'],['Language','language'],['Referring origin','referrerOrigin'],['Fetch site','fetchSite'],['Request ID','requestId'],['Outcome','outcome']];
    const cards = visible.map(row => '<details class="card"><summary>'+escape(row.timestamp)+' · '+escape(row.ip)+' · <span class="badge">'+escape(row.outcome)+'</span></summary><dl>'+fields.map(([label,key])=>'<dt>'+escape(label)+'</dt><dd>'+escape(row[key])+'</dd>').join('')+'</dl></details>').join('');
    return new Response(page('<p>Latest 100 recorded incidents. Records expire after 30 days. IP location is approximate; browser details are self-reported. Message contents are retained in contact email, not this dashboard.</p><form method="get"><input name="q" aria-label="Search incidents" placeholder="IP, city, incident ID, outcome…" value="'+escape(q)+'"><button>Search</button><a href="/admin/security">Reset / refresh</a></form><p>'+visible.length+' matching records</p>'+(cards || '<div class="card">No matching incidents recorded.</div>')), {headers});
  } catch {
    return new Response(page('<p>Security storage is currently unavailable. Try again later.</p>'), {status:503,headers});
  }
}
