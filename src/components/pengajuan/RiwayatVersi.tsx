import { ArrowDownRight, ArrowRight, ArrowUpRight, FileText } from "lucide-react";
import { LABEL_KEPUTUSAN, formatTanggalWaktu } from "@/lib/label";
import { LABEL_SINKRON } from "@/lib/rekomendasi-akhir";
import type { StatusKeputusan, StatusRekomendasi } from "@/types/analisis";

export type SkorRingkas = { kode: string; nama: string; skor: number | null; dinilai: boolean };

/** Satu versi pengajuan, baik versi saat ini maupun versi lama dari arsip. */
export type ItemVersi = {
  versiKe: number;
  saatIni: boolean;
  judul: string;
  namaFile: string;
  diajukanPada: Date;
  skorTotal: number | null;
  rekomendasi: StatusRekomendasi | null;
  skorKriteria: SkorRingkas[];
  keputusan: StatusKeputusan;
  catatan: string | null;
  diputuskanPada: Date | null;
  diputuskanOleh: string | null;
};

/** Baca salinan skor per kriteria dari kolom JSON arsip dengan aman. */
export function bacaSkorArsip(nilai: unknown): SkorRingkas[] {
  if (!Array.isArray(nilai)) return [];
  return nilai.flatMap((k) =>
    k && typeof k === "object" && typeof k.kode === "string" && typeof k.nama === "string"
      ? [{ kode: k.kode, nama: k.nama, skor: typeof k.skor === "number" ? k.skor : null, dinilai: k.dinilai !== false }]
      : [],
  );
}

function Selisih({ dari, ke }: { dari: number | null | undefined; ke: number | null }) {
  if (dari == null || ke == null) return null;
  const d = ke - dari;
  if (d === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-neutral-600">
        <ArrowRight className="size-3" aria-hidden="true" />
        tetap
      </span>
    );
  }
  const naik = d > 0;
  const Ikon = naik ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${naik ? "text-green-700" : "text-red-700"}`}>
      <Ikon className="size-3" aria-hidden="true" />
      {naik ? "+" : ""}
      {d}
    </span>
  );
}

const WARNA_TITIK: Record<StatusKeputusan, string> = {
  MENUNGGU: "bg-neutral-300",
  DISETUJUI: "bg-green-600",
  REVISI: "bg-amber-500",
  DITOLAK: "bg-red-600",
};

/**
 * Timeline "Riwayat pengajuan": versi terbaru di atas. Tiap versi bisa dibuka untuk melihat
 * skor per kriteria beserta selisihnya terhadap versi sebelumnya.
 */
export default function RiwayatVersi({ versi }: { versi: ItemVersi[] }) {
  // `versi` diurutkan terbaru dulu, jadi versi sebelumnya ada di indeks berikutnya.
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-[15px] font-semibold text-neutral-900">Riwayat pengajuan</h2>
        <p className="text-[13px] leading-relaxed text-neutral-600">
          Mahasiswa ini sudah mengajukan {versi.length} kali. Buka tiap pengajuan untuk melihat skor per kriteria dan
          perbandingannya dengan pengajuan sebelumnya.
        </p>
      </div>

      <ol className="flex flex-col">
        {versi.map((v, i) => {
          const sebelum = versi[i + 1];
          const judulBerubah = sebelum && sebelum.judul.trim() !== v.judul.trim();
          const k = LABEL_KEPUTUSAN[v.keputusan];
          const skorSebelum = new Map(sebelum?.skorKriteria.map((s) => [s.kode, s.skor]));
          const terakhir = i === versi.length - 1;

          return (
            <li key={v.versiKe} className="relative flex gap-3 pb-5 last:pb-0">
              {!terakhir && <span className="absolute top-4 bottom-0 left-[5px] w-px bg-neutral-200" aria-hidden="true" />}
              <span className={`relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-white ${WARNA_TITIK[v.keputusan]}`} aria-hidden="true" />

              <details className="group min-w-0 flex-1">
                <summary className="flex cursor-pointer list-none flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-sm font-semibold text-neutral-900">Pengajuan ke-{v.versiKe}</span>
                    {v.saatIni && (
                      <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">Versi saat ini</span>
                    )}
                    {judulBerubah && (
                      <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800">Judul diubah</span>
                    )}
                    <span className="text-xs text-neutral-600">{formatTanggalWaktu.format(v.diajukanPada)}</span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-neutral-800">{v.judul}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    {v.skorTotal !== null && v.rekomendasi ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-semibold text-neutral-900">Skor {v.skorTotal}/100</span>
                        <Selisih dari={sebelum?.skorTotal} ke={v.skorTotal} />
                        <span className={LABEL_SINKRON[v.rekomendasi].className}>· {LABEL_SINKRON[v.rekomendasi].label}</span>
                      </span>
                    ) : (
                      <span className="text-neutral-600">Belum ada skor</span>
                    )}
                    <span className={k.className}>Keputusan: {k.label}</span>
                    <span className="font-medium text-brand group-open:hidden">Lihat rincian</span>
                    <span className="hidden font-medium text-brand group-open:inline">Tutup rincian</span>
                  </div>
                  {v.catatan && (
                    <p
                      className={`rounded-lg px-3 py-2 text-[13px] leading-relaxed ${
                        v.keputusan === "DITOLAK" ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-900"
                      }`}
                    >
                      <span className="font-semibold">Catatan Kaprodi: </span>
                      {v.catatan}
                    </p>
                  )}
                </summary>

                <div className="mt-3 flex flex-col gap-3 rounded-lg border border-neutral-100 bg-neutral-50/60 p-3">
                  {judulBerubah && (
                    <div className="flex flex-col gap-1 text-[13px]">
                      <span className="text-xs font-semibold text-neutral-700">Perubahan judul</span>
                      <span className="text-neutral-500 line-through">{sebelum.judul}</span>
                      <span className="text-neutral-900">{v.judul}</span>
                    </div>
                  )}
                  {v.skorKriteria.length > 0 ? (
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className="text-xs text-neutral-600">
                          <th scope="col" className="py-1 font-semibold">Kriteria</th>
                          <th scope="col" className="py-1 text-right font-semibold">Skor</th>
                          {sebelum && <th scope="col" className="py-1 pl-2 text-right font-semibold">vs ke-{sebelum.versiKe}</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {v.skorKriteria.map((s) => (
                          <tr key={s.kode}>
                            <td className="py-1.5 pr-2 text-neutral-800">{s.nama}</td>
                            <td className="py-1.5 text-right font-semibold whitespace-nowrap text-neutral-900">
                              {s.dinilai && s.skor !== null ? s.skor : <span className="font-normal text-neutral-500">Tidak dinilai</span>}
                            </td>
                            {sebelum && (
                              <td className="py-1.5 pl-2 text-right">
                                <Selisih dari={skorSebelum.get(s.kode)} ke={s.dinilai ? s.skor : null} />
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-[13px] text-neutral-600">Skor per kriteria belum tersedia untuk pengajuan ini.</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{v.namaFile}</span>
                    </span>
                    {v.diputuskanPada && (
                      <span>
                        Diputuskan {formatTanggalWaktu.format(v.diputuskanPada)}
                        {v.diputuskanOleh ? ` oleh ${v.diputuskanOleh}` : ""}
                      </span>
                    )}
                  </div>
                </div>
              </details>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
