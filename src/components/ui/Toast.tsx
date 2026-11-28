"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { CircleCheck, CircleX, X } from "lucide-react";
import { NAMA_COOKIE_KILAT } from "@/lib/pesan-kilat";

type JenisToast = "berhasil" | "gagal";
type ItemToast = { id: number; pesan: string; jenis: JenisToast };

// Penyimpanan kecil di level modul, jadi toast bisa dipanggil dari komponen mana pun tanpa Provider.
let daftar: ItemToast[] = [];
let idBerikut = 1;
const pendengar = new Set<() => void>();
const beritahu = () => pendengar.forEach((f) => f());

export function tampilkanToast(pesan: string, jenis: JenisToast = "berhasil") {
  const id = idBerikut++;
  daftar = [...daftar.slice(-2), { id, pesan, jenis }];
  beritahu();
  setTimeout(() => tutupToast(id), jenis === "gagal" ? 7000 : 4000);
}

function tutupToast(id: number) {
  daftar = daftar.filter((t) => t.id !== id);
  beritahu();
}

/** Tampilkan toast setiap kali state hasil Server Action berubah menjadi berhasil/gagal. */
export function useToastHasil(state: { status: string; pesan?: string }) {
  const terakhir = useRef(state);
  useEffect(() => {
    if (state === terakhir.current) return;
    terakhir.current = state;
    if ((state.status === "berhasil" || state.status === "gagal") && state.pesan) {
      tampilkanToast(state.pesan, state.status);
    }
  }, [state]);
}

function bacaPesanKilat() {
  const cocok = document.cookie.split("; ").find((c) => c.startsWith(`${NAMA_COOKIE_KILAT}=`));
  if (!cocok) return;
  document.cookie = `${NAMA_COOKIE_KILAT}=; path=/; max-age=0`;
  try {
    const { pesan, jenis } = JSON.parse(decodeURIComponent(cocok.split("=").slice(1).join("=")));
    if (typeof pesan === "string") tampilkanToast(pesan, jenis === "gagal" ? "gagal" : "berhasil");
  } catch {
    // Cookie rusak diabaikan saja.
  }
}

export default function Toaster() {
  const pathname = usePathname();
  const item = useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => daftar,
    () => daftar,
  );

  // Pesan kilat dari server (setelah redirect) dibaca setiap kali halaman berganti.
  useEffect(bacaPesanKilat, [pathname]);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] print:hidden flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end"
    >
      {item.map((t) => (
        <div
          key={t.id}
          role={t.jenis === "gagal" ? "alert" : "status"}
          className={`pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg ${
            t.jenis === "gagal" ? "border-red-200 bg-red-50 text-red-900" : "border-green-200 bg-white text-neutral-900"
          }`}
        >
          {t.jenis === "gagal" ? (
            <CircleX className="mt-0.5 size-4 shrink-0 text-red-700" aria-hidden="true" />
          ) : (
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-green-700" aria-hidden="true" />
          )}
          <span className="flex-1 leading-relaxed">{t.pesan}</span>
          <button
            type="button"
            onClick={() => tutupToast(t.id)}
            aria-label="Tutup notifikasi"
            className="-mr-1 flex size-6 shrink-0 items-center justify-center rounded text-neutral-500 hover:text-neutral-900"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
