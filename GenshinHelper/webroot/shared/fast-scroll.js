/* A local quick-scroll control. It follows the container actually being read,
 * never changes item order, and never loads or claims to index another page. */
(function (window, document) {
    'use strict'
    if (window.CommandFastScroll) return
    const HIDE_DELAY = 1200
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
    const scrollingElement = () => document.scrollingElement || document.documentElement
    let rail, thumb, bubble, owner = null, geometry = null, drag = null
    let hideTimer = 0, frame = 0, resizeObserver, mutationObserver, destroyed = false
    let visible = false, ownedId = 0
    const listeners = []
    function listen(target, type, handler, options) {
        target.addEventListener(type, handler, options)
        listeners.push(() => target.removeEventListener(type, handler, options))
    }
    function isDocument(element) { return element === scrollingElement() }
    function viewport() {
        const visual = window.visualViewport
        const left = visual ? visual.offsetLeft : 0
        const top = visual ? visual.offsetTop : 0
        return {left, top, right: left + (visual ? visual.width : window.innerWidth),
            bottom: top + (visual ? visual.height : window.innerHeight)}
    }
    function shown(element) {
        if (!element || !element.isConnected) return false
        for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
            const style = window.getComputedStyle(node)
            if (node.hidden || node.getAttribute('aria-hidden') === 'true' || node.inert ||
                style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || style.opacity === '0') return false
            if (node.tagName === 'DIALOG' && !node.open) return false
            if (node.tagName === 'DETAILS' && !node.open && element !== node && !node.querySelector('summary')?.contains(element)) return false
        }
        const rect = element.getBoundingClientRect(), view = viewport()
        return rect.width > 0 && rect.height > 0 && rect.right > view.left && rect.left < view.right && rect.bottom > view.top && rect.top < view.bottom
    }
    function blockingRoot() {
        let winner = null, level = -Infinity
        for (const element of document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"], #modal-select, .side-bar.panel-open, #menu-list.panel-open')) {
            if (!shown(element)) continue
            let z = element.tagName === 'DIALOG' ? 100000 : 0
            for (let node = element; node && node.nodeType === 1; node = node.parentElement) z = Math.max(z, parseInt(window.getComputedStyle(node).zIndex, 10) || 0)
            if (z >= level) { winner = element; level = z }
        }
        return winner
    }
    function allowed(element) {
        if (!element?.isConnected || element.closest?.('[data-fast-scroll="off"]')) return false
        const blocker = blockingRoot()
        if (blocker && element !== blocker && !blocker.contains(element)) return false
        if (isDocument(element)) return !document.documentElement.classList.contains('panel-active') && window.getComputedStyle(document.documentElement).overflowY !== 'hidden'
        return shown(element) && !/^(TEXTAREA|INPUT|SELECT)$/.test(element.tagName) && /auto|scroll|overlay/.test(window.getComputedStyle(element).overflowY)
    }
    function metrics(element) {
        const height = isDocument(element) ? (document.documentElement.clientHeight || window.innerHeight) : element.clientHeight
        const content = isDocument(element) ? Math.max(element.scrollHeight, document.body.scrollHeight) : element.scrollHeight
        const max = Math.max(0, content - height)
        return {height, content, max, top: clamp(Number(element.scrollTop) || 0, 0, max)}
    }
    function viewRect(element) {
        const view = viewport()
        let rect = isDocument(element) ? {...view} : element.getBoundingClientRect()
        let top = Math.max(view.top, rect.top), bottom = Math.min(view.bottom, rect.bottom)
        let left = Math.max(view.left, rect.left), right = Math.min(view.right, rect.right)
        if (!isDocument(element)) {
            for (let node = element.parentElement; node && node !== document.body; node = node.parentElement) {
                const style = window.getComputedStyle(node)
                if (!/hidden|clip|auto|scroll/.test(style.overflowY + style.overflowX)) continue
                const parent = node.getBoundingClientRect()
                top = Math.max(top, parent.top); bottom = Math.min(bottom, parent.bottom)
                left = Math.max(left, parent.left); right = Math.min(right, parent.right)
            }
        }
        // Reserve the floating navigation space, including its gap, even when
        // the rail sits a few pixels to the right of the navigation itself.
        if (!element.closest?.('dialog[open]')) {
            for (const nav of document.querySelectorAll('#nav, .bottom-nav, [data-fast-scroll-obstacle]')) {
                if (!shown(nav)) continue
                const style = window.getComputedStyle(nav), box = nav.getBoundingClientRect()
                if (/fixed|sticky/.test(style.position) && box.top > top && box.top < bottom && box.right > left && box.left < right) bottom = Math.min(bottom, box.top - 6)
            }
        }
        return {top: top + 8, bottom: bottom - 8, left, right: right - 1}
    }
    function labelFor(element) {
        const named = ({'catalog-results': '资料库当前页', 'modal-select-data': '资源选项',
            'artifact-character-dialog': '配装角色', 'saved-command-group': '已存指令', 'catalog-bar': '资料库当前页',
            'artifact-content': '配装', 'artifact-bar': '配装', 'menu-list': '已存指令'})[element.id] || element.getAttribute('aria-label')
        return named || (document.querySelector('.command-grid') ? '快捷指令' : '指令列表')
    }
    function currentLabel() {
        if (!owner || !geometry) return ''
        const scope = isDocument(owner) ? document : owner
        // Existing headings/items are only a reading cue; there is no alphabet
        // reordering or shortcut to unloaded resource pages.
        const nodes = scope.querySelectorAll('[data-fast-scroll-label], .generator-category-title, .generator-command-label, .artifact-character-name, .catalog-card h3, .card-title, .picker-choice .modal-select-item, details > summary')
        let chosen = '', best = Infinity
        for (const node of nodes) {
            if (rail.contains(node)) continue
            const box = node.getBoundingClientRect()
            if (box.bottom < geometry.top || box.top > geometry.bottom) continue
            const distance = Math.abs(box.top - geometry.top)
            if (distance < best && shown(node)) { best = distance; chosen = node.getAttribute('data-fast-scroll-label') || node.textContent.trim() }
        }
        return chosen.replace(/\s+/g, ' ').slice(0, 22)
    }
    function cancelDrag() {
        if (!drag) return
        const id = drag.id
        drag = null
        rail.classList.remove('is-dragging')
        try { if (rail.hasPointerCapture?.(id)) rail.releasePointerCapture(id) } catch (_) {}
    }
    function hide() {
        window.clearTimeout(hideTimer)
        cancelDrag()
        visible = false
        if (!rail) return
        rail.classList.remove('is-visible')
        rail.tabIndex = -1
        rail.setAttribute('aria-hidden', 'true')
        if (document.activeElement === rail) rail.blur()
    }
    function scheduleHide() {
        window.clearTimeout(hideTimer)
        if (!drag && document.activeElement !== rail) hideTimer = window.setTimeout(hide, HIDE_DELAY)
    }
    function clearOwner() {
        hide()
        resizeObserver?.disconnect()
        owner = null; geometry = null
    }
    function render() {
        if (!owner || !allowed(owner)) { clearOwner(); return false }
        const state = metrics(owner), rect = viewRect(owner), height = rect.bottom - rect.top
        // Avoid controls on one-screen lists and tiny keyboard-clipped areas.
        if (state.max <= 24 || height < 96 || rect.right - rect.left < 80) { clearOwner(); return false }
        const thumbHeight = clamp(height * state.height / state.content, 44, Math.max(44, height - 16))
        geometry = {...rect, height, thumbHeight, travel: height - thumbHeight, max: state.max}
        const position = state.top / state.max, percent = Math.round(position * 100)
        rail.style.top = rect.top + 'px'; rail.style.left = Math.max(rect.left, rect.right - 32) + 'px'
        rail.style.height = height + 'px'
        thumb.style.height = thumbHeight + 'px'
        thumb.style.transform = 'translateY(' + (position * geometry.travel) + 'px)'
        bubble.style.top = clamp(position * geometry.travel + thumbHeight / 2, 22, height - 22) + 'px'
        const label = currentLabel()
        bubble.textContent = (label ? label + ' · ' : '') + percent + '%'
        rail.setAttribute('aria-valuenow', String(percent))
        rail.setAttribute('aria-valuetext', (label ? label + '，' : '') + percent + '%')
        rail.setAttribute('aria-label', labelFor(owner) + '快速定位')
        return true
    }
    function show(element) {
        if (!element || destroyed) return
        if (drag && element !== owner) return
        if (owner !== element) {
            cancelDrag(); resizeObserver?.disconnect(); owner = element
            if (!owner.id) owner.id = 'fast-scroll-region-' + (++ownedId)
            rail.setAttribute('aria-controls', owner.id)
            resizeObserver?.observe(owner)
        }
        // Native dialogs live in the top layer. Keep their rail in that layer.
        const host = element.closest?.('dialog[open]') || document.body
        if (rail.parentElement !== host) host.appendChild(rail)
        if (!render()) return
        visible = true
        rail.classList.add('is-visible')
        rail.setAttribute('aria-hidden', 'false')
        rail.tabIndex = 0
        scheduleHide()
    }
    function refresh() {
        if (destroyed || frame) return
        frame = window.requestAnimationFrame(() => {
            frame = 0
            if (owner && (visible || drag)) render()
        })
    }
    function setPosition(top) {
        if (!owner || !geometry) return
        owner.scrollTop = clamp(top, 0, geometry.max)
        render()
        scheduleHide()
    }
    function pointerPosition(event) {
        if (!geometry || !drag) return
        const ratio = clamp((event.clientY - geometry.top - drag.offset) / geometry.travel, 0, 1)
        setPosition(ratio * geometry.max)
    }
    function init() {
        if (destroyed || rail) return
        rail = document.createElement('div')
        rail.className = 'command-fast-scroll'; rail.tabIndex = -1
        rail.setAttribute('role', 'scrollbar'); rail.setAttribute('aria-orientation', 'vertical')
        rail.setAttribute('aria-valuemin', '0'); rail.setAttribute('aria-valuemax', '100')
        rail.setAttribute('aria-valuenow', '0'); rail.setAttribute('aria-hidden', 'true')
        thumb = document.createElement('span'); thumb.className = 'command-fast-scroll-thumb'; thumb.setAttribute('aria-hidden', 'true')
        bubble = document.createElement('span'); bubble.className = 'command-fast-scroll-label'; bubble.setAttribute('aria-hidden', 'true')
        rail.append(thumb, bubble); document.body.appendChild(rail)
        listen(document, 'scroll', event => {
            const target = event.target === document || event.target === window ? scrollingElement() : event.target
            if (target?.nodeType === 1 && !rail.contains(target) && allowed(target)) show(target)
        }, {capture: true, passive: true})
        listen(rail, 'pointerdown', event => {
            if (!visible || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0) || !render()) return
            event.preventDefault(); event.stopPropagation(); window.clearTimeout(hideTimer)
            const current = metrics(owner).top / geometry.max * geometry.travel
            const insideThumb = event.clientY >= geometry.top + current && event.clientY <= geometry.top + current + geometry.thumbHeight
            drag = {id: event.pointerId, offset: insideThumb ? event.clientY - geometry.top - current : geometry.thumbHeight / 2}
            rail.classList.add('is-dragging')
            try { rail.setPointerCapture(event.pointerId) } catch (_) {}
            pointerPosition(event)
        })
        listen(rail, 'pointermove', event => { if (drag && drag.id === event.pointerId) { event.preventDefault(); pointerPosition(event) } })
        listen(rail, 'pointerup', event => {
            if (!drag || drag.id !== event.pointerId) return
            pointerPosition(event); cancelDrag(); scheduleHide()
        })
        listen(rail, 'pointercancel', () => hide())
        listen(rail, 'lostpointercapture', () => { if (drag) hide() })
        listen(rail, 'keydown', event => {
            if (!visible || !render()) return
            const state = metrics(owner)
            const destinations = {ArrowUp: state.top - 56, ArrowDown: state.top + 56, PageUp: state.top - state.height * .8,
                PageDown: state.top + state.height * .8, Home: 0, End: state.max}
            if (Object.prototype.hasOwnProperty.call(destinations, event.key)) { event.preventDefault(); setPosition(destinations[event.key]) }
            if (event.key === 'Escape') { event.preventDefault(); hide() }
        })
        listen(rail, 'focus', () => window.clearTimeout(hideTimer))
        listen(rail, 'blur', scheduleHide)
        listen(window, 'resize', refresh)
        listen(window, 'pagehide', clearOwner)
        listen(document, 'visibilitychange', () => { if (document.hidden) clearOwner() })
        if (window.visualViewport) { listen(window.visualViewport, 'resize', refresh); listen(window.visualViewport, 'scroll', refresh) }
        if (window.ResizeObserver) resizeObserver = new window.ResizeObserver(refresh)
        mutationObserver = new window.MutationObserver(changes => {
            if (changes.some(change => change.target !== rail && !rail.contains(change.target) &&
                !(change.type === 'childList' && [...change.addedNodes, ...change.removedNodes].every(node => node === rail)))) refresh()
        })
        mutationObserver.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open', 'aria-hidden']})
    }
    window.CommandFastScroll = {
        refresh, hide,
        destroy() { destroyed = true; clearOwner(); window.cancelAnimationFrame(frame); mutationObserver?.disconnect(); listeners.splice(0).forEach(remove => remove()); rail?.remove() },
        getState() { return {visible, dragging: !!drag, container: owner?.id || null} }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true})
    else init()
})(window, document)
