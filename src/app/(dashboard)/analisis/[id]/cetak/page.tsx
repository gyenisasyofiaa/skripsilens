import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import TombolCetak from "@/components/ui/TombolCetak";
import { LABEL_KEPUTUSAN, LABEL_REKOMENDASI_AKHIR, formatTanggalWaktu } from "@/lib/label";
import { LABEL_SINKRON } from "@/lib/rekomendasi-akhir";
import { keAmbangDuplikasi } from "@/lib/pakar/fakta";
import { LABEL_HASIL } from "@/lib/pakar/bawaan";
import { ringkasJejak } from "@/lib/pakar/inferensi";
import { LABEL_KOMPONEN, cekDuplikasi, cekFormulaJudul, tentukanPeminatan } from "@/lib/rubrik-prodi";
import { wajibIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { ambilParameterAktif } from "@/server/pakar/fakta";
import { ambilJejakInferensi } from "@/server/pakar/rekomendasi";
import { ambilPeminatanAktif, hitungChecklistSyarat } from "@/server/syarat";
import { hitungKemiripanIsi } from "@/server/syarat/isi";
import { ambilJudulPembanding } from "@/server/syarat/judul";

export const metadata: Metadata = { title: "Laporan Hasil Penilaian" };

const LABEL_KEPUTUSAN_CETAK = { DISETUJUI: "Disetujui", REVISI: "Revisi", DITOLAK: "Ditolak" } as const;

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="flex break-inside-avoid flex-col gap-2 border-t border-neutral-300 pt-4">
      <h2 className="text-sm font-bold tracking-wide text-neutral-900 uppercase">{judul}</h2>
      {children}
    </section>
  );
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_minmax(0,1fr)] gap-3 text-[13px] sm:grid-cols-[12rem_minmax(0,1fr)]">
      <dt className="text-neutral-600">{label}</dt>
      <dd className="font-medium text-neutral-900">{children}</dd>
    </div>
  );
}

async function Laporan({ params }: { params: Promise<{ id: string }> }) {
  const pengguna = await wajibIzin("pengajuan:lihat");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const p = await prisma.pengajuan.findUnique({
    where: { id },
    include: {
      bagianDokumen: { select: { kode: true, isi: true } },
      skorKriteria: { orderBy: { bobot: "desc" } },
      keputusan: { include: { diputuskanOleh: { select: { nama: true } } } },
      ajuan: {
        select: {
          judul: {
            where: { arsip: true },
            orderBy: [{ putaran: "asc" }, { urutan: "asc" }],
            select: { id: true, putaran: true, urutan: true, judul: true, skorTotal: true, dibuatPada: true, keputusan: { select: { keputusan: true, catatan: true } } },
          },
        },
      },
    },
  });
  if (!p) notFound();

  const [checklist, peminatan, pembanding, parameter, akhir, isi] = await Promise.all([
    hitungChecklistSyarat(id),
    ambilPeminatanAktif(),
    ambilJudulPembanding(p.ajuanId),
    ambilParameterAktif(),
    ambilJejakInferensi(id),
    hitungKemiripanIsi(id),
  ]);
  const formula = cekFormulaJudul(p.judul, peminatan);
  const duplikasi = cekDuplikasi(p.judul, pembanding, peminatan, 5, keAmbangDuplikasi(parameter));
  const latarBelakang = p.bagianDokumen.find((b) => b.kode === "LATAR_BELAKANG")?.isi ?? null;
  const keputusan = LABEL_KEPUTUSAN[p.keputusan?.keputusan ?? "MENUNGGU"];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Breadcrumbs
          item={[
            { label: "Daftar Pengajuan", href: "/pengajuan" },
            { label: p.namaMahasiswa, href: `/analisis/${id}` },
            { label: "Laporan" },
          ]}
        />
        <TombolCetak />
      </div>
      <p className="rounded-lg bg-blue-50 px-3 py-2.5 text-[13px] text-blue-900 print:hidden">
        Pada dialog cetak, pilih tujuan <strong>Simpan sebagai PDF</strong> untuk mengunduh laporan dalam format PDF.
      </p>

      <article className="flex flex-col gap-5 rounded-xl border border-neutral-200 bg-white p-6 sm:p-10 print:rounded-none print:border-0 print:p-0">
        <header className="flex flex-col gap-1 text-center">
          <p className="text-xs font-semibold tracking-widest text-neutral-600 uppercase">Program Studi Teknik Informatika</p>
          <h1 className="text-xl font-bold text-neutral-900">Laporan Hasil Penilaian Pengajuan Judul Skripsi</h1>
          <p className="text-xs text-neutral-600">Dibuat oleh SkripsiLens · {formatTanggalWaktu.format(new Date())} WIB</p>
        </header>

        <Bagian judul="Identitas pengajuan">
          <dl className="flex flex-col gap-1.5">
            <Baris label="Nama mahasiswa">{p.namaMahasiswa}</Baris>
            <Baris label="NIM / Nomor BP">{p.nim}</Baris>
            <Baris label="Judul">{p.judul}</Baris>
            <Baris label="Calon pembimbing">{p.pembimbing ?? "—"}</Baris>
            <Baris label="Tanggal diajukan">{formatTanggalWaktu.format(p.dibuatPada)} WIB</Baris>
            <Baris label="Pengajuan ke- / judul ke-">
              {p.putaran} / Judul {p.urutan}
              {p.arsip ? " (riwayat)" : ""}
            </Baris>
            <Baris label="Peminatan terdeteksi">{tentukanPeminatan(p.judul, latarBelakang, peminatan).terpilih ?? "Tidak cocok"}</Baris>
          </dl>
        </Bagian>

        {p.ajuan.judul.filter((v) => v.id !== p.id).length > 0 && (
          <Bagian judul="Riwayat pengajuan sebelumnya">
            <ol className="flex flex-col gap-1.5 text-sm">
              {p.ajuan.judul
                .filter((v) => v.id !== p.id)
                .map((v) => (
                  <li key={v.id}>
                    <span className="font-semibold">
                      Pengajuan ke-{v.putaran}, Judul {v.urutan}
                    </span>{" "}
                    ({formatTanggalWaktu.format(v.dibuatPada)}): {v.judul}. Skor {v.skorTotal ?? "—"}/100, keputusan{" "}
                    {v.keputusan ? LABEL_KEPUTUSAN_CETAK[v.keputusan.keputusan] : "belum ada"}
                    {v.keputusan?.catatan ? `. Catatan: ${v.keputusan.catatan}` : ""}
                  </li>
                ))}
            </ol>
          </Bagian>
        )}

        <Bagian judul="Ringkasan hasil">
          {p.skorTotal !== null && p.rekomendasi && akhir ? (
            <dl className="flex flex-col gap-1.5">
              <Baris label="Skor sinkron judul–isi">
                {p.skorTotal}/100 ({LABEL_SINKRON[p.rekomendasi].label})
              </Baris>
              <Baris label="Formula judul">{formula.komponen.filter((k) => k.ada).length}/4 komponen</Baris>
              <Baris label="Cek duplikasi">
                {duplikasi.some((d) => d.identik)
                  ? "Sudah pernah diteliti"
                  : duplikasi.some((d) => d.tingkat === "SANGAT_MIRIP")
                    ? "Ada judul yang sangat mirip"
                    : "Judul baru"}
              </Baris>
              <Baris label="Rekomendasi sistem pakar">{LABEL_REKOMENDASI_AKHIR[akhir.kesimpulan]}</Baris>
              {akhir.alasan.map((a) => (
                <Baris key={a.aturan} label={`Alasan (${a.aturan})`}>
                  <span className="font-normal">{a.penjelasan}</span>
                </Baris>
              ))}
            </dl>
          ) : (
            <p className="text-[13px] text-neutral-600">Analisis belum selesai.</p>
          )}
        </Bagian>

        {akhir && (
          <Bagian judul="Jejak penalaran sistem pakar (forward chaining)">
            <p className="font-mono text-[12px] leading-relaxed break-words">
              {ringkasJejak(
                {
                  faktaAwal: akhir.faktaAwal.filter((f) => f.benar).map((f) => f.kode),
                  langkah: akhir.langkah,
                  kesimpulan: akhir.kesimpulan,
                  memakaiR0: akhir.alasan[0]?.aturan === "R0",
                },
                LABEL_HASIL,
              )}
            </p>
            <table className="w-full text-left text-[12px]">
              <thead className="border-b border-neutral-300 text-[11px] text-neutral-600">
                <tr>
                  <th className="py-1 pr-3 font-semibold">Iterasi</th>
                  <th className="py-1 pr-3 font-semibold">Aturan</th>
                  <th className="py-1 font-semibold">Penjelasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 align-top">
                {akhir.langkah.map((l) => (
                  <tr key={l.aturan} className="break-inside-avoid">
                    <td className="py-1 pr-3">{l.iterasi}</td>
                    <td className="py-1 pr-3 font-mono whitespace-nowrap">
                      {l.aturan}: {l.premis.join(" ∧ ")} → {l.konsekuen}
                    </td>
                    <td className="py-1 text-neutral-700">{akhir.isi.aturan.find((a) => a.kode === l.aturan)?.penjelasan ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[11px] text-neutral-600">
              Fakta benar: {akhir.faktaAwal.filter((f) => f.benar).map((f) => `${f.kode} (${f.nilai})`).join("; ")}. Basis aturan versi {akhir.versiNomor}.
            </p>
          </Bagian>
        )}

        <Bagian judul="Formula judul">
          <ul className="flex flex-col gap-1 text-[13px]">
            {formula.komponen.map((k) => (
              <li key={k.kode}>
                {k.ada ? "✓" : "✗"} <span className="font-medium">{LABEL_KOMPONEN[k.kode]}</span>: {k.temuan ?? "tidak ditemukan"}
              </li>
            ))}
          </ul>
        </Bagian>

        {p.skorKriteria.length > 0 && (
          <Bagian judul="Sinkron judul–isi per kriteria">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-neutral-300 text-xs text-neutral-600">
                <tr>
                  <th className="py-1.5 pr-3 font-semibold">Kriteria</th>
                  <th className="py-1.5 pr-3 font-semibold">Bobot</th>
                  <th className="py-1.5 pr-3 font-semibold">Skor</th>
                  <th className="py-1.5 font-semibold">Saran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 align-top">
                {p.skorKriteria.map((k) => {
                  const bobot = k.bobotEfektif ?? k.bobot;
                  return (
                    <tr key={k.kode} className="break-inside-avoid">
                      <td className="py-1.5 pr-3 font-medium">{k.nama}</td>
                      <td className="py-1.5 pr-3">{Number.isInteger(bobot) ? bobot : bobot.toFixed(1)}%</td>
                      <td className="py-1.5 pr-3">{k.dinilai && k.skor !== null ? k.skor : "Tidak dinilai"}</td>
                      <td className="py-1.5 text-neutral-700">{k.saran ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Bagian>
        )}

        <Bagian judul="Syarat akademik">
          {checklist.pengaturan ? (
            <ul className="flex flex-col gap-1 text-[13px]">
              {checklist.butir.map((b) => (
                <li key={b.kode}>
                  {b.terpenuhi ? "✓" : "✗"} {b.label}
                  {b.keteranganOtomatis ? <span className="text-neutral-600"> · {b.keteranganOtomatis}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-neutral-600">Belum ada periode syarat yang aktif.</p>
          )}
        </Bagian>

        {duplikasi.length > 0 && (
          <Bagian judul="Judul serupa (maks. 5)">
            <ol className="list-decimal pl-5 text-[13px]">
              {duplikasi.slice(0, 5).map((d) => (
                <li key={d.id}>
                  {d.judul} <span className="text-neutral-600">({d.asal}, kemiripan {d.kemiripan}%)</span>
                </li>
              ))}
            </ol>
          </Bagian>
        )}

        {isi.hasil.length > 0 && (
          <Bagian judul="Kemiripan isi Bab 1 (maks. 5)">
            <ol className="list-decimal pl-5 text-[13px]">
              {isi.hasil.map((h) => (
                <li key={h.id}>
                  {h.judul}{" "}
                  <span className="text-neutral-600">
                    ({h.asal}, topik {h.kemiripan}%, kalimat sama {h.tumpangTindih}%)
                  </span>
                </li>
              ))}
            </ol>
          </Bagian>
        )}

        <Bagian judul="Keputusan Kaprodi">
          <dl className="flex flex-col gap-1.5">
            <Baris label="Keputusan">{keputusan.label}</Baris>
            {p.keputusan && (
              <>
                <Baris label="Catatan">{p.keputusan.catatan ?? "—"}</Baris>
                <Baris label="Diputuskan">
                  {formatTanggalWaktu.format(p.keputusan.diputuskanPada)} WIB
                  {p.keputusan.diputuskanOleh ? ` oleh ${p.keputusan.diputuskanOleh.nama}` : ""}
                </Baris>
              </>
            )}
          </dl>
          <div className="mt-8 flex justify-end">
            <div className="flex w-56 flex-col items-center gap-14 text-[13px]">
              <span>Ketua Program Studi,</span>
              <span className="w-full border-t border-neutral-400 pt-1 text-center">
                {p.keputusan?.diputuskanOleh?.nama ?? (pengguna.peran === "KAPRODI" ? pengguna.nama : "")}
              </span>
            </div>
          </div>
        </Bagian>

        <p className="border-t border-neutral-200 pt-3 text-[11px] leading-relaxed text-neutral-500">
          Rekomendasi sistem adalah alat bantu. Keputusan resmi ditetapkan oleh Ketua Program Studi.
          {p.modelVersi && ` Dinilai dengan ${p.modelVersi} · ${p.promptVersi}.`}
        </p>
      </article>
    </div>
  );
}

export default function CetakPage({ params }: PageProps<"/analisis/[id]/cetak">) {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />}>
      <Laporan params={params} />
    </Suspense>
  );
}
