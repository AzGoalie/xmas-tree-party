export type OrnamentShape =
  | "sphere"
  | "box"
  | "octahedron"
  | "cone"
  | "icosphere";

export interface Design {
  name: string;
  shape: OrnamentShape;
  baseColor: string;
  textureDataUrl: string; // Transparent paint layer, opaque on older ornaments
  size?: number; // Scale relative to a standard ornament, 1 when missing
}

export interface PlacedOrnament extends Design {
  id: string;
  position: [number, number, number];
}

export interface OrnamentData extends PlacedOrnament {
  access: "mine" | "guest" | "shared";
  textureVersion: 1 | 2;
}

export interface DrawingToolState {
  color: string;
  brushSize: number;
  mode: "brush" | "eraser" | "star" | "heart" | "snowflake";
}

export interface ConnectedMessage {
  type: "connected";
  roomName: string;
  ornaments: OrnamentData[];
}

export type Move = {
  type: "move";
  id: string;
  position: PlacedOrnament["position"];
};
export type Removal = { type: "delete"; id: string };
export type Change =
  | { type: "create"; data: PlacedOrnament }
  | { type: "edit"; id: string; data: Design }
  | Move
  | Removal;

export type ClientMessage = { type: "join"; key: string } | Change;

export type Message =
  | ConnectedMessage
  | { type: "ornament"; data: OrnamentData; saved: boolean }
  | Move
  | Removal
  | { type: "rejected"; id: string; current?: OrnamentData };
