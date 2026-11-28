"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FileText, LoaderCircle, Upload } from "lucide-react";
import { useTutupDialog } from "@/components/ui/Dialog";
import { kelasInput } from "@/components/ui/Form";
import { tampilkanToast } from "@/components/ui/Toast";

const MAKS_UKURAN = 10 * 1024 * 1024;

type Props = {
  id: string;
  judul: string;
  /** Nomor pengajuan yang akan dibuat (versi saat ini + 1). */
  versiBerikut: number;
  catatanKaprodi: string | null;
};

/** Form unggah PDF revisi. Id pengajuan tetap; versi lama otomatis masuk riwayat. */
export default function FormUnggahRevisi({ id, judul, versiBerikut, catatanKaprodi }: Props) {
  const router = useRouter();
  const tutup = useTutupDialog();
  const [berkas, setBerkas] = useState<File | null>(null);
  const [galat, setGalat] = useState<{ judul?: string; berkas?: string; umum?: string }>({});
  const [mengirim, setMengirim] = useState(false);

  function pilih(file: File | undefined) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) return setGalat((g) => ({ ...g, berkas: "Format file harus PDF." }));
    if (file.size > MAKS_UKURAN) return setGalat((g) => ({ ...g, berkas: "Ukuran file maksimal 10 MB." }));
    setGalat((g) => ({ ...g, berkas: undefined }));
    setBerkas(file);
  }

  async function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const judulBaru = String(data.get("judul") ?? "").trim();
    const galatBaru: typeof galat = {};
    if (judulBaru.length < 10) galatBaru.judul = "Judul minimal 10 karakter.";
    if (!berkas) galatBaru.berkas = "Unggah dokumen Bab 1 hasil revisi.";
    setGalat(galatBaru);
    if (!berkas || Object.keys(galatBaru).length > 0) return;

    data.set("berkas", berkas);
    setMengirim(true);
    try {
      const res = await fetch(`/api/analisis/${id}/revisi`, { method: "POST", body: data });
      const hasil: { pesan?: string } = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(hasil.pesan ?? `Gagal mengunggah revisi (status ${res.status}).`);
      tampilkanToast(`Pengajuan ke-${versiBerikut} diunggah dan sedang dianalisis.`);
      tutup();
      setBerkas(null);
      router.refresh();
    } catch (error) {
      setGalat({ umum: error instanceof Error ? error.message : "Terjadi kesalahan. Coba lagi." });
    } finally {
      setMengirim(false);
    }
  }

  return (
    <form onSubmit={kirim} noValidate className="flex flex-col gap-4">
      <p className="text-[13px] leading-relaxed text-neutral-600">
        Ini akan menjadi <strong>pengajuan ke-{versiBerikut}</strong> untuk mahasiswa yang sama. Pengajuan sebelumnya
        beserta skor dan keputusannya tetap tersimpan di Riwayat pengajuan.
      </p>
      {catatanKaprodi && (
        <div className="rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] leading-relaxed text-amber-900">
          <span className="font-semibold">Catatan revisi Kaprodi: </span>
          {catatanKaprodi}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`judul-revisi-${id}`} className="text-[13px] font-semibold text-neutral-900">
          Judul hasil revisi
        </label>
        <textarea
          id={`judul-revisi-${id}`}
          name="judul"
          rows={3}
          maxLength={300}
          defaultValue={judul}
          aria-invalid={Boolean(galat.judul)}
          className={`resize-y py-2.5 leading-relaxed ${kelasInput}`}
        />
        <span className="text-xs text-neutral-600">Ubah jika judulnya ikut direvisi. Judul akan dinilai ulang.</span>
        {galat.judul && <p className="text-xs text-red-700">{galat.judul}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Dokumen Bab 1 revisi</span>
        {berkas ? (
          <div className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
            <FileText className="size-5 shrink-0 text-neutral-700" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-900">{berkas.name}</span>
            <button
              type="button"
              onClick={() => setBerkas(null)}
              disabled={mengirim}
              className="text-xs font-semibold text-brand disabled:opacity-50"
            >
              Ganti
            </button>
          </div>
        ) : (
          <label
            className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border-[1.5px] border-dashed px-4 py-6 text-center focus-within:ring-2 focus-within:ring-brand/20 ${
              galat.berkas ? "border-red-500 bg-red-50/40" : "border-neutral-300 bg-neutral-50 hover:bg-neutral-100"
            }`}
          >
            <Upload className="size-5 text-neutral-700" aria-hidden="true" />
            <span className="text-sm font-semibold text-neutral-900">Pilih file PDF</span>
            <span className="text-xs text-neutral-600">Maksimal 10 MB</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="sr-only"
              onChange={(e) => {
                pilih(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        )}
        {galat.berkas && <p className="text-xs text-red-700">{galat.berkas}</p>}
      </div>

      {galat.umum && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {galat.umum}
        </p>
      )}

      <button
        type="submit"
        disabled={mengirim}
        className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-70"
      >
        {mengirim ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
        {mengirim ? "Mengunggah..." : `Unggah pengajuan ke-${versiBerikut}`}
      </button>
    </form>
  );
}
