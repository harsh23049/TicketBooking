import { useEffect, useRef, type ReactNode } from "react";

export function Feedback({ children, kind = "error" }: { children?: ReactNode; kind?: "error" | "success" }) {
  if (!children) return null;
  return <p className={`feedback ${kind}`} role={kind === "error" ? "alert" : "status"}>{children}</p>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><h2>{title}</h2>{children}</div>;
}

export function Dialog({
  title, children, busy, close,
}: { title: string; children: ReactNode; busy: boolean; close(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}>
      <div className="dialog-title">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="Close dialog" type="button" disabled={busy} onClick={close}>×</button>
      </div>
      {children}
    </dialog>
  );
}
