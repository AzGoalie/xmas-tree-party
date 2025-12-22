import { Loader2, Snowflake, TreePine } from "lucide-react";
import { type FormEvent, useState } from "react";
import { PARTYKIT_URL } from "./constants.ts";

export default function Home() {
  const [roomName, setRoomName] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const handleCreateRoom = (e: FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) return;

    setIsLoading(true);

    const roomId = Math.random().toString(36).substring(2, 10);
    fetch(`${PARTYKIT_URL}/parties/main/${roomId}`, {
      method: "POST",
      body: roomName,
    }).then(() =>
      location.assign(`${import.meta.env.BASE_URL}/rooms/${roomId}`),
    );
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-linear-to-br from-green-900 via-green-800 to-emerald-900 relative overflow-hidden">
      <div className="absolute top-10 left-10 text-white/20 animate-pulse">
        <Snowflake size={48} />
      </div>
      <div className="absolute bottom-20 right-20 text-white/20 animate-pulse delay-700">
        <Snowflake size={64} />
      </div>
      <div className="absolute top-1/4 right-10 text-white/10">
        <Snowflake size={32} />
      </div>

      <div className="z-10 w-full max-w-md p-8 bg-white rounded-2xl shadow-2xl border-t-4 border-red-600">
        <div className="flex flex-col items-center mb-6">
          <div className="p-3 bg-red-100 rounded-full mb-4">
            <TreePine className="w-10 h-10 text-red-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 text-center">
            Christmas Tree App
          </h1>
          <p className="text-gray-500 mt-2 text-center">
            Gather around the digital tree. Create a room to start decorating
            with friends.
          </p>
        </div>

        <form onSubmit={handleCreateRoom} className="space-y-6">
          <div>
            <label
              htmlFor="roomName"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Room Name
            </label>
            <input
              id="roomName"
              type="text"
              required
              placeholder="e.g. The Griswold Family Christmas"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all placeholder-gray-400"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading || !roomName}
            className={`w-full flex items-center justify-center py-3 px-4 rounded-lg text-white font-semibold shadow-lg transition-all transform hover:-translate-y-0.5
              ${
                isLoading
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-red-600 hover:bg-red-700 hover:shadow-red-500/30"
              }`}
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="animate-spin h-5 w-5" /> Creating...
              </span>
            ) : (
              "Create Room"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
