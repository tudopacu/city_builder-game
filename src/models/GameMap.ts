import {Tile} from "./Tile";

export interface MapSummary {
    id: number;
    name: string;
}

export interface AtlasMarker extends MapSummary {
    atlas_longitude: number;
    atlas_latitude: number;
    icon_url?: string;
}

export interface GameMap extends MapSummary {
    image_url?: string;
    width: number;
    length: number;
    terrains: Tile[];
}
