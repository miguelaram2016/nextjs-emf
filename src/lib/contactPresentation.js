// Shared presentation helpers for the private admin and contact email.
export function contactTime(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Unknown time';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', dateStyle: 'medium', timeStyle: 'short',
  }).format(date) + ' (Central time)';
}
export function contactLocation(e) {
  return [e.city,e.region,e.country].filter(Boolean).join(', ') || 'Unknown location';
}
export function contactDevice(e) {
  const ua = e.userAgent || '';
  const match = ua.match(/(?:Edg(?:A|iOS)?|OPR|CriOS|Chrome|FxiOS|Firefox|Version)\/[\d.]+/);
  let browser = 'Unknown browser';
  if (match) {
    const [name, version] = match[0].split('/');
    browser = ({Edg:'Edge',EdgA:'Edge',EdgiOS:'Edge',OPR:'Opera',CriOS:'Chrome',Chrome:'Chrome',FxiOS:'Firefox',Firefox:'Firefox',Version:'Safari'}[name] || name) + ' ' + version.split('.')[0];
  }
  const os = /iPhone|iPad|iPod/.test(ua) ? 'iOS / iPadOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Macintosh|Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : (e.platform || '').replace(/"/g,'') || 'Unknown OS';
  return browser + ' · ' + os + (e.mobile==='?1' ? ' · Mobile' : e.mobile==='?0' ? ' · Desktop' : '');
}
export function contactOutcome(status) {
  return ({delivered:'Email delivered',delivery_failed:'Email failed',accepted:'Accepted / pending delivery',origin_rejected:'Blocked origin',invalid_type:'Invalid content type',missing_body:'Missing request body',oversize:'Message too large',invalid_json:'Invalid request format',validation_rejected:'Invalid form submission',error:'Processing error'})[status] || 'Unknown outcome';
}
