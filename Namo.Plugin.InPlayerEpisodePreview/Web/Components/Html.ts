const HTML_ESCAPES: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}

// Makes text safe to place in markup, as content or as an attribute value
export function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, character => HTML_ESCAPES[character])
}
