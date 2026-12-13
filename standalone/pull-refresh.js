// Pull down to refresh on phones.
// The page itself never scrolls (a box inside it does), so the phone's own
// pull-to-refresh never fires. This adds it back: at the top of the page,
// pull down and let go to reload.
(function () {
    if (!('ontouchstart' in window)) return;
    const THRESHOLD = 70;   // how far (after easing) the circle must travel
    const MAX = 110;
    let start = null, pull = 0, ind = null, reloading = false;

    const indicator = () => {
        if (ind) return ind;
        ind = document.createElement('div');
        ind.className = 'sm-ptr';
        ind.setAttribute('aria-hidden', 'true');
        ind.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg>';
        document.body.appendChild(ind);
        return ind;
    };

    // Only start when every box between the finger and the page is at its very top
    const atTop = target => {
        for (let el = target; el && el !== document.documentElement; el = el.parentElement) {
            if (el.scrollTop > 0) return false;
        }
        return (document.scrollingElement || document.documentElement).scrollTop <= 0;
    };

    const show = (y, ready) => {
        const el = indicator();
        el.style.transition = 'none';
        el.style.opacity = Math.min(1, y / 40);
        el.style.transform = `translate(-50%, ${y - 50}px) rotate(${y * 3}deg)`;
        el.classList.toggle('is-ready', ready);
    };

    const hide = () => {
        if (!ind) return;
        ind.style.transition = 'transform .2s ease, opacity .2s ease';
        ind.style.opacity = '0';
        ind.style.transform = 'translate(-50%, -50px)';
        ind.classList.remove('is-ready');
    };

    document.addEventListener('touchstart', e => {
        if (reloading || e.touches.length !== 1) { start = null; return; }
        const t = e.target;
        // Not inside a popup, a text box, or while dragging a client
        if (t.closest && t.closest('input, textarea, select, [contenteditable="true"], .modal-overlay, [role="dialog"], [id$="-modal-overlay"], .active[id*="Modal"]')) { start = null; return; }
        if (!atTop(t)) { start = null; return; }
        start = { x: e.touches[0].clientX, y: e.touches[0].clientY, target: t };
        pull = 0;
    }, { passive: true });

    document.addEventListener('touchmove', e => {
        if (!start || window._clientTabsDragActive) { if (pull) { hide(); pull = 0; } return; }
        const dx = e.touches[0].clientX - start.x;
        const dy = e.touches[0].clientY - start.y;
        if (pull === 0 && (dy <= 0 || Math.abs(dx) > dy)) { start = null; return; }  // scrolling up or sideways
        if (!atTop(start.target)) { start = null; hide(); return; }
        pull = Math.min(MAX, dy * 0.5);
        if (e.cancelable) e.preventDefault();  // stop the bounce while pulling
        show(pull, pull >= THRESHOLD);
    }, { passive: false });

    const end = () => {
        if (!start) return;
        start = null;
        if (pull >= THRESHOLD && !window._clientTabsDragActive) {
            reloading = true;
            const el = indicator();
            el.style.transition = 'transform .2s ease';
            el.style.transform = 'translate(-50%, 20px)';
            el.classList.add('is-loading');
            setTimeout(() => location.reload(), 150);
        } else {
            hide();
        }
        pull = 0;
    };
    document.addEventListener('touchend', end, { passive: true });
    document.addEventListener('touchcancel', () => { start = null; pull = 0; hide(); }, { passive: true });
})();
