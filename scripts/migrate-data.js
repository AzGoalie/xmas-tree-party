#!/usr/bin/env node

import { readFileSync } from "fs";

async function main() {
  const [, , roomName, filePath, url] = process.argv;
  if (!roomName || !filePath || !url) {
    console.error("Usage: node migrate-data.js <roomName> <file.json> <url>");
    process.exit(1);
  }

  const data = JSON.parse(readFileSync(filePath, "utf-8"));
  if (!Array.isArray(data.ornaments)) {
    console.error("The JSON file hass no 'ornaments' array.");
    process.exit(1);
  }

  let res = await fetch(url, {
    method: "POST",
    body: roomName,
  });

  if (!res.ok) {
    console.error("Failed to set the room name");
    process.exit(1);
  }

  res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data.ornaments),
  });

  console.log(`${res.status} ${res.statusText}`);
  if (!res.ok) process.exit(1);
}

main();
