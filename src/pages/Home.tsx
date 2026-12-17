import { ArrowRight, LoaderCircle } from "lucide-react";
import { useRef, useState, type SubmitEvent } from "react";
import { PARTYKIT_URL } from "../constants";
import { createCode, readInvite } from "../invites";

export default function Home({ invalidLink }: { invalidLink: boolean }) {
  const [joining, setJoining] = useState(invalidLink);
  const [roomName, setRoomName] = useState("");
  const [invite, setInvite] = useState("");
  const [pending, setPending] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(
    invalidLink
      ? "This invite looks incomplete. Check the link or enter a room code."
      : "",
  );

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (pending) return;
    const value = (joining ? invite : roomName).trim();
    if (!value)
      return setError(
        joining
          ? "Enter a room code or invite link."
          : "Give your room a name first.",
      );
    const id = joining ? readInvite(value) : createCode();
    if (!id)
      return setError("Check the room code or paste the full invite link.");
    setError("");
    setPending(true);
    try {
      const url = `${PARTYKIT_URL}/parties/main/${id}?view=summary`;
      const response = await fetch(url, {
        ...(joining ? { cache: "no-store" } : { method: "POST", body: value }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error();
      const room = (await response.json()) as { roomName: string };
      if (!room.roomName)
        return setError("Room not found. Check the code and try again.");
      location.hash = "#roomId=" + id;
    } catch {
      setError(
        "Couldn’t reach the party. Check your connection and try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="home">
      <section>
        <h1>
          Let’s trim
          <br />
          the tree!
        </h1>
        <p className="intro">
          Invite friends to paint ornaments and hang them on a shared Christmas
          tree.
        </p>
        <form onSubmit={submit}>
          <label htmlFor="room">
            {joining ? "Room code or invite link" : "Room name"}
          </label>
          <input
            ref={field}
            id="room"
            type="text"
            autoComplete="off"
            maxLength={joining ? 1024 : 60}
            required
            disabled={pending}
            placeholder={
              joining
                ? "Enter a code or paste a link"
                : "e.g. Christmas at Sam’s"
            }
            value={joining ? invite : roomName}
            onChange={(e) => {
              setError("");
              (joining ? setInvite : setRoomName)(e.target.value);
            }}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="primary" disabled={pending}>
            {pending ? (
              <>
                <LoaderCircle className="spin" />
                {joining ? "Joining…" : "Creating…"}
              </>
            ) : (
              <>
                {joining ? "Join room" : "Create room"}
                <ArrowRight />
              </>
            )}
          </button>
          <p className="switch">
            {joining ? "Starting your own?" : "Already invited?"}{" "}
            <button
              type="button"
              className="link"
              disabled={pending}
              onClick={() => {
                setJoining(!joining);
                setError("");
                field.current?.focus();
              }}
            >
              {joining ? "Create a room" : "Join a room"}
            </button>
          </p>
        </form>
      </section>
      <img
        className="print"
        src={import.meta.env.BASE_URL + "christmas-print.svg"}
        alt="A cat reaching for a bauble on a Christmas tree."
      />
    </main>
  );
}
