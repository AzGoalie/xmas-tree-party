import type { Message, OrnamentData, OrnamentMessage } from "./types.ts";
import usePartySocket from "partysocket/react";
import { useState } from "react";
import { Plus, TreePine } from "lucide-react";
import TreeScene from "./TreeScene.tsx";
import Workshop from "./components/Workshop.tsx";
import { PARTYKIT_URL } from "./constants.ts";

interface RoomProps {
  roomId: string;
}

export default function Room({ roomId }: RoomProps) {
  const [mode, setMode] = useState<"view" | "create">("view");
  const [ornaments, setOrnaments] = useState<OrnamentData[]>([]);
  const [roomName, setRoomName] = useState("");

  const ws = usePartySocket({
    host: PARTYKIT_URL,
    room: roomId,

    onOpen() {
      console.log("connected");
    },
    onMessage(e) {
      const message = JSON.parse(e.data) as Message;
      switch (message.type) {
        case "connected":
          console.log("Connected to room:", message.roomName);
          setRoomName(message.roomName);
          setOrnaments(message.ornaments);
          break;
        case "ornament":
          setOrnaments(
            ornaments.map((o) => (o.id === message.data.id ? message.data : o)),
          );
          break;
        case "cursor":
          break;
      }
    },
    onClose() {
      console.log("closed");
    },
    onError(e) {
      console.error("Something went wrong:", e);
    },
  });

  const handleSaveOrnament = (newOrnament: OrnamentData) => {
    setOrnaments((prev) => [...prev, newOrnament]);
    setMode("view");

    const message: OrnamentMessage = {
      type: "ornament",
      data: newOrnament,
    };
    ws.send(JSON.stringify(message));
  };

  const handleUpdatePosition = (
    id: string,
    position: [number, number, number],
  ) => {
    const ornament = ornaments.find((o) => o.id === id);
    if (!ornament) return;
    ornament.position = position;
    const message: OrnamentMessage = {
      type: "ornament",
      data: ornament,
    };
    ws.send(JSON.stringify(message));
    setOrnaments((prev) =>
      prev.map((o) => (o.id === id ? { ...o, position } : o)),
    );
  };

  return (
    <>
      {mode === "view" ? (
        <>
          <div className="absolute top-0 left-0 w-full p-6 pointer-events-none flex justify-between items-start z-10">
            <div className="bg-black/40 backdrop-blur-md p-4 rounded-xl border border-white/10 text-white pointer-events-auto shadow-xl">
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <TreePine className="text-green-400" />
                {roomName}
              </h1>
              <p className="text-sm text-gray-300 opacity-80 mt-1">
                Rotate and Zoom to admire or create a new ornament!
              </p>
            </div>
          </div>

          <div className="absolute bottom-8 right-8 z-10 pointer-events-auto">
            <button
              onClick={() => setMode("create")}
              className="group flex items-center gap-3 px-6 py-4 bg-red-600 hover:bg-red-500 text-white rounded-full shadow-lg shadow-red-900/40 transition-all transform hover:scale-105 active:scale-95"
            >
              <Plus className="w-6 h-6" />
              <span className="font-bold text-lg">New Ornament</span>
            </button>
          </div>

          <TreeScene
            ornaments={ornaments}
            onUpdateOrnamentPosition={handleUpdatePosition}
          />
        </>
      ) : (
        <Workshop
          onSave={handleSaveOrnament}
          onCancel={() => setMode("view")}
        />
      )}
    </>
  );
}
