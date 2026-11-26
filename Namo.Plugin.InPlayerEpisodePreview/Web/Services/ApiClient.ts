/**
 * Imports most properties from the Jellyfin ApiClient which is available with the WebClient
 * https://github.com/jellyfin/jellyfin-web/blob/master/src/apiclient.d.ts
 */
declare global {
    // A message of the server's websocket
    type WebSocketMessage = {
        MessageType: string
        Data: unknown
    }

    const ApiClient: {
        ajax(request: any): Promise<any>
        deviceId(): string
        getCurrentUserId(): string
        getItem(userId: string, itemId: string): Promise<{ Type?: string }>
        getUrl(name: string, params?: any, serverAddress?: string): string
        // Jellyfin Web 12: subscribes the handler to the websocket's messages of the given types; returns the function
        // that unsubscribes it
        subscribe?(messageTypes: string[], handler: (message: WebSocketMessage) => void): () => void
        // Jellyfin Web 12: the SDK behind the ApiClient, whose websocket hands each message to the handlers subscribed
        // to its type
        _sdk?: { webSocket?: { subscriptions?: Map<string, Array<(message: WebSocketMessage) => void>> } }
    }

    const Events: {
        on(source: object, type: string, handler: (event: { type: string }, ...args: any[]) => void): void
        off(source: object, type: string, handler: (event: { type: string }, ...args: any[]) => void): void
        trigger(source: object, type: string, args?: any[]): void
    }
}

export {}
