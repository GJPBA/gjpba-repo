// Public website: reads rates, posts, people and settings from Supabase.
(() => {
  const { sb, ok, esc, money, dayKey, dmy, stamp, photoUrl, lsGet, lsSet } = G;
  const $ = (s) => document.querySelector(s);

  const T = {
    ta: {
      nRates: 'விலை', nMeet: 'கூட்டங்கள்', nAct: 'நடவடிக்கைகள்', nAbout: 'நிர்வாகிகள்', lang: 'English',
      today: 'இன்றைய விலை', upd: 'புதுப்பிக்கப்பட்டது', stale: 'இன்றைய விலை இன்னும் பதிவிடப்படவில்லை. கடைசி விலை',
      none: 'விலை இன்னும் பதிவிடப்படவில்லை.', g22: '22 காரட் தங்கம்', g18: '18 காரட் தங்கம்', silver: 'வெள்ளி',
      gram: '1 கிராம்', time: 'நேரம்', prev: 'முந்தைய பதிவு', chg: 'மாற்றம் (1 கிராமுக்கு)', sov: '1 பவுன் (8 கி)', kg: '1 கிலோ', share: 'WhatsApp-ல் பகிர', hist: 'விலை வரலாறு', date: 'தேதி',
      meetings: 'கூட்டங்கள்', activities: 'சங்க நடவடிக்கைகள்', empty: 'இன்னும் பதிவுகள் இல்லை.',
      err: 'தகவலை ஏற்ற முடியவில்லை. இணைய இணைப்பை சரிபார்த்து மீண்டும் முயற்சிக்கவும்.', retry: 'மீண்டும் முயல்க',
      contact: 'தொடர்புக்கு', office: 'நிர்வாகிகள்', vice: 'துணைத் தலைவர்கள்', joint: 'துணைச் செயலாளர்கள்',
      other: 'செயற்குழு உறுப்பினர்கள்', regd: 'பதிவு எண்',
      setup: 'இணையதள அமைப்பு இன்னும் முடியவில்லை (js/config.js ஐ நிரப்பவும்).',
      offline: 'இணைய இணைப்பு இல்லை. சேமித்த கடைசித் தகவல் காட்டப்படுகிறது.'
    },
    en: {
      nRates: 'Rates', nMeet: 'Meetings', nAct: 'Activities', nAbout: 'Office bearers', lang: 'தமிழ்',
      today: "Today's rate", upd: 'Updated', stale: "Today's rate is not posted yet. Last rate",
      none: 'No rate has been posted yet.', g22: '22ct Gold', g18: '18ct Gold', silver: 'Silver',
      gram: '1 gram', time: 'Time', prev: 'Previous update', chg: 'Change per gram', sov: '1 sovereign (8 g)', kg: '1 kg', share: 'Share on WhatsApp', hist: 'Rate history', date: 'Date',
      meetings: 'Meetings', activities: 'Association activities', empty: 'No posts yet.',
      err: 'Could not load the data. Please check your internet and try again.', retry: 'Try again',
      contact: 'Contact', office: 'Office bearers', vice: 'Vice Presidents', joint: 'Joint Secretaries',
      other: 'Committee members', regd: 'Regd. No',
      setup: 'Website setup is not finished (fill js/config.js).',
      offline: 'No internet. Showing the last saved information.'
    }
  };
  const DEFAULT_NAME = { ta: 'குடியாத்தம் நகை & அடகு வியாபாரிகள் நலச்சங்கம்', en: 'Gudiyattam Jewellery & Pawn Brokers Welfare Association' };
  const TABS = ['rates', 'meetings', 'activities', 'about'];

  let L = lsGet('lang') === 'en' ? 'en' : 'ta';
  let D = null;
  let loadedAt = 0;
  let offline = false;
  let tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'rates';

  const t = (k) => T[L][k];
  const other = () => (L === 'ta' ? 'en' : 'ta');
  const S = (k) => {
    const r = (D && D.settings[k]) || {};
    return r[L] || r[other()] || (k === 'name' ? DEFAULT_NAME[L] : '') || '';
  };
  const pick = (row, f) => row[f + '_' + L] || row[f + '_' + other()] || '';

  // Change per gram versus the previous published rate.
  const diff = (a, b) => Math.round((Number(a) - Number(b)) * 100) / 100;
  const chg = (cur, prev) => {
    if (prev == null) return '';
    const d = diff(cur, prev);
    if (!d) return '<small class="d0">(–)</small>';
    return `<small class="${d > 0 ? 'up' : 'dn'}">(${d > 0 ? '▲' : '▼'} ${money(Math.abs(d))})</small>`;
  };
  const chgTxt = (cur, prev) => {
    if (prev == null) return '';
    const d = diff(cur, prev);
    return d ? ` (${d > 0 ? '▲' : '▼'} ${money(Math.abs(d))})` : '';
  };

  async function load() {
    const [s, r, p, q] = await Promise.all([
      sb.from('settings').select('*'),
      sb.from('rates').select('*').order('published_at', { ascending: false }).limit(120),
      sb.from('posts').select('*').order('post_date', { ascending: false }).order('id', { ascending: false }).limit(100),
      sb.from('people').select('*').order('sort').order('id')
    ]);
    const err = s.error || r.error || p.error || q.error;
    if (err) throw err;
    const settings = {};
    s.data.forEach((x) => { settings[x.key] = x; });
    D = { settings, rates: r.data, posts: p.data, people: q.data };
    loadedAt = Date.now();
    offline = false;
    lsSet('cache', JSON.stringify(D));
  }

  function viewRates() {
    const r = D.rates[0];
    if (!r) return `<h2>${t('today')}</h2><p class="empty">${t('none')}</p>`;
    const fresh = dayKey(r.published_at) === dayKey(Date.now());
    const p = D.rates[1];
    const rows = [
      [t('g22'), r.gold22, p && p.gold22, t('sov'), 8],
      [t('g18'), r.gold18, p && p.gold18, t('sov'), 8],
      [t('silver'), r.silver, p && p.silver, t('kg'), 1000]
    ];
    const cards = rows.map(([n, v, pv, u, q]) =>
      `<div class="card rate"><div>${esc(n)}<br><b>${money(v)}</b> <small>/ ${t('gram')}</small> ${chg(v, pv)}</div>` +
      `<div class="right"><small>${esc(u)}</small><br>${money(Number(v) * q)}</div></div>`).join('');

    // Every update of the last 14 days, newest first, each with its change from the update before it.
    const hist = [];
    let lastDay = '';
    let nDays = 0;
    for (let i = 0; i < D.rates.length; i++) {
      const x = D.rates[i];
      const pv = D.rates[i + 1];
      const k = dayKey(x.published_at);
      if (k !== lastDay) {
        if (++nDays > 14) break;
        lastDay = k;
        hist.push(`<tr class="day"><td colspan="4">${dmy(k)}</td></tr>`);
      }
      const tm = stamp(x.published_at).split(' ').slice(1).join(' ');
      hist.push(`<tr><td>${esc(tm)}</td>` +
        `<td>${money(x.gold22)}<br>${chg(x.gold22, pv && pv.gold22)}</td>` +
        `<td>${money(x.gold18)}<br>${chg(x.gold18, pv && pv.gold18)}</td>` +
        `<td>${money(x.silver)}<br>${chg(x.silver, pv && pv.silver)}</td></tr>`);
    }

    const msg = `${S('name')}\n${stamp(r.published_at)}\n` +
      `${t('g22')}: ${money(r.gold22)}${chgTxt(r.gold22, p && p.gold22)}\n` +
      `${t('g18')}: ${money(r.gold18)}${chgTxt(r.gold18, p && p.gold18)}\n` +
      `${t('silver')}: ${money(r.silver)}${chgTxt(r.silver, p && p.silver)}\n(${t('gram')})\n${location.origin}${location.pathname}`;
    const disc = S('disclaimer');
    return `<h2>${t('today')}</h2>
      <p class="${fresh ? 'mut' : 'err'}"><small style="color:inherit">${fresh ? t('upd') : t('stale')}: ${esc(stamp(r.published_at))}</small></p>
      ${cards}
      ${p ? `<p class="mut"><small>${t('chg')} · ${t('prev')}: ${esc(stamp(p.published_at))}</small></p>` : ''}
      ${disc ? `<p><small>${esc(disc)}</small></p>` : ''}
      <p style="margin:10px 0"><a class="btn solid" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">${t('share')}</a></p>
      <h2>${t('hist')}</h2>
      <table><tr><th>${t('time')}</th><th>22ct</th><th>18ct</th><th>${t('silver')}</th></tr>${hist.join('')}</table>`;
  }

  function viewPosts(kind) {
    const list = D.posts.filter((p) => p.kind === kind);
    const head = `<h2>${kind === 'meeting' ? t('meetings') : t('activities')}</h2>`;
    if (!list.length) return head + `<p class="empty">${t('empty')}</p>`;
    return head + list.map((p) => {
      const body = pick(p, 'body');
      const pics = (p.photos || []).map((x) => `<img loading="lazy" alt="" src="${esc(photoUrl(x))}">`).join('');
      return `<article class="card post"><small>${dmy(p.post_date)}</small><h3>${esc(pick(p, 'title'))}</h3>` +
        (body ? `<p class="body">${esc(body)}</p>` : '') +
        (pics ? `<div class="gallery">${pics}</div>` : '') + '</article>';
    }).join('');
  }

  function viewAbout() {
    const about = S('about');
    let out = about ? `<div class="card post"><p class="body">${esc(about)}</p></div>` : '';
    const groups = [['office', true], ['vice', false], ['joint', false], ['other', false]];
    for (const [g, cards] of groups) {
      const ppl = D.people.filter((x) => x.grp === g);
      if (!ppl.length) continue;
      out += `<h2>${t(g)}</h2>`;
      out += cards
        ? `<div class="people">${ppl.map((x) =>
            `<div class="card"><b>${esc(pick(x, 'name'))}</b><br><small>${esc(pick(x, 'role'))}</small></div>`).join('')}</div>`
        : `<div class="chips">${ppl.map((x) => `<span>${esc(pick(x, 'name'))}</span>`).join('')}</div>`;
    }
    return out || `<p class="empty">${t('empty')}</p>`;
  }

  function render() {
    document.documentElement.lang = L;
    document.title = S('name') || 'GJPBA';
    $('#name').textContent = S('name') || DEFAULT_NAME[L];
    $('#aff').textContent = S('affiliation');
    $('#regd').textContent = S('regd') ? `${t('regd')}: ${S('regd')}` : '';
    const n = offline ? t('offline') : S('notice');
    $('#notice').hidden = !n;
    $('#notice').textContent = n;

    $('#nav').innerHTML = [['rates', 'nRates'], ['meetings', 'nMeet'], ['activities', 'nAct'], ['about', 'nAbout']]
      .map(([id, k]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${t(k)}</button>`).join('') +
      `<button data-lang="1">${t('lang')}</button>`;

    if (D) {
      $('#main').innerHTML = tab === 'rates' ? viewRates()
        : tab === 'meetings' ? viewPosts('meeting')
        : tab === 'activities' ? viewPosts('activity') : viewAbout();
    }
    const phone = S('contact_phone');
    const who = S('contact_name');
    const addr = S('address');
    $('#foot').innerHTML = D && (phone || who || addr)
      ? `${t('contact')}: ${esc(who)}<br>${phone ? `<a href="tel:${esc(phone.replace(/[^\d+]/g, ''))}">${esc(phone)}</a>` : ''}${addr ? `<br>${esc(addr)}` : ''}`
      : '';
    $('#foot').innerHTML += '<br><small><a href="admin.html">Admin</a></small>';
  }

  function showError() {
    $('#main').innerHTML = `<p class="empty">${t('err')}<br><br><button id="retry">${t('retry')}</button></p>`;
    $('#retry').onclick = init;
  }

  async function init() {
    render();
    if (!ok) { $('#main').innerHTML = `<p class="empty">${t('setup')}</p>`; return; }
    $('#main').innerHTML = '<p class="empty">…</p>';
    try { await load(); } catch (e) {
      console.error(e);
      let saved = null;
      try { saved = JSON.parse(lsGet('cache')); } catch (x) { /* none */ }
      if (!saved) { showError(); return; }
      D = saved; offline = true;
    }
    render();
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && b.dataset.tab) { tab = b.dataset.tab; history.replaceState(null, '', '#' + tab); render(); window.scrollTo(0, 0); }
    else if (b && b.dataset.lang) { L = other(); lsSet('lang', L); render(); }
    const img = e.target.closest('.gallery img');
    if (img) { $('#lb img').src = img.src; $('#lb').hidden = false; }
    else if (e.target.closest('#lb')) { $('#lb').hidden = true; }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#lb').hidden = true; });
  // Shops keep the page open: refresh the data when they come back to it.
  document.addEventListener('visibilitychange', async () => {
    if (!document.hidden && D && Date.now() - loadedAt > 60000) {
      try { await load(); render(); } catch (e) { /* keep showing old data */ }
    }
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  init();
})();
