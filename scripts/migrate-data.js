#!/usr/bin/env node

// Offline preview only. PartyServer migrates existing rooms on first load.
import { readFileSync } from "node:fs";
import { migrateOrnaments } from "../src/migrateOrnaments.ts";

const [path, ...extra] = process.argv.slice(2);
if (!path || extra.length) {
  console.error("Usage: node scripts/migrate-data.js <room-export.json>");
  process.exit(1);
}
const { roomName, ornaments } = JSON.parse(readFileSync(path, "utf8"));
if (!Array.isArray(ornaments))
  throw new Error("Expected a room export with ornaments");
const changes = migrateOrnaments(ornaments);
console.log(
  `Dry run for ${roomName}: ${changes.length} of ${ornaments.length} ornaments would be updated.`,
);
const coords = (p) => p?.map((value) => value.toFixed(2)).join(", ");
console.table(
  changes.map((o) => ({
    id: o.id,
    textureVersion: o.textureVersion,
    original: coords(o.originalPosition ?? o.position),
    projected: coords(o.position),
  })),
);
