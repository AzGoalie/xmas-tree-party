import assert from "node:assert/strict";
import test from "node:test";
import { applyChange, forViewer, roomKey } from "../src/ownership.ts";

const id = "snow";
const original = {
  id,
  name: "Snow",
  position: [0, 1, 1.738],
  shape: "sphere",
  baseColor: "#ffffff",
  textureDataUrl: "",
};
const create = { type: "create", data: original };
const modern = { ...original, textureVersion: 2 };
const move = { type: "move", id, position: [0, 2, 1.296] };
const edit = {
  type: "edit",
  id,
  data: {
    ...original,
    name: "Mint",
    baseColor: "#226547",
    shape: "box",
    textureDataUrl: "data:image/png;base64,AAAA",
  },
};
const remove = { type: "delete", id };

test("room identity persists in storage and is scoped to one room", (t) => {
  const store = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: store.get.bind(store),
      setItem: store.set.bind(store),
    },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  const key = roomKey("pine");
  assert.ok([...store.values()].includes(key));
  assert.equal(roomKey("pine"), key);
  assert.notEqual(roomKey("fir"), key);
  store.clear();
  assert.notEqual(roomKey("pine"), key);
  Object.defineProperty(globalThis, "localStorage", {
    get() {
      throw Error("blocked");
    },
  });
  assert.equal(roomKey("fir"), roomKey("fir"));
});

test("ownership is assigned on creation and stays private", () => {
  const saved = applyChange(undefined, "owner", {
    ...create,
    data: { ...original, ownerKey: "fake", access: "shared" },
  });
  assert.equal(saved.ownerKey, "owner");
  assert.deepEqual(forViewer(saved, "owner"), { ...modern, access: "mine" });
  for (const key of [undefined, "other"]) {
    assert.deepEqual(forViewer(saved, key), { ...modern, access: "guest" });
  }
  for (const change of [create, move, edit, remove]) {
    assert.equal(applyChange(saved, "other", change), undefined);
  }
});

test("edits keep placement and ownership, moves keep paint, deletes cannot be undone by a stale edit", () => {
  const saved = applyChange(undefined, "owner", create);
  const moved = applyChange(saved, "owner", move);
  const updated = applyChange(moved, "owner", {
    ...edit,
    data: { ...edit.data, ownerKey: "other", id: "other" },
  });
  assert.deepEqual(updated, {
    ...edit.data,
    textureVersion: 2,
    position: move.position,
    ownerKey: "owner",
  });
  assert.deepEqual(
    applyChange(updated, "owner", { ...move, position: original.position }),
    { ...edit.data, textureVersion: 2, ownerKey: "owner" },
  );
  assert.equal(applyChange(updated, "owner", remove), null);
  for (const change of [move, edit, remove])
    assert.equal(applyChange(undefined, "owner", change), undefined);
});

test("ornament sizes are optional, range-checked and editable by the owner", () => {
  const plain = applyChange(undefined, "owner", create);
  assert.equal("size" in forViewer(plain, "owner"), false);
  const large = applyChange(undefined, "owner", {
    type: "create",
    data: { ...original, size: 1.3 },
  });
  assert.equal(forViewer(large, "owner").size, 1.3);
  for (const size of [0, 0.29, 1.31, 5, -1, "1", null, NaN, Infinity])
    assert.equal(
      applyChange(undefined, "owner", {
        type: "create",
        data: { ...original, size },
      }),
      undefined,
    );
  const small = applyChange(large, "owner", {
    ...edit,
    data: { ...edit.data, size: 0.3 },
  });
  assert.equal(small.size, 0.3);
  // An edit from a client without sizes keeps the saved size.
  assert.equal(applyChange(small, "owner", edit).size, 0.3);
  assert.equal(
    applyChange(large, "other", { ...edit, data: { ...edit.data, size: 1 } }),
    undefined,
  );
});

test("older ornaments stay shared and movable without transferring ownership", () => {
  assert.equal(forViewer(original, "anyone").access, "shared");
  assert.deepEqual(
    applyChange(original, "anyone", { ...move, data: edit.data }),
    { ...original, position: move.position },
  );
  for (const change of [create, edit, remove])
    assert.equal(applyChange(original, "anyone", change), undefined);
});

// Set TEST_PARTYSERVER=1 with npm run dev:server running to exercise two
// independent clients in a fresh, local-only test room.
test(
  "live PartyServer shares changes, checks access and remembers returning creators",
  {
    skip: !process.env.TEST_PARTYSERVER,
    timeout: 12000,
  },
  async (t) => {
    const url =
      "http://127.0.0.1:8787/parties/main/test-" + crypto.randomUUID();
    const summary = async (options) => {
      const response = await fetch(url + "?view=summary", options);
      assert.ok(response.ok);
      return response.json();
    };
    assert.deepEqual(await summary(), { roomName: "" });
    assert.deepEqual(
      await summary({ method: "POST", body: "Ownership test" }),
      {
        roomName: "Ownership test",
      },
    );
    const put = (items) =>
      fetch(url, { method: "PUT", body: JSON.stringify(items) });
    assert.equal((await put([{ ...original, id: "legacy" }])).status, 405);
    const key = crypto.randomUUID();
    async function connect(token) {
      const ws = new WebSocket(url.replace("http:", "ws:"));
      t.after(() => ws.close(1000));
      const queue = [],
        pending = [];
      const next = () =>
        queue.length
          ? Promise.resolve(queue.shift())
          : new Promise((resolve) => pending.push(resolve));
      const send = (msg) => ws.send(JSON.stringify(msg));
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (pending.length) pending.shift()(msg);
        else queue.push(msg);
      };
      ws.onopen = () => send({ type: "join", key: token });
      const state = await next();
      assert.equal(state.type, "connected");
      return { ws, next, send, items: state.ornaments };
    }
    const a = await connect(key),
      b = await connect(crypto.randomUUID());
    assert.deepEqual(a.items, []);
    a.send(create);
    assert.deepEqual(await a.next(), {
      type: "ornament",
      saved: true,
      data: { ...modern, access: "mine" },
    });
    assert.deepEqual(await b.next(), {
      type: "ornament",
      saved: false,
      data: { ...modern, access: "guest" },
    });
    for (const change of [move, edit, remove, create]) {
      b.send(change);
      assert.deepEqual(await b.next(), {
        type: "rejected",
        id,
        current: { ...modern, access: "guest" },
      });
    }
    assert.equal((await put([original])).status, 405);
    a.send(move);
    assert.deepEqual(await b.next(), move);
    const design = { ...edit.data, size: 1.3 };
    a.send({ ...edit, data: design });
    const edited = { ...design, textureVersion: 2, position: move.position };
    // Only the saving client should close its workshop for this ornament.
    assert.deepEqual(await a.next(), {
      type: "ornament",
      saved: true,
      data: { ...edited, access: "mine" },
    });
    assert.deepEqual(await b.next(), {
      type: "ornament",
      saved: false,
      data: { ...edited, access: "guest" },
    });
    // The landing page only checks existence. The socket supplies the paint
    // and the viewer's permissions, even when rejoining a populated room.
    assert.deepEqual(await summary(), { roomName: "Ownership test" });
    a.ws.close(1000);
    const back = await connect(key);
    assert.deepEqual(
      back.items.find((o) => o.id === id),
      { ...edited, access: "mine" },
    );
    assert.deepEqual(
      (await (await fetch(url)).json()).ornaments.find((o) => o.id === id),
      { ...edited, access: "guest" },
    );
    back.send(remove);
    assert.deepEqual(await b.next(), remove);
    assert.deepEqual(await back.next(), remove);
    assert.equal((await connect(key)).items.length, 0);
  },
);
