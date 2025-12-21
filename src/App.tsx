import Room from "./Room.tsx";
import Home from "./Home.tsx";

function matchRoom(path: string) {
  const match = path.match(/^\/rooms\/([^/]+)$/);
  return match ? match[1] : null;
}

function App() {
  const roomId = matchRoom(location.pathname);

  if (!roomId && location.pathname !== import.meta.env.BASE_URL) {
    location.replace(import.meta.env.BASE_URL);
  }

  return roomId ? <Room roomId={roomId} /> : <Home />;
}

export default App;
