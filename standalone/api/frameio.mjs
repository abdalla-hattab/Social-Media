// شاشة تعديل الفيديو أونلاين (edit.html): هذا الجزء يكلّم Frame.io عشان مفتاحه ما يوصل المتصفح أبداً.
// - الربط: مدير الوكالة يضغط «اربط فريم آي أو» مرة وحدة، يوافق في أدوبي، ونحفظ مفتاح التجديد مشفّر.
// - الفيديو: الصفحة تطلب رابط مؤقت للملف (يخلص خلال ساعات) وتشغّله.
// - الرفع: سكربت الشاشة على جهاز المونتاج يرفع كل نسخة لمجلد العميل في Frame.io.
//
// الإعداد (مرة وحدة): في Vercel ← Project ← Settings ← Environment Variables أضف FRAMEIO_CLIENT_SECRET
// (من Adobe Developer Console ← مشروع «Project 1» ← OAuth Web App ← Retrieve client secret).
// كل طلب لازم يحمل Firebase ID token لحساب من agency_users، أو توقيع سكربت الرفع (X-Publish).

import crypto from 'node:crypto';

const CLIENT_ID = '1e189f5408084a78b58871feaeb7a86f';
const REDIRECT = 'https://social.masaratkobra.com/api/frameio';
const IMS = 'https://ims-na1.adobelogin.com/ims';
const FIO = 'https://api.frame.io/v4';
const FIREBASE_WEB_KEY = 'AIzaSyCBC6_DRCiMwoGPIM1uexpfvXQIaeF-DOc';
const DB_URL = 'https://socail-media-creation-default-rtdb.firebaseio.com';
const STORE = `${DB_URL}/video_edit_secure/frameio.json`;
const ACCESS = `${DB_URL}/video_edit_secure/frameio_access.json`;   // مفتاح الدخول المؤقت (ساعة) مشفّر، عشان ما نطلب أدوبي كل مرة
const mediaCache = new Map();
const SCOPES = 'openid,email,profile,offline_access,additional_info.roles';

const tokenCache = new Map();
let access = null;   // {token, until}

class HttpError extends Error {
    constructor(status, message, code) { super(message); this.status = status; this.code = code || null; }
}

const secret = () => {
    const s = process.env.FRAMEIO_CLIENT_SECRET;
    if (!s) throw new HttpError(503, 'Frame.io ما انربط لسه: FRAMEIO_CLIENT_SECRET ناقص في Vercel', 'not_configured');
    return s;
};
const keyFor = label => crypto.createHash('sha256').update(label + '|' + secret()).digest();

async function readJson(res) {
    const t = await res.text();
    try { return t ? JSON.parse(t) : {}; } catch (e) { return { message: t }; }
}

function seal(obj) {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', keyFor('frameio-store'), iv);
    const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
    return { iv: iv.toString('base64'), data: data.toString('base64'), tag: c.getAuthTag().toString('base64') };
}
function unseal(box) {
    const d = crypto.createDecipheriv('aes-256-gcm', keyFor('frameio-store'), Buffer.from(box.iv, 'base64'));
    d.setAuthTag(Buffer.from(box.tag, 'base64'));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8'));
}

async function verifyAgency(idToken) {
    if (!idToken || idToken.length > 4096) throw new HttpError(401, 'سجّل دخول أول', 'auth');
    const cached = tokenCache.get(idToken);
    if (cached && cached.until > Date.now()) return cached.uid;
    const lookup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_WEB_KEY}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken })
    });
    const user = lookup.ok ? ((await readJson(lookup)).users || [])[0] : null;
    if (!user || !user.localId) throw new HttpError(401, 'سجّل دخول مرة ثانية', 'auth');
    const ok = await fetch(`${DB_URL}/agency_users/${encodeURIComponent(user.localId)}.json?auth=${encodeURIComponent(idToken)}`);
    if (!ok.ok || (await readJson(ok)) !== true) throw new HttpError(403, 'هذا الحساب مو من فريق الوكالة', 'forbidden');
    if (tokenCache.size > 500) tokenCache.clear();
    tokenCache.set(idToken, { uid: user.localId, until: Date.now() + 5 * 60 * 1000 });
    return user.localId;
}

// سكربت الرفع على جهاز المونتاج: توقيع بالمفتاح المشتق من نفس السر (ما يحتاج كلمة سر أحد)
function verifyPublish(header, raw) {
    const [ts, sig] = String(header || '').split('.');
    if (!ts || !sig || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
    const want = crypto.createHmac('sha256', keyFor('frameio-publish')).update(ts + '.' + raw).digest('hex');
    return sig.length === want.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want));
}

function signState(payload) {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto.createHmac('sha256', keyFor('frameio-state')).update(body).digest('base64url');
    return body + '.' + sig;
}
function readState(s) {
    const [body, sig] = String(s || '').split('.');
    if (!body || !sig) return null;
    const want = crypto.createHmac('sha256', keyFor('frameio-state')).update(body).digest('base64url');
    if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return Date.now() - p.t < 15 * 60 * 1000 ? p : null;
}

async function ims(params) {
    const res = await fetch(`${IMS}/token/v3`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: secret(), ...params })
    });
    const d = await readJson(res);
    if (!res.ok || !d.access_token) throw new HttpError(502, 'أدوبي رفض: ' + (d.error_description || d.error || res.status), 'ims');
    return d;
}

async function loadStore() {
    const res = await fetch(STORE);
    const box = res.ok ? await readJson(res) : null;
    if (!box || !box.data) return null;
    try { return { ...unseal(box), email: box.email, account_id: box.account_id }; } catch (e) { return null; }
}
async function saveStore(st) {
    const box = { ...seal({ refresh_token: st.refresh_token }), email: st.email || '', account_id: st.account_id || '', updated: Date.now() };
    const res = await fetch(STORE, { method: 'PUT', body: JSON.stringify(box) });
    if (!res.ok) throw new HttpError(502, 'ما قدرت أحفظ ربط فريم آي أو', 'store');
}

async function token() {
    if (access && access.until > Date.now() + 60000) return access;
    const [st, saved] = await Promise.all([loadStore(), fetch(ACCESS).then(r => r.ok ? r.json() : null).catch(() => null)]);
    if (saved && saved.data && saved.until > Date.now() + 120000) {
        try { const a = unseal(saved); access = { token: a.token, until: saved.until, account_id: st && st.account_id, email: st && st.email }; return access; } catch (e) {}
    }
    if (!st || !st.refresh_token) throw new HttpError(409, 'فريم آي أو مو مربوط. اضغط «اربط فريم آي أو»', 'not_connected');
    const d = await ims({ grant_type: 'refresh_token', refresh_token: st.refresh_token });
    if (d.refresh_token && d.refresh_token !== st.refresh_token) await saveStore({ ...st, refresh_token: d.refresh_token });
    access = { token: d.access_token, until: Date.now() + (Number(d.expires_in) || 3600) * 1000, account_id: st.account_id, email: st.email };
    fetch(ACCESS, { method: 'PUT', body: JSON.stringify({ ...seal({ token: access.token }), until: access.until }) }).catch(() => {});
    return access;
}

async function fio(method, path, body) {
    const t = await token();
    const res = await fetch(FIO + path, {
        method,
        headers: { Authorization: `Bearer ${t.token}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const d = await readJson(res);
    if (!res.ok) throw new HttpError(res.status >= 500 ? 502 : 400, 'Frame.io: ' + JSON.stringify(d.errors || d.message || d).slice(0, 300), 'frameio');
    return d;
}

const ID = /^[A-Za-z0-9-]{8,64}$/;
const need = (v, label) => { if (typeof v !== 'string' || !ID.test(v)) throw new HttpError(400, 'Bad ' + label, 'input'); return v; };
async function accountId() { const t = await token(); if (t.account_id) return t.account_id; const a = await fio('GET', '/accounts'); return (a.data || [])[0].id; }

const actions = {
    async status() {
        const st = await loadStore();
        return { connected: !!(st && st.refresh_token), email: st ? st.email : '', configured: !!process.env.FRAMEIO_CLIENT_SECRET };
    },
    async connect_url(_, uid) {
        const q = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: REDIRECT, scope: SCOPES, response_type: 'code', state: signState({ t: Date.now(), u: uid }) });
        return { url: `${IMS}/authorize/v2?${q}` };
    },
    // رابط مؤقت يشتغل في <video>: الأصل inline، وإذا ما كان جاهز النسخة الخفيفة
    async media(b) {
        const hit = mediaCache.get(b.fileId);
        if (hit && hit.until > Date.now()) return hit.v;
        const acc = await accountId();
        const d = await fio('GET', `/accounts/${acc}/files/${need(b.fileId, 'file')}?include=media_links.original,media_links.efficient,media_links.high_quality`);
        const m = (d.data && d.data.media_links) || {};
        const url = (m.original && (m.original.inline_url || m.original.download_url)) || (m.high_quality && m.high_quality.download_url) || (m.efficient && m.efficient.download_url);
        if (!url) throw new HttpError(409, 'الفيديو لسه يتجهّز في فريم آي أو', 'not_ready');
        const v = { url, status: d.data && d.data.status };
        if (mediaCache.size > 300) mediaCache.clear();
        mediaCache.set(b.fileId, { v, until: Date.now() + 2 * 3600 * 1000 });
        return v;
    },
    // قراءة بس، لأي مسار تحت الحساب (للقوائم والفحص)
    async get(b) {
        if (typeof b.path !== 'string' || !/^\/(me|accounts)(\/[A-Za-z0-9_\-]+)*(\?[A-Za-z0-9_.,=&\-]*)?$/.test(b.path)) throw new HttpError(400, 'Bad path', 'input');
        return fio('GET', b.path);
    },
    // سكربت الرفع: يجهّز ملف جديد في مجلد ويرجّع روابط رفع القطع
    async upload_start(b) {
        const acc = await accountId();
        const size = Number(b.size);
        if (!b.name || typeof b.name !== 'string' || b.name.length > 200 || !(size > 0)) throw new HttpError(400, 'Bad file', 'input');
        const d = await fio('POST', `/accounts/${acc}/folders/${need(b.folderId, 'folder')}/files/local_upload`, { data: { name: b.name, file_size: size } });
        return d.data || d;
    },
    async account() { return { account_id: await accountId(), email: (await token()).email }; },
    // مشروع عميل جديد بنفس المجلدات الأربعة اللي عند باقي العملاء
    async create_project(b) {
        const acc = await accountId();
        if (!b.name || typeof b.name !== 'string' || b.name.length > 80) throw new HttpError(400, 'Bad name', 'input');
        const d = await fio('POST', `/accounts/${acc}/workspaces/${need(b.workspaceId, 'workspace')}/projects`, { data: { name: b.name } });
        return d.data || d;
    },
    async create_folder(b) {
        const acc = await accountId();
        if (!b.name || typeof b.name !== 'string' || b.name.length > 80) throw new HttpError(400, 'Bad name', 'input');
        const d = await fio('POST', `/accounts/${acc}/folders/${need(b.parentId, 'folder')}/folders`, { data: { name: b.name } });
        return d.data || d;
    },
    // ترتيب: ينقل ملف لمجلد ثاني (ما يمسح شي)
    async move_file(b) {
        const acc = await accountId();
        const d = await fio('PATCH', `/accounts/${acc}/files/${need(b.fileId, 'file')}/move`, { data: { parent_id: need(b.parentId, 'folder') } });
        return d.data || d;
    },
    // فريم آي أو يسحب الملف بنفسه من رابط درايف مباشر (ما ينزل شي على جهازنا)
    async remote_upload(b) {
        const acc = await accountId();
        if (!b.name || typeof b.name !== 'string' || b.name.length > 200) throw new HttpError(400, 'Bad name', 'input');
        if (typeof b.url !== 'string' || !/^https:\/\/drive\.usercontent\.google\.com\/download\?id=[A-Za-z0-9_-]+&export=download&confirm=t$/.test(b.url)) throw new HttpError(400, 'Bad url', 'input');
        const d = await fio('POST', `/accounts/${acc}/folders/${need(b.folderId, 'folder')}/files/remote_upload`, { data: { name: b.name, source_url: b.url } });
        return d.data || d;
    }
};
const PUBLISH_OK = new Set(['upload_start', 'get', 'media', 'account', 'status', 'create_project', 'create_folder', 'move_file', 'remote_upload']);

async function callback(req, res) {
    const q = req.query || {};
    const html = (title, msg, ok) => {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.status(ok ? 200 : 400).send(`<!doctype html><html dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font-family:-apple-system,sans-serif;background:#fff;color:#000;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center;font-size:24px;line-height:1.7"><b style="font-size:34px">${title}</b><br>${msg}<br><a href="/edit.html" style="font-size:20px">ارجع لشاشة التعديل</a></div>`);
    };
    if (q.error) return html('ما انربط', 'أدوبي رجّع: ' + String(q.error_description || q.error).replace(/[<>&"]/g, ''), false);
    if (!readState(q.state)) return html('ما انربط', 'الرابط قديم، ارجع للشاشة واضغط «اربط فريم آي أو» مرة ثانية.', false);
    const d = await ims({ grant_type: 'authorization_code', code: String(q.code || '') });
    if (!d.refresh_token) return html('ما انربط', 'أدوبي ما رجّع مفتاح تجديد.', false);
    access = { token: d.access_token, until: Date.now() + (Number(d.expires_in) || 3600) * 1000 };
    let email = '', account = '';
    try { const me = await fio('GET', '/me'); email = (me.data && me.data.email) || ''; } catch (e) {}
    try { const a = await fio('GET', '/accounts'); account = ((a.data || [])[0] || {}).id || ''; } catch (e) {}
    await saveStore({ refresh_token: d.refresh_token, email, account_id: account });
    access = { ...access, account_id: account, email };
    return html('انربط فريم آي أو ✅', email ? `الحساب: ${email}` : '', true);
}

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    try {
        if (req.method === 'GET' && req.query && (req.query.code || req.query.error)) return await callback(req, res);
        if (req.method !== 'POST') throw new HttpError(405, 'Use POST', 'method');
        const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
        const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
        const action = actions[body.action];
        if (!action) throw new HttpError(400, 'Unknown action', 'input');
        let uid = 'publish';
        if (req.headers['x-publish']) {
            if (!PUBLISH_OK.has(body.action) || !verifyPublish(req.headers['x-publish'], raw)) throw new HttpError(401, 'توقيع غلط', 'auth');
        } else {
            const header = req.headers.authorization || req.headers.Authorization || '';
            uid = await verifyAgency(header.replace(/^Bearer\s+/i, ''));
        }
        res.status(200).json(await action(body, uid));
    } catch (e) {
        const status = e instanceof HttpError ? e.status : 500;
        res.status(status).json({ error: e instanceof HttpError ? e.message : 'Server error: ' + String(e.message || e).slice(0, 200), code: e.code || 'server' });
    }
}
