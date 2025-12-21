import Room from "./Room.tsx";
import Home from "./Home.tsx";

function matchRoom(path: string) {
  const match = path.match(/^\/rooms\/([^/]+)$/);
  return match ? match[1] : null;
}

function App() {
  const roomId = matchRoom(location.pathname);

  if (!roomId && location.pathname !== "/") {
    location.replace("/");
  }

  return roomId ? <Room roomId={roomId} /> : <Home />;
}

export default App;
