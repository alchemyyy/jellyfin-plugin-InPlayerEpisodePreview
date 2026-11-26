import {EXPANDED_CLASS, ListElementTemplate} from "./Components/ListElementTemplate";
import {PreviewItem} from "./Models/PreviewData/PreviewItem";
import {ProgramDataStore} from "./Services/ProgramDataStore";
import {Group, UNKNOWN_WATCHED_COUNT} from "./Models/PreviewData/Group";
import {GroupListElementTemplate} from "./Components/GroupListElementTemplate";
import {PlaybackHandler} from "./Services/PlaybackHandler";
import {Endpoints} from "./Endpoints";
import {GroupItemsResult} from "./Models/PreviewData/GroupItemsResult";
import {ItemType} from "./Models/ItemType";
import {activateSpinner, spinnerHtml} from "./Components/Spinner";
import {updateWatchedCountDom} from "./Services/DataFetcher";
import {Logger} from "./Services/Logger";

// The backend returns Playlists/BoxSets and Folders in their own manual item/display order
// sorting should only apply for season-based (Episode) groups, where it reflects actual episode order.
const preserveBackendOrderTypes: Set<ItemType> = new Set([ItemType.Playlist, ItemType.BoxSet, ItemType.Folder, ItemType.Movie])

// Items go into the list a slice per frame, so building a long list never holds up the video: the first slice fills
// the visible part of the list at once, and each later one gets about this much of a frame
const FIRST_SLICE_SIZE = 6
const SLICE_BUDGET_MS = 6

// The list holds the loaded items between two spacers that stand in for the items not loaded yet, each the item count
// times the height of an item, so the scrollbar spans the whole group from the start. Items going in shrink the spacer
// they replace by their count.
type ItemList = {
    top: HTMLElement
    bottom: HTMLElement
    itemHeight: number
}

const SPACER_CLASS = 'previewListSpacer'

function setSpacerCount(list: ItemList, spacer: HTMLElement, count: number): void {
    spacer.dataset.count = String(Math.max(0, count))
    spacer.style.height = `${Math.max(0, count) * list.itemHeight}px`
}

const spacerCount = (spacer: HTMLElement): number => Number(spacer.dataset.count ?? 0)

export class ListElementFactory {
    constructor(private playbackHandler: PlaybackHandler, private programDataStore: ProgramDataStore, private logger: Logger) { }

    private sortItems(items: PreviewItem[]): PreviewItem[] {
        return preserveBackendOrderTypes.has(this.programDataStore.type)
            ? items
            : [...items].sort((a, b) => a.IndexNumber - b.IndexNumber)
    }

    // For Playlists/BoxSets, show the actual list position instead of the IndexNumber from their season/episode.
    private numberItems(items: PreviewItem[], offset: number): PreviewItem[] {
        return preserveBackendOrderTypes.has(this.programDataStore.type)
            ? items.map((item, i) => ({ ...item, IndexNumber: offset + i + 1, IndexNumberEnd: undefined }))
            : items
    }

    // Builds the items as one parse, wires each, and hands them over as one insertion
    private insertItems(items: PreviewItem[], parentDiv: HTMLElement, insert: (fragment: DocumentFragment) => void): void {
        const templates = items.map(item => new ListElementTemplate(item, this.playbackHandler, this.programDataStore))
        const holder = document.createElement('div')
        holder.innerHTML = templates.map(template => template.getTemplate()).join('')

        const fragment = document.createDocumentFragment()
        for (const template of templates) {
            const element = holder.firstElementChild as HTMLElement
            template.bind(element, selected => this.selectItem(selected, parentDiv))
            fragment.appendChild(element)
        }

        insert(fragment)
        for (const template of templates) template.attached()
    }

    // Runs renderSlice over [0, total) in slices sized to the frame budget from the measured cost per item, a frame
    // apart; fromEnd runs them from the last slice to the first. False when the view moved on before the end.
    private async renderInSlices(total: number, parentDiv: HTMLElement, viewToken: number, fromEnd: boolean, renderSlice: (start: number, end: number) => void): Promise<boolean> {
        let done = 0
        let msPerItem = 0
        while (done < total) {
            const count = Math.min(total - done, done === 0 ? FIRST_SLICE_SIZE : Math.max(1, Math.floor(SLICE_BUDGET_MS / msPerItem)))
            const startTime = performance.now()
            if (fromEnd) renderSlice(total - done - count, total - done)
            else renderSlice(done, done + count)
            msPerItem = Math.max((performance.now() - startTime) / count, 0.05)
            done += count

            if (done < total) {
                await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
                if (!this.programDataStore.isCurrentView(viewToken) || !parentDiv.isConnected) return false
            }
        }

        return true
    }

    private appendItems(items: PreviewItem[], parentDiv: HTMLElement, offset: number, viewToken: number, list: ItemList): Promise<boolean> {
        const numbered = this.numberItems(items, offset)
        return this.renderInSlices(numbered.length, parentDiv, viewToken, false, (start, end) =>
            this.insertItems(numbered.slice(start, end), parentDiv, fragment => {
                list.bottom.before(fragment)
                setSpacerCount(list, list.bottom, spacerCount(list.bottom) - (end - start))
            }))
    }

    // Items above the visible ones keep these where they are: the list scrolls by what each slice changes above them
    private prependItems(items: PreviewItem[], parentDiv: HTMLElement, offset: number, viewToken: number, list: ItemList): Promise<boolean> {
        const numbered = this.numberItems(items, offset)
        return this.renderInSlices(numbered.length, parentDiv, viewToken, true, (start, end) =>
            this.insertItems(numbered.slice(start, end), parentDiv, fragment => {
                const scrollHeightBefore = parentDiv.scrollHeight
                list.top.after(fragment)
                setSpacerCount(list, list.top, spacerCount(list.top) - (end - start))
                parentDiv.scrollTop += parentDiv.scrollHeight - scrollHeightBefore
            }))
    }

    // Expands a clicked item and collapses the one open before. The clicked item keeps its top edge where it was; the
    // list then scrolls only as far as needed to show all of it, never past its top edge.
    private selectItem(template: ListElementTemplate, parentDiv: HTMLElement): void {
        if (this.programDataStore.pluginSettings.ExpandAllItems || template.isExpanded) return

        const element = template.itemElement
        const offsetInList = (): number => element.getBoundingClientRect().top - parentDiv.getBoundingClientRect().top
        const offsetBefore = offsetInList()
        parentDiv.querySelectorAll(`.${EXPANDED_CLASS}`).forEach(expanded => expanded.classList.remove(EXPANDED_CLASS))
        template.expand()

        parentDiv.scrollTop += offsetInList() - offsetBefore
        const top = offsetInList()
        const clipped = top + element.offsetHeight - parentDiv.clientHeight
        if (clipped > 0 && top > 0)
            parentDiv.scrollTo({ top: parentDiv.scrollTop + Math.min(clipped, top), behavior: 'smooth' })
    }

    private createSpinnerElement(): HTMLElement {
        const spinner = document.createElement('div')
        spinner.classList.add('previewScrollSpinner')
        spinner.innerHTML = spinnerHtml()
        activateSpinner(spinner)
        return spinner
    }
    
    private attachScrollPagination(
        parentDiv: HTMLElement,
        loadPage: (startIndex: number) => Promise<GroupItemsResult>,
        viewToken: number,
        list: ItemList,
        initialTotalLoaded: number,
        initialTotalRecordCount: number,
        initialLoadedStartIndex: number
    ): void {
        const SCROLL_TRIGGER_DISTANCE_PX = 200

        let totalLoaded = initialTotalLoaded
        let totalRecordCount = initialTotalRecordCount
        let loadedStartIndex = initialLoadedStartIndex
        let loadingForward = false
        let loadingBackward = false

        const loadNextPage = async (): Promise<void> => {
            loadingForward = true
            const spinner = this.createSpinnerElement()
            list.bottom.appendChild(spinner)

            try {
                const { items, totalRecordCount: newTotalRecordCount } = await loadPage(totalLoaded)
                // The view may have moved on (e.g. back to the group list) while this page was loading.
                if (!this.programDataStore.isCurrentView(viewToken)) return

                spinner.remove()
                const offset = totalLoaded
                totalLoaded += items.length
                totalRecordCount = newTotalRecordCount
                if (!await this.appendItems(this.sortItems(items), parentDiv, offset, viewToken, list)) return
                setSpacerCount(list, list.bottom, totalRecordCount - totalLoaded)

                // The newly loaded page might still not reach the visible part of the list, so re-check right away.
                checkScrollPosition()
            } catch (ex: unknown) {
                this.logger.error(`Couldn't load next page of items (startIndex ${totalLoaded})`, ex)
                spinner.remove()
            } finally {
                loadingForward = false
            }
        }

        const loadPreviousPage = async (): Promise<void> => {
            loadingBackward = true
            const spinner = this.createSpinnerElement()
            list.top.appendChild(spinner)

            const pageSize = this.programDataStore.pluginSettings.EpisodePageSize
            const newStartIndex = Math.max(0, loadedStartIndex - pageSize)

            try {
                const { items } = await loadPage(newStartIndex)
                // The view may have moved on (e.g. back to the group list) while this page was loading.
                if (!this.programDataStore.isCurrentView(viewToken)) return

                spinner.remove()
                // A page reaching into the loaded items gives only those before them
                const newItems = this.sortItems(items).slice(0, loadedStartIndex - newStartIndex)
                loadedStartIndex = newStartIndex
                if (!await this.prependItems(newItems, parentDiv, newStartIndex, viewToken, list)) return

                checkScrollPosition()
            } catch (ex: unknown) {
                this.logger.error(`Couldn't load previous page of items (startIndex ${newStartIndex})`, ex)
                spinner.remove()
            } finally {
                loadingBackward = false
            }
        }

        // A page loads once the spacer at either end of the loaded items comes near the visible part of the list
        const checkScrollPosition = (): void => {
            if (!this.programDataStore.isCurrentView(viewToken)) {
                parentDiv.removeEventListener('scroll', checkScrollPosition)
                return
            }

            const box = parentDiv.getBoundingClientRect()
            const nearBottom = list.bottom.getBoundingClientRect().top - box.bottom <= SCROLL_TRIGGER_DISTANCE_PX
            if (!loadingForward && totalLoaded < totalRecordCount && nearBottom) {
                loadNextPage()
                return
            }

            const nearTop = box.top - list.top.getBoundingClientRect().bottom <= SCROLL_TRIGGER_DISTANCE_PX
            if (!loadingBackward && loadedStartIndex > 0 && nearTop) {
                loadPreviousPage()
            }
        }

        parentDiv.addEventListener('scroll', checkScrollPosition)
        checkScrollPosition()
    }

    // Shows a page of items and loads more as the list scrolls. The focus item, the playing one, goes in first, at
    // the top of the list, followed by the items after it; the items before it then go in above it without moving it.
    public async createLazyItemList(
        parentDiv: HTMLElement,
        loadPage: (startIndex: number) => Promise<GroupItemsResult>,
        viewToken: number,
        initialPage?: GroupItemsResult,
        initialOffset: number = 0,
        focusItemId?: string
    ): Promise<void> {
        const firstPage = initialPage ?? await loadPage(0)
        // The view may have moved on (e.g. back to the group list) while this page was loading.
        if (!this.programDataStore.isCurrentView(viewToken)) return

        const items = this.sortItems(firstPage.items)
        const focusIndex = Math.max(0, items.findIndex(item => item.Id === focusItemId))
        const list: ItemList = { top: document.createElement('div'), bottom: document.createElement('div'), itemHeight: 0 }
        list.top.className = list.bottom.className = SPACER_CLASS
        parentDiv.append(list.top, list.bottom)
        if (!await this.appendItems(items.slice(focusIndex), parentDiv, initialOffset + focusIndex, viewToken, list)) return

        // An item's height comes from those just added, without the expanded playing one where others are collapsed
        const rendered = Array.from(parentDiv.querySelectorAll<HTMLElement>('.previewMediaItem'))
        const typical = this.programDataStore.pluginSettings.ExpandAllItems
            ? rendered
            : rendered.filter(element => !element.classList.contains(EXPANDED_CLASS))
        const measured = typical.length ? typical : rendered
        list.itemHeight = measured.length ? measured.reduce((sum, element) => sum + element.offsetHeight, 0) / measured.length : 0
        // The playing item stays at the top of the view as the spacer above it grows
        setSpacerCount(list, list.top, initialOffset + focusIndex)
        parentDiv.scrollTop += list.top.offsetHeight
        setSpacerCount(list, list.bottom, firstPage.totalRecordCount - initialOffset - items.length)

        if (!await this.prependItems(items.slice(0, focusIndex), parentDiv, initialOffset, viewToken, list)) return

        this.attachScrollPagination(parentDiv, loadPage, viewToken, list, initialOffset + items.length, firstPage.totalRecordCount, initialOffset)
    }

    private async fetchGroupWatchedCount(groupId: string): Promise<{ playedItemCount: number, totalItemCount: number, playedRuntimeTicks: number, totalRuntimeTicks: number }> {
        const url = ApiClient.getUrl(`/${Endpoints.BASE}${Endpoints.GROUP_WATCHED_COUNT}`
            .replace('{userId}', ApiClient.getCurrentUserId())
            .replace('{groupId}', groupId))
        const raw = await ApiClient.ajax({ type: 'GET', url, dataType: 'json' })
        return {
            playedItemCount: raw.PlayedItemCount,
            totalItemCount: raw.TotalItemCount,
            playedRuntimeTicks: raw.PlayedRuntimeTicks,
            totalRuntimeTicks: raw.TotalRuntimeTicks
        }
    }

    public async ensureGroupWatchedCount(group: Group): Promise<Group> {
        if (group.playedItemCount !== UNKNOWN_WATCHED_COUNT) return group

        const { playedItemCount, totalItemCount, playedRuntimeTicks, totalRuntimeTicks } = await this.fetchGroupWatchedCount(group.groupId)
        this.programDataStore.setGroupWatchedCount(group.groupId, playedItemCount, totalItemCount, playedRuntimeTicks, totalRuntimeTicks)
        return { ...group, playedItemCount, totalItemCount, playedRuntimeTicks, totalRuntimeTicks }
    }

    // The list of groups (seasons) the popup shows where it has no room for the sidebar
    public createGroupElements(groups: Group[], parentDiv: HTMLElement, currentGroupId: string, onSelect: (group: Group) => void): void {
        const sortedGroups = [...groups].sort((a, b) => a.indexNumber - b.indexNumber)

        // Invalidates any item load still in progresss
        this.programDataStore.beginNewView()

        sortedGroups.forEach((group, i) => {
            new GroupListElementTemplate(parentDiv, i, group, group.groupId === currentGroupId, this.programDataStore.pluginSettings.ShowWatchedCount, this.programDataStore.pluginSettings.WatchCountDisplayMode)
                .render((e: MouseEvent): void => {
                    e.stopPropagation()
                    onSelect(group)
                })

            if (this.programDataStore.pluginSettings.ShowWatchedCount && group.playedItemCount === UNKNOWN_WATCHED_COUNT) {
                this.ensureGroupWatchedCount(group)
                    .then(updated => updateWatchedCountDom(this.programDataStore, updated))
                    .catch((ex: unknown) => this.logger.error(`Couldn't load watched count for group ${group.groupId}`, ex))
            }
        })
    }
}
