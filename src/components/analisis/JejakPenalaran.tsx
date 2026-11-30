import Link from "next/link";
import { ArrowRight, CircleCheck, CircleDashed, RefreshCw, TriangleAlert } from "lucide-react";
import { jalankanUlangInferensi } from "@/app/(dashboard)/analisis/[id]/actions";
import StatusBadge from "@/components/analisis/StatusBadge";
import { TombolKirim } from "@/components/ui/Form";
import { LABEL_HASIL, type ParameterFakta } from "@/lib/pakar/bawaan";
import { bacaParameter, deskripsiDenganAmbang } from "@/lib/pakar/fakta";
import { ringkasJejak } from "@/lib/pakar/inferensi";
import type { JejakInferensi } from "@/server/pakar/rekomendasi";
import KartuLipat from "@/components/ui/KartuLipat";

const formatTanggal = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

function Kode({ kode, aktif = true }: { kode: string; aktif?: boolean }) {
  const warna = kode.startsWith("F")
    ? aktif
      ? "bg-blue-100 text-blue-900"
      : "bg-neutral-100 text-neutral-500"
    : kode.startsWith("H")
      ? "bg-violet-100 text-violet-900"
      : kode.startsWith("G")
        ? "bg-neutral-900 text-white"
        : "bg-amber-100 text-amber-900";
  return <span className={`inline-flex rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${warna}`}>{kode}</span>;
}

function TombolJalankan({ pengajuanId, label }: { pengajuanId: string; label: string }) {
  return (
    <form action={jalankanUlangInferensi.bind(null, pengajuanId)}>
      <TombolKirim varian="garis" memproses="Menjalankan..." ikon={<RefreshCw className="size-4" aria-hidden="true" />}>
        {label}
      </TombolKirim>
    </form>
  );
}

type Props = {
  pengajuanId: string;
  jejak: JejakInferensi | null;
  selesai: boolean;
  arsip: boolean;
  bolehJalankan: boolean;
};

/** Jejak penalaran forward chaining: fakta dasar → aturan aktif per iterasi → kesimpulan. */
export default function JejakPenalaran({ pengajuanId, jejak, selesai, arsip, bolehJalankan }: Props) {
  if (!jejak) {
    return (
      <section className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
        <h2 className="text-[15px] font-semibold text-neutral-900">Jejak penalaran sistem pakar</h2>
        <p className="text-sm leading-relaxed text-neutral-600">
          {selesai
            ? "Sistem pakar belum dijalankan untuk judul ini."
            : "Jejak penalaran akan tampil setelah analisis selesai dan fakta terbentuk."}
        </p>
        {selesai && !arsip && bolehJalankan && <TombolJalankan pengajuanId={pengajuanId} label="Jalankan sistem pakar" />}
      </section>
    );
  }

  const parameter = bacaParameter(
    Object.fromEntries(jejak.isi.fakta.map((f) => [f.kode, f.parameter as ParameterFakta | undefined])),
  );
  const deskripsi = new Map(jejak.isi.fakta.map((f) => [f.kode, deskripsiDenganAmbang(f.kode, f.deskripsi, parameter)]));
  const faktaBenar = jejak.faktaAwal.filter((f) => f.benar).map((f) => f.kode);
  const memakaiR0 = jejak.alasan[0]?.aturan === "R0";
  const ringkas = ringkasJejak({ faktaAwal: faktaBenar, langkah: jejak.langkah, kesimpulan: jejak.kesimpulan, memakaiR0 }, LABEL_HASIL);
  const iterasi = [...new Set(jejak.langkah.map((l) => l.iterasi))];
  const kedaluwarsa = jejak.versiNomor < jejak.versiTerbaruNomor;
  const tujuanTercapai = [...new Set(jejak.alasan.filter((a) => a.aturan !== "R0").map((a) => a.hasil))];

  return (
    <KartuLipat
      judul="Jejak penalaran sistem pakar"
      ringkasan={
        kedaluwarsa
          ? `Basis aturan versi ${jejak.versiNomor} (terbaru ${jejak.versiTerbaruNomor}) · ${iterasi.length} iterasi`
          : `Basis aturan versi ${jejak.versiNomor} · ${iterasi.length} iterasi · ${jejak.alasan.length} aturan penentu`
      }
      nada={kedaluwarsa ? "waspada" : "netral"}
      aksi={<StatusBadge status={jejak.kesimpulan} />}
    >
      <p className="text-xs text-neutral-600">
        Forward chaining · basis aturan{" "}
        <Link href="/basis-aturan" className="font-medium text-brand underline">
          versi {jejak.versiNomor}
        </Link>{" "}
        · dijalankan {formatTanggal.format(jejak.dijalankanPada)} WIB
      </p>

      <p className="rounded-lg bg-neutral-50 px-3 py-2.5 font-mono text-[13px] leading-relaxed break-words text-neutral-900">{ringkas}</p>

      {kedaluwarsa && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
          <span className="flex items-start gap-2">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {arsip
              ? `Judul riwayat ini dinilai dengan basis aturan versi ${jejak.versiNomor}; versi terbaru ${jejak.versiTerbaruNomor}.`
              : `Basis aturan sudah diperbarui ke versi ${jejak.versiTerbaruNomor}. Jalankan ulang agar memakai aturan terbaru.`}
          </span>
          {!arsip && bolehJalankan && <TombolJalankan pengajuanId={pengajuanId} label="Jalankan ulang" />}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold text-neutral-900">1. Fakta dasar (dari modul NLP dan syarat akademik)</h3>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {jejak.faktaAwal.map((f) => (
            <li
              key={f.kode}
              className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                f.benar ? "border-blue-200 bg-blue-50/50" : "border-neutral-100 text-neutral-500"
              }`}
            >
              {f.benar ? (
                <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-blue-700" aria-label="Benar" />
              ) : (
                <CircleDashed className="mt-0.5 size-3.5 shrink-0" aria-label="Salah" />
              )}
              <span className="flex flex-col gap-0.5">
                <span className={f.benar ? "text-neutral-900" : ""}>
                  <Kode kode={f.kode} aktif={f.benar} /> {deskripsi.get(f.kode) ?? f.deskripsi}
                </span>
                <span className="text-[11px] text-neutral-600">{f.nilai}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold text-neutral-900">2. Aturan yang aktif per iterasi</h3>
        {iterasi.length === 0 ? (
          <p className="text-xs text-neutral-600">Tidak ada aturan yang premisnya terpenuhi.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {iterasi.map((i) => (
              <li key={i} className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-neutral-700">Iterasi {i}</span>
                <ul className="flex flex-col gap-1.5 border-l-2 border-neutral-200 pl-3">
                  {jejak.langkah
                    .filter((l) => l.iterasi === i)
                    .map((l) => {
                      const aturan = jejak.isi.aturan.find((a) => a.kode === l.aturan);
                      return (
                        <li key={l.aturan} className="flex flex-col gap-0.5 text-xs">
                          <span className="flex flex-wrap items-center gap-1">
                            <Kode kode={l.aturan} />
                            <span className="text-neutral-600">IF</span>
                            {l.premis.map((p, n) => (
                              <span key={p} className="inline-flex items-center gap-1">
                                {n > 0 && <span className="text-neutral-500">∧</span>}
                                <Kode kode={p} />
                              </span>
                            ))}
                            <ArrowRight className="size-3.5 text-neutral-500" aria-label="maka" />
                            <Kode kode={l.konsekuen} />
                            <span className="text-neutral-700">{deskripsi.get(l.konsekuen)}</span>
                            {!l.baru && <span className="text-[11px] text-neutral-500">(sudah ada di memori kerja)</span>}
                          </span>
                          {aturan?.penjelasan && <span className="pl-1 text-[11px] text-neutral-600">{aturan.penjelasan}</span>}
                        </li>
                      );
                    })}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="flex flex-col gap-1.5 border-t border-neutral-100 pt-3">
        <h3 className="text-[13px] font-semibold text-neutral-900">3. Kesimpulan</h3>
        <p className="text-[13px] leading-relaxed text-neutral-700">
          {memakaiR0
            ? "Tidak ada aturan yang menghasilkan kesimpulan, sehingga dipakai aturan bawaan R0: PERLU REVISI."
            : tujuanTercapai.length > 1
              ? `Tercapai beberapa kesimpulan (${tujuanTercapai.map((h) => LABEL_HASIL[h]).join(", ")}). Dipilih yang prioritasnya tertinggi (DITOLAK > PERLU REVISI > DITERIMA): ${LABEL_HASIL[jejak.kesimpulan]}.`
              : `Kesimpulan: ${LABEL_HASIL[jejak.kesimpulan]}.`}
        </p>
        <p className="text-[11px] text-neutral-500">
          Inferensi berhenti setelah {iterasi.length} iterasi karena tidak ada aturan baru yang premisnya terpenuhi (titik tetap).
        </p>
      </div>
    </KartuLipat>
  );
}
