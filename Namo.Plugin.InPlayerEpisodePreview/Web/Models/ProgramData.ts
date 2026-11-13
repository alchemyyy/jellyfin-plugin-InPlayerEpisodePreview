import {Group} from "./PreviewData/Group";
import {ItemType} from "./ItemType";
import {PluginSettings} from "./PluginSettings";
import {ServerSettings} from "./ServerSettings";

export type ProgramData = {
    activeMediaSourceId: string
    activeGroupId: string
    type: ItemType
    // The series, collection or playlist the groups belong to
    containerName: string
    groups: Group[]
    pluginSettings: PluginSettings,
    serverSettings: ServerSettings
}
