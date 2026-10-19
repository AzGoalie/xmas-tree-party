import { type Connection, routePartykitRequest, Server } from "partyserver";
import type { ConnectedMessage, Message, OrnamentData } from "./types";

type Env = { Main: DurableObjectNamespace<XmasParty> };

export class XmasParty extends Server<Env> {
  ornaments: OrnamentData[] = [];
  roomName: string = "";

  onConnect(conn: Connection) {
    const state: ConnectedMessage = {
      type: "connected",
      roomName: this.roomName,
      ornaments: this.ornaments,
    };

    conn.send(JSON.stringify(state));
  }

  async onMessage(sender: Connection, messageStr: string) {
    const message = JSON.parse(messageStr) as Message;

    switch (message.type) {
      case "ornament": {
        const ornament = this.ornaments.find((o) => o.id === message.data.id);
        if (ornament) {
          ornament.position = message.data.position;
        } else {
          this.ornaments.push(message.data);
        }

        await this.ctx.storage.put(`ornament:${message.data.id}`, message.data);
        this.broadcast(messageStr, [sender.id]);
        break;
      }
    }
  }

  async onRequest(req: Request) {
    if (req.method === "POST" && !this.roomName) {
      this.roomName = await req.text();
      await this.ctx.storage.put("roomName", this.roomName);
    }

    const state: ConnectedMessage = {
      type: "connected",
      roomName: this.roomName,
      ornaments: this.ornaments,
    };

    return new Response(JSON.stringify(state), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  async onStart() {
    this.roomName = (await this.ctx.storage.get<string>("roomName")) ?? "";

    if (!this.roomName) {
      // new room. name will be set in onRquest
      return;
    }

    const items = await this.ctx.storage.list<OrnamentData>();
    for (const [key, value] of items) {
      if (key.startsWith("ornament:")) {
        this.ornaments.push(value);
      }
    }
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
