"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleX, LoaderCircle, Upload } from "lucide-react";
import { useTutupDialog } from "@/components/ui/Dialog";
import { tampilkanToast } from "@/components/ui/Toast";
import type { HasilUnggahBab1 } from "@/lib/cocok-bab1";

const CARA: Record<string, string> = { NO_BP: "cocok dari NO BP", NAMA: "cocok dari nama", JUDUL: "cocok dari judul di PDF" };

type Baris = { nama: string; hasil: HasilUnggahBab1 };

async function kirim(berkas: File, id?: string): Promise<HasilUnggahBab1> {
  const data = new FormData();
  data.set("berkas", berkas);
  if (id) data.set("id", id);
  try {
    const res = await fetch("/api/judul-terdahulu/bab1", { method: "POST", body: data });
    return (await res.json().catch(() => null)) ?? { status: "gagal", pesan: `Gagal mengunggah (status ${res.status}).` };
  } catch {
    return { status: "gagal", pesan: "Koneksi terputus. Coba lagi." };
  }
}

/**
 * Unggah PDF Bab 1 skripsi terdahulu. Dengan `id`: satu berkas untuk judul itu.
 * Tanpa `id`: banyak berkas sekaligus, judulnya dicocokkan otomatis. Berkas dikirim satu per satu
 * supaya tidak melewati batas ukuran permintaan dan progresnya terlihat.
 */
export default function UnggahBab1({ id, namaFileLama }: { id?: string; namaFileLama?: string | null }) {
  const router = useRouter();
  const tutup = useTutupDialog();
  const [berkas, setBerkas] = useState<File[]>([]);
  const [proses, setProses] = useState<number | null>(null);
  const [hasil, setHasil] = useState<Baris[]>([]);
  const massal = !id;

  async function mulai(e: React.FormEvent) {
    e.preventDefault();
    if (berkas.length === 0) return;
    setHasil([]);
    const kumpulan: Baris[] = [];
    for (let i = 0; i < berkas.length; i++) {
      setProses(i + 1);
      kumpulan.push({ nama: berkas[i].name, hasil: await kirim(berkas[i], id) });
      setHasil([...kumpulan]);
    }
    setProses(null);
    const berhasil = kumpulan.filter((b) => b.hasil.status === "tersimpan").length;
    if (berhasil > 0) router.refresh();

    if (!massal) {
      const h = kumpulan[0].hasil;
      tampilkanToast(h.status === "tersimpan" ? "Bab 1 disimpan." : h.pesan, h.status === "tersimpan" ? "berhasil" : "gagal");
      if (h.status === "tersimpan") tutup();
    } else {
      tampilkanToast(
        `${berhasil} dari ${kumpulan.length} Bab 1 tersimpan.`,
        berhasil === kumpulan.length ? "berhasil" : "gagal",
      );
    }
  }

  return (
    <form onSubmit={mulai} className="flex flex-col gap-3">
      {massal ? (
        <p className="text-[13px] leading-relaxed text-neutral-600">
          Pilih banyak PDF sekaligus. Pasangan judulnya dicari dari <strong>NO BP</strong> atau <strong>nama mahasiswa</strong>{" "}
          di nama berkas (misal <code>2010115xxxx_Bab1.pdf</code>), atau dari judul yang tertulis di halaman awal PDF. Yang
          tidak cocok bisa diunggah lewat tombol Bab 1 di baris judulnya.
        </p>
      ) : (
        <p className="text-[13px] leading-relaxed text-neutral-600">
          {namaFileLama ? (
            <>
              Bab 1 saat ini: <strong>{namaFileLama}</strong>. Unggah lagi untuk menggantinya.
            </>
          ) : (
            "Teks Bab 1 dipakai sebagai pembanding kemiripan isi proposal baru. Hanya teksnya yang disimpan."
          )}
        </p>
      )}
      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">{massal ? "File PDF Bab 1" : "File PDF"}</span>
        <input
          type="file"
          accept=".pdf,application/pdf"
          multiple={massal}
          required
          onChange={(e) => setBerkas(Array.from(e.target.files ?? []))}
          className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-2 file:text-sm file:font-medium"
        />
      </label>

      {hasil.length > 0 && (massal || hasil[0].hasil.status === "gagal") && (
        <ul className="flex max-h-60 flex-col gap-1.5 overflow-y-auto rounded-lg bg-neutral-50 p-3 text-xs leading-relaxed">
          {hasil.map((b, i) => (
            <li key={`${b.nama}-${i}`} className="flex items-start gap-1.5">
              {b.hasil.status === "tersimpan" ? (
                <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-green-700" aria-label="Tersimpan" />
              ) : (
                <CircleX className="mt-0.5 size-3.5 shrink-0 text-red-700" aria-label="Gagal" />
              )}
              <span>
                <span className="font-medium text-neutral-900">{b.nama}</span>
                {b.hasil.status === "tersimpan" ? (
                  <span className="text-neutral-600">
                    {" "}
                    → {b.hasil.judul}
                    {CARA[b.hasil.cara] ? ` (${CARA[b.hasil.cara]}${b.hasil.diganti ? ", menggantikan Bab 1 lama" : ""})` : ""}
                  </span>
                ) : (
                  <span className="text-red-800"> · {b.hasil.pesan}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      <button
        type="submit"
        disabled={proses !== null || berkas.length === 0}
        className="flex min-h-10 items-center justify-center gap-2 self-start rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-70"
      >
        {proses !== null ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
        {proses !== null ? (massal ? `Mengunggah ${proses}/${berkas.length}...` : "Mengunggah...") : "Unggah"}
      </button>
    </form>
  );
}
