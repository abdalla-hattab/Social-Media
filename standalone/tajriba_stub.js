// صفحة تجربة (tajriba.html): نفس كود البرنامج بنسخة بيانات مقفولة، وما تكتب ولا تقرأ من قاعدة البيانات.
// البيانات مشفرة في tajriba.dat، والمفتاح في الرابط نفسه بعد #، فما تنقرأ بدون الرابط.
(function () {
    window.SM_FOLLOW_OWNER = true;
    const realFetch = window.fetch.bind(window);
    // أي زر يحاول يتصل برا (نشر، تريلو، قاعدة البيانات) يوقف هنا
    window.fetch = () => Promise.reject(new Error('صفحة تجربة'));
    window.open = () => null;

    const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const ready = (async () => {
        const raw = unb64(location.hash.slice(1));
        const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
        const buf = new Uint8Array(await (await realFetch('tajriba.dat', { cache: 'no-store' })).arrayBuffer());
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
        return JSON.parse(new TextDecoder().decode(plain));
    })();
    ready.catch(() => {
        document.body.innerHTML = '<p dir="rtl" style="font:700 20px/1.8 system-ui;padding:40px;text-align:center">الرابط ناقص. افتحه كامل زي ما وصلك.</p>';
    });

    const snap = v => ({ val: () => v, exists: () => v != null, forEach: () => false, key: null });
    const never = new Promise(() => {});
    const valueAt = path => ready.then(d => path === 'ai_social_lists' ? JSON.parse(JSON.stringify(d.boards)) : /^agency_users\//.test(path) ? true : null, () => never);
    const makeRef = path => {
        const r = {
            on: (ev, cb) => { valueAt(path).then(v => cb(snap(v))); return cb; },
            once: (ev, cb) => valueAt(path).then(v => { const s = snap(v); if (cb) cb(s); return s; }),
            off: () => {}, set: () => Promise.resolve(), update: () => Promise.resolve(), remove: () => Promise.resolve(),
            transaction: () => Promise.reject(new Error('صفحة تجربة')),
            child: p => makeRef(path + '/' + p), key: path
        };
        r.push = () => Object.assign(Promise.resolve(), makeRef(path + '/x'));
        ['orderByChild', 'orderByKey', 'equalTo', 'limitToLast', 'limitToFirst', 'startAt', 'endAt'].forEach(k => { r[k] = () => r; });
        return r;
    };
    const user = { uid: 'tajriba', email: 'tajriba@example.com', isAnonymous: false, getIdToken: () => Promise.reject(new Error('صفحة تجربة')) };
    const auth = {
        currentUser: user,
        onAuthStateChanged: cb => { ready.then(() => cb(user), () => {}); return () => {}; },
        signOut: () => never, signInWithEmailAndPassword: () => never, signInAnonymously: () => never
    };
    const database = () => ({ ref: p => makeRef(p || '') });
    database.ServerValue = { TIMESTAMP: 0 };
    window.firebase = { apps: [1], initializeApp: () => ({}), database, auth: () => auth };
})();
