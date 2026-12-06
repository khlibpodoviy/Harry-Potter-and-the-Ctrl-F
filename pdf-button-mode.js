/* Fixed standard source-list mode. Load AFTER script.js. */
(() => {
    'use strict';
    const root = document.getElementById('source-checkboxes');
    if (!root || root.dataset.pdfButtons === 'off') return;
    // Fixed standard mode: no switch, storage or automatic device detection.
    const style = document.createElement('style');
    style.textContent = '#source-checkboxes[data-pdf-buttons="off"] label .source-pdf-link { display:none !important; }';
    document.head.appendChild(style);
    const hint = document.querySelector('.mobile-source-hint');
    function tooltips() {
        root.querySelectorAll('label').forEach(label => {
            if (!label.querySelector('input[type="checkbox"]')) return;
            const link = label.querySelector('.source-pdf-link');
            const title = link ? 'Click title to open PDF; click checkbox to select source' : 'Select source (no PDF linked)';
            if (label.title !== title) label.title = title;
        });
    }
    function update() {
        root.dataset.pdfButtons = 'off';
        if (hint) hint.textContent = 'Tap a title to open its PDF. Tap the checkbox to select a source.';
        tooltips();
    }
    // Capture only source-title / dedicated-link clicks before the legacy
    // mouse/coarse-pointer handler. Checkboxes, edition selectors, bulk controls,
    // result cards, and all search functions retain their original handlers.
    root.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        const target = event.target;
        if (target.closest('.source-pdf-link')) {
            event.stopImmediatePropagation();
            return; // Native anchor navigation, not a synthetic popup or a checkbox click.
        }
        if (target.closest('a,button,select,input,textarea,summary')) return;
        const label = target.closest('label');
        const cb = label && label.querySelector('input[type="checkbox"]');
        if (!cb || !root.contains(label) || cb.disabled) return;
        const link = label.querySelector('.source-pdf-link[href]');
        event.preventDefault();
        event.stopImmediatePropagation();
        if (link) {
            window.open(link.href, '_blank', 'noopener,noreferrer');
        } else {
            if (typeof setSourceChecked === 'function') {
                setSourceChecked(cb, !cb.checked);
                if (typeof updateMobileSourceCount === 'function') updateMobileSourceCount();
            } else {
                cb.click();
            }
        }
    }, true);
    // The original site updates PDF hrefs and titles when databases or editions
    // change. Keep the mode-specific tooltips consistent without changing links.
    const observer = new MutationObserver(tooltips);
    observer.observe(root, {subtree:true, childList:true, attributes:true, attributeFilter:['href','title']});
    update();
})();

/* Independent checkbox painting for mouse, touch and pen. */
(() => {
    'use strict';
    const root = document.getElementById('source-checkboxes');
    if (!root || !window.PointerEvent || root.dataset.pointerPaint === 'on') return;
    root.dataset.pointerPaint = 'on';
    const style = document.createElement('style');
    // Only a gesture STARTING on a checkbox suppresses touch scrolling.
    style.textContent = '#source-checkboxes input[type="checkbox"] { touch-action: none !important; }';
    document.head.appendChild(style);
    let drag = null;
    let suppressClick = false;
    function hitBox(x, y) {
        const node = document.elementFromPoint(x, y);
        if (!node || !root.contains(node)) return null;
        if (node.closest('a,button,select,textarea,summary')) return null;
        const label = node.closest('label');
        return node.matches('input[type="checkbox"]') ? node : label && label.querySelector('input[type="checkbox"]');
    }
    function paint(cb) {
        if (!drag || !cb || cb.disabled || drag.seen.has(cb)) return;
        drag.seen.add(cb);
        if (typeof setSourceChecked === 'function') {
            setSourceChecked(cb, drag.checked);
            if (typeof updateMobileSourceCount === 'function') updateMobileSourceCount();
        } else if (cb.checked !== drag.checked) {
            cb.checked = drag.checked;
            cb.dispatchEvent(new Event('input', {bubbles:true}));
            cb.dispatchEvent(new Event('change', {bubbles:true}));
        }
    }
    function sweep(e) {
        if (!drag || drag.id !== e.pointerId) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        // Fill gaps between events so a quick swipe still hits crossed rows.
        const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
        for (let i = 1; i <= steps; i++) paint(hitBox(drag.x + dx*i/steps, drag.y + dy*i/steps));
        drag.x = e.clientX;
        drag.y = e.clientY;
    }
    // A fresh physical gesture must never inherit a previous click guard.
    window.addEventListener('pointerdown', () => { if (!drag) suppressClick = false; }, true);
    root.addEventListener('pointerdown', e => {
        if (drag || e.isPrimary === false || e.button !== 0 || !(e.target instanceof Element)) return;
        const cb = e.target.closest('input[type="checkbox"]');
        if (!cb || cb.disabled) return;
        drag = {id:e.pointerId, checked:!cb.checked, seen:new Set(), x:e.clientX, y:e.clientY};
        suppressClick = true;
        // Prevent compatibility mousedown from invoking the old drag handler.
        e.preventDefault();
        e.stopImmediatePropagation();
        try { root.setPointerCapture(e.pointerId); } catch (_) {}
        try { cb.focus({preventScroll:true}); } catch (_) {}
        paint(cb);
    }, {capture:true,passive:false});
    // Additional guard for legacy mouse handlers in hybrid browsers.
    root.addEventListener('mousedown', e => {
        if (drag || suppressClick) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    window.addEventListener('pointermove', e => {
        if (!drag || drag.id !== e.pointerId) return;
        sweep(e);
        if (e.cancelable) e.preventDefault();
    }, {capture:true,passive:false});
    function finish(e, lastPoint) {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        if (lastPoint) sweep(e);
        drag = null;
        // Implicit release on pointerup/cancel avoids a new click on a title.
    }
    window.addEventListener('pointerup', e => finish(e, true), true);
    window.addEventListener('pointercancel', e => finish(e, false), true);
    root.addEventListener('lostpointercapture', e => finish(e, false));
    window.addEventListener('blur', () => finish(null, false));
    // Intercept only the pointer-generated click after painting, BEFORE the
    // standard PDF add-on and native label/checkbox activation can see it.
    window.addEventListener('click', e => {
        if (!suppressClick || !(e.target instanceof Node) || !root.contains(e.target)) return;
        if (e.detail === 0) return; // keyboard activation
        suppressClick = false;
        e.preventDefault();
        e.stopImmediatePropagation();
    }, true);
    const hint = document.querySelector('.mobile-source-hint');
    if (hint) hint.textContent = 'Tap a title to open its PDF. Tap or drag from a checkbox to select sources.';
})();
