// An expanded item's description fills the space its layout leaves it (the style sizes it, and its size containment
// keeps its text from stretching it), and stops after the lines that fit there with an ellipsis. A ResizeObserver
// reports each description's size after layout, so counting the lines forces no layout of its own, and a count that
// changes no size reports nothing new.
const LINES_PROPERTY = '--previewDescriptionLines'

const observer: ResizeObserver | null = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(entries => {
    let lineHeight = 0
    for (const entry of entries) {
        const height = entry.contentRect.height
        // Hidden while its item is collapsed
        if (!height) continue

        const description = entry.target as HTMLElement
        if (!lineHeight) lineHeight = parseFloat(getComputedStyle(description).lineHeight)
        if (!lineHeight) return

        // A pixel of slack keeps a fractional height from losing a line that fits
        const lines = String(Math.max(1, Math.floor((height + 1) / lineHeight)))
        if (description.style.getPropertyValue(LINES_PROPERTY) !== lines)
            description.style.setProperty(LINES_PROPERTY, lines)
    }
})

export function clampDescription(description: Element | null): void {
    if (description) observer?.observe(description)
}

// Drops the descriptions of a list that was cleared or closed
export function resetDescriptionClamp(): void {
    observer?.disconnect()
}
