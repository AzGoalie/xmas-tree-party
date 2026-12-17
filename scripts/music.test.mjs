import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultMusic,
  readMusic,
  saveMusic,
  shouldResume,
} from "../src/music.ts";

function mockStorage(t, storage) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
}

test("seeing the music hint does not opt a visitor into playback", (t) => {
  const store = new Map();
  mockStorage(t, {
    getItem: store.get.bind(store),
    setItem: store.set.bind(store),
  });
  assert.equal(readMusic(), null);
  assert.equal(shouldResume(readMusic()), false);
  saveMusic(defaultMusic);
  assert.deepEqual(readMusic(), { enabled: false, muted: false, volume: 0.18 });
  assert.equal(shouldResume(readMusic()), false);
});

test("only an enabled, unmuted player resumes at the saved volume", (t) => {
  const store = new Map();
  mockStorage(t, {
    getItem: store.get.bind(store),
    setItem: store.set.bind(store),
  });
  const playing = { enabled: true, muted: false, volume: 0.27 };
  saveMusic(playing);
  assert.equal(shouldResume(readMusic()), true);
  assert.deepEqual(readMusic(), playing);
  saveMusic({ ...playing, muted: true });
  assert.equal(shouldResume(readMusic()), false);
  assert.equal(readMusic().volume, 0.27);
  saveMusic({ ...playing, enabled: false });
  assert.equal(shouldResume(readMusic()), false);
});

test("invalid or unavailable storage defaults to silence", (t) => {
  let raw = "invalid";
  mockStorage(t, {
    getItem() {
      if (!raw) throw new Error("Storage unavailable");
      return raw;
    },
    setItem() {
      throw new Error("Storage unavailable");
    },
  });
  assert.equal(readMusic(), null);
  for (const volume of [0, -1, 1.1, "1", null]) {
    raw = JSON.stringify({ enabled: true, muted: false, volume });
    assert.equal(readMusic(), null);
  }
  raw = null;
  assert.equal(readMusic(), null);
  assert.doesNotThrow(() => saveMusic(defaultMusic));
});
