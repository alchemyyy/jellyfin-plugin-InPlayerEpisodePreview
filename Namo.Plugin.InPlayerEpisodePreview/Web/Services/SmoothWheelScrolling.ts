// The popup's lists scroll a fraction of what the browser would per wheel step. A mouse wheel scrolls them smoothly:
// each notch moves a target, and the list eases toward it, about 95% of the way in three time constants. Trackpads
// and fine wheels, which already scroll in small steps, move them at once. Zoom and sideways scrolling stay the
// browser's.
const TIME_CONSTANT_MS = 60
const LINE_PX = 40
// Wheel notches report about 100px; trackpads report many smaller steps
const MIN_NOTCH_PX = 50

function findScroller(target: Element | null, boundary: HTMLElement): HTMLElement | null {
    for (let element = target; element && element !== boundary.parentElement; element = element.parentElement) {
        if (element.scrollHeight > element.clientHeight) {
            const overflow = getComputedStyle(element).overflowY
            if (overflow === 'auto' || overflow === 'scroll') return element as HTMLElement
        }
    }

    return null
}

// getSensitivity gives the share of the browser's scroll distance a list scrolls
export function attachSmoothWheelScrolling(boundary: HTMLElement, getSensitivity: (scroller: HTMLElement) => number): void {
    let scroller: HTMLElement | null = null
    let target = 0
    let position = 0
    let written = 0
    let frame = 0
    let lastTime = 0

    const step = (time: number): void => {
        frame = 0
        // Anything else that moved the list, such as items added above the visible ones, moves the target along
        const drift = scroller.scrollTop - written
        if (Math.abs(drift) >= 1) {
            target += drift
            position += drift
        }

        target = Math.min(Math.max(target, 0), Math.max(scroller.scrollHeight - scroller.clientHeight, 0))
        const elapsed = lastTime ? time - lastTime : 16
        lastTime = time
        position += (target - position) * (1 - Math.exp(-elapsed / TIME_CONSTANT_MS))
        if (Math.abs(target - position) < 0.5) position = target

        scroller.scrollTop = position
        written = scroller.scrollTop
        if (position !== target) frame = requestAnimationFrame(step)
    }

    boundary.addEventListener('wheel', (event: WheelEvent): void => {
        if (event.ctrlKey || event.shiftKey || !event.deltaY) return

        const next = findScroller(event.target as Element, boundary)
        if (!next) return

        // A new list, or one that moved by other means since, starts from where it is; otherwise the target keeps
        // the fraction of a pixel the list could not show, so slow trackpad scrolling still adds up
        if (next !== scroller || (!frame && Math.abs(next.scrollTop - written) >= 1)) {
            scroller = next
            target = position = written = next.scrollTop
            lastTime = 0
        } else if (!frame) {
            lastTime = 0
        }

        const notch = event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL || Math.abs(event.deltaY) >= MIN_NOTCH_PX
        const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE_PX : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? scroller.clientHeight : 1
        const nextTarget = Math.min(Math.max(target + getSensitivity(scroller) * event.deltaY * unit, 0), Math.max(scroller.scrollHeight - scroller.clientHeight, 0))
        if (nextTarget === target && !frame) return

        event.preventDefault()
        target = nextTarget
        if (frame) return

        if (notch) {
            frame = requestAnimationFrame(step)
        } else {
            scroller.scrollTop = target
            position = target
            written = scroller.scrollTop
        }
    }, { passive: false })
}
