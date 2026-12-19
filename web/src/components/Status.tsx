/** Shape and words carry the meaning, so it never depends on colour alone. */
export function StatusMark({ worse }: { worse: boolean }) {
  return (
    <svg className={`mark ${worse ? "is-worse" : "is-steady"}`} viewBox="0 0 12 12" aria-hidden="true">
      {worse ? <path d="M6 .5 11.5 6 6 11.5.5 6Z" /> : <circle cx="6" cy="6" r="3.75" />}
    </svg>
  );
}

export function Status({ worse }: { worse: boolean }) {
  return (
    <span className={`status ${worse ? "is-worse" : "is-steady"}`}>
      <StatusMark worse={worse} />
      {worse ? "Getting worse" : "Steady"}
    </span>
  );
}
