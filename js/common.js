// Shared helpers for the public site and the admin page.
(() => {
  const cfg = window.GJPBA_CONFIG || {};
  const ok = /^https:\/\//.test(cfg.url || '') && (cfg.anonKey || '').length > 20 &&
    !/PASTE/.test((cfg.url || '') + (cfg.anonKey || ''));
  const sb = ok && window.supabase ? window.supabase.createClient(cfg.url, cfg.anonKey) : null;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const IST = 'Asia/Kolkata';
  // "YYYY-MM-DD" of a moment, in Indian time
  const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: IST });
  // "2026-12-09" -> "09/12/2026"
  const dmy = (s) => String(s).split('-').reverse().join('/');
  // "09/12/2026 10:42 AM" in Indian time
  const stamp = (d) => {
    const p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: IST, day: '2-digit', month: '2-digit', year: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date(d)).forEach((x) => { p[x.type] = x.value; });
    return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute} ${String(p.dayPeriod || '').toUpperCase()}`;
  };
  const photoUrl = (path) => sb.storage.from('photos').getPublicUrl(path).data.publicUrl;
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } };

  window.G = { sb, ok, esc, money, dayKey, dmy, stamp, photoUrl, lsGet, lsSet };
})();
