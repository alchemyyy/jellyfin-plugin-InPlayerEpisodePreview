import {BaseTemplate} from "./BaseTemplate";
import {closePreviewPopup, placePreviewPopup, PREVIEW_POPUP_ID} from "../Services/PreviewPopup";

// The popup's shell: a layer over the window that lets clicks through, holding the dialog with its header (added
// later as its first child), the group sidebar and the item list
export class DialogContainerTemplate extends BaseTemplate {
    popupContentContainerId = 'popupContentContainer'
    popupFocusContainerId = 'popupFocusContainer'
    popupGroupSidebarId = 'popupGroupSidebar'

    constructor(container: HTMLElement) {
        super(container, -1);
        this.setElementId(PREVIEW_POPUP_ID);
    }

    getTemplate(): string {
        // language=HTML
        return `
            <div id="${this.getElementId()}">
                <div id="${this.popupFocusContainerId}" class="focuscontainer dialog previewPopup">
                    <div class="previewPopupBody">
                        <div id="${this.popupGroupSidebarId}" class="previewGroupSidebar"></div>
                        <div id="${this.popupContentContainerId}" class="scrollY previewPopupScroller"></div>
                    </div>
                </div>
            </div>
        `;
    }

    // Placed before it joins the page, so it shows in its place from its first frame
    public render(): void {
        closePreviewPopup()

        const holder = document.createElement('div')
        holder.innerHTML = this.getTemplate()
        const layer = holder.firstElementChild as HTMLElement
        placePreviewPopup(layer)
        this.getContainer().appendChild(layer)
    }

    public get dialog(): HTMLElement {
        return document.getElementById(this.popupFocusContainerId)
    }

    public get content(): HTMLElement {
        return document.getElementById(this.popupContentContainerId)
    }

    public get sidebar(): HTMLElement {
        return document.getElementById(this.popupGroupSidebarId)
    }
}
