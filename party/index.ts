import type * as Party from "partykit/server";
import { ConnectedMessage, Message, OrnamentData } from "../src/types";

export default class Server implements Party.Server {
  roomName: string | undefined;
  ornaments: OrnamentData[] = [];

  constructor(readonly room: Party.Room) {}

  onConnect(conn: Party.Connection, ctx: Party.ConnectionContext) {
    const state: ConnectedMessage = {
      type: "connected",
      roomName: this.roomName,
      ornaments: this.ornaments,
    };

    conn.send(JSON.stringify(state));
  }

  onMessage(messageStr: string, sender: Party.Connection) {
    const message = JSON.parse(messageStr) as Message;

    switch (message.type) {
      case "ornament": {
        const ornament = this.ornaments.find((o) => o.id === message.data.id);
        if (ornament) {
          ornament.position = message.data.position;
        } else {
          this.ornaments.push(message.data);
        }

        this.room.storage.put(`ornament:${message.data.id}`, message.data);
        this.room.broadcast(messageStr, [sender.id]);
        break;
      }
    }
  }

  async onRequest(req: Party.Request) {
    if (req.method === "POST" && this.roomName === undefined) {
      this.roomName = await req.text();
      this.room.storage.put("roomName", this.roomName);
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
    this.roomName = await this.room.storage.get<string>("roomName");

    const items = await this.room.storage.list();
    for (const [key, value] of items) {
      if (key.startsWith("ornament:")) {
        this.ornaments.push(value);
      }
    }
  }
}

Server satisfies Party.Worker;
