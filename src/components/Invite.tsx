import { Check, Copy, Link, UserPlus } from "lucide-react";
import { useState } from "react";
import Dialog from "./Dialog";

export default function Invite({ roomId }: { roomId: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const url = location.href;
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
    } catch {
      setCopied("manual");
    }
  }
  return (
    <>
      <button
        className="secondary invite"
        onClick={() => {
          setOpen(true);
          setCopied("");
        }}
      >
        <UserPlus />
        Invite<span> friends</span>
      </button>
      {open && (
        <Dialog title="Invite friends" onClose={() => setOpen(false)}>
          <p>
            Anyone with this link or code can join your room and decorate the
            tree.
          </p>
          <div className="invite-code row">
            <div>
              <small>Room code</small>
              <strong>{roomId}</strong>
            </div>
            <button
              className="icon"
              aria-label="Copy room code"
              onClick={() => copy(roomId)}
            >
              {copied === roomId ? <Check /> : <Copy />}
            </button>
          </div>
          <input
            aria-label="Invite link"
            type="text"
            value={url}
            readOnly
            onFocus={(e) => e.target.select()}
          />
          <button className="primary" onClick={() => copy(url)}>
            {copied === url ? (
              <>
                <Check />
                Link copied
              </>
            ) : (
              <>
                <Link />
                Copy invite link
              </>
            )}
          </button>
          <div role="status">
            {copied === "manual"
              ? "Select the link or code and copy it manually."
              : copied === roomId
                ? "Room code copied"
                : ""}
          </div>
        </Dialog>
      )}
    </>
  );
}
