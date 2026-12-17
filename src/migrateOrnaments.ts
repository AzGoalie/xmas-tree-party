import {
  branchRadius,
  canopy,
  lowestBranch,
  onTree,
  ornamentSpacing,
} from "./canopy.ts";
import { validPosition, type StoredOrnament } from "./ownership.ts";

type Position = StoredOrnament["position"];
const spacingSquared = ornamentSpacing ** 2;

function distanceSquared(a: Position, b: Position) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}

// Some development rooms already used the new workshop before versioning.
// Recognize its wide PNGs by their IHDR dimensions without decoding the art.
function usesNewWorkshop(ornament: StoredOrnament) {
  if (ornament.ownerKey) return true;
  const url = ornament.textureDataUrl ?? "";
  if (url.startsWith("data:image/webp;")) return true;
  const png = "data:image/png;base64,";
  if (!url.startsWith(png)) return false;
  const header = url.slice(png.length, png.length + 32);
  if (!/^[a-zA-Z0-9+/]{32}$/.test(header)) return false;
  const bytes = Uint8Array.from(atob(header), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return view.getUint32(16) === 512 && view.getUint32(20) === 256;
}

// Sample roughly every tenth of a world unit, including the canopy edges.
// Only needed when the original arrangement would cause a collision.
function branches() {
  const slots = [];
  const rows = Math.ceil(canopy.height / 0.1);
  for (let row = 0; row <= rows; row++) {
    const y = lowestBranch + (canopy.height * row) / rows;
    const count = Math.ceil((2 * Math.PI * branchRadius(y)) / 0.1);
    for (let i = 0; i < count; i++) {
      slots.push({
        position: onTree((2 * Math.PI * i) / count, y),
        clearance: Infinity,
      });
    }
  }
  return slots;
}

// Return only changed records. The presence of a texture version means the
// placement has already been handled, even if a friend has since moved it.
export function migrateOrnaments(items: StoredOrnament[]) {
  const changes: StoredOrnament[] = [];
  const occupied: Position[] = [];
  const legacy: StoredOrnament[] = [];
  for (const item of items) {
    if (!validPosition(item.position))
      throw new Error("Invalid ornament position: " + item.id);
    if (item.textureVersion != null || usesNewWorkshop(item)) {
      occupied.push(item.position);
      if (item.textureVersion == null)
        changes.push({ ...item, textureVersion: 2 });
    } else {
      const [x, y, z] = item.position;
      legacy.push({
        ...item,
        originalPosition: item.position,
        textureVersion: 1,
        position: onTree(Math.atan2(x, z), y),
      });
    }
  }

  // Reserve direct projections first so a displaced ornament can't push
  // its neighbors down the tree. IDs break ties independently of load order.
  const crowded: StoredOrnament[] = [];
  legacy.sort((a, b) => a.id.localeCompare(b.id));
  for (const item of legacy) {
    if (
      occupied.some((p) => distanceSquared(p, item.position) < spacingSquared)
    ) {
      crowded.push(item);
    } else occupied.push(item.position);
  }
  if (crowded.length) {
    const slots = branches();
    for (const item of crowded) {
      let nearest;
      let bestDistance = Infinity;
      let widest = slots[0];
      for (const slot of slots) {
        for (const p of occupied) {
          slot.clearance = Math.min(
            slot.clearance,
            distanceSquared(slot.position, p),
          );
        }
        if (slot.clearance > widest.clearance) widest = slot;
        const shift = distanceSquared(slot.position, item.position);
        if (slot.clearance >= spacingSquared && shift < bestDistance) {
          nearest = slot;
          bestDistance = shift;
        }
      }
      // A full tree still keeps every ornament. Prefer the largest gap.
      item.position = (nearest ?? widest).position;
      // Each slot remembers earlier placements, so only check the new one.
      occupied.length = 0;
      occupied.push(item.position);
    }
  }
  return changes.concat(legacy);
}
