import { lazy, Suspense, useState } from "react";
import { DoorOpen, Paintbrush, Users, LoaderCircle } from "lucide-react";
import Invite from "./components/Invite";
import Home from "./pages/Home";
import MusicPlayer from "./components/MusicPlayer";
import Dialog from "./components/Dialog";
import useHash from "./useHash";
import { readInvite } from "./invites";

const Room = lazy(() => import("./pages/Room"));

// Keep the same status element mounted through the code download, socket
// handshake and first render. A new room gets its own loading state.
function RoomEntry({ roomId }: { roomId: string }) {
  const [loading, setLoading] = useState(true);
  return (
    <>
      {loading && (
        <div className="loading" role="status">
          <LoaderCircle className="spin" />
          Opening room…
        </div>
      )}
      <Suspense fallback={null}>
        <Room roomId={roomId} onLoadingChange={setLoading} />
      </Suspense>
    </>
  );
}

function App() {
  const [hash] = useHash();
  const roomId = hash.startsWith("#roomId=") ? readInvite(hash) : undefined;
  const invalidLink = hash.startsWith("#roomId=") && !roomId;
  const [help, setHelp] = useState(false);

  return (
    <div className={roomId ? "app in-room" : "app at-home"}>
      <header className="masthead row">
        <a className="brand" aria-label="Tree Party home" href="#">
          <img src={import.meta.env.BASE_URL + "tree.svg"} alt="" />
          Tree Party
        </a>
        <nav>
          {roomId ? (
            <>
              <Invite key={roomId} roomId={roomId} />
              <MusicPlayer />
            </>
          ) : (
            <button
              className="help"
              onClick={() => setHelp(true)}
              aria-label="How it works"
            >
              <span>How it works</span>
            </button>
          )}
        </nav>
      </header>
      {roomId ? (
        <RoomEntry roomId={roomId} key={roomId} />
      ) : (
        <Home key={hash} invalidLink={invalidLink} />
      )}
      {help && (
        <Dialog title="How it works" onClose={() => setHelp(false)}>
          <div className="steps">
            <div>
              <DoorOpen />
              <p>
                <strong>Start a room</strong>Name your tree party or join a
                friend with their room code.
              </p>
            </div>
            <div>
              <Users />
              <p>
                <strong>Invite friends</strong>Share the room link. Open it
                anytime to return to the same tree.
              </p>
            </div>
            <div>
              <Paintbrush />
              <p>
                <strong>Make it yours</strong>Pick a shape, paint an ornament,
                and hang it. Everyone in the room sees your changes live.
              </p>
            </div>
          </div>
          <button className="primary" onClick={() => setHelp(false)}>
            Got it
          </button>
        </Dialog>
      )}
    </div>
  );
}
export default App;
