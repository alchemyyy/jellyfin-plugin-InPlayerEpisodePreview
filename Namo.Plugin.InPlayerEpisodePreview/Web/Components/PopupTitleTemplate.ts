import {BaseTemplate} from "./BaseTemplate";
import {ProgramDataStore} from "../Services/ProgramDataStore";
import {Group} from "../Models/PreviewData/Group";
import {renderWatchedCountInto} from "../Services/DataFetcher";

// The popup's header: the group (season) shown, or the container (series) where the style shows that instead. The
// container title comes first so the style can hide the group title after it.
export class PopupTitleTemplate extends BaseTemplate {
    constructor(container: HTMLElement, positionAfterIndex: number, private programDataStore: ProgramDataStore) {
        super(container, positionAfterIndex)
        this.setElementId('popupTitleContainer')
    }

    getTemplate(): string {
        return `
            <div id="${this.getElementId()}" class="listItem previewPopupTitle">
                <span id="popupTitleSwitchIcon" class="actionsheetMenuItemIcon listItemIcon listItemIcon-transparent material-icons keyboard_backspace ${this.programDataStore.groups.length > 1 ? '' : 'hide'}"></span>
                <h1 class="actionSheetTitle previewPopupContainerTitle"></h1>
                <h1 class="actionSheetTitle previewPopupGroupTitle"></h1>
                ${this.programDataStore.pluginSettings.ShowWatchedCount ? '<div class="previewGroupWatchedCount"></div>' : ''}
            </div>
        `
    }

    public render(clickHandler: Function) {
        const renderedElement = this.addElementToContainer()
        renderedElement.addEventListener('click', (e) => clickHandler(e))
    }

    public setText(text: string) {
        this.setHeading('.previewPopupGroupTitle', text)
    }

    public setContainerText(text: string) {
        this.setHeading('.previewPopupContainerTitle', text)
    }

    public isSwitchIcon(target: EventTarget | null): boolean {
        return !!this.getElement().querySelector('#popupTitleSwitchIcon')?.contains(target as Node)
    }

    public setSwitchable(switchable: boolean) {
        this.getElement().querySelector<HTMLElement>('#popupTitleSwitchIcon')?.classList.toggle('hide', !switchable)
    }

    public setWatchedCount(group: Group) {
        const watchedCountElement = this.getElement().querySelector<HTMLElement>('.previewGroupWatchedCount')
        if (watchedCountElement) renderWatchedCountInto(this.programDataStore, watchedCountElement, group)
    }
    
    public setVisible(isVisible: boolean) {
        this.getElement().classList.toggle('hide', !isVisible)
    }

    private setHeading(selector: string, text: string) {
        const heading = this.getElement().querySelector<HTMLElement>(selector)
        heading.textContent = text
        heading.title = text
    }
}
