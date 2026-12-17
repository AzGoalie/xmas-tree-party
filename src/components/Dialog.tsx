import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export default function Dialog({
  title,
  children,
  onClose,
  className = "",
  dismissOnBackdrop = true,
}: {
  title: string;
  children: ReactNode;
  onClose: (() => void) | undefined;
  className?: string;
  dismissOnBackdrop?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={className}
      onCancel={(e) => {
        // React controls dismissal, including Escape during an in-flight save.
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && dismissOnBackdrop) onClose?.();
      }}
    >
      <div className="dialog-body">
        <header className="row">
          <h2 id={id}>{title}</h2>
          <button
            className="icon"
            aria-label="Close"
            disabled={!onClose}
            onClick={onClose}
          >
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
