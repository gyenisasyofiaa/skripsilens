"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle, Search, X } from "lucide-react";

/** Ubah satu atau beberapa parameter URL; halaman selalu kembali ke 1 karena hasilnya berubah. */
function useUbahParam() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [memuat, mulai] = useTransition();

  function ubah(nilai: Record<string, string | null>) {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(nilai)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    q.delete("halaman");
    const s = q.toString();
    mulai(() => router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false }));
  }

  return { params, ubah, memuat };
}

const kelasKontrol =
  "min-h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none";

export function KotakCari({ placeholder, label = "Cari" }: { placeholder: string; label?: string }) {
  const { params, ubah, memuat } = useUbahParam();
  const dariUrl = params.get("cari") ?? "";
  const [nilai, setNilai] = useState(dariUrl);
  const [urlSebelum, setUrlSebelum] = useState(dariUrl);
  // Ikuti URL jika berubah dari luar (misal tombol Reset filter).
  if (dariUrl !== urlSebelum) {
    setUrlSebelum(dariUrl);
    if (dariUrl !== nilai.trim()) setNilai(dariUrl);
  }

  // Ketik dulu, cari 350 ms setelah berhenti mengetik agar server tidak dibebani tiap huruf.
  useEffect(() => {
    if (nilai.trim() === dariUrl) return;
    const t = setTimeout(() => ubah({ cari: nilai.trim() || null }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nilai]);

  return (
    <label className="relative w-full min-w-0 sm:w-auto sm:min-w-64 sm:flex-1">
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500" aria-hidden="true" />
      <input
        type="search"
        value={nilai}
        onChange={(e) => setNilai(e.target.value)}
        placeholder={placeholder}
        maxLength={100}
        className={`${kelasKontrol} w-full pr-9 pl-9`}
      />
      {memuat ? (
        <LoaderCircle className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-neutral-500" aria-label="Memuat" />
      ) : (
        nilai && (
          <button
            type="button"
            onClick={() => setNilai("")}
            aria-label="Hapus pencarian"
            className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-neutral-500 hover:text-neutral-900"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )
      )}
    </label>
  );
}

type Opsi = { nilai: string; label: string };

export function PilihFilter({ nama, label, opsi, semua = "Semua" }: { nama: string; label: string; opsi: Opsi[]; semua?: string | null }) {
  const { params, ubah } = useUbahParam();
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-medium text-neutral-600">{label}</span>
      <select
        value={params.get(nama) ?? (semua === null ? opsi[0]?.nilai : "")}
        onChange={(e) => ubah({ [nama]: e.target.value || null })}
        className={kelasKontrol}
      >
        {semua !== null && <option value="">{semua}</option>}
        {opsi.map((o) => (
          <option key={o.nilai} value={o.nilai}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function PilihTanggal({ nama, label }: { nama: string; label: string }) {
  const { params, ubah } = useUbahParam();
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-medium text-neutral-600">{label}</span>
      <input
        type="date"
        value={params.get(nama) ?? ""}
        onChange={(e) => ubah({ [nama]: e.target.value || null })}
        className={kelasKontrol}
      />
    </label>
  );
}

/** Tombol "Reset filter", hanya tampil jika ada filter yang aktif. */
export function ResetFilter({ kunci }: { kunci: string[] }) {
  const { params, ubah } = useUbahParam();
  if (!kunci.some((k) => params.has(k))) return null;
  return (
    <button
      type="button"
      onClick={() => ubah(Object.fromEntries(kunci.map((k) => [k, null])))}
      className="min-h-10 self-end px-2 text-[13px] font-medium text-brand hover:underline"
    >
      Reset filter
    </button>
  );
}
