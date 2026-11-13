import {FavoriteIconTemplate} from "./QuickActions/FavoriteIconTemplate"
import {PlayStateIconTemplate} from "./QuickActions/PlayStateIconTemplate"
import {PlayIconTemplate} from "./QuickActions/PlayIconTemplate"
import {PlaybackHandler} from "../Services/PlaybackHandler"
import {ItemDetailsTemplate} from "./ItemDetails"
import {ProgramDataStore} from "../Services/ProgramDataStore"
import {PreviewItem} from "../Models/PreviewData/PreviewItem"
import {ItemType} from "../Models/ItemType"
import {adjustWatchedCount, togglePlayedStateLocally, updateBlurDom} from "../Services/DataFetcher"
import {ExpandedItemLayout} from "../Models/ExpandedItemLayout"
import {carryPositionOver, VersionSelectTemplate} from "./VersionSelectTemplate"
import {ItemVersion} from "../Models/PreviewData/ItemVersion"
import {clampDescription} from "../Services/DescriptionClamp"
import {closePreviewPopup} from "../Services/PreviewPopup"
import {escapeHtml} from "./Html"

export const EXPANDED_CLASS = 'previewListItem-expanded'
// The playing item keeps the hover backdrop
const CURRENT_CLASS = 'previewListItem-current'

// Shows/hides the "start playback" overlay for a rendered list item, and marks it as the playing one
export const setItemOverlayActive = (itemId: string, isActive: boolean): void => {
    document.getElementById(`item-${itemId}`)?.classList.toggle(CURRENT_CLASS, isActive)
    document.getElementById(`cardOverlay-${itemId}`)?.classList.toggle('hide', isActive)
    document.getElementById(`playButton-${itemId}`)?.toggleAttribute('disabled', isActive)
}

// Updates or creates the progress bar of a rendered list item
export const updateItemProgressDom = (itemId: string, percentage: number): void => {
    const foreground = document.getElementById(`item-${itemId}`)?.querySelector<HTMLElement>('.itemProgressBarForeground')
    if (foreground) {
        foreground.style.width = `${percentage}%`
        return
    }

    const scalable = document.getElementById(`previewItemImageCard-${itemId}`)?.parentElement
    if (!scalable || !percentage) return
    scalable.querySelector('#cardOverlay-' + itemId)?.insertAdjacentHTML('beforebegin',
        `<div class="innerCardFooter fullInnerCardFooter innerCardFooterClear itemProgressBar">
            <div class="itemProgressBarForeground" style="width:${percentage}%;"></div>
        </div>`)
}

// Index number span for the title row, e.g. "<span>1</span>" or "<span>1-2</span>" for a multi-episode file.
// Empty for Movies, or items without an IndexNumber.
const indexNumberHtml = (item: PreviewItem, groupType: ItemType): string => {
    if (!item.IndexNumber || groupType === ItemType.Movie) return ''
    
    if (item.IndexNumberEnd && item.IndexNumberEnd !== item.IndexNumber) {
        return `<span>${item.IndexNumber}-${item.IndexNumberEnd}</span>`
    }

    return `<span>${item.IndexNumber}</span>`
}

// One item of the list: a single row with its title and quick actions while collapsed; expanded, its thumbnail, title,
// description, info and quick actions, laid out by the style. Many items are built as one string and parsed at once,
// then each wires its element before the batch joins the page.
export class ListElementTemplate {
    private element: HTMLElement | null = null
    private versionSelect?: VersionSelectTemplate
    private versions: ItemVersion[] = []
    private hasUserDataPerVersion: boolean = false
    private versionsLoad?: Promise<void>
    // Version this item plays in the current session
    private playingVersionId?: string

    constructor(private item: PreviewItem, private playbackHandler: PlaybackHandler, private programDataStore: ProgramDataStore) { }

    getTemplate(): string {
        const settings = this.programDataStore.pluginSettings
        const itemId = this.item.Id
        const isPlaying = this.isPlaying
        const shouldBlur: boolean = !(settings.OnlyBlurUnwatched && this.item.UserData.Played)
        // Only takes effect while every item is force-expanded
        const useSideBySideLayout: boolean = settings.ExpandAllItems && settings.ExpandedItemLayout === ExpandedItemLayout.SideBySide
        const indexNumber: string = indexNumberHtml(this.item, this.programDataStore.type)
        const name: string = escapeHtml(this.item.Name ?? '')

        const classes: string = [
            'listItem listItem-button actionSheetMenuItem emby-button previewListItem previewMediaItem',
            settings.ExpandAllItems || isPlaying ? EXPANDED_CLASS : '',
            useSideBySideLayout ? 'previewListItem-sideBySide' : '',
            isPlaying ? CURRENT_CLASS : ''
        ].filter(Boolean).join(' ')

        const quickActions: string = (settings.ExpandAllItems ? '' : new PlayIconTemplate(null, -1, this.item, isPlaying).getTemplate())
            + new PlayStateIconTemplate(null, -1, this.item).getTemplate()
            + new FavoriteIconTemplate(null, -1, this.item).getTemplate()

        // language=HTML
        const imageCard: string = `
            <div class="card overflowBackdropCard card-hoverable card-withuserdata previewItemImageCard">
                <div class="cardBox">
                    <div class="cardScalable">
                        <div class="cardPadder cardPadder-overflowBackdrop lazy-hidden-children">
                            <span class="cardImageIcon material-icons tv" aria-hidden="true"></span>
                        </div>
                        <button id="previewItemImageCard-${itemId}"
                                class="cardImageContainer cardContent itemAction lazy blurhashed lazy-image-fadein-fast ${settings.BlurThumbnail && shouldBlur ? 'blur' : ''}"
                                data-action="link"
                                style="background-image: url('../Items/${itemId}/Images/Primary?tag=${this.item.PrimaryImageTag}')">
                        </button>
                        ${settings.ShowWatchProgress && this.item.UserData.PlayedPercentage ?
                            `<div class="innerCardFooter fullInnerCardFooter innerCardFooterClear itemProgressBar">
                                <div class="itemProgressBarForeground"
                                    style="width:${this.item.UserData.PlayedPercentage}%;">
                                </div>
                            </div>` : ''
                        }
                        <div id="cardOverlay-${itemId}"
                             class="cardOverlayContainer itemAction ${isPlaying ? 'hide' : ''}"
                             data-action="link">
                            <button id="start-item-${itemId}"
                                    is="paper-icon-button-light"
                                    class="cardOverlayButton cardOverlayButton-hover itemAction paper-icon-button-light cardOverlayFab-primary"
                                    data-action="resume">
                                <span class="material-icons cardOverlayButtonIcon cardOverlayButtonIcon-hover play_arrow"
                                    aria-hidden="true"></span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `

        // language=HTML
        return `
            <div id="item-${itemId}" class="${classes}" data-id="${itemId}">
                ${imageCard}
                <button class="listItem previewItemTitle${indexNumber ? '' : ' previewItemTitle-noIndex'}" type="button">
                    ${indexNumber}
                    <div class="listItemBody actionsheetListItemBody">
                        <span class="actionSheetItemText" title="${name}">${name}</span>
                    </div>
                </button>
                <span class="previewItemDescription ${settings.BlurDescription && shouldBlur ? 'blur' : ''}">${this.item.Description ?? ''}</span>
                ${new ItemDetailsTemplate(null, -1, this.item).getTemplate()}
                <div class="previewQuickActionContainer flex">${quickActions}</div>
            </div>
        `
    }

    // Wires the item's element before it joins the page
    public bind(element: HTMLElement, onSelect: (template: ListElementTemplate) => void): void {
        this.element = element
        element.addEventListener('click', (e: MouseEvent) => {
            e.stopPropagation()
            onSelect(this)
        })

        element.querySelector(`#playStateButton-${this.item.Id}`)?.addEventListener('click', (e: MouseEvent) => {
            e.stopPropagation()
            togglePlayedStateLocally(this.programDataStore, this.item.Id)
        })

        element.querySelector('.previewItemDescription')
            ?.addEventListener('click', (e: MouseEvent) => e.stopPropagation())

        const startPlayback = (e: MouseEvent): void => {
            e.stopPropagation()
            if (this.versions.length) {
                this.playSelectedVersion()
                return
            }

            void this.playbackHandler.play(this.item.Id, this.item.UserData.PlaybackPositionTicks)
            if (this.programDataStore.pluginSettings.AutoClosePreview)
                closePreviewPopup()
        }
        element.querySelector(`#start-item-${this.item.Id}`)?.addEventListener('click', startPlayback)
        element.querySelector(`#playButton-${this.item.Id}`)?.addEventListener('click', startPlayback)

        if (this.programDataStore.pluginSettings.ShowAlternateVersions && (this.item.MediaSourceCount ?? 0) > 1)
            this.renderVersionSelect()
    }

    // Starts what needs the element in the page: its description's clamp, and an expanded item's versions
    public attached(): void {
        clampDescription(this.element.querySelector('.previewItemDescription'))
        if (this.isExpanded) this.ensureVersionsLoaded()
    }

    public get itemElement(): HTMLElement | null {
        return this.element
    }

    public get isExpanded(): boolean {
        return !!this.element?.classList.contains(EXPANDED_CLASS)
    }

    public expand(): void {
        this.element.classList.add(EXPANDED_CLASS)
        this.ensureVersionsLoaded()
    }

    // Versions load once the item gets expanded
    private ensureVersionsLoaded(): void {
        if (!this.versionSelect || this.versionsLoad) return
        this.versionsLoad = this.loadVersions()
    }

    private get isPlaying(): boolean {
        return this.item.Id === this.programDataStore.activeMediaSourceId
    }

    private renderVersionSelect(): void {
        const detailsElement = this.element.querySelector<HTMLElement>(`#item-${this.item.Id}-details`)
        if (!detailsElement) return

        this.versionSelect = new VersionSelectTemplate(detailsElement, detailsElement.children.length - 1, this.item.Id, this.item.MediaSourceCount)
        this.versionSelect.render(
            (versionId: string) => this.showVersion(versionId),
            () => this.playSelectedVersion())
    }

    private async loadVersions(): Promise<void> {
        const result = await this.playbackHandler.getVersions(this.item.Id)
        if (!result || result.Versions.length < 2) {
            this.versionSelect.remove()
            return
        }

        this.versions = result.Versions
        this.hasUserDataPerVersion = result.HasUserDataPerVersion
        // Unknown playing version: first one is the server's default
        const selectedVersion = (this.isPlaying && this.versions.find(v => v.Id === result.ActiveVersionId)) || this.versions[0]
        this.versionSelect.setVersions(this.versions, selectedVersion.Id)

        if (this.isPlaying) {
            const item = this.programDataStore.getItemById(this.item.Id)
            if (item) this.setPlayingVersion(selectedVersion, item.UserData.PlaybackPositionTicks)
        }
        this.showVersion(selectedVersion.Id)
    }

    private playSelectedVersion(): void {
        const version = this.versions.find(v => v.Id === this.versionSelect.selectedVersionId)
        if (!version) return

        const isPlaying = this.isPlaying
        if (isPlaying && version.Id === this.playingVersionId) return

        const videoElement = document.querySelector<HTMLVideoElement>('video.htmlvideoplayer')
        const positionTicks = isPlaying && videoElement
            ? Math.floor(videoElement.currentTime * 10_000_000)
            : version.Item.UserData.PlaybackPositionTicks

        // Item becomes the playing one, its store data must match the started version for progress tracking
        this.setPlayingVersion(version, positionTicks)
        this.showVersion(version.Id)

        void this.playbackHandler.play(this.item.Id, positionTicks, version.Id)
        if (this.programDataStore.pluginSettings.AutoClosePreview)
            closePreviewPopup()
    }

    // Stores runtime, progress and played state of the playing version on this item
    private setPlayingVersion(version: ItemVersion, positionTicks: number): void {
        this.playingVersionId = version.Id
        this.versionSelect.setPlayingVersion(version.Id)

        const item = this.programDataStore.getItemById(this.item.Id)
        if (!item) return

        const runTimeTicks = version.Item.RunTimeTicks || item.RunTimeTicks
        const played = version.Item.UserData.Played
        this.programDataStore.updateItem({
            ...item,
            RunTimeTicks: runTimeTicks,
            UserData: {
                ...item.UserData,
                PlaybackPositionTicks: positionTicks,
                PlayedPercentage: runTimeTicks ? (positionTicks / runTimeTicks) * 100 : item.UserData.PlayedPercentage,
                Played: played
            }
        })
        adjustWatchedCount(this.programDataStore, item, item.UserData.Played, played, item.UserData.PlaybackPositionTicks, positionTicks)
    }

    // Renders the given version's data into this item. Display only, playback stays untouched.
    private showVersion(versionId: string): void {
        const version = this.versions.find(v => v.Id === versionId)
        const element = this.element
        if (!version || !element?.isConnected) return

        const isPlayingVersion = this.isPlaying && version.Id === this.playingVersionId
        const storeItem = this.programDataStore.getItemById(this.item.Id) ?? this.item
        const displayItem: PreviewItem = isPlayingVersion
            ? { ...version.Item, Id: this.item.Id, RunTimeTicks: storeItem.RunTimeTicks, UserData: storeItem.UserData }
            : this.isPlaying
                ? carryPositionOver({ ...version.Item, Id: this.item.Id }, storeItem.UserData.PlaybackPositionTicks)
                : { ...version.Item, Id: this.item.Id }

        const title = element.querySelector('.previewItemTitle .actionSheetItemText')
        if (title) title.textContent = displayItem.Name ?? ''
        
        const detailsElement = element.querySelector(`#item-${this.item.Id}-details`)
        const versionRow = this.versionSelect.getElement()
        if (detailsElement && versionRow) {
            const detailsContainer = document.createElement('div')
            new ItemDetailsTemplate(detailsContainer, -1, displayItem).render()
            Array.from(detailsElement.children).filter(child => child !== versionRow).forEach(child => child.remove())
            versionRow.before(...Array.from(detailsContainer.firstElementChild.children))
        }

        // Version without own image keeps the listed item's image
        const [imageItemId, imageTag] = version.Item.PrimaryImageTag
            ? [version.Item.Id, version.Item.PrimaryImageTag]
            : [this.item.Id, this.item.PrimaryImageTag]
        const imageCard = element.querySelector<HTMLElement>(`#previewItemImageCard-${this.item.Id}`)
        if (imageCard) imageCard.style.backgroundImage = `url('../Items/${imageItemId}/Images/Primary?tag=${imageTag}')`

        const description = element.querySelector('.previewItemDescription')
        if (description) description.innerHTML = displayItem.Description ?? ''

        if (this.programDataStore.pluginSettings.ShowWatchProgress)
            updateItemProgressDom(this.item.Id, displayItem.UserData.PlayedPercentage ?? 0)
        updateBlurDom(this.programDataStore, this.item.Id, displayItem.UserData.Played)
        
        const quickActionsMatchVersion = !this.hasUserDataPerVersion || version.Id === this.item.Id
        for (const buttonId of [`playStateButton-${this.item.Id}`, `favoriteButton-${this.item.Id}`])
            element.querySelector(`#${buttonId}`)?.toggleAttribute('disabled', !quickActionsMatchVersion)

        this.versionSelect.setButtonEnabled(!isPlayingVersion)
    }
}
