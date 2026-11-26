import {resetDescriptionClamp} from "./DescriptionClamp"

export const PREVIEW_POPUP_ID = 'previewPopup'
export const PREVIEW_BUTTON_ID = 'popupPreviewButton'
// Room between the popup's bottom edge and the player's timeline, in pixels
const TIMELINE_GAP_PX = 4

export function closePreviewPopup(): void {
    document.getElementById(PREVIEW_POPUP_ID)?.remove()
    resetDescriptionClamp()
}

// The popup's bottom edge sits just above the player's timeline; without a visible timeline the style's default holds
export function placePreviewPopup(layer: HTMLElement): void {
    const slider = document.querySelector('[data-type="video-osd"]:not(.hide) .osdPositionSlider')
    const timeline = slider?.closest('.sliderContainer') ?? slider
    if (!timeline?.getClientRects().length) {
        layer.style.removeProperty('--previewPopupBottom')
        return
    }

    const bottom = document.documentElement.clientHeight - timeline.getBoundingClientRect().top + TIMELINE_GAP_PX
    layer.style.setProperty('--previewPopupBottom', `${Math.round(bottom)}px`)
}

window.addEventListener('resize', (): void => {
    const layer = document.getElementById(PREVIEW_POPUP_ID)
    if (layer) placePreviewPopup(layer)
})

// The popup lets clicks outside it through: a press outside closes it, and a click on a button, link or field then
// reaches it, so another of the player's buttons opens its menu straight away. A click on the popup's own button, or
// anywhere else, such as on the playing video, which would pause it, only closes the popup. The window sees the click
// before any document listener.
const CLICK_THROUGH_TARGETS = 'button, a[href], input, select, textarea, label, [role="button"]'
let swallowedClickTarget: Element | null = null

document.addEventListener('pointerdown', (event: PointerEvent): void => {
    const layer = document.getElementById(PREVIEW_POPUP_ID)
    const target = event.target as Element
    if (!layer || layer.contains(target)) return

    const control = target.closest?.(CLICK_THROUGH_TARGETS) ?? null
    const previewButton = document.getElementById(PREVIEW_BUTTON_ID)
    if (control && previewButton?.contains(control)) {
        swallowedClickTarget = previewButton
    } else if (control) {
        swallowedClickTarget = null
    } else {
        swallowedClickTarget = target
        // The player pauses on the press itself, before any click
        event.stopPropagation()
    }

    closePreviewPopup()
}, true)

window.addEventListener('click', (event: MouseEvent): void => {
    if (!event.isTrusted) return

    const target = swallowedClickTarget
    swallowedClickTarget = null
    if (target?.contains(event.target as Node)) {
        event.preventDefault()
        event.stopPropagation()
    }
}, true)

document.addEventListener('keydown', (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !document.getElementById(PREVIEW_POPUP_ID)) return

    event.preventDefault()
    event.stopPropagation()
    closePreviewPopup()
}, true)
