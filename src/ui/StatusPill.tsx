/** Tiny top-bar status: grey dot + text. Render nothing when synced. */
export function StatusPill({ text }: { text?: string }) {
  if (!text) return null;
  return <span className="pill" role="status"><i className="pill-dot" aria-hidden="true" />{text}</span>;
}
