"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChangeEvent, DragEvent, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, LoaderCircle, Plus, Sparkles, Trash2, Upload, X } from "lucide-react";
import RiwayatSerupa from "@/components/analisis/RiwayatSerupa";
import type { HasilDuplikasi } from "@/lib/rubrik-prodi";
import Tooltip from "@/components/ui/Tooltip";
import { LABEL_MAKS_PDF, MAKS_TOTAL_UNGGAH, MAKS_UKURAN_PDF } from "@/lib/batas-unggah";

type GalatIdentitas = Partial<Record<"nama" | "nim", string>>;

type Slot = {
  kunci: number;
  judul: string;
  berkas: File | null;
  galatJudul?: string;
  galatBerkas?: string;
};

/** Mode revisi: identitas sudah ada, hanya judul dan PDF baru yang diunggah. */
export type ModeRevisi = {
  ajuanId: string;
  putaranBerikut: number;
  /** Judul pengajuan sebelumnya beserta catatan Kaprodi, untuk acuan dan isian awal. */
  judulSebelumnya: { urutan: number; judul: string; keputusan: string | null; catatan: string | null }[];
};

// Kunci tiap isian judul (untuk React key dan id elemen). Dibuat berurutan agar sama di server dan browser.
const slotBaru = (kunci: number, judul = ""): Slot => ({ kunci, judul, berkas: null });

/** Isian judul awal. Revisi: judul yang tidak ditolak diisikan sebagai titik awal perbaikan. */
function slotAwal(maksJudul: number, revisi?: ModeRevisi): Slot[] {
  const awal = revisi?.judulSebelumnya.filter((j) => j.keputusan !== "DITOLAK").slice(0, maksJudul) ?? [];
  return awal.length ? awal.map((j, i) => slotBaru(i + 1, j.judul)) : [slotBaru(1)];
}

function cekBerkas(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf")) return "Format file harus PDF.";
  if (file.size > MAKS_UKURAN_PDF) return `Ukuran file maksimal ${LABEL_MAKS_PDF}.`;
  return null;
}

function formatUkuran(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function kelasInput(adaError: boolean) {
  return `w-full rounded-lg border bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:ring-2 focus:ring-brand/20 focus:outline-none ${
    adaError ? "border-red-500" : "border-neutral-300 focus:border-brand"
  }`;
}

/** Satu isian judul + PDF Bab 1, lengkap dengan cek judul terdahulu sambil mengetik. */
function IsianJudul({
  nomor,
  slot,
  ajuanId,
  bolehHapus,
  mengirim,
  ubah,
  hapus,
}: {
  nomor: number;
  slot: Slot;
  ajuanId?: string;
  bolehHapus: boolean;
  mengirim: boolean;
  ubah: (perubahan: Partial<Slot>) => void;
  hapus: () => void;
}) {
  const [diseret, setDiseret] = useState(false);
  const [cek, setCek] = useState<{ judul: string; hasil: HasilDuplikasi[]; jumlahRepository: number } | null>(null);
  const idJudul = `judul-${slot.kunci}`;
  const idBerkas = `berkas-${slot.kunci}`;

  // Cek judul terdahulu sambil mengetik (jeda 500 ms), sebelum PDF diunggah.
  useEffect(() => {
    const judul = slot.judul.trim();
    if (judul.length < 15) return;
    const pengendali = new AbortController();
    const jeda = setTimeout(() => {
      const q = new URLSearchParams({ judul, ...(ajuanId && { ajuan: ajuanId }) });
      fetch(`/api/cek-judul?${q}`, { signal: pengendali.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => data && setCek({ judul, ...data }))
        .catch(() => {});
    }, 500);
    return () => {
      clearTimeout(jeda);
      pengendali.abort();
    };
  }, [slot.judul, ajuanId]);

  function pilih(file: File | undefined) {
    if (!file) return;
    const masalah = cekBerkas(file);
    ubah({ galatBerkas: masalah ?? undefined, berkas: masalah ? null : file });
  }

  return (
    <fieldset className="flex flex-col gap-4 rounded-xl border border-neutral-200 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <legend className="text-sm font-semibold text-neutral-900">Judul {nomor}</legend>
        {bolehHapus && (
          <button
            type="button"
            onClick={hapus}
            disabled={mengirim}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Hapus judul ini
          </button>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={idJudul} className="text-[13px] font-semibold text-neutral-900">
          Judul skripsi
        </label>
        <textarea
          id={idJudul}
          rows={3}
          maxLength={300}
          value={slot.judul}
          placeholder="Tulis judul lengkap persis seperti yang diajukan mahasiswa"
          aria-invalid={Boolean(slot.galatJudul)}
          aria-describedby={slot.galatJudul ? `${idJudul}-error` : undefined}
          onChange={(e) => ubah({ judul: e.target.value, galatJudul: undefined })}
          className={`resize-y py-2.5 leading-relaxed ${kelasInput(Boolean(slot.galatJudul))}`}
        />
        {slot.galatJudul && (
          <p id={`${idJudul}-error`} className="text-xs text-red-700">
            {slot.galatJudul}
          </p>
        )}
        <div aria-live="polite" className="flex flex-col gap-2">
          {cek && cek.judul === slot.judul.trim() ? (
            <RiwayatSerupa daftar={cek.hasil} jumlahRepository={cek.jumlahRepository} />
          ) : (
            <p className="text-xs text-neutral-600">Ketik judul untuk langsung mengecek apakah sudah pernah diteliti.</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold text-neutral-900">Dokumen Bab 1 untuk judul ini</span>
        {slot.berkas ? (
          <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700">
              <FileText className="size-4" aria-hidden="true" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold text-neutral-900">{slot.berkas.name}</span>
              <span className="text-xs text-neutral-600">{formatUkuran(slot.berkas.size)}</span>
            </div>
            <button
              type="button"
              onClick={() => ubah({ berkas: null })}
              aria-label={`Hapus file Judul ${nomor}`}
              disabled={mengirim}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900 disabled:opacity-50"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <label
            htmlFor={idBerkas}
            onDragOver={(e: DragEvent<HTMLLabelElement>) => {
              e.preventDefault();
              setDiseret(true);
            }}
            onDragLeave={() => setDiseret(false)}
            onDrop={(e: DragEvent<HTMLLabelElement>) => {
              e.preventDefault();
              setDiseret(false);
              pilih(e.dataTransfer.files[0]);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed px-4 py-6 text-center transition-colors focus-within:ring-2 focus-within:ring-brand/20 ${
              diseret
                ? "border-brand bg-blue-50"
                : slot.galatBerkas
                  ? "border-red-500 bg-red-50/40"
                  : "border-neutral-300 bg-neutral-50 hover:bg-neutral-100"
            }`}
          >
            <Upload className="size-5 text-neutral-700" aria-hidden="true" />
            <span className="text-sm font-semibold text-neutral-900">Klik untuk memilih PDF atau seret ke sini</span>
            <span className="text-xs text-neutral-600">PDF berteks, maksimal {LABEL_MAKS_PDF}</span>
            <input
              id={idBerkas}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                pilih(e.target.files?.[0]);
                e.target.value = "";
              }}
              aria-describedby={slot.galatBerkas ? `${idBerkas}-error` : undefined}
              className="sr-only"
            />
          </label>
        )}
        {slot.galatBerkas && (
          <p id={`${idBerkas}-error`} className="text-xs text-red-700">
            {slot.galatBerkas}
          </p>
        )}
      </div>
    </fieldset>
  );
}

/**
 * Form pengajuan: identitas mahasiswa + 1 sampai `maksJudul` judul, masing-masing dengan PDF Bab 1.
 * Dengan `revisi`, form dipakai untuk pengajuan ke-N (id pengajuan tetap).
 */
export default function UploadForm({ maksJudul, revisi }: { maksJudul: number; revisi?: ModeRevisi }) {
  const router = useRouter();
  const [slot, setSlot] = useState<Slot[]>(() => slotAwal(maksJudul, revisi));
  const [galat, setGalat] = useState<GalatIdentitas>({});
  const [mengirim, setMengirim] = useState(false);
  const [pesanGagal, setPesanGagal] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const props = useRef({ maksJudul, revisi });
  useLayoutEffect(() => {
    props.current = { maksJudul, revisi };
  });

  // Next.js menyimpan halaman yang ditinggalkan (React Activity), sehingga isian lama muncul lagi saat
  // "Pengajuan Baru" dibuka kembali. Setiap kali halaman ditinggalkan, form dikosongkan supaya setiap
  // pengajuan dimulai dari form kosong.
  useLayoutEffect(() => {
    const elemen = form.current;
    return () => {
      elemen?.reset();
      setSlot(slotAwal(props.current.maksJudul, props.current.revisi));
      setGalat({});
      setPesanGagal(null);
      setMengirim(false);
    };
  }, []);

  const ubahSlot = (kunci: number, perubahan: Partial<Slot>) =>
    setSlot((s) => s.map((x) => (x.kunci === kunci ? { ...x, ...perubahan } : x)));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPesanGagal(null);

    const data = new FormData(event.currentTarget);
    const galatBaru: GalatIdentitas = {};
    if (!revisi) {
      const nama = String(data.get("nama") ?? "").trim();
      const nim = String(data.get("nim") ?? "").trim();
      if (nama.length < 3) galatBaru.nama = "Nama minimal 3 karakter.";
      if (!/^\d{5,15}$/.test(nim)) galatBaru.nim = "NIM hanya berisi angka, 5 sampai 15 digit.";
    }
    const slotDicek = slot.map((s) => ({
      ...s,
      galatJudul: s.judul.trim().length < 10 ? "Judul minimal 10 karakter." : undefined,
      galatBerkas: s.berkas ? s.galatBerkas : (s.galatBerkas ?? "Unggah dokumen Bab 1 untuk judul ini."),
    }));
    setGalat(galatBaru);
    setSlot(slotDicek);
    if (Object.keys(galatBaru).length > 0 || slotDicek.some((s) => s.galatJudul || s.galatBerkas || !s.berkas)) return;

    const totalUkuran = slotDicek.reduce((n, s) => n + (s.berkas?.size ?? 0), 0);
    if (totalUkuran > MAKS_TOTAL_UNGGAH) {
      setPesanGagal(
        `Total ukuran semua PDF ${formatUkuran(totalUkuran)}, melebihi batas ${LABEL_MAKS_PDF} per pengajuan. Simpan ulang PDF dengan ukuran lebih kecil (misalnya tanpa gambar beresolusi tinggi).`,
      );
      return;
    }

    slotDicek.forEach((s, i) => {
      data.set(`judul_${i + 1}`, s.judul.trim());
      data.set(`berkas_${i + 1}`, s.berkas as File);
    });
    setMengirim(true);

    try {
      const url = revisi ? `/api/ajuan/${revisi.ajuanId}/revisi` : "/api/analisis";
      const response = await fetch(url, { method: "POST", body: data });
      if (!response.ok) {
        const galatServer: { pesan?: string } = await response.json().catch(() => ({}));
        throw new Error(galatServer.pesan ?? `Gagal mengirim data (status ${response.status}). Coba lagi.`);
      }
      const hasil: { id: string } = await response.json();
      router.push(`/pengajuan/${hasil.id}`);
    } catch (error) {
      setPesanGagal(error instanceof Error ? error.message : "Terjadi kesalahan. Coba lagi.");
      setMengirim(false);
    }
  }

  return (
    <form ref={form} onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 rounded-xl border border-neutral-200 bg-white p-5 sm:p-7">
      {!revisi && (
        <>
          <h2 className="text-base font-semibold text-neutral-900">Data mahasiswa</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["nama", "Nama mahasiswa", "Contoh: Rina Aprilia", "text"],
                ["nim", "NIM", "Contoh: 2101011", "numeric"],
              ] as const
            ).map(([nama, label, contoh, mode]) => (
              <div key={nama} className="flex flex-col gap-1.5">
                <label htmlFor={nama} className="text-[13px] font-semibold text-neutral-900">
                  {label}
                </label>
                <input
                  id={nama}
                  name={nama}
                  type="text"
                  inputMode={mode}
                  autoComplete="off"
                  placeholder={contoh}
                  aria-invalid={Boolean(galat[nama])}
                  aria-describedby={galat[nama] ? `${nama}-error` : undefined}
                  className={`min-h-11 ${kelasInput(Boolean(galat[nama]))}`}
                />
                {galat[nama] && (
                  <p id={`${nama}-error`} className="text-xs text-red-700">
                    {galat[nama]}
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pembimbing" className="text-[13px] font-semibold text-neutral-900">
              Calon dosen pembimbing <span className="font-normal text-neutral-600">(opsional)</span>
            </label>
            <input id="pembimbing" name="pembimbing" type="text" autoComplete="off" placeholder="Nama dosen" className={`min-h-11 ${kelasInput(false)}`} />
          </div>
        </>
      )}

      {revisi && revisi.judulSebelumnya.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">
          <span className="font-semibold">Catatan Kaprodi pada pengajuan ke-{revisi.putaranBerikut - 1}</span>
          <ul className="flex flex-col gap-1.5">
            {revisi.judulSebelumnya.map((j) => (
              <li key={j.urutan}>
                <span className="font-semibold">Judul {j.urutan}</span> ({j.keputusan ? j.keputusan.toLowerCase() : "belum diputuskan"}): {j.judul}
                {j.catatan && <span className="block text-amber-800">“{j.catatan}”</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-neutral-900">
          <Tooltip teks={`Boleh 1 sampai ${maksJudul} judul. Setiap judul dianalisis terpisah dengan dokumen Bab 1-nya sendiri.`}>
            Judul yang diajukan
          </Tooltip>
        </h2>
      </div>

      {slot.map((s, i) => (
        <IsianJudul
          key={s.kunci}
          nomor={i + 1}
          slot={s}
          ajuanId={revisi?.ajuanId}
          bolehHapus={slot.length > 1}
          mengirim={mengirim}
          ubah={(p) => ubahSlot(s.kunci, p)}
          hapus={() => setSlot((x) => x.filter((y) => y.kunci !== s.kunci))}
        />
      ))}

      {slot.length < maksJudul && (
        <button
          type="button"
          onClick={() => setSlot((s) => [...s, slotBaru(Math.max(0, ...s.map((x) => x.kunci)) + 1)])}
          disabled={mengirim}
          className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-dashed border-neutral-400 px-4 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
        >
          <Plus className="size-4" aria-hidden="true" />
          Tambah judul ({slot.length}/{maksJudul})
        </button>
      )}

      {pesanGagal && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {pesanGagal}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
        <Link
          href={revisi ? `/pengajuan/${revisi.ajuanId}` : "/pengajuan"}
          className="flex min-h-11 items-center justify-center rounded-lg border border-neutral-300 bg-white px-5 text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
        >
          Batal
        </Link>
        <button
          type="submit"
          disabled={mengirim}
          className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-70"
        >
          {mengirim ? (
            <LoaderCircle className="size-[18px] animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="size-[18px]" aria-hidden="true" />
          )}
          {mengirim ? "Menganalisis..." : revisi ? `Kirim pengajuan ke-${revisi.putaranBerikut}` : `Analisis ${slot.length} judul`}
        </button>
      </div>
    </form>
  );
}
