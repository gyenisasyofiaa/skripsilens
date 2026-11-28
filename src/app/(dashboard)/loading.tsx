/** Kerangka abu-abu (skeleton) saat halaman dashboard sedang dimuat. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-7" aria-busy="true" aria-label="Memuat halaman">
      <div className="flex flex-col gap-2.5">
        <div className="h-4 w-40 animate-pulse rounded bg-neutral-200" />
        <div className="h-9 w-72 max-w-full animate-pulse rounded-lg bg-neutral-200" />
        <div className="h-5 w-full max-w-xl animate-pulse rounded bg-neutral-100" />
      </div>
      <div className="h-28 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
        ))}
      </div>
    </div>
  );
}
