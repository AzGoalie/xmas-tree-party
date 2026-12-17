import { type Connection, routePartykitRequest, Server } from "partyserver";
import type { ClientMessage, ConnectedMessage, Message } from "./types";
import { migrateOrnaments } from "./migrateOrnaments";
import {
  applyChange,
  forViewer,
  isRoomKey,
  type StoredOrnament,
} from "./ownership";

type Env = { Main: DurableObjectNamespace<XmasParty> };
type Member = { key: string };
function send(conn: Connection, message: Message) {
  conn.send(JSON.stringify(message));
}

export class XmasParty extends Server<Env> {
  ornaments: StoredOrnament[] = [];
  roomName: string = "";

  snapshot(key?: string): ConnectedMessage {
    return {
      type: "connected",
      roomName: this.roomName,
      ornaments: this.ornaments.map((o) => forViewer(o, key)),
    };
  }

  async onMessage(sender: Connection<Member>, messageStr: string) {
    const message = JSON.parse(messageStr) as ClientMessage;
    if (message?.type === "join") {
      const { key } = message;
      if (!isRoomKey(key)) return;
      sender.setState({ key });
      send(sender, this.snapshot(key));
      return;
    }
    const key = sender.state?.key;
    if (!key || !message) return;
    const id = message.type === "create" ? message.data?.id : message.id;
    if (typeof id !== "string" || !id || id.length > 128) return;
    const index = this.ornaments.findIndex((o) => o.id === id);
    const current = this.ornaments[index];
    const next = applyChange(current, key, message);
    if (next === undefined) {
      send(sender, {
        type: "rejected",
        id,
        current: current && forViewer(current, key),
      });
      return;
    }
    if (next === null) {
      await this.ctx.storage.delete(`ornament:${id}`);
      this.ornaments.splice(index, 1);
      this.broadcast(JSON.stringify({ type: "delete", id }));
      return;
    }
    await this.ctx.storage.put(`ornament:${id}`, next);
    if (current) this.ornaments[index] = next;
    else this.ornaments.push(next);
    if (message.type === "move") {
      this.broadcast(
        JSON.stringify({ type: "move", id, position: next.position }),
        [sender.id],
      );
    } else {
      for (const conn of this.getConnections<Member>()) {
        send(conn, {
          type: "ornament",
          data: forViewer(next, conn.state?.key),
          saved: conn.id === sender.id,
        });
      }
    }
  }

  async onRequest(req: Request) {
    if (req.method !== "GET" && req.method !== "POST") {
      return new Response("Method not allowed", {
        status: 405,
        headers: { Allow: "GET, POST" },
      });
    }
    if (req.method === "POST" && !this.roomName) {
      this.roomName = await req.text();
      await this.ctx.storage.put("roomName", this.roomName);
    }

    // The landing page only needs the name. The socket sends the full
    // snapshot once it knows which ornaments belong to this browser.
    const body =
      new URL(req.url).searchParams.get("view") === "summary"
        ? { roomName: this.roomName }
        : this.snapshot();
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  async onStart() {
    this.roomName = (await this.ctx.storage.get<string>("roomName")) ?? "";

    if (!this.roomName) return;

    const items = await this.ctx.storage.list<StoredOrnament>({
      prefix: "ornament:",
    });
    const changes = migrateOrnaments([...items.values()]);
    if (changes.length) {
      // Commit the new positions, recovery coordinates and versions together
      // before the first connection sees the room.
      await this.ctx.storage.transaction(async (txn) => {
        for (const item of changes) {
          await txn.put(`ornament:${item.id}`, item);
        }
      });
      for (const item of changes) items.set(`ornament:${item.id}`, item);
    }
    this.ornaments = [...items.values()];
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return (
      (await routePartykitRequest(request, env)) ||
      new Response("Not Found", { status: 404 })
    );
  },
} satisfies ExportedHandler<Env>;
