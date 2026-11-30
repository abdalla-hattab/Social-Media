// شاشة تعديل الفيديو أونلاين: نفس صفحة timeline_review.py، بس البيانات من قاعدة موقع السوشيال
// والفيديو من Frame.io. تنبني لـ edit.html بأمر: python3 scripts/video/timeline_review.py build-online
// الدخول بنفس حسابات موقع السوشيال (agency_users). كل ملاحظة تنحفظ معها إيميل اللي كتبها.
(function () {
  const cfg = {
    apiKey: "AIzaSyCBC6_DRCiMwoGPIM1uexpfvXQIaeF-DOc",
    authDomain: "socail-media-creation.firebaseapp.com",
    databaseURL: "https://socail-media-creation-default-rtdb.firebaseio.com",
    projectId: "socail-media-creation",
    storageBucket: "socail-media-creation.firebasestorage.app",
    messagingSenderId: "46695151429",
    appId: "1:46695151429:web:5a0b35f86cd68b27eef02c"
  };
  if (!firebase.apps.length) firebase.initializeApp(cfg);
  const db = firebase.database(), auth = firebase.auth();
  const ROOT = 'video_edit';
  const TRACK_AR = { shot: 'لقطة', text: 'كتابة', audio: 'صوت', fx: 'مؤثر', moment: 'لحظة' };
  const THUMBS = {}, MEDIA = {}, FIO = {};
  let USER = null, FIOSTATUS = null;
  const q = new URLSearchParams(location.search);
  // نسخة محفوظة في المتصفح: الشاشة تطلع على طول من آخر مرة، والجديد يوصل بعدها بثواني
  const CACHE = {
    get(k) { try { return JSON.parse(localStorage.getItem('tle_' + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('tle_' + k, JSON.stringify(v)); } catch (e) { try { localStorage.removeItem('tle_' + k); } catch (x) {} } }
  };
  const FRESH = {};
  async function rget(path) {
    const t = USER ? await USER.getIdToken() : '';
    const r = await fetch(`${cfg.databaseURL}/${path}.json${t ? '?auth=' + encodeURIComponent(t) : ''}`, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  // شكل مبدئي على طول بدل الشاشة السودا
  const app0 = document.getElementById('app');
  if (app0 && !app0.innerHTML.trim()) app0.innerHTML = '<header><h1>شاشة تعديل الفيديوهات</h1></header><div class="home"><p class="empty">لحظة…</p></div>';

  const now = () => {
    const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Riyadh' }));
    const z = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
  };
  const uid8 = () => Math.random().toString(16).slice(2, 10);
  const key = name => name.replace(/[.#$\[\]\/]/g, '_');
  const arr = v => Array.isArray(v) ? v.filter(Boolean) : v ? Object.values(v).filter(Boolean) : [];

  function describe(n) {
    const f2 = x => (+x || 0).toFixed(2);
    let where;
    if (n.track === 'moment') where = `عند ${f2(n.at)} ث (فريم ${n.frame ?? ''}، لقطة ${n.index ?? ''} «${n.label || ''}»)`;
    else if (n.track === 'audio') where = `الصوت عند ${f2(n.at)} ث`;
    else where = `${TRACK_AR[n.track] || n.track || ''} ${n.index ?? ''} «${n.label || ''}» (${f2(n.start)}–${f2(n.end)})`;
    const v = n.value; let s;
    switch (n.action) {
      case 'replace': s = `بدّلها باللقطة ${v}`; break;
      case 'length': s = `${+v > 0 ? 'طوّلها' : 'قصّرها'} ${Math.abs(+v)} ث`; break;
      case 'move': s = `${+v > 0 ? 'أخّرها' : 'قدّمها'} ${Math.abs(+v)} ث`; break;
      case 'text': s = `غيّر الكلام لـ «${v}»`; break;
      case 'volume': s = ({ up: 'علّي الصوت', down: 'وطّي الصوت', song: 'غيّر الأغنية' })[v] || String(v); break;
      case 'remove': s = 'شيله'; break;
      default: s = 'ملاحظة';
    }
    if (n.note) s += n.action !== 'note' ? ` — ${n.note}` : `: ${n.note}`;
    if (n.did) s += ` ← سوّينا: ${n.did}`;
    const rv = n.review || {};
    const tail = rv.verdict === 'ok' ? ' · وافق عليها ✅' : rv.verdict === 'again' ? ' · قال لسه ✏️' : '';
    const by = n.by ? ` · ${n.by.split('@')[0]}` : '';
    return `${where}: ${s} (النسخة ${n.version})${tail}${by}`;
  }

  // ---------- الدخول ----------
  function gate(msg) {
    let g = document.getElementById('gate');
    if (!g) {
      g = document.createElement('div'); g.id = 'gate';
      g.style.cssText = 'position:fixed;inset:0;z-index:99;background:#0d0f14;display:flex;align-items:center;justify-content:center;direction:rtl;font-family:inherit';
      g.innerHTML = `<form style="background:#171a21;border:1px solid #2a2f3a;border-radius:16px;padding:28px;width:340px;display:flex;flex-direction:column;gap:12px;color:#e8eaf0">
        <b style="font-size:20px">شاشة تعديل الفيديوهات</b><span style="color:#9aa3b2;font-size:14px">ادخل بنفس حساب موقع السوشيال</span>
        <input id="gm" type="email" placeholder="الإيميل" autocomplete="username" style="padding:10px;border-radius:10px;border:1px solid #2a2f3a;background:#0d0f14;color:#fff;font-size:15px">
        <input id="gp" type="password" placeholder="كلمة السر" autocomplete="current-password" style="padding:10px;border-radius:10px;border:1px solid #2a2f3a;background:#0d0f14;color:#fff;font-size:15px">
        <button style="padding:11px;border:none;border-radius:10px;background:#7c6cff;color:#fff;font-weight:700;font-size:15px;cursor:pointer">دخول</button>
        <span id="ge" style="color:#ff6b7a;font-size:13px"></span></form>`;
      document.body.appendChild(g);
      g.querySelector('form').onsubmit = e => {
        e.preventDefault();
        auth.signInWithEmailAndPassword(g.querySelector('#gm').value.trim(), g.querySelector('#gp').value)
          .catch(() => { g.querySelector('#ge').textContent = 'الإيميل أو كلمة السر غلط'; });
      };
    }
    g.querySelector('#ge').textContent = msg || '';
    g.style.display = 'flex';
  }
  const ready = new Promise(resolve => {
    auth.onAuthStateChanged(async u => {
      if (!u) { USER = null; gate(); return; }
      USER = u;
      const check = async () => { try { return (await rget('agency_users/' + u.uid)) === true; } catch (e) { return false; } };
      const deny = () => { CACHE.set('agency', null); gate('هذا الحساب مو من فريق الوكالة'); auth.signOut(); };
      if (CACHE.get('agency') === u.uid) { check().then(ok => { if (!ok) deny(); }); }
      else { if (!(await check())) { deny(); return; } CACHE.set('agency', u.uid); }
      const g = document.getElementById('gate'); if (g) g.style.display = 'none';
      resolve(u);
    });
  });

  async function fio(action, body) {
    await ready;
    const t = await USER.getIdToken();
    const r = await fetch('/api/frameio', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify(Object.assign({ action }, body || {})) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(d.error || ('HTTP ' + r.status)); e.code = d.code; throw e; }
    return d;
  }

  function connectButton(text) {
    let b = document.getElementById('fioc');
    if (!b) {
      b = document.createElement('button'); b.id = 'fioc';
      b.style.cssText = 'position:fixed;bottom:22px;right:22px;z-index:20;background:#ffb547;color:#1b1300;border:none;border-radius:999px;padding:12px 20px;font-weight:700;font-size:15px;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.5)';
      b.onclick = async () => { try { const r = await fio('connect_url'); location.href = r.url; } catch (e) { alert(e.message); } };
      document.body.appendChild(b);
    }
    b.textContent = text || '🔗 اربط فريم آي أو عشان تشتغل الفيديوهات';
  }

  async function videoUrl(id, ver) {
    const k = id + '|' + ver;
    if (MEDIA[k] && MEDIA[k].until > Date.now()) return MEDIA[k].url;
    const fileId = (FIO[id] || {})[ver];
    if (!fileId) throw Object.assign(new Error('النسخة ' + ver + ' لسه ما انرفعت لفريم آي أو'), { code: 'no_file' });
    const saved = CACHE.get('m_' + fileId);
    if (saved && saved.until > Date.now()) { MEDIA[k] = saved; return saved.url; }
    if (!MEDIA[k + '_p']) MEDIA[k + '_p'] = fio('media', { fileId }).finally(() => { delete MEDIA[k + '_p']; });
    const r = await MEDIA[k + '_p'];
    MEDIA[k] = { url: r.url, until: Date.now() + 2 * 3600 * 1000 };
    CACHE.set('m_' + fileId, MEDIA[k]);
    return r.url;
  }

  function fillThumbs(id) {
    if (typeof CUR === 'undefined' || !CUR || q.get('v') !== id) return;
    const th = (THUMBS[id] || {})['v' + VER] || {};
    document.querySelectorAll('#r-shot .pc.shot').forEach(el => { const s = CUR.shots[+el.dataset.k]; const u = s && th['shot' + s.i + '_jpg']; if (u) el.style.backgroundImage = `url('${u}')`; });
    const w = document.querySelector('#r-audio img.wave'); if (w && th.wave_png && !w.getAttribute('src')) w.src = th.wave_png;
  }
  function loadThumbs(id) {
    if (!THUMBS[id]) THUMBS[id] = CACHE.get('t_' + id) || {};
    rget(`${ROOT}/thumbs/${id}`).then(th => { THUMBS[id] = th || {}; CACHE.set('t_' + id, THUMBS[id]); fillThumbs(id); }).catch(() => {});
  }
  function shape(snap) {
    const id = snap.timeline.id;
    FIO[id] = snap.frameio || {};
    const notes = snap.notes || {};
    const ns = arr(notes.notes), ch = arr(notes.changes);
    ns.forEach(n => { n.desc = describe(n); });
    const tl = snap.timeline; tl.versions = arr(tl.versions);
    const hist = {}; Object.entries(snap.history || {}).forEach(([v, h]) => { if (!h) return; h.shots = arr(h.shots); h.cards = arr(h.cards); h.fx = arr(h.fx); hist[v] = h; });
    ['shots', 'cards', 'fx'].forEach(k => { tl[k] = arr(tl[k]); });
    if (tl.audio) tl.audio.cuts = arr(tl.audio.cuts);
    return { timeline: tl, notes: { notes: ns, changes: ch, submitted: notes.submitted || null }, alts: [], history: hist, progress: snap.progress || null };
  }
  async function bundle(id) {
    const snap = await rget(`${ROOT}/videos/${id}`);
    if (!snap || !snap.timeline) throw new Error('HTTP 404');
    CACHE.set('v_' + id, snap);
    return shape(JSON.parse(JSON.stringify(snap)));
  }

  function setProgress(p, pct, step, start) {
    const t = Date.now() / 1000;
    if (start || !p) p = { started: t, log: [], done: null };
    p.pct = pct; p.step = step; p.updated = t; p.log = arr(p.log); p.log.push({ at: now(), pct, step });
    return p;
  }

  async function op(id, kind, body) {
    const ref = db.ref(`${ROOT}/videos/${id}/notes`);
    let msg = 'انحفظت';
    const by = (USER && USER.email) || '';
    await ref.transaction(cur => {
      msg = 'انحفظت';
      // فايربيس ينادي هذي أول مرة بقيمة فاضية قبل ما توصل البيانات الحقيقية؛ لو رجّعنا «لا شي»
      // يلغي العملية كلها (هذا اللي كان يخلي «أرسل» يقول ما فيه ملاحظات). نرجّع فاضي فيعيدها بالبيانات الصح.
      if (cur === null && kind !== 'note') return null;
      cur = cur || {};
      const ns = arr(cur.notes), ch = arr(cur.changes);
      if (kind === 'note') {
        const keep = {}; ['version', 'track', 'index', 'label', 'start', 'end', 'at', 'frame', 'action', 'value', 'note'].forEach(k => { if (body[k] !== undefined && body[k] !== null) keep[k] = body[k]; });
        Object.assign(keep, { id: uid8(), created: now(), by });
        ns.push(keep); msg = 'انحفظت';
      } else if (kind === 'review') {
        const n = ns.concat(ch).find(x => x.id === body.id);
        if (!n) return;
        n.review = { verdict: body.verdict, note: body.note || '', at: now(), by };
        const g = body.again;
        if (body.verdict === 'again' && g) {
          const nw = {}; ['version', 'track', 'index', 'label', 'start', 'end', 'at', 'frame'].forEach(k => { if (g[k] !== undefined && g[k] !== null) nw[k] = g[k]; });
          const was = n.note || n.what || n.action;
          Object.assign(nw, { action: 'note', prev: n.id, id: uid8(), created: now(), by, note: 'لسه مو تمام' + (body.note ? ': ' + body.note : '') + ` (كانت: ${was})` });
          ns.push(nw);
        }
        msg = 'انحفظ رأيك';
      } else if (kind === 'delete') {
        cur.notes = ns.filter(n => n.id !== body.id || n.applied); msg = 'انحذفت'; return cur;
      } else if (kind === 'submit') {
        const open = ns.filter(n => !n.applied);
        if (!open.length) { msg = 'ما فيه ملاحظات مفتوحة'; return; }
        cur.submitted = now(); cur.submitted_by = by;
        msg = `وصلت ${open.length} ملاحظة. الشريط فوق يوريك وين وصل التعديل.`;
      }
      cur.notes = ns; cur.changes = ch;
      return cur;
    });
    const after = (await ref.once('value')).val() || {};
    const open = arr(after.notes).filter(n => !n.applied).length;
    await db.ref(`${ROOT}/index/${id}/open`).set(open);
    if (kind === 'submit' && after.submitted) {
      const pr = (await db.ref(`${ROOT}/videos/${id}/progress`).once('value')).val();
      await db.ref(`${ROOT}/videos/${id}/progress`).set(setProgress(pr, 5, `وصلت ${open} ملاحظة، تنتظر محادثة الفيديوهات تبدأ`, true));
    }
    return { msg };
  }

  window.TLR_BACKEND = {
    vid: () => q.get('v') || '',
    link: id => '/edit.html?v=' + encodeURIComponent(id),
    home: () => '/edit.html',
    media(path) {
      const parts = path.split('/').map(decodeURIComponent);
      const id = parts[0];
      if (parts[1] && parts[1].startsWith('video_v')) {
        const ver = parts[1].replace('video_v', '').replace('.mp4', '');
        const m = MEDIA[id + '|' + ver];
        return m && m.until > Date.now() ? m.url : '';
      }
      if (parts[1] === 'thumbs') { const t = (THUMBS[id] || {})[parts[2]] || {}; return t[key(parts[3])] || ''; }
      return '';
    },
    afterDraw() {
      fillThumbs(q.get('v'));
      const v = document.getElementById('v'); if (!v || v.getAttribute('src')) return;
      const id = q.get('v');
      videoUrl(id, String(VER)).then(u => { const el = document.getElementById('v'); if (el && !el.getAttribute('src')) el.src = u; })
        .catch(e => { if (e.code === 'not_connected' || e.code === 'not_configured') connectButton(); else if (typeof toast === 'function') toast(e.message, 1); });
    },
    async api(p, b) {
      let m;
      const vm = /^\/api\/([^/]+)$/.exec(p);
      const early = p === '/api/list' ? CACHE.get('index') : (vm && !FRESH[decodeURIComponent(vm[1])] ? CACHE.get('v_' + decodeURIComponent(vm[1])) : null);
      if (!early) await ready;
      if (p === '/api/list') {
        const sort = ix => Object.values(ix || {}).sort((a, c) => String(c.updated || '').localeCompare(String(a.updated || '')));
        const live = ready.then(() => rget(`${ROOT}/index`)).then(ix => { const old = JSON.stringify(CACHE.get('index')); CACHE.set('index', ix); if (old && old !== JSON.stringify(ix) && typeof home === 'function' && !q.get('v')) home(); return ix; });
        const c = CACHE.get('index');
        return sort(c || await live);
      }
      if ((m = /^\/api\/([^/]+)\/progress$/.exec(p))) {
        const id = decodeURIComponent(m[1]);
        const [pr, ver] = await Promise.all([rget(`${ROOT}/videos/${id}/progress`), rget(`${ROOT}/videos/${id}/timeline/version`)]);
        return { progress: pr, version: ver, now: Date.now() / 1000 };
      }
      if ((m = /^\/api\/([^/]+)\/(note|delete|submit|review)$/.exec(p))) return op(decodeURIComponent(m[1]), m[2], b || {});
      if ((m = /^\/api\/([^/]+)$/.exec(p))) {
        const id = decodeURIComponent(m[1]);
        if (!THUMBS[id]) THUMBS[id] = CACHE.get('t_' + id) || {};
        ready.then(() => loadThumbs(id));
        const cached = CACHE.get('v_' + id);
        if (cached && !FRESH[id]) {   // نرسم من آخر نسخة على طول، ونجيب الجديد ونحدّث لو تغيّر شي
          FRESH[id] = true;
          const d0 = shape(cached);
          videoUrl(id, String(d0.timeline.version)).catch(() => {});
          ready.then(() => bundle(id)).then(() => { if (JSON.stringify(CACHE.get('v_' + id)) !== JSON.stringify(cached) && typeof load === 'function') { FRESH[id] = 'use-cache'; load(true); } }).catch(() => {});
          return d0;
        }
        if (FRESH[id] === 'use-cache') { FRESH[id] = true; return shape(CACHE.get('v_' + id)); }
        const d = await bundle(id);
        FRESH[id] = true;
        videoUrl(id, String(d.timeline.version)).catch(e => { if (e.code === 'not_connected' || e.code === 'not_configured') connectButton(e.code === 'not_configured' ? '⚠️ فريم آي أو ناقصه خطوة في Vercel' : null); });
        return d;
      }
      throw new Error('HTTP 404');
    }
  };
})();
