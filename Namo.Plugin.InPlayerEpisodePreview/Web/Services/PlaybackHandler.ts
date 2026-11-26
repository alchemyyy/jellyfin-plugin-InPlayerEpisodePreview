import {Logger} from "./Logger";
import {Endpoints} from "../Endpoints";
import {ItemVersionsResult} from "../Models/PreviewData/ItemVersion";

const PLAY_MESSAGE_TYPE = 'Play'

export class PlaybackHandler {
    constructor(private logger: Logger) { }

    // Jellyfin Web plays an item when its websocket brings a Play command. Sent through the server, the command goes to
    // the most recently active websocket of the user's session, and every tab of a browser shares that session, so the
    // item could start in another tab. Jellyfin Web 12 hands each websocket message to the handlers subscribed to its
    // type: given the command directly, its Play handler starts the item in this tab. Older web clients take the
    // command through the server.
    async play(itemId: string, startPositionTicks: number, mediaSourceId?: string): Promise<void> {
        const playHandlers = ApiClient._sdk?.webSocket?.subscriptions?.get(PLAY_MESSAGE_TYPE)
        try {
            if (playHandlers?.length) {
                const message: WebSocketMessage = {
                    MessageType: PLAY_MESSAGE_TYPE,
                    Data: { ItemIds: [itemId], PlayCommand: 'PlayNow', StartPositionTicks: startPositionTicks, MediaSourceId: mediaSourceId }
                }
                for (const handler of [...playHandlers]) handler(message)
                return
            }

            const url = ApiClient.getUrl(`/${Endpoints.BASE}${Endpoints.PLAY_MEDIA}`
                .replace('{itemId}', itemId)
                .replace('{ticks}', startPositionTicks.toString()),
                mediaSourceId ? { mediaSourceId } : undefined)
            await ApiClient.ajax({ type: 'GET', url })
        } catch (ex) {
            this.logger.error(`Couldn't start the playback of an item`, ex)
        }
    }

    async getVersions(itemId: string): Promise<ItemVersionsResult | null> {
        try {
            const url = ApiClient.getUrl(`/${Endpoints.BASE}${Endpoints.ITEM_VERSIONS}`
                .replace('{userId}', ApiClient.getCurrentUserId())
                .replace('{itemId}', itemId))

            return await ApiClient.ajax({ type: 'GET', url, dataType: 'json' })
        } catch (ex) {
            this.logger.error(`Couldn't load the versions of item ${itemId}`, ex)
            return null
        }
    }
}
