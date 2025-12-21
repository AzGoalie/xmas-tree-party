export type OrnamentShape =
  | "sphere"
  | "box"
  | "octahedron"
  | "cone"
  | "icosphere";

export interface OrnamentData {
  id: string;
  name: string;
  shape: OrnamentShape;
  baseColor: string;
  textureDataUrl: string; // Base64 image from canvas
  position: [number, number, number];
}

export type AppMode = "viewing" | "workshop" | "placing";

export interface DrawingToolState {
  color: string;
  brushSize: number;
  mode: "brush" | "eraser";
}

export interface ConnectedMessage {
  type: "connected";
  roomName: string;
  ornaments: OrnamentData[];
}

export interface OrnamentMessage {
  type: "ornament";
  data: OrnamentData;
}

export interface CursorMessage {
  type: "cursor";
  id: string;
  x: number;
  y: number;
}

export type Message = ConnectedMessage | OrnamentMessage | CursorMessage;
