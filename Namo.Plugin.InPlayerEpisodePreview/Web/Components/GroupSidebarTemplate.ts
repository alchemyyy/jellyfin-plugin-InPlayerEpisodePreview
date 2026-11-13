import {Group} from "../Models/PreviewData/Group";
import {escapeHtml} from "./Html";

const CURRENT_CLASS = 'previewListItem-current'

// The groups (seasons) in a sidebar beside the item list, shown while the popup has room for both. The group the
// list shows keeps the hover backdrop.
export class GroupSidebarTemplate {
    private groups: Group[] = []

    constructor(private sidebar: HTMLElement, onSelect: (group: Group) => void) {
        sidebar.addEventListener('click', (e: MouseEvent): void => {
            e.stopPropagation()
            const entry = (e.target as Element).closest<HTMLElement>('[data-id]')
            const group = entry && !entry.classList.contains(CURRENT_CLASS) ? this.groups.find(g => g.groupId === entry.dataset.id) : undefined
            if (group) onSelect(group)
        })
    }

    public render(groups: Group[], activeGroupId: string): void {
        this.groups = [...groups].sort((a, b) => a.indexNumber - b.indexNumber)
        // language=HTML
        this.sidebar.innerHTML = this.groups.map(group => {
            const name = escapeHtml(group.groupName ?? '')
            return `
                <button type="button"
                        class="listItem listItem-button actionSheetMenuItem emby-button previewListItem previewSidebarGroup${group.groupId === activeGroupId ? ` ${CURRENT_CLASS}` : ''}"
                        data-id="${group.groupId}">
                    <div class="listItemBody actionsheetListItemBody">
                        <span class="actionSheetItemText" title="${name}">${name}</span>
                    </div>
                </button>
            `
        }).join('')
    }

    public setActive(groupId: string): void {
        for (const entry of Array.from(this.sidebar.children) as HTMLElement[])
            entry.classList.toggle(CURRENT_CLASS, entry.dataset.id === groupId)
    }
}
