import Room from "./Room.tsx";
import Home from "./Home.tsx";
import useHash from "./useHash.ts";

function matchRoom(hash: string) {
  const match = hash.match(/^#roomId=([^/]+)$/);
  return match ? match[1] : null;
}

function App() {
  const [hash] = useHash();
  const roomId = matchRoom(hash);

  if (!roomId && location.pathname !== import.meta.env.BASE_URL) {
    location.replace(import.meta.env.BASE_URL);
  }

  return roomId ? <Room roomId={roomId} /> : <Home />;
}

export default App;
