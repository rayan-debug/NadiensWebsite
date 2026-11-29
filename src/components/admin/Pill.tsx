export function StatusPill({ status }: { status: string }) {
  const label = status === 'published' ? 'Live' : status === 'archived' ? 'Archived' : status === 'draft' ? 'Draft' : status;
  return <span className={`pill ${status}`}>{label}</span>;
}
