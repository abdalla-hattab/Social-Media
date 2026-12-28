// الشاشة الأساس (المشرف 2026-12-28): كل عميل بنسبتين بس، كم خلص وكم انشر. الضغط على العميل يفتح أرقامه زي أول.
(function () {
    const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    let client = null, manage = false;

    function noTarget(b, st) {
        const c = b.monthlyContract || {}, here = st.year * 12 + st.month;
        const need = k => (+c[k].videos || 0) + (+c[k].images || 0);
        const next = Object.keys(c).filter(k => need(k) > 0).map(k => k.split('-').map(Number))
            .filter(([y, m]) => y * 12 + m > here).sort((x, y) => x[0] * 12 + x[1] - y[0] * 12 - y[1])[0];
        return next ? `يبدأ في ${MONTHS[next[1]]}` : Object.keys(c).length ? 'ما عليه عدد بالشهر' : 'كم المطلوب له بالشهر؟';
    }
    const cell = (pct, health, label) => `<span class="sm-fw-pct is-${health}" aria-label="${label} ${pct}%"><i><u style="width:${Math.min(100, pct)}%"></u></i><b>${pct}%</b></span>`;

    function homeHtml(list) {
        const rows = list.map(b => ({ b, st: window.getClientMonthStats(b) }));
        // ترتيب المشرف أول (followOrder، من السحب). اللي ما ترتب: الأقل نشر أول، واللي ما له عدد آخر شي
        const key = r => [r.b.followOrder || Infinity, r.st.pct === null ? 1 : 0, r.st.postPct || 0, r.st.pct || 0];
        rows.sort((x, y) => { const p = key(x), q = key(y), i = p.findIndex((v, n) => v !== q[n]); return i < 0 ? 0 : p[i] < q[i] ? -1 : 1; });
        return `<div class="sm-fw-table">
            <div class="sm-fw-line sm-fw-headrow" aria-hidden="true"><span></span><span>خلص</span><span>انشر</span></div>
            ${rows.map(({ b, st }) => `<button type="button" class="sm-fw-line" data-fw-client="${esc(b.id)}"><span class="sm-fw-name">${esc(b.title)}</span>${st.pct === null
                ? `<span class="sm-fw-unset">${noTarget(b, st)}</span>`
                : cell(st.pct, st.health, 'خلص') + cell(st.postPct || 0, st.postHealth, 'انشر')}</button>`).join('')}
        </div>
        <div class="sm-fw-key"><span class="is-good">ماشي</span><span class="is-warn">متأخر شوي</span><span class="is-risk">متأخر</span></div>`;
    }

    window.smFollowHtml = function (list, pillsHtml, trackHtml) {
        const b = client && list.find(x => String(x.id) === client);
        if (!b) client = null;
        document.documentElement.dataset.fw = b ? 'full' : 'short';
        return `<div class="sm-fw" id="smFollow">${b
            ? `<button type="button" class="sm-fw-btn" data-fw-home>→ كل العملاء</button>${trackHtml}`
            : `${homeHtml(list)}<button type="button" class="sm-fw-btn" data-fw-manage aria-expanded="${manage}">${manage ? 'إخفاء' : 'إضافة عميل'}</button>${manage ? `<div class="sm-fw-pills">${pillsHtml}</div>` : ''}`}</div>`;
    };

    document.addEventListener('click', e => {
        if (performance.now() < quietUntil) return; // الضغطة اللي تجي مع ترك العميل بعد السحب
        const t = e.target.closest && e.target.closest('#smFollow :is([data-fw-client],[data-fw-home],[data-fw-manage])');
        if (!t) return;
        if (t.dataset.fwClient) { client = activeBoardId = t.dataset.fwClient; manage = false; }
        else if ('fwHome' in t.dataset) client = null;
        else manage = !manage;
        render();
        if (!('fwManage' in t.dataset)) window._smScroll = [0, 0]; // شاشة ثانية = من أولها
    });
    // الجزء اللي ينزل ويطلع: في الجوال غير الكمبيوتر
    function scroller(el) {
        while (el && !(el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
        return el;
    }

    // الترتيب بالسحب (المشرف 2026-12-28): الماوس يسحب على طول، والجوال لازم ضغطة مطولة أول، وإلا الإصبع ينزل الصفحة عادي
    const HOLD = 450;
    let drag = null, quietUntil = 0;

    function lift() {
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
        for (;;) {
            const up = row.previousElementSibling, down = row.nextElementSibling;
            if (up && up.dataset.fwClient && y < up.offsetTop + up.offsetHeight / 2) pass(up, false);
            else if (down && y + h > down.offsetTop + down.offsetHeight / 2) pass(down, true);
            else break;
        }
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
