import type { Change, Design, OrnamentData, PlacedOrnament } from "./types";

export type StoredOrnament = PlacedOrnament & {
  ownerKey?: string;
  textureVersion?: OrnamentData["textureVersion"];
  originalPosition?: PlacedOrnament["position"];
};

// Use a separate identity in every room. Fall back to this page's lifetime
// if the browser has disabled storage.
const temporary = new Map<string, string>();
export function randomId() {
  return (
    crypto.randomUUID?.() ??
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("")
  );
}

export function roomKey(room: string) {
  const name = "tree-party:owner:" + room;
  try {
    const saved = localStorage.getItem(name);
    if (isRoomKey(saved)) return saved;
    const key = randomId();
    localStorage.setItem(name, key);
    return key;
  } catch {
    if (!temporary.has(name)) temporary.set(name, randomId());
    return temporary.get(name)!;
  }
}

export function isRoomKey(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9-]{32,36}$/i.test(value);
}

export function forViewer(
  {
    ownerKey,
    textureVersion = 2,
    id,
    position,
    name,
    shape,
    baseColor,
    textureDataUrl,
    size,
  }: StoredOrnament,
  key?: string,
): OrnamentData {
  const access = !ownerKey ? "shared" : ownerKey === key ? "mine" : "guest";
  return {
    id,
    position,
    name,
    shape,
    baseColor,
    textureDataUrl,
    textureVersion,
    access,
    ...(size === undefined ? {} : { size }),
  };
}

// Ornaments saved before sizes existed have no size and stay standard.
export const ornamentSize = { min: 0.3, max: 1.3, standard: 1 };
function validSize(size: unknown) {
  return (
    typeof size === "number" &&
    size >= ornamentSize.min &&
    size <= ornamentSize.max
  );
}

export function validPosition(
  position: unknown,
): position is PlacedOrnament["position"] {
  return (
    Array.isArray(position) &&
    position.length === 3 &&
    position.every(Number.isFinite)
  );
}

// Allowlist the editable fields. A move cannot overwrite someone else's
// artwork, and saving a design cannot undo a more recent move.
function design(data: Design): Design | undefined {
  const { name, baseColor, shape, textureDataUrl, size } = data;
  if (
    (size !== undefined && !validSize(size)) ||
    typeof name !== "string" ||
    name.length > 30 ||
    !["sphere", "box", "octahedron", "cone", "icosphere"].includes(shape) ||
    typeof baseColor !== "string" ||
    !/^#[0-9a-f]{6}$/i.test(baseColor) ||
    typeof textureDataUrl !== "string" ||
    textureDataUrl.length > 125000 ||
    (textureDataUrl && !/^data:image\/(png|webp);base64,/.test(textureDataUrl))
  )
    return;
  return {
    name,
    baseColor,
    shape,
    textureDataUrl,
    ...(size === undefined ? {} : { size }),
  };
}

// undefined rejects the action, null deletes, otherwise persist the result.
export function applyChange(
  current: StoredOrnament | undefined,
  key: string,
  change: Change,
): StoredOrnament | null | undefined {
  if (!key) return;
  if (change.type === "create") {
    if (current || !change.data || !validPosition(change.data.position)) return;
    const fields = design(change.data);
    if (!fields) return;
    return {
      ...fields,
      id: change.data.id,
      position: change.data.position,
      ownerKey: key,
      textureVersion: 2,
    };
  }
  if (!current || current.id !== change.id) return;
  if (current.ownerKey && current.ownerKey !== key) return;
  if (change.type === "move" && validPosition(change.position)) {
    return { ...current, position: change.position };
  }
  if (!current.ownerKey) return;
  if (change.type === "delete") return null;
  if (change.type === "edit" && change.data) {
    const fields = design(change.data);
    if (fields) return { ...current, ...fields };
  }
}
