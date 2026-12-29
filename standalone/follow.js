// الشاشة الأساس (المشرف 2026-12-28): كل عميل بنسبتين بس، كم خلص وكم انشر. الضغط على العميل ينزّل لوحته تحته:
// المطلوب وخلص وانشر، الزائد يمين والناقص يسار والرقم في النص. واللي مو موجود فيها بس ورا «تفاصيل أكثر».
(function () {
    const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    let client = null, manage = false, open = null, fresh = false, leaving = null, last = null, bump = '', photos = null;
    // photos = العميل اللي انفتح له صف الصور وهو ما عليه صور
    let pick = null; // المنصة المضغوطة من مربعات التقييم
    let stay = null, leaveStay = null; // بعد أول زائد أو ناقص تبقى اللوحة على شهرها لين تنقفل، ولو اكتمل
    const statsOf = b => String(b.id) === open && stay !== null ? window.getClientMonthStats(b, stay) : window.getClientMonthStats(b);

    function noTarget(b, st) {
        const c = b.monthlyContract || {}, here = st.year * 12 + st.month;
        const need = k => (+c[k].videos || 0) + (+c[k].images || 0);
        const next = Object.keys(c).filter(k => need(k) > 0).map(k => k.split('-').map(Number))
            .filter(([y, m]) => y * 12 + m > here).sort((x, y) => x[0] * 12 + x[1] - y[0] * 12 - y[1])[0];
        return next ? `يبدأ في ${MONTHS[next[1]]}` : Object.keys(c).length ? 'ما عليه عدد بالشهر' : 'كم المطلوب له بالشهر؟';
    }
    const cell = (pct, health, label) => `<span class="sm-fw-pct is-${health}" aria-label="${label} ${pct}%"><i><u style="width:${Math.min(100, pct)}%"></u></i><b>${pct}%</b></span>`;

    // عد واحد فوق للكل: كم يوم باقي من الشهر
    const left = n => n === 1 ? 'باقي يوم' : n === 2 ? 'باقي يومين' : `باقي ${n} ${n <= 10 ? 'أيام' : 'يوم'}`;

    function homeHtml(list) {
        const rows = list.map(b => ({ b, st: statsOf(b) }));
        // ترتيب المشرف أول (followOrder، من السحب). اللي ما ترتب: الأقل نشر أول، واللي ما له عدد آخر شي
        const key = r => [r.b.followOrder || Infinity, r.st.pct === null ? 1 : 0, r.st.postPct || 0, r.st.pct || 0];
        rows.sort((x, y) => { const p = key(x), q = key(y), i = p.findIndex((v, n) => v !== q[n]); return i < 0 ? 0 : p[i] < q[i] ? -1 : 1; });
        // اللي ما خلص شهره يبقى عليه لين يخلصه (المشرف 2026-12-28)
        const note = st => {
            const gap = st.year * 12 + st.month - now.getFullYear() * 12 - here, name = MONTHS[st.month];
            return gap > 0 ? `<small>محسوب لشهر ${name}</small>` : gap === 0 ? '' : st.pct >= 100 && st.postPct >= 100 ? `<small>خلص ${name} ✓</small>` : `<small class="is-old">لسه ${name}</small>`;
        };
        const now = new Date(), here = now.getMonth(), days = new Date(now.getFullYear(), here + 1, 0).getDate() - now.getDate() + 1;
        return `<div class="sm-fw-table">
            <div class="sm-fw-month"><b>${MONTHS[here]}</b>: ${left(days)}</div>
            <div class="sm-fw-line sm-fw-headrow" aria-hidden="true"><span></span><span>خلص</span><span>تم النشر</span></div>
            ${rows.map(({ b, st }) => `<button type="button" class="sm-fw-line${String(b.id) === open ? ' is-open' : ''}" data-fw-client="${esc(b.id)}" aria-expanded="${String(b.id) === open}"><span class="sm-fw-who"><span class="sm-fw-name">${esc(b.title)}</span>${note(st)}</span>${st.pct === null
                ? `<span class="sm-fw-unset">${noTarget(b, st)}</span>`
                : cell(st.pct, st.health, 'خلص') + cell(st.postPct || 0, st.postHealth, 'تم النشر')}</button>${String(b.id) === open || String(b.id) === leaving ? panelHtml(b, String(b.id) === leaving && leaveStay !== null ? window.getClientMonthStats(b, leaveStay) : st) : ''}`).join('')}
        </div>
        <div class="sm-fw-key"><span class="is-good">ماشي</span><span class="is-warn">متأخر شوي</span><span class="is-risk">متأخر</span></div>`;
    }

    // حلقة مقسومة على المطلوب: كل فيديو قطعة، واللي خلص منوّر
    function ring(need, lit) {
        const one = (from, len, cls, i) => `<circle class="${cls}" cx="50" cy="50" r="44" pathLength="360" stroke-dasharray="${len} ${360 - len}" stroke-dashoffset="${-from}" style="--i:${i}"/>`;
        let s = '';
        if (need > 0 && need <= 24) {
            const step = 360 / need, gap = need > 1 ? Math.min(16, step * .42) : 0;
            for (let i = 0; i < need; i++) s += one(i * step + gap / 2, step - gap, i < lit ? 'is-lit' : '', i);
        } else s = one(0, 360, 'is-thin', 0) + (need ? one(0, 360 * Math.min(1, lit / need), 'is-lit', 0) : '');
        return `<svg viewBox="0 0 100 100" aria-hidden="true">${s}</svg>`;
    }
    const SIGN = { '-1': '<path d="M6 12h12"/>', 1: '<path d="M6 12h12M12 6v12"/>' };
    function tile(kind, field, label, n, need, min, full) {
        const btn = d => `<button type="button" class="sm-fx-step" data-fx-step="${d}" data-fx-kind="${kind}" data-fx-field="${field}" aria-label="${d > 0 ? 'زود' : 'نقص'} ${label}"${(d < 0 ? (n || 0) <= min : full && n >= need) ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${SIGN[d]}</svg></button>`;
        const b = bump.startsWith(`${kind}|${field}|`) ? ` class="${bump.endsWith('-1') ? 'is-down' : 'is-up'}"` : '';
        return `<div class="sm-fx-tile is-${field}" role="group" aria-label="${label}">${btn(-1)}<div class="sm-fx-dial">${ring(need, field === 'need' ? 0 : n || 0)}<b${b}>${n === null ? '؟' : n}</b></div>${btn(1)}<span>${label}</span></div>`;
    }
    // هيكلة كل منصة من 100 (المشرف 2026-12-28: «عشان نكون عارفين دائما كل منصة فين واصلة وايش اللي باقي لها عشان تصير 100%»).
    // النشر مو من النسبة (المشرف 2026-12-29: «النسبة هذه هي الهيكلة، والنشر هذه حاجة تانية»)، ينكتب تحتها «تم نشر 5 من 7».
    // البنود تنقرأ من الحساب بعد ما ينفتح وتنحفظ في platformScores: {البند: [كم أخذ، وش الناقص]}، وبند مو موجود = ما انشاف. الأداة: scripts/social_platform_score.py في العقل
    // المتوصل بس يطلع له مربع (المشرف 2026-12-28: «اللي متوصل بتحط التقييم حقك عليه، اللي مش متوصل ما بتحط»)
    const RATED = ['instagram', 'tiktok', 'snapchat', 'facebook', 'twitter'];
    const linked = (b, id) => !!String((b.socialLinks || {})[id] || '').trim();
    const PARTS = { highlights: ['الهايلايت', 15], banner: ['صورة الغلاف', 15], bio: ['البايو', 10], link: ['الرابط وطريقة الطلب', 10], name: ['الاسم واليوزر', 10], photo: ['صورة الحساب', 10], covers: ['أغلفة الفيديوهات', 5] };
    // كم فيديو انشر على المنصة نفسها لهالشهر. شغل الشهر الجديد يكمل الشهر المفتوح، واللي راح منه لشهر قبله ما ينحسب مرتين
    function outOn(b, st, id, kind = 'videos') {
        const on = st.year * 12 + st.month, months = window.smMonthsOf(b), last = Math.max(on, months.current);
        let out = 0;
        const all = b[kind === 'images' ? 'platformImages' : 'platformPosted'] || {};
        for (let i = on; i <= last; i++) out += (+(all[`${Math.floor(i / 12)}-${i % 12}`] || {})[id] || 0) - (months.raw(i)[kind].posted || 0) + (months.at(i)[kind].posted || 0);
        return Math.max(0, out);
    }
    function scoreOf(b, st, id) {
        const s = (b.platformScores || {})[id];
        if (!s || !s.items) return { n: null, left: [] };
        const rows = [];
        // سناب ما فيه أغلفة فيديوهات، وفيسبوك وإكس فيهم صورة غلاف فوق بدل الهايلايت
        const page = id === 'facebook' || id === 'twitter';
        Object.keys(PARTS).filter(k => k === 'covers' ? id !== 'snapchat' : k === 'banner' ? page : k !== 'highlights' || !page).forEach(k => {
            if (/^ما فيه فيديوهات/.test((s.items[k] || [])[1] || '')) return; // بند ما ينعمل إلا بعد أول نشر، فما ينقص من الهيكلة
            const it = s.items[k], full = PARTS[k][1], title = k === 'highlights' && id === 'tiktok' ? 'الفيديوهات المثبتة' : PARTS[k][0];
            rows.push(it ? [full, +it[0] || 0, it[1] ? `${title}: ${it[1]}` : title] : [0, null, `${title}: ما انشاف لسه`]);
        });
        // بند ما انشاف ما ينحسب على المنصة، والباقي ينقاس من 100
        const max = rows.reduce((t, r) => t + r[0], 0) || 1, got = rows.reduce((t, r) => t + (r[1] || 0), 0);
        const n = Math.round(got / max * 100);
        // النسبة + كل الأرقام اللي جنب البنود = 100 بالضبط
        let sum = got, shown = n;
        const left = rows.filter(r => r[1] === null || r[1] < r[0]).sort((x, y) => (y[1] === null ? 0 : y[0] - y[1]) - (x[1] === null ? 0 : x[0] - x[1])).map(r => {
            if (r[1] === null) return { text: r[2], add: null };
            sum += r[0] - r[1];
            const upTo = Math.round(sum / max * 100), add = upTo - shown;
            shown = upTo;
            return { text: r[2], add };
        });
        return { n, at: s.at, left };
    }
    // صور المنتجات تنزل على إنستغرام وفيسبوك بس (المشرف 2026-12-19)، وتيك توك وسناب فيديو
    const PICS = ['instagram', 'facebook'];
    const hasPics = st => !!(st.images.required || st.images.done || st.images.posted);
    // كم ستوري نزلت، من السجل. السطر يطلع بس للعميل اللي انسجل له ستوري (المشرف 2026-12-29)
    function storiesOn(b, st, id) {
        const all = b.platformStories || {}, on = st.year * 12 + st.month, last = Math.max(on, window.smMonthsOf(b).current);
        let n = 0;
        for (let i = on; i <= last; i++) { const m = all[`${Math.floor(i / 12)}-${i % 12}`] || {}; (id ? [id] : Object.keys(m)).forEach(k => { n += +m[k] || 0; }); }
        return n;
    }
    function scoresHtml(b, st, on) {
        const anyStory = storiesOn(b, st) > 0;
        const site = id => SM_TRACK_SOCIALS.find(x => x.id === id);
        const card = id => {
            const { n } = scoreOf(b, st, id), name = siteName(id), need = st.videos.required, out = outOn(b, st, id), pics = !hasPics(st) ? '' : PICS.includes(id) ? [outOn(b, st, id, 'images'), st.images.required] : [], story = anyStory ? storiesOn(b, st, id) : null, tone = n === null ? 'none' : n >= 85 ? 'good' : n >= 60 ? 'warn' : 'risk';
            return `<button type="button" class="sm-fx-score is-${tone}" data-fx-score="${id}" aria-expanded="${on === id}" oncontextmenu="event.preventDefault(); window.smEditSocialLink('${esc(b.id)}', '${id}')" aria-label="${name}: ${n === null ? 'ما تقيّم لسه' : `${n} من 100`}، تم نشر ${out}${need ? ` من ${need}` : ''} فيديو${pics && pics.length ? ` و${pics[0]} صور` : ''}${story ? ` و${story} ستوري` : ''}"><span class="sm-fx-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/>${n ? `<circle class="is-lit" cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="${n} 100"/>` : ''}</svg><b${n === 100 ? ' class="is-100"' : ''}>${n === null ? '؟' : `${n}%`}</b></span><span class="sm-fx-sinfo"><span class="sm-fx-sname">${site(id).svg}<span>${name}</span></span><span class="sm-fx-outs"><small>تم نشر</small><span class="sm-fx-out${need && out >= need ? ' is-full' : ''}"><b>${out}</b><i>${need ? ` من ${need}` : ''}</i> فيديو</span>${!pics ? '' : pics.length ? `<span class="sm-fx-out${pics[1] && pics[0] >= pics[1] ? ' is-full' : ''}"><b>${pics[0]}</b><i>${pics[1] ? ` من ${pics[1]}` : ''}</i> ${pics[1] > 10 ? 'صورة' : 'صور'}</span>` : '<span class="sm-fx-out is-none">بدون صور</span>'}${story === null ? '' : story ? `<span class="sm-fx-out"><b>${story}</b> ستوري</span>` : '<span class="sm-fx-out is-none">بدون ستوري</span>'}</span><span class="sm-fx-go" aria-hidden="true">${n === 100 ? 'كامل' : 'الباقي'}<svg viewBox="0 0 24 24"><path d="M6 9.5l6 6 6-6"/></svg></span></span></button>`;
        };
        let left = '';
        if (on) {
            const { n, at, left: rows } = scoreOf(b, st, on), day = String(at || '').split('-').map(Number);
            left = `<div class="sm-fx-left" role="region" aria-label="باقي على ${siteName(on)}"><h4>${n === 100 ? `هيكلة ${siteName(on)} كاملة ✓` : n === null ? `${siteName(on)}: ما تقيّم لسه` : `باقي على ${siteName(on)} لين 100%`}</h4>
                ${rows.map(r => `<p><span>${esc(r.text)}</span><b${r.add === null ? ' class="is-none"' : ''}>${r.add === null ? '؟' : `+${r.add}`}</b></p>`).join('')}
                <div><button type="button" class="sm-fx-more" onclick="window.smOpenClientSocial(event, '${esc(b.id)}', '${on}')">افتح الحساب</button>${day[2] ? `<small>آخر تقييم: ${day[2]} ${MONTHS[day[1] - 1]}</small>` : ''}</div></div>`;
        }
        const cards = RATED.filter(id => linked(b, id)).map(card);
        return cards.length ? `<div class="sm-fx-scores${cards.length > 3 ? ' is-many' : ''}" style="--n:${cards.length}">${cards.join('')}</div>${left}` : '';
    }
    const KIND = {
        videos: ['فيديوهات', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>'],
        images: ['صور', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M5.5 4h13A2.5 2.5 0 0 1 21 6.500v11a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 3 17.500v-11A2.500 2.500 0 0 1 5.500 4zM8 7.200a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800zM5.300 17.300h13.400l-4.700-6.300-3.500 4.300-2-2z"/></svg>']
    };
    function panelHtml(b, st) {
        const known = Object.keys(b.monthlyContract || {}).length > 0;
        const group = kind => {
            // شهر فات واكتمل: الزيادة تنحسب للشهر اللي بعده، فزر الزائد يوقف
            const s = st[kind], past = st.year * 12 + st.month < window.smMonthsOf(b).current;
            return `<div class="sm-fx-group is-${kind}" role="group" aria-label="${KIND[kind][0]}"><h3>${KIND[kind][1]}${KIND[kind][0]}</h3><div class="sm-fx-tiles">${tile(kind, 'need', 'المطلوب', known ? s.required : null, s.required, 0)}${tile(kind, 'done', 'خلص', s.done, s.required, s.posted || 0, past)}${tile(kind, 'out', 'تم النشر', s.posted || 0, s.required, 0, past)}</div></div>`;
        };
        // تحت المربعات: اللي مو متوصل بس. الأساسية الناقصة أحمر، وفيسبوك وإكس باهتين
        const social = SM_TRACK_SOCIALS.filter(p => p.id === 'linkedin' ? linked(b, p.id) : !linked(b, p.id)).map(p => {
            const has = linked(b, p.id), later = p.id === 'facebook' || p.id === 'twitter', name = siteName(p.id);
            return `<button type="button" class="sm-fx-social${has ? '' : later ? ' is-later' : ' is-missing'}" onclick="window.smOpenClientSocial(event, '${esc(b.id)}', '${p.id}')" oncontextmenu="event.preventDefault(); window.smEditSocialLink('${esc(b.id)}', '${p.id}')" aria-label="${has ? `افتح ${name}` : `${name} ناقص، أضف الرابط`}" title="${has ? name : `${name} ناقص`}">${p.svg}</button>`;
        }).join('');
        // عميل ما عليه صور ولا له صور: زر صغير يفتح الصف، عشان ما يزحم
        const pics = st.images.required || st.images.done || st.images.posted || photos === String(b.id);
        const cls = String(b.id) === leaving ? ' is-out' : fresh ? ' is-in' : '';
        return `<div class="sm-fx${cls}"${String(b.id) === leaving ? ' inert' : ''}><div class="sm-fx-clip"><div class="sm-fx-body">
            <div class="sm-fx-groups">${group('videos')}${pics ? group('images') : ''}</div>
            ${scoresHtml(b, st, String(b.id) === leaving ? null : pick)}
            <div class="sm-fx-foot"><div>${social}</div><div class="sm-fx-acts">${pics ? '' : `<button type="button" class="sm-fx-more" data-fx-photos>+ صور</button>`}<button type="button" class="sm-fx-more" data-fx-more>تفاصيل أكثر</button><button type="button" class="sm-fx-more" data-fx-archive>أرشفة</button></div></div>
        </div></div></div>`;
    }

    // شهور العميل دوائر، من بداية عقده لين الحين والجديد أول: كم خلص وكم انشر. شهر ما انحسب يطلع «؟»
    function monthsHtml(b) {
        const at = (y, m) => y * 12 + m, now = window.smPeriodOf(b), last = at(now.y, now.m), on = window.smMonthsOf(b).open;
        const saved = (y, m) => ['monthlyDone', 'monthlyPosted'].some(f => b[f] && b[f][`${y}-${m}`]);
        const s = String(b.contractStartDate || '').split('-').map(Number);
        const from = s[0] > 2000 ? at(s[0], s[1] - 1) + (s[2] > 20 ? 1 : 0) : Math.min(last, ...[...Object.keys(b.monthlyDone || {}), ...Object.keys(b.monthlyPosted || {})].map(k => at(...k.split('-').map(Number))));
        let html = '';
        for (let i = last; i >= from; i--) {
            const y = Math.floor(i / 12), m = i % 12, known = i >= on || saved(y, m), name = MONTHS[m] + (y === now.y ? '' : ` ${y}`);
            const { videos: v, images: p } = window.getClientMonthStats(b, i), out = v.posted || 0;
            if (i > on && !(v.done + p.done)) continue; // ما انفتح لسه وما فيه شغل
            html += known
                ? `<div class="sm-fm${i === on ? ' is-now' : ''}" role="group" aria-label="${name}: خلص ${v.done} وتم نشر ${out}"><div class="is-done">${ring(v.required, v.done)}</div><div class="is-out">${ring(v.required, out)}</div><h3>${name}</h3><p class="is-done"><b>${v.done}</b> خلص</p><p class="is-out"><b>${out}</b> تم النشر</p></div>`
                : `<div class="sm-fm is-none" role="group" aria-label="${name}: ما انحسب"><div class="is-done">${ring(0, 0)}</div><h3>${name}</h3><p><b>؟</b></p><p>ما انحسب</p></div>`;
        }
        return `<div class="sm-fm-all">${html}</div>`;
    }

    // «تفاصيل أكثر»: الاسم واللي مو موجود في اللوحة بس، وتحته الشهور
    const count = (n, one, two, few, many) => !n ? '' : n === 1 ? one : n === 2 ? two : `${n} ${n <= 10 ? few : many}`;
    function moreHead(b) {
        const st = window.getClientMonthStats(b);
        const wait = [count(st.videos.waiting, 'فيديو واحد', 'فيديوهين', 'فيديوهات', 'فيديو'), count(st.images.waiting, 'صورة وحدة', 'صورتين', 'صور', 'صورة')].filter(Boolean).join(' و');
        return `<div class="sm-fw-more"><button type="button" class="sm-fw-btn" data-fw-home>→ كل العملاء</button>
            <div><h2>${esc(b.title)}</h2><p>شغل ${MONTHS[st.month]} ${st.year}</p></div>
            ${wait ? `<strong>⏳ ينتظر موافقة العميل: ${wait}</strong>` : ''}</div>${monthsHtml(b)}`;
    }

    window.smFollowHtml = function (list, pillsHtml) {
        last = [list, pillsHtml];
        hold();
        const b = client && list.find(x => String(x.id) === client);
        if (!b) client = null;
        document.documentElement.dataset.fw = b ? 'full' : 'short';
        return `<div class="sm-fw" id="smFollow">${b
            ? moreHead(b)
            : `${homeHtml(list)}<button type="button" class="sm-fw-btn" data-fw-manage aria-expanded="${manage}">${manage ? 'إخفاء' : 'إضافة عميل'}</button>${manage ? `<div class="sm-fw-pills">${pillsHtml}</div>` : ''}`}</div>`;
    };

    document.addEventListener('click', e => {
        if (performance.now() < quietUntil) return; // الضغطة اللي تجي مع ترك العميل بعد السحب
        const t = e.target.closest && e.target.closest('#smFollow :is([data-fw-client],[data-fw-home],[data-fw-manage],[data-fx-step],[data-fx-photos],[data-fx-score],[data-fx-more],[data-fx-archive])');
        if (!t) return;
        if (t.dataset.fxStep) return stepBy(t.dataset.fxKind, t.dataset.fxField, +t.dataset.fxStep);
        if ('fxPhotos' in t.dataset) { photos = open; repaint(); return; }
        if (t.dataset.fxScore) return choose(t.dataset.fxScore);
        if (t.dataset.fwClient) return toggle(t.dataset.fwClient);
        if ('fxArchive' in t.dataset) return window.archiveSocialClient(open);
        if ('fxMore' in t.dataset) client = open;
        else if ('fwHome' in t.dataset) client = null;
        else manage = !manage;
        render();
        if (!('fwManage' in t.dataset)) window._smScroll = [0, 0]; // شاشة ثانية = من أولها
    });

    // الضغط على منصة يطلع اللي باقي لها، والضغط مرة ثانية يطويه
    function choose(id) {
        const b = boards.find(x => String(x.id) === open);
        if (!b) return;
        pick = pick === id ? null : id;
        repaint();
        const f = document.querySelector(`.sm-fx:not([inert]) [data-fx-score="${id}"]`), l = document.querySelector('.sm-fx-left');
        if (f) f.focus({ preventScroll: true });
        if (l) l.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    // لوحة العميل تنزل تحته، والمفتوحة قبلها تنطوي معها
    let leaveTimer = 0;
    function toggle(id) {
        leaving = open;
        leaveStay = stay;
        stay = null;
        photos = null;
        pick = null;
        open = open === id ? null : id;
        if (open) activeBoardId = open;
        fresh = true;
        render();
        fresh = false;
        clearTimeout(leaveTimer);
        leaveTimer = setTimeout(() => {
            leaving = null;
            document.querySelectorAll('.sm-fx.is-out').forEach(x => x.remove());
            const p = open && document.querySelector('.sm-fx');
            if (p) p.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }, 430);
    }
    function repaint() {
        const el = document.getElementById('smFollow');
        if (el && last) el.outerHTML = window.smFollowHtml(last[0].map(x => boards.find(b => b.id === x.id) || x), last[1], last[2]);
    }

    // الزائد والناقص: الرقم يتغير على طول، وينكتب بعد آخر ضغطة، الخانة نفسها بس
    const PATH = { need: 'monthlyContract', done: 'monthlyDone', out: 'monthlyPosted' };
    let pend = {}, saveTimer = 0;
    function hold() {
        Object.values(pend).forEach(({ id, path, key, val }) => {
            const b = boards.find(x => String(x.id) === id);
            if (b) b[path] = Object.assign({}, b[path], { [key]: Object.assign({}, (b[path] || {})[key], val) });
        });
    }
    function stepBy(kind, field, d) {
        const b = boards.find(x => String(x.id) === open);
        if (!b || !window.fullCloudDataLoaded) return;
        const read = () => { const s = statsOf(b)[kind]; return { need: s.required, done: s.done, out: s.posted || 0 }[field]; };
        const st = statsOf(b), here = st.year * 12 + st.month, months = window.smMonthsOf(b), cur = read();
        const v = Math.max(field === 'done' ? st[kind].posted || 0 : 0, Math.min(999, cur + d));
        if (v === cur) return;
        stay = here;
        if (kind === 'images') photos = open;
        const own = i => months.raw(i)[kind][field === 'out' ? 'posted' : 'done'] || 0;
        const put = (i, val) => {
            const key = `${Math.floor(i / 12)}-${i % 12}`, slot = `${open}|${field}|${key}`;
            pend[slot] = { id: open, path: PATH[field], key, val: Object.assign({}, (pend[slot] || {}).val, val) };
            hold();
        };
        if (field === 'need') {
            const was = { videos: st.videos.required, images: st.images.required };
            // المطلوب يتكرر من الشهر اللي قبله: تعديل شهر فات ما يغير اللي بعده
            if (here < months.current && !(b.monthlyContract || {})[`${Math.floor((here + 1) / 12)}-${(here + 1) % 12}`]) put(here + 1, was);
            put(here, Object.assign(was, { [kind]: v }));
        } else {
            // الرقم المعروض فيه شغل الشهور اللي بعده: الزائد ينكتب في شهره، والناقص ينقص من الأحدث أول
            for (let n = 0; n < 99 && read() !== v; n++) {
                let i = here;
                if (d < 0) for (i = months.current; i > here && !own(i); i--);
                if (d < 0 && !own(i)) break;
                put(i, { [kind]: own(i) + d });
            }
        }
        bump = `${kind}|${field}|${d}`;
        const focus = document.activeElement && document.activeElement.matches('.sm-fx-step:focus-visible');
        repaint();
        bump = '';
        if (focus) { const f = document.querySelector(`[data-fx-kind="${kind}"][data-fx-field="${field}"][data-fx-step="${d}"]`); if (f) f.focus(); }
        if (navigator.vibrate) navigator.vibrate(8);
        clearTimeout(saveTimer);
        saveTimer = setTimeout(flush, 700);
    }
    function flush() {
        clearTimeout(saveTimer);
        const up = {};
        Object.values(pend).forEach(({ id, path, key, val }) => {
            const k = cloudBoards.findIndex(b => b && String(b.id) === id);
            if (k >= 0) Object.keys(val).forEach(f => { up[`${k}/${path}/${key}/${f}`] = val[f]; });
        });
        pend = {};
        if (Object.keys(up).length) db.ref('ai_social_lists').update(up).catch(() => alert('الرقم ما انحفظ. تأكد من النت وجرب مرة ثانية.'));
    }
    addEventListener('pagehide', flush);

    // رابط حساب واحد: تضغط منصة، وتطلع خانتها هي بس (المشرف 2026-12-28). يقبل الرابط أو اسم الحساب لحاله.
    // الأيقونة اللي لها رابط تفتح الحساب، وتعديلها بضغطة مطولة أو كليك يمين
    const SITES = {
        instagram: [['instagram.com', 'instagr.am'], u => `https://www.instagram.com/${u}`],
        tiktok: [['tiktok.com'], u => `https://www.tiktok.com/@${u}`],
        snapchat: [['snapchat.com'], u => `https://www.snapchat.com/add/${u}`],
        facebook: [['facebook.com', 'fb.com', 'fb.me'], u => `https://www.facebook.com/${u}`],
        twitter: [['x.com', 'twitter.com'], u => `https://x.com/${u}`],
        linkedin: [['linkedin.com', 'lnkd.in'], u => `https://www.linkedin.com/company/${u}`]
    };
    const siteName = id => id === 'twitter' ? 'إكس' : (SM_TRACK_SOCIALS.find(p => p.id === id) || {}).name || id;
    const siteOf = host => Object.keys(SITES).find(id => SITES[id][0].some(h => host === h || host.endsWith('.' + h)));
    function readLink(id, raw) {
        const v = raw.trim();
        if (!v) return { url: '' };
        if (/^https?:|\/|^www\./i.test(v) || siteOf(v.toLowerCase())) {
            let u;
            try { u = new URL(/^https?:/i.test(v) ? v : 'https://' + v); } catch (e) { return { err: 'الرابط ناقص. انسخه مرة ثانية.' }; }
            const at = siteOf(u.hostname.toLowerCase());
            if (at !== id) return { err: at ? `هذا رابط ${siteName(at)}، والخانة حقت ${siteName(id)}.` : `هذا مو رابط ${siteName(id)}.` };
            if (u.pathname.replace(/\//g, '') === '') return { err: 'الرابط ناقصه اسم الحساب.' };
            const page = u.searchParams.get('id'); // فيسبوك: profile.php?id=، والباقي كله تتبع مشاركة
            return { url: `https://${u.host}${u.pathname}${id === 'facebook' && page ? `?id=${page}` : ''}` };
        }
        const name = v.replace(/^@/, '');
        return /^[\w.-]+$/.test(name) ? { url: SITES[id][1](name) } : { err: 'اكتب الرابط أو اسم الحساب بالإنجليزي.' };
    }
    window.smEditSocialLink = function (boardId, id) {
        const b = boards.find(x => x.id === boardId), site = SM_TRACK_SOCIALS.find(p => p.id === id);
        if (!b || !site) return;
        const old = String((b.socialLinks || {})[id] || '').trim();
        document.querySelectorAll('.sm-fx-link').forEach(x => x.remove());
        const box = document.createElement('dialog');
        box.className = 'sm-fx-link';
        box.dir = 'rtl';
        box.setAttribute('aria-labelledby', 'smLinkTitle');
        box.innerHTML = `<form method="dialog" novalidate>
            <button type="button" class="sm-fx-link-x" aria-label="إغلاق"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
            <span class="sm-fx-link-icon${old || id === 'facebook' || id === 'twitter' ? '' : ' is-missing'}" aria-hidden="true">${site.svg}</span>
            <h2 id="smLinkTitle">${siteName(id)}</h2><p>${esc(b.title)}</p>
            <input type="text" dir="auto" inputmode="url" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="الرابط أو اسم الحساب" aria-label="رابط ${siteName(id)} أو اسم الحساب" aria-describedby="smLinkErr" value="${esc(old)}">
            <div id="smLinkErr" class="sm-fx-link-err" role="alert"></div>
            <button type="submit" class="sm-fx-link-save">حفظ</button></form>`;
        const input = box.querySelector('input'), err = box.querySelector('.sm-fx-link-err'), save = box.querySelector('.sm-fx-link-save');
        const check = () => { err.textContent = ''; input.removeAttribute('aria-invalid'); save.disabled = !old && !input.value.trim(); };
        input.addEventListener('input', check);
        box.querySelector('.sm-fx-link-x').addEventListener('click', () => box.close());
        box.addEventListener('pointerdown', e => { if (e.target === box) box.close(); }); // الضغط برا المربع
        box.addEventListener('close', () => box.remove());
        box.querySelector('form').addEventListener('submit', e => {
            e.preventDefault();
            const { url, err: why } = readLink(id, input.value);
            if (why) { err.textContent = why; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
            box.close();
            if (url === old) return;
            const now = boards.find(x => x.id === boardId) || b, k = cloudBoards.findIndex(x => x && x.id === boardId);
            now.socialLinks = Object.assign({}, now.socialLinks, { [id]: url });
            if (!url) delete now.socialLinks[id];
            if (window.isClientView) saveState();
            else if (k >= 0 && window.fullCloudDataLoaded) db.ref('ai_social_lists').update({ [`${k}/socialLinks/${id}`]: url || null }).catch(() => alert('الرابط ما انحفظ. تأكد من النت وجرب مرة ثانية.'));
            render();
        });
        document.body.appendChild(box);
        check();
        box.showModal();
        input.focus();
        input.select();
    };
    // الأرشيف (المشرف 2026-12-29: «كيف انا ابعده لما يكون واحد بطل مهم؟… او اني احطه ارشيف»): زر «أرشفة» تحت العميل يشيله من الشاشة
    // وبياناته كلها تبقى، ويرجع من قائمة الشعار ← الأرشيف. تنكتب خانة العميل بس، مو القائمة كاملة
    function setArchived(id, on) {
        const k = cloudBoards.findIndex(b => b && String(b.id) === String(id));
        if (k < 0 || !window.fullCloudDataLoaded) return null;
        flush();
        const at = on ? Date.now() : null, now = boards.find(b => String(b.id) === String(id)) || cloudBoards[k];
        [now, cloudBoards[k]].forEach(b => { if (on) Object.assign(b, { isArchived: true, archivedAt: at }); else { delete b.isArchived; delete b.archivedAt; } });
        if (on && open === String(id)) { open = leaving = stay = pick = photos = null; }
        db.ref('ai_social_lists').update({ [`${k}/isArchived`]: on || null, [`${k}/archivedAt`]: at }).catch(() => alert('ما انحفظ. تأكد من النت وجرب مرة ثانية.'));
        render();
        return now;
    }
    let sayTimer = 0;
    function say(text, undo) {
        document.querySelectorAll('.sm-fx-say').forEach(x => x.remove());
        const el = document.createElement('div');
        el.className = 'sm-fx-say';
        el.dir = 'rtl';
        el.setAttribute('role', 'status');
        el.innerHTML = `<span>${esc(text)}</span>${undo ? '<button type="button">تراجع</button>' : ''}`;
        if (undo) el.querySelector('button').addEventListener('click', () => { el.remove(); undo(); });
        document.body.appendChild(el);
        clearTimeout(sayTimer);
        sayTimer = setTimeout(() => el.remove(), 7000);
    }
    window.archiveSocialClient = id => {
        const b = setArchived(id, true);
        if (b) say(`«${b.title}» صار في الأرشيف`, () => window.restoreSocialClient(id));
    };
    window.restoreSocialClient = id => {
        const b = setArchived(id, false);
        if (b) say(`«${b.title}» رجع للشاشة`);
    };
    window.openClientArchive = function () {
        document.querySelectorAll('.sm-fx-arc').forEach(x => x.remove());
        const box = document.createElement('dialog');
        box.className = 'sm-fx-link sm-fx-arc';
        box.dir = 'rtl';
        box.setAttribute('aria-labelledby', 'smArcTitle');
        const fill = () => {
            const list = boards.filter(b => b && b.type === 'social_scheduler' && b.isArchived).sort((a, b) => (b.archivedAt || 0) - (a.archivedAt || 0));
            const day = at => { const d = new Date(at); return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === new Date().getFullYear() ? '' : ` ${d.getFullYear()}`}`; };
            box.innerHTML = `<div class="sm-fx-arc-in"><button type="button" class="sm-fx-link-x" aria-label="إغلاق"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
                <h2 id="smArcTitle">الأرشيف</h2><p>${list.length ? 'بياناتهم كلها محفوظة' : 'ما فيه ولا عميل في الأرشيف'}</p>
                <ul>${list.map(b => `<li><div><b>${esc(b.title)}</b>${b.archivedAt ? `<small>من ${day(b.archivedAt)}</small>` : ''}</div><button type="button" class="sm-fx-arc-del" data-del="${esc(b.id)}" aria-label="احذف ${esc(b.title)} نهائيا" title="حذف نهائي"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/></svg></button><button type="button" class="sm-fx-arc-back" data-back="${esc(b.id)}" aria-label="رجّع ${esc(b.title)}">رجّعه</button></li>`).join('')}</ul></div>`;
        };
        fill();
        box.addEventListener('click', e => {
            const back = e.target.closest('[data-back]'), del = e.target.closest('[data-del]');
            if (e.target === box || e.target.closest('.sm-fx-link-x')) return box.close();
            if (back) { const at = box.querySelector('ul').scrollTop; window.restoreSocialClient(back.dataset.back); fill(); box.querySelector('ul').scrollTop = at; box.querySelector('.sm-fx-link-x').focus({ preventScroll: true }); }
            if (del) { const b = boards.find(x => String(x.id) === del.dataset.del); box.close(); if (b) window.promptSecureDelete(b.id, b.title); }
        });
        box.addEventListener('close', () => box.remove());
        document.body.appendChild(box);
        box.showModal();
    };
    // الجزء اللي ينزل ويطلع: في الجوال غير الكمبيوتر
    function scroller(el) {
        while (el && !(el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
        return el;
    }

    // الترتيب بالسحب (المشرف 2026-12-28): الماوس يسحب على طول، والجوال لازم ضغطة مطولة أول، وإلا الإصبع ينزل الصفحة عادي
    const HOLD = 450;
    let drag = null, quietUntil = 0;

    function lift() {
        open = leaving = null; // السحب والعملاء كلهم مطويين
        drag.table.querySelectorAll('.sm-fx').forEach(x => x.remove());
        drag.table.querySelectorAll('.is-open').forEach(x => x.classList.remove('is-open'));
        const r = drag.row.getBoundingClientRect();
        Object.assign(drag, { on: true, grab: drag.y - r.top, before: ids(drag.table), wrap: scroller(drag.table) });
        drag.row.classList.add('is-drag');
        document.documentElement.classList.add('sm-fw-dragging');
        isGlobalDragging = window._clientTabsDragActive = true; // يوقف إعادة الرسم وسحب التحديث وقت السحب
        if (drag.touch && navigator.vibrate) navigator.vibrate(30);
        drag.frame = requestAnimationFrame(tick);
    }
    const ids = table => [...table.querySelectorAll('[data-fw-client]')].map(x => x.dataset.fwClient);

    // الصف اللي نعديه ينزلق مكانه، والصف المسحوب نفسه ما يتحرك من الصفحة عشان اللمس ما ينقطع
    function pass(el, down) {
        const was = el.offsetTop;
        drag.row[down ? 'before' : 'after'](el);
        if (el.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ transform: `translateY(${was - el.offsetTop}px)` }, { transform: 'none' }], 150);
    }
    function tick() {
        if (!drag || !drag.on) return;
        const wrap = drag.wrap;
        if (!drag.row.isConnected) return drop(false);
        if (wrap) { // قريب من طرف الشاشة = الصفحة تنزل أو تطلع معه
            const w = wrap.getBoundingClientRect(), t = drag.table.getBoundingClientRect(), top = Math.max(0, w.top), end = Math.min(innerHeight, w.bottom);
            const by = drag.y < top + 60 ? drag.y - top - 60 : drag.y > end - 60 ? drag.y - end + 60 : 0;
            if (by < 0 ? t.top < top + 16 : by && t.bottom > end - 16) wrap.scrollTop += Math.max(-10, Math.min(10, by / 5));
        }
        place();
        drag.frame = requestAnimationFrame(tick);
    }
    function place() {
        const { row, table } = drag;
        const h = row.offsetHeight, first = table.querySelector('[data-fw-client]').offsetTop;
        const y = Math.max(first, Math.min(table.clientHeight - h, drag.y - drag.grab - table.getBoundingClientRect().top - table.clientTop));
        // اتجاه واحد في كل مرة: لو ارتفاع الصف فيه كسر، الرجوع بين صفين يدور بدون نهاية وتتجمد الصفحة
        let el, went = false;
        while ((el = row.previousElementSibling) && el.dataset.fwClient && y < el.offsetTop + el.offsetHeight / 2) { pass(el, false); went = true; }
        while (!went && (el = row.nextElementSibling) && y + h > el.offsetTop + el.offsetHeight / 2) pass(el, true);
        row.style.transform = `translateY(${y - row.offsetTop}px)`;
    }
    function drop(keep) {
        const d = drag;
        if (keep && d.on && d.row.isConnected) place(); // السحبة السريعة تخلص قبل آخر رسمة
        drag = null;
        clearTimeout(d.timer);
        if (!d.on) return;
        cancelAnimationFrame(d.frame);
        d.row.classList.remove('is-drag');
        d.row.style.transform = '';
        document.documentElement.classList.remove('sm-fw-dragging');
        isGlobalDragging = window._clientTabsDragActive = false;
        quietUntil = performance.now() + 350;
        const now = ids(d.table);
        if (keep && now.join() !== d.before.join()) save(now);
        render();
    }
    // ينكتب رقم الترتيب بس، لكل عميل في لوحته، وما تنكتب القائمة كاملة
    function save(order) {
        if (!window.fullCloudDataLoaded) return;
        const up = {};
        order.forEach((id, n) => {
            const k = cloudBoards.findIndex(b => b && String(b.id) === id);
            if (k >= 0 && cloudBoards[k].followOrder !== n + 1) up[`${k}/followOrder`] = n + 1;
        });
        if (Object.keys(up).length) db.ref('ai_social_lists').update(up).catch(() => alert('الترتيب ما انحفظ. تأكد من النت وجرب مرة ثانية.'));
    }

    document.addEventListener('pointerdown', e => {
        if (drag) { if (e.pointerId !== drag.id) drop(false); return; } // إصبع ثاني = إلغاء
        const row = e.button === 0 && e.target.closest && e.target.closest('#smFollow [data-fw-client]');
        if (!row) return;
        drag = { row, table: row.parentElement, id: e.pointerId, x: e.clientX, y: e.clientY, startY: e.clientY, touch: e.pointerType !== 'mouse' };
        if (drag.touch) drag.timer = setTimeout(lift, HOLD);
    });
    document.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!drag.on) {
            const far = Math.hypot(e.clientX - drag.x, e.clientY - drag.startY);
            if (drag.touch) { if (far > 10) drop(false); return; } // تحرك قبل الضغطة المطولة = تصفح عادي
            if (far < 6) return;
            lift();
        }
        drag.y = e.clientY;
    });
    document.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) drop(true); });
    document.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) drop(false); });
    document.addEventListener('touchmove', e => { if (drag && drag.on && e.cancelable) e.preventDefault(); }, { passive: false });
    document.addEventListener('contextmenu', e => { if (drag && drag.touch) e.preventDefault(); });
})();
