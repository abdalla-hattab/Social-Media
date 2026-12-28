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
        // الأقل نشر أول، واللي ما له عدد آخر شي
        const key = r => r.st.pct === null ? [1, 0, 0] : [0, r.st.postPct || 0, r.st.pct];
        rows.sort((x, y) => { const p = key(x), q = key(y); return p[0] - q[0] || p[1] - q[1] || p[2] - q[2]; });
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
        const t = e.target.closest && e.target.closest('#smFollow :is([data-fw-client],[data-fw-home],[data-fw-manage])');
        if (!t) return;
        if (t.dataset.fwClient) { client = activeBoardId = t.dataset.fwClient; manage = false; }
        else if ('fwHome' in t.dataset) client = null;
        else manage = !manage;
        render();
        const w = document.querySelector('.sm-app-wrapper');
        if (w && !('fwManage' in t.dataset)) w.scrollTop = 0;
    });
})();
