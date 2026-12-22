export default function Loading() {
  return (
    <div className="grid gap-4" aria-busy="true">
      <div className="skel h-9 w-48" />
      <div className="skel h-48" />
      <div className="skel h-32" />
    </div>
  );
}
