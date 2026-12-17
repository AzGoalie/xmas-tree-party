import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  LoaderCircle,
  ZoomIn,
  Plus,
  Pencil,
  Trash2,
  Rotate3D,
} from "lucide-react";
import Dialog from "../components/Dialog";
import usePartySocket from "partysocket/react";
import TreeScene, { type TreeView } from "../components/TreeScene";
import Workshop from "../components/Workshop";
import { PARTYKIT_URL } from "../constants";
import { onTree, openBranch, type OrnamentSelection } from "../placement";
import { randomId, roomKey } from "../ownership";
import type { ClientMessage, Message, OrnamentData, Move } from "../types";
import "./room.css";

function upsert(items: OrnamentData[], next: OrnamentData) {
  if (items.some((o) => o.id === next.id))
    return items.map((o) => (o.id === next.id ? next : o));
  return [...items, next];
}

function moved(items: OrnamentData[], { id, position }: Move) {
  return items.map((o) => (o.id === id ? { ...o, position } : o));
}

export default function Room({
  roomId,
  onLoadingChange,
}: {
  roomId: string;
  onLoadingChange: (loading: boolean) => void;
}) {
  const [key] = useState(() => roomKey(roomId));
  const [dialog, setDialog] = useState<"create" | "edit" | "delete">();
  const [savingId, setSavingId] = useState<string>();
  const saving = savingId !== undefined;
  const [error, setError] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const [ornaments, setOrnaments] = useState<OrnamentData[]>([]);
  const [roomName, setRoomName] = useState<string>();
  const [offline, setOffline] = useState(false);
  const [treeReady, setTreeReady] = useState(false);
  const loading = roomName === undefined ? !offline : !!roomName && !treeReady;
  useLayoutEffect(() => onLoadingChange(loading), [loading, onLoadingChange]);
  const [selection, setSelection] = useState<OrnamentSelection>();
  const current = ornaments.find((o) => o.id === selection?.id);
  const mine = current?.access === "mine";
  const movable = current && current.access !== "guest";
  const angle = useRef(0);
  const tree = useRef<TreeView>(null);
  const count =
    ornaments.length + " ornament" + (ornaments.length === 1 ? "" : "s");

  function closeDialog() {
    setDialog(undefined);
    setSavingId(undefined);
    setError("");
  }

  function remove(id: string) {
    setOrnaments((prev) => prev.filter((o) => o.id !== id));
    if (selection?.id === id) {
      setSelection(undefined);
      if (dialog !== "create") closeDialog();
    }
  }

  const ws = usePartySocket({
    host: PARTYKIT_URL,
    room: roomId,
    onOpen() {
      send({ type: "join", key });
    },
    onMessage(e) {
      const msg = JSON.parse(e.data) as Message;
      if (msg.type === "connected") {
        setRoomName(msg.roomName);
        setOrnaments(msg.ornaments);
        setOffline(false);
        if (selection && !msg.ornaments.some((o) => o.id === selection.id)) {
          setSelection(undefined);
          if (dialog !== "create") closeDialog();
        }
      } else if (msg.type === "ornament") {
        setOrnaments((prev) => upsert(prev, msg.data));
        // A late reply still updates the tree, but cannot dismiss another draft.
        if (msg.saved && msg.data.id === savingId && dialog !== "delete") {
          closeDialog();
          setSelection({ id: msg.data.id, mode: "move" });
        }
      } else if (msg.type === "delete") {
        remove(msg.id);
      } else if (msg.type === "move") {
        setOrnaments((prev) => moved(prev, msg));
      } else if (msg.type === "rejected") {
        if (msg.id === savingId) {
          setSavingId(undefined);
          setError("Couldn’t save this change. Please try again.");
        }
        const latest = msg.current;
        if (latest) setOrnaments((prev) => upsert(prev, latest));
        else remove(msg.id);
      }
    },
    onClose() {
      setOffline(true);
      setSavingId(undefined);
    },
    onError() {
      setOffline(true);
    },
  });
  function send(message: ClientMessage) {
    ws.send(JSON.stringify(message));
  }
  function move(id: string, position: OrnamentData["position"]) {
    const ornament = ornaments.find((o) => o.id === id);
    if (!ornament || ornament.access === "guest" || offline) return;
    const message: Move = { type: "move", id, position };
    send(message);
    setOrnaments((prev) => moved(prev, message));
    return true;
  }
  function moveWithKeys(e: KeyboardEvent) {
    if (
      !movable ||
      offline ||
      !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
    )
      return;
    e.preventDefault();
    if (e.repeat) return;
    const [x, y, z] = current.position;
    const turn =
      e.key === "ArrowLeft" ? -0.18 : e.key === "ArrowRight" ? 0.18 : 0;
    const lift = e.key === "ArrowDown" ? -0.2 : e.key === "ArrowUp" ? 0.2 : 0;
    setSelection({ id: current.id, mode: "move" });
    move(current.id, onTree(Math.atan2(x, z) + turn, y + lift));
  }
  if (roomName === undefined) {
    if (!offline) return null;
    return (
      <div className="loading" role="status">
        <LoaderCircle className="spin" />
        <p>Trying to reconnect to the party…</p>
        <a href="#" className="secondary">
          Back home
        </a>
      </div>
    );
  }
  if (!roomName)
    return (
      <main className="loading">
        <h2>Room not found</h2>
        <p>Check the invite link or ask for a new one.</p>
        <a className="secondary" href="#">
          Back home
        </a>
      </main>
    );

  return (
    <main className="room" inert={!treeReady}>
      <div className="room-title">
        <h1 title={roomName}>{roomName}</h1>
        <div role="status">
          {offline ? (
            "Reconnecting…"
          ) : (
            <>
              <i />
              Live &nbsp;·&nbsp;{" "}
              {ornaments.length ? (
                <button onClick={() => setBrowsing(true)}>
                  {count}
                  <ChevronDown />
                </button>
              ) : (
                count
              )}
            </>
          )}
        </div>
      </div>
      <TreeScene
        ref={tree}
        onFirstFrame={treeReady ? undefined : () => setTreeReady(true)}
        ornaments={ornaments}
        selection={selection}
        onSelect={setSelection}
        onRotate={(a) => {
          angle.current = a;
        }}
        onPlace={(id, position) => {
          if (move(id, position)) setSelection(undefined);
        }}
      />
      <div className="actions">
        {current ? (
          <div className="move-hint row" onKeyDown={moveWithKeys}>
            <button
              className="icon"
              aria-label="Inspect ornament"
              title="Inspect ornament"
              onClick={() => tree.current?.show(current.position, true)}
            >
              <ZoomIn />
            </button>
            <div>
              <strong title={current.name}>{current.name || "Ornament"}</strong>
              {movable ? "Drag or tap a branch" : "View only"}
            </div>
            {mine && (
              <>
                <button
                  className="icon"
                  aria-label="Edit ornament"
                  title="Edit ornament"
                  disabled={offline}
                  onClick={() => setDialog("edit")}
                >
                  <Pencil />
                </button>
                <button
                  className="icon delete"
                  aria-label="Delete ornament"
                  title="Delete ornament"
                  disabled={offline}
                  onClick={() => setDialog("delete")}
                >
                  <Trash2 />
                </button>
              </>
            )}
            <button
              key={current.id}
              className="icon"
              autoFocus
              aria-label={
                movable
                  ? "Done moving. Use arrow keys to reposition."
                  : "Done inspecting"
              }
              onClick={() => setSelection(undefined)}
            >
              <Check />
            </button>
          </div>
        ) : (
          <>
            <button
              className="primary"
              disabled={offline}
              onClick={() => setDialog("create")}
            >
              <Plus />
              Make ornament
            </button>
            <p>
              <Rotate3D />
              <span className="mouse-hint">
                Drag to rotate and tilt · Shift + drag to pan
              </span>
              <span className="touch-hint">
                Drag to rotate · Pinch or slide with two fingers
              </span>
            </p>
          </>
        )}
      </div>
      {browsing && (
        <Dialog title="On the tree" onClose={() => setBrowsing(false)}>
          <p>
            Choose an ornament to see it on the tree. You can move, edit or
            delete the ones you made in this browser.
          </p>
          <div className="ornament-list">
            {ornaments.map((o) => (
              <button
                key={o.id}
                onClick={() => {
                  tree.current?.show(o.position);
                  setSelection({ id: o.id, mode: "inspect" });
                  setBrowsing(false);
                }}
              >
                <span style={{ backgroundColor: o.baseColor }} />
                {o.name || "Ornament"}
                {o.access === "mine" && <small>Yours</small>}
                <ChevronRight />
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {dialog === "delete" && mine && (
        <Dialog title="Delete ornament?" onClose={closeDialog}>
          <p>
            This will remove <strong>{current.name || "this ornament"}</strong>{" "}
            from the tree for everyone. This can’t be undone.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="delete-actions">
            <button className="secondary" onClick={closeDialog}>
              Cancel
            </button>
            <button
              className="primary"
              disabled={offline || saving}
              onClick={() => {
                setSavingId(current.id);
                send({ type: "delete", id: current.id });
              }}
            >
              {saving ? "Deleting…" : "Delete"}
            </button>
          </div>
        </Dialog>
      )}
      {(dialog === "create" || (dialog === "edit" && mine)) && (
        <Workshop
          initial={dialog === "edit" ? current : undefined}
          onCancel={closeDialog}
          saving={saving}
          error={error}
          offline={offline}
          onSave={(data) => {
            setError("");
            if (dialog === "edit" && mine) {
              setSavingId(current.id);
              send({ type: "edit", id: current.id, data });
            } else if (dialog === "create") {
              const id = randomId();
              setSavingId(id);
              send({
                type: "create",
                data: {
                  ...data,
                  id,
                  position: openBranch(angle.current, ornaments, data.size),
                },
              });
            }
          }}
        />
      )}
    </main>
  );
}
