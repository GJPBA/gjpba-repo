// Admin page: login, then manage rates, posts (meetings/activities + photos), people and settings.
(() => {
  const { sb, ok, esc, money, dayKey, stamp } = G;
  const $ = (s) => document.querySelector(s);
  const app = $('#app');

  let toastTimer;
  function toast(msg, bad) {
    const el = $('#toast');
    el.textContent = msg;
    el.className = 'toast' + (bad ? ' bad' : '');
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, bad ? 7000 : 2500);
  }
  const msgOf = (e) => (e && (e.message || e.error_description)) || String(e);
  // Run an action with the button disabled; show any error as a red toast.
  async function guard(btn, fn) {
    if (btn) btn.disabled = true;
    try { await fn(); } catch (e) { console.error(e); toast(msgOf(e), true); } finally { if (btn) btn.disabled = false; }
  }
  // Reads: throw on error. Writes (use with .select()): also throw if nothing changed (e.g. logged out).
  const rd = (r) => { if (r.error) throw r.error; return r.data; };
  const wr = (r) => {
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw new Error('சேமிக்கப்படவில்லை, மீண்டும் உள்நுழையவும் / Not saved, please log in again');
    return r.data;
  };

  // ---------- login ----------
  function showLogin(msg) {
    app.innerHTML = `<form id="lf" class="card login"><img class="logo" src="img/logo.svg" alt="">
      <h2 style="border:0;padding:0">நிர்வாகி உள்நுழைவு<br><small>Admin login</small></h2>
      ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
      <label>Email<input type="email" name="email" autocomplete="username" required></label>
      <label>கடவுச்சொல் / Password<input type="password" name="password" autocomplete="current-password" required></label>
      <button class="btn solid">உள்நுழை / Login</button>
      <p style="margin-top:12px"><a href="./">← Website</a></p></form>`;
    $('#lf').onsubmit = (e) => {
      e.preventDefault();
      const f = e.target;
      guard(f.querySelector('button'), async () => {
        const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
        if (error) throw new Error('தவறான மின்னஞ்சல் அல்லது கடவுச்சொல் / Wrong email or password');
        await enter();
      });
    };
  }

  async function enter() {
    const { data, error } = await sb.rpc('is_admin');
    if (error || data !== true) {
      await sb.auth.signOut();
      showLogin('இந்தக் கணக்கு நிர்வாகி அல்ல / This account is not an admin');
      return;
    }
    app.innerHTML = `<div class="bar"><b>GJPBA Admin</b><span>
        <a href="./" target="_blank" rel="noopener">Website</a> · <a href="guide.html" target="_blank" rel="noopener">Help</a> ·
        <button class="link" id="out">Logout</button></span></div>
      <nav class="tabs" id="tabs"></nav><div id="view"></div>`;
    $('#out').onclick = async () => { await sb.auth.signOut(); showLogin(); };
    const TABS = [['rates', 'விலை / Rates', viewRates], ['posts', 'பதிவுகள் / Posts', viewPosts],
      ['people', 'நிர்வாகிகள் / People', viewPeople], ['settings', 'அமைப்பு / Settings', viewSettings]];
    window.goTab = (id) => {
      $('#tabs').innerHTML = TABS.map(([k, label]) => `<button data-t="${k}" class="${k === id ? 'on' : ''}">${label}</button>`).join('');
      $('#tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) window.goTab(b.dataset.t); };
      $('#view').innerHTML = '<p class="empty">…</p>';
      const fn = TABS.find((x) => x[0] === id)[2];
      fn().catch((e) => { console.error(e); $('#view').innerHTML = `<p class="err">${esc(msgOf(e))}</p>`; });
    };
    window.goTab('rates');
  }

  // ---------- rates ----------
  async function viewRates() {
    const list = rd(await sb.from('rates').select('*').order('published_at', { ascending: false }).limit(10));
    const last = list[0];
    const v = (k) => (last ? esc(last[k]) : '');
    $('#view').innerHTML = `
      <form class="card" id="rf"><h3>புதிய விலை வெளியிடு / Publish new rate</h3>
        <p class="mut">${last ? 'கடைசியாக / Last: ' + esc(stamp(last.published_at)) : 'No rate published yet'}</p>
        <label>22ct தங்கம் / Gold — ₹ per gram<input name="gold22" type="number" step="0.01" min="1" inputmode="decimal" required value="${v('gold22')}"></label>
        <label>18ct தங்கம் / Gold — ₹ per gram<input name="gold18" type="number" step="0.01" min="1" inputmode="decimal" required value="${v('gold18')}"></label>
        <label>வெள்ளி / Silver — ₹ per gram<input name="silver" type="number" step="0.01" min="1" inputmode="decimal" required value="${v('silver')}"></label>
        <button class="btn solid">வெளியிடு / Publish</button></form>
      <div class="card"><h3>சமீபத்தியவை / Recent entries</h3>
        ${list.map((x) => `<div class="row"><div><b>${esc(stamp(x.published_at))}</b><br>
          <small>22ct ${money(x.gold22)} · 18ct ${money(x.gold18)} · Silver ${money(x.silver)}</small></div>
          <button class="btn small danger" data-del="${x.id}">Delete</button></div>`).join('') || '<p class="mut">—</p>'}
        <p class="mut" style="margin-top:8px">தவறான பதிவை Delete செய்தால் முந்தைய விலை மீண்டும் தெரியும். / Deleting a wrong entry brings back the previous rate.</p></div>`;

    $('#rf').onsubmit = (e) => {
      e.preventDefault();
      const f = e.target;
      const n = { gold22: +f.gold22.value, gold18: +f.gold18.value, silver: +f.silver.value };
      if (!(n.gold22 > 0 && n.gold18 > 0 && n.silver > 0)) { toast('சரியான விலையை உள்ளிடவும் / Enter valid rates', true); return; }
      const big = last && ['gold22', 'gold18', 'silver'].some((k) => Math.abs(n[k] - last[k]) / last[k] > 0.03);
      const line = (label, k) => `${label}: ${money(n[k])}${last ? `   (முன்பு / was ${money(last[k])})` : ''}`;
      const text = (big ? '⚠ முந்தைய விலையிலிருந்து 3%-க்கு மேல் மாற்றம்! / More than 3% change!\n\n' : '') +
        `${line('22ct', 'gold22')}\n${line('18ct', 'gold18')}\n${line('Silver', 'silver')}\n\nவெளியிடலாமா? / Publish?`;
      if (!confirm(text)) return;
      guard(f.querySelector('button'), async () => {
        wr(await sb.from('rates').insert(n).select());
        toast('வெளியிடப்பட்டது / Published ✓');
        await viewRates();
      });
    };
    $('#view').onclick = (e) => {
      const b = e.target.closest('[data-del]');
      if (!b || !confirm('இந்த பதிவை நீக்கவா? / Delete this entry?')) return;
      guard(b, async () => { wr(await sb.from('rates').delete().eq('id', b.dataset.del).select()); toast('Deleted'); await viewRates(); });
    };
  }

  // ---------- posts (meetings / activities) ----------
  const KINDS = { meeting: 'கூட்டம் / Meeting', activity: 'நடவடிக்கை / Activity' };

  async function viewPosts() {
    const list = rd(await sb.from('posts').select('id,kind,post_date,title_ta,title_en,published')
      .order('post_date', { ascending: false }).order('id', { ascending: false }));
    $('#view').innerHTML = `<p><button class="btn solid" id="new">+ புதிய பதிவு / New post</button></p>
      <div class="card">${list.map((p) => `<div class="row"><div><small>${esc(p.post_date.split('-').reverse().join('/'))} · ${esc(KINDS[p.kind])}</small>
        ${p.published ? '' : '<span class="badge draft">Draft</span>'}<br><b>${esc(p.title_ta || p.title_en)}</b></div>
        <div class="acts"><button class="btn small" data-edit="${p.id}">Edit</button><button class="btn small danger" data-del="${p.id}">Delete</button></div></div>`).join('') ||
        '<p class="mut">இன்னும் பதிவுகள் இல்லை / No posts yet</p>'}</div>`;
    $('#new').onclick = () => editPost(null).catch((e) => toast(msgOf(e), true));
    $('#view').onclick = (e) => {
      const ed = e.target.closest('[data-edit]');
      const del = e.target.closest('[data-del]');
      if (ed) editPost(ed.dataset.edit).catch((x) => toast(msgOf(x), true));
      if (del && confirm('இந்தப் பதிவை (படங்களுடன்) நீக்கவா? / Delete this post with its photos?')) {
        guard(del, async () => {
          const one = rd(await sb.from('posts').select('photos').eq('id', del.dataset.del).single());
          wr(await sb.from('posts').delete().eq('id', del.dataset.del).select());
          if (one.photos && one.photos.length) await sb.storage.from('photos').remove(one.photos);
          toast('Deleted');
          await viewPosts();
        });
      }
    };
  }

  // Shrink phone photos (often 4-8 MB) to about 300 KB before upload.
  function compress(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * s);
        c.height = Math.round(img.naturalHeight * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error('Photo could not be processed'))), 'image/jpeg', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('இந்த படத்தை திறக்க முடியவில்லை / Could not open this photo')); };
      img.src = url;
    });
  }

  async function editPost(id) {
    let p = { kind: 'meeting', post_date: dayKey(Date.now()), title_ta: '', title_en: '', body_ta: '', body_en: '', photos: [], published: true };
    if (id) p = rd(await sb.from('posts').select('*').eq('id', id).single());
    const existing = [...(p.photos || [])];
    const removed = [];
    const added = []; // { blob, url }
    const MAX = 12;

    $('#view').innerHTML = `<form class="card" id="pf">
      <p><button type="button" class="link" id="back">← பின்செல் / Back</button></p>
      <h3>${id ? 'பதிவைத் திருத்து / Edit post' : 'புதிய பதிவு / New post'}</h3>
      <label>வகை / Type<select name="kind">${Object.entries(KINDS).map(([k, l]) => `<option value="${k}" ${p.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>தேதி / Date<input type="date" name="post_date" required value="${esc(p.post_date)}"></label>
      <label>தலைப்பு (தமிழ்) / Title (Tamil)<input name="title_ta" value="${esc(p.title_ta)}"></label>
      <label>Title (English)<input name="title_en" value="${esc(p.title_en)}"></label>
      <label>சுருக்கம் (தமிழ்) / Summary (Tamil) — பொது தகவல் மட்டும் / public points only<textarea name="body_ta">${esc(p.body_ta)}</textarea></label>
      <label>Summary (English)<textarea name="body_en">${esc(p.body_en)}</textarea></label>
      <label>படங்கள் / Photos (max ${MAX})</label>
      <div class="thumbs" id="thumbs"></div>
      <input type="file" id="files" accept="image/*" multiple>
      <label><input type="checkbox" name="published" ${p.published ? 'checked' : ''}> இணையதளத்தில் காட்டு / Show on website (uncheck = draft)</label>
      <button class="btn solid">சேமி / Save</button></form>`;

    const drawThumbs = () => {
      $('#thumbs').innerHTML =
        existing.map((x, i) => `<div class="th"><img alt="" src="${esc(G.photoUrl(x))}"><button type="button" data-ex="${i}">×</button></div>`).join('') +
        added.map((x, i) => `<div class="th"><img alt="" src="${esc(x.url)}"><button type="button" data-ad="${i}">×</button></div>`).join('');
    };
    drawThumbs();
    $('#thumbs').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.ex !== undefined) removed.push(existing.splice(+b.dataset.ex, 1)[0]);
      else { URL.revokeObjectURL(added[+b.dataset.ad].url); added.splice(+b.dataset.ad, 1); }
      drawThumbs();
    };
    $('#files').onchange = async (e) => {
      const files = [...e.target.files];
      e.target.value = '';
      for (const f of files) {
        if (existing.length + added.length >= MAX) { toast(`அதிகபட்சம் ${MAX} படங்கள் / Max ${MAX} photos`, true); break; }
        try { const blob = await compress(f); added.push({ blob, url: URL.createObjectURL(blob) }); drawThumbs(); }
        catch (err) { toast(msgOf(err), true); }
      }
    };
    $('#back').onclick = () => viewPosts();
    $('#pf').onsubmit = (e) => {
      e.preventDefault();
      const f = e.target;
      if (!f.title_ta.value.trim() && !f.title_en.value.trim()) { toast('தலைப்பு தேவை / A title is required', true); return; }
      guard(f.querySelector('.solid'), async () => {
        const uploaded = [];
        try {
          for (const a of added) {
            const path = `posts/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
            const { error } = await sb.storage.from('photos').upload(path, a.blob, { contentType: 'image/jpeg' });
            if (error) throw error;
            uploaded.push(path);
          }
          const row = {
            kind: f.kind.value, post_date: f.post_date.value,
            title_ta: f.title_ta.value.trim(), title_en: f.title_en.value.trim(),
            body_ta: f.body_ta.value.trim(), body_en: f.body_en.value.trim(),
            photos: [...existing, ...uploaded], published: f.published.checked
          };
          wr(await (id ? sb.from('posts').update(row).eq('id', id).select() : sb.from('posts').insert(row).select()));
        } catch (err) {
          if (uploaded.length) await sb.storage.from('photos').remove(uploaded); // don't leave orphan files
          throw err;
        }
        if (removed.length) await sb.storage.from('photos').remove(removed);
        added.forEach((x) => URL.revokeObjectURL(x.url));
        toast('சேமிக்கப்பட்டது / Saved ✓');
        await viewPosts();
      });
    };
  }

  // ---------- people ----------
  const GROUPS = { office: 'நிர்வாகிகள் / Office bearers', vice: 'துணைத் தலைவர்கள் / Vice presidents',
    joint: 'துணைச் செயலாளர்கள் / Joint secretaries', other: 'செயற்குழு / Committee' };

  async function viewPeople() {
    const list = rd(await sb.from('people').select('*').order('sort').order('id'));
    $('#view').innerHTML = `<p><button class="btn solid" id="new">+ புதியவர் / Add person</button></p>` +
      Object.entries(GROUPS).map(([g, label]) => {
        const rows = list.filter((x) => x.grp === g);
        return rows.length ? `<div class="card"><h3>${label}</h3>${rows.map((x) => `<div class="row"><div><b>${esc(x.name_ta || x.name_en)}</b>
          <small>${esc(x.role_ta || x.role_en)}</small></div><div class="acts"><button class="btn small" data-edit="${x.id}">Edit</button>
          <button class="btn small danger" data-del="${x.id}">Delete</button></div></div>`).join('')}</div>` : '';
      }).join('');
    $('#new').onclick = () => editPerson(null, list);
    $('#view').onclick = (e) => {
      const ed = e.target.closest('[data-edit]');
      const del = e.target.closest('[data-del]');
      if (ed) editPerson(ed.dataset.edit, list);
      if (del && confirm('நீக்கவா? / Delete?')) guard(del, async () => { wr(await sb.from('people').delete().eq('id', del.dataset.del).select()); toast('Deleted'); await viewPeople(); });
    };
  }

  function editPerson(id, list) {
    const p = (id && list.find((x) => String(x.id) === String(id))) ||
      { grp: 'office', name_ta: '', name_en: '', role_ta: '', role_en: '', sort: (list.length + 1) * 10 };
    $('#view').innerHTML = `<form class="card" id="qf"><p><button type="button" class="link" id="back">← பின்செல் / Back</button></p>
      <h3>${id ? 'திருத்து / Edit' : 'புதியவர் / Add person'}</h3>
      <label>குழு / Group<select name="grp">${Object.entries(GROUPS).map(([k, l]) => `<option value="${k}" ${p.grp === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>பெயர் (தமிழ்) / Name (Tamil)<input name="name_ta" value="${esc(p.name_ta)}"></label>
      <label>Name (English)<input name="name_en" value="${esc(p.name_en)}"></label>
      <label>பதவி (தமிழ்) / Post (Tamil)<input name="role_ta" value="${esc(p.role_ta)}"></label>
      <label>Post (English)<input name="role_en" value="${esc(p.role_en)}"></label>
      <label>வரிசை எண் / Order (small number shows first)<input name="sort" type="number" value="${esc(p.sort)}"></label>
      <button class="btn solid">சேமி / Save</button></form>`;
    $('#back').onclick = () => viewPeople();
    $('#qf').onsubmit = (e) => {
      e.preventDefault();
      const f = e.target;
      if (!f.name_ta.value.trim() && !f.name_en.value.trim()) { toast('பெயர் தேவை / A name is required', true); return; }
      guard(f.querySelector('button.solid'), async () => {
        const row = { grp: f.grp.value, name_ta: f.name_ta.value.trim(), name_en: f.name_en.value.trim(),
          role_ta: f.role_ta.value.trim(), role_en: f.role_en.value.trim(), sort: parseInt(f.sort.value, 10) || 0 };
        wr(await (id ? sb.from('people').update(row).eq('id', id).select() : sb.from('people').insert(row).select()));
        toast('சேமிக்கப்பட்டது / Saved ✓');
        await viewPeople();
      });
    };
  }

  // ---------- settings + password ----------
  // [key, label, same value for both languages?, big text box?]
  const FIELDS = [
    ['name', 'சங்கத்தின் பெயர் / Association name'],
    ['affiliation', 'இணைப்பு / Affiliation'],
    ['regd', 'பதிவு எண் / Regd. no', true],
    ['contact_name', 'தொடர்பு நபர் / Contact person'],
    ['contact_phone', 'தொலைபேசி / Phone (shown publicly)', true],
    ['address', 'முகவரி / Address'],
    ['notice', 'அறிவிப்பு / Notice banner (top of website; leave empty to hide)'],
    ['disclaimer', 'விலை குறிப்பு / Rate disclaimer'],
    ['about', 'சங்கம் பற்றி / About the association', false, true]
  ];

  async function viewSettings() {
    const rows = rd(await sb.from('settings').select('*'));
    const m = {};
    rows.forEach((r) => { m[r.key] = r; });
    const box = (name, val, big) => (big ? `<textarea name="${name}">${esc(val)}</textarea>` : `<input name="${name}" value="${esc(val)}">`);
    $('#view').innerHTML = `<form class="card" id="sf"><h3>இணையதள தகவல் / Website details</h3>
      ${FIELDS.map(([k, label, same, big]) => {
        const r = m[k] || { ta: '', en: '' };
        return same ? `<label>${label}${box(k + '_ta', r.ta)}</label>`
          : `<label>${label} — தமிழ்${box(k + '_ta', r.ta, big)}</label><label>English${box(k + '_en', r.en, big)}</label>`;
      }).join('')}
      <button class="btn solid">சேமி / Save</button></form>
      <form class="card" id="pw"><h3>கடவுச்சொல் மாற்று / Change password</h3>
        <label>புதிய கடவுச்சொல் / New password (min 8)<input type="password" name="p1" minlength="8" autocomplete="new-password" required></label>
        <label>மீண்டும் / Repeat<input type="password" name="p2" minlength="8" autocomplete="new-password" required></label>
        <button class="btn solid">மாற்று / Change</button></form>`;
    $('#sf').onsubmit = (e) => {
      e.preventDefault();
      const f = e.target;
      guard(f.querySelector('button'), async () => {
        const out = FIELDS.map(([k, , same]) => ({ key: k, ta: f[k + '_ta'].value.trim(), en: same ? f[k + '_ta'].value.trim() : f[k + '_en'].value.trim() }));
        wr(await sb.from('settings').upsert(out, { onConflict: 'key' }).select());
        toast('சேமிக்கப்பட்டது / Saved ✓');
      });
    };
    $('#pw').onsubmit = (e) => {
      e.preventDefault();
      const f = e.target;
      if (f.p1.value !== f.p2.value) { toast('கடவுச்சொற்கள் பொருந்தவில்லை / Passwords do not match', true); return; }
      guard(f.querySelector('button'), async () => {
        const { error } = await sb.auth.updateUser({ password: f.p1.value });
        if (error) throw error;
        f.reset();
        toast('கடவுச்சொல் மாற்றப்பட்டது / Password changed ✓');
      });
    };
  }

  // ---------- start ----------
  (async () => {
    if (!ok) { app.innerHTML = '<p class="empty">Setup not finished: fill js/config.js (see SETUP.md)</p>'; return; }
    try {
      const { data } = await sb.auth.getSession();
      if (data.session) await enter(); else showLogin();
    } catch (e) { console.error(e); showLogin(); }
  })();
})();
