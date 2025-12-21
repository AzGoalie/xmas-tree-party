import { useState } from "react";
import type { OrnamentData } from "./types.ts";
import TreeScene from "./TreeScene.tsx";
import Workshop from "./components/Workshop.tsx";
import { Plus, TreePine } from "lucide-react";

function App() {
  const [mode, setMode] = useState<"view" | "create">("view");
  const [ornaments, setOrnaments] = useState<OrnamentData[]>([]);
  const [roomName, setRoomName] = useState("A Mad Lads Christmas");

  const handleSaveOrnament = (newOrnament: OrnamentData) => {
    setOrnaments((prev) => [...prev, newOrnament]);
    setMode("view");
  };

  const handleUpdatePosition = (
    id: string,
    position: [number, number, number],
  ) => {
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

export default App;
