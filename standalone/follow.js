// شاشة المتابعة: لكل عميل وين وصل، على مين الدور، ومن متى واقف (المشرف 2026-12-28)
// الحالة تنقرأ من board.follow = { who: me|rania|client|ok, text, since, due, chat: {ok, text}, next, src, at }
(function () {
    const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const isOwner = () => document.body.classList.contains('sm-video-admin') || !!window.SM_FOLLOW_OWNER;
    const GROUPS = [
        { id: 'me', col: 'a', title: () => isOwner() ? 'عليك أنت' : 'على المشرف' },
        { id: 'rania', col: 'b', title: () => 'على رانيا' },
        { id: 'client', col: 'a', title: () => 'على العميل' },
        { id: 'ok', col: 'a', title: () => 'ماشي' },
        { id: 'none', col: 'a', title: () => 'حالته مو معروفة' }
    ];
    let openId = null, allOpen = false;

    function daysSince(str) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
        if (!m) return null;
        const now = new Date(); now.setHours(0, 0, 0, 0);
        return Math.max(0, Math.round((now - new Date(+m[1], m[2] - 1, +m[3])) / 86400000));
    }
    const waitWord = d => d === null ? '' : d === 0 ? 'من اليوم' : d === 1 ? 'من أمس' : d === 2 ? 'من يومين' : d <= 10 ? `من ${d} أيام` : `من ${d} يوم`;

    function row(b) {
        const f = b.follow || {}, id = String(b.id), open = openId === id, d = daysSince(f.since);
        const st = window.getClientMonthStats ? window.getClientMonthStats(b) : null;
        const v = st && st.videos;
        const count = v && v.required ? `نزل ${v.posted || 0} من ${v.required} فيديو في شهره` : 'عدد فيديوهات الشهر مو محدد';
        const chat = f.chat && f.chat.text ? `<span class="sm-fw-chat ${f.chat.ok ? 'is-ok' : 'is-open'}">💬 ${esc(f.chat.text)}</span>` : '';
        return `<div class="sm-fw-item${open ? ' is-open' : ''}">
            <button type="button" class="sm-fw-row" data-fw-row="${esc(id)}" aria-expanded="${open}">
                <b class="sm-fw-name">${esc(b.title)}</b>
                <span class="sm-fw-text">${esc(f.text || 'ما انكتبت حالته')}${chat}</span>
                <span class="sm-fw-since">${esc(f.due || waitWord(d))}</span>
            </button>
            ${open ? `<div class="sm-fw-more">
                ${f.next ? `<div><i>الجاي</i><span>${esc(f.next)}</span></div>` : ''}
                <div><i>الشهر</i><span>${esc(count)}</span></div>
                ${f.src ? `<div><i>عرفناها من</i><span>${esc(f.src)}</span></div>` : ''}
                <button type="button" class="sm-fw-go" data-fw-go="${esc(id)}">افتح لوحة ${esc(b.title)}</button>
            </div>` : ''}
        </div>`;
    }

    window.smFollowHtml = function (list, pillsHtml) {
        const by = {};
        list.forEach(b => {
            const w = b.follow && b.follow.who;
            const k = GROUPS.some(g => g.id === w) ? w : 'none';
            (by[k] = by[k] || []).push(b);
        });
        // اللي له موعد قريب أول، وبعده الأقدم انتظار
        Object.values(by).forEach(a => a.sort((x, y) => {
            const fx = x.follow || {}, fy = y.follow || {};
            return (fy.due ? 1 : 0) - (fx.due ? 1 : 0) || (daysSince(fy.since) || 0) - (daysSince(fx.since) || 0);
        }));
        const box = g => by[g.id] ? `<section class="sm-fw-group is-${g.id}"><h3><span>${g.title()}</span><span class="sm-fw-n">${by[g.id].length}</span></h3>${by[g.id].map(row).join('')}</section>` : '';
        const col = c => `<div class="sm-fw-col is-${c}">${GROUPS.filter(g => g.col === c).map(box).join('')}</div>`;
        return `<div class="sm-fw" id="smFollow">${col('a')}${col('b')}</div>
            <button type="button" class="sm-fw-all" data-fw-all aria-expanded="${allOpen}">${allOpen ? 'إخفاء الأرقام' : 'أرقام كل العملاء، وإضافة عميل'}</button>
            <div class="sm-fw-pills"${allOpen ? '' : ' hidden'}>${pillsHtml}</div>`;
    };

    document.addEventListener('click', e => {
        const t = e.target.closest && e.target.closest('[data-fw-row],[data-fw-go],[data-fw-all]');
        if (!t) return;
        if (t.dataset.fwGo) {
            window.switchSocialClient(t.dataset.fwGo);
            setTimeout(() => { const c = document.querySelector('.sm-track'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
            return;
        }
        if (t.dataset.fwRow) openId = openId === t.dataset.fwRow ? null : t.dataset.fwRow;
        else allOpen = !allOpen;
        const w = document.querySelector('.sm-app-wrapper'), y = w ? w.scrollTop : 0;
        render();
        const w2 = document.querySelector('.sm-app-wrapper');
        if (w2) w2.scrollTop = y;
    });
})();
