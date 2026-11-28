import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChevronRight, FileText, History, Lock, TriangleAlert, Upload } from "lucide-react";
import MuatUlangOtomatis from "@/components/analisis/MuatUlangOtomatis";
import StatusBadge from "@/components/analisis/StatusBadge";
import FormUbahPengajuan from "@/components/pengajuan/FormUbahPengajuan";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import Dialog from "@/components/ui/Dialog";
import TombolHapus from "@/components/ui/TombolHapus";
import { hapusPengajuan } from "@/app/(dashboard)/pengajuan/actions";
import { bolehDihapus, bolehDiubah, bolehUnggahRevisi, labelPutaran } from "@/lib/aturan-pengajuan";
import { punyaIzin } from "@/lib/izin";
import { LABEL_KEPUTUSAN, LABEL_STATUS_ANALISIS, formatTanggalWaktu } from "@/lib/label";
import { LABEL_SINKRON } from "@/lib/rekomendasi-akhir";
import { ambilBatasPengajuan } from "@/server/ajuan";
import { wajibIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { hitungRekomendasiAkhir } from "@/server/penilaian/rekomendasi";
import type { StatusKeputusan } from "@/types/analisis";

export const metadata: Metadata = { title: "Detail Pengajuan" };

async function ambilAjuan(id: string) {
  const ajuan = await prisma.ajuan.findUnique({
    where: { id },
    select: {
      id: true,
      namaMahasiswa: true,
      nim: true,
      pembimbing: true,
      putaranKe: true,
      putaranDiajukanPada: true,
      status: true,
      dibuatPada: true,
      judul: {
        orderBy: [{ putaran: "desc" }, { urutan: "asc" }],
        select: {
          id: true,
          judul: true,
          putaran: true,
          urutan: true,
          arsip: true,
          namaFile: true,
          statusAnalisis: true,
          skorTotal: true,
          rekomendasi: true,
          dibuatPada: true,
          keputusan: { select: { keputusan: true, catatan: true, diputuskanPada: true, diputuskanOleh: { select: { nama: true } } } },
        },
      },
    },
  });
  if (!ajuan) notFound();
  return ajuan;
}

type Ajuan = Awaited<ReturnType<typeof ambilAjuan>>;
type Judul = Ajuan["judul"][number];

function Selisih({ dari, ke, putaran }: { dari: number | null | undefined; ke: number | null; putaran: number }) {
  if (dari == null || ke == null) return null;
  const d = ke - dari;
  const Ikon = d > 0 ? ArrowUpRight : d < 0 ? ArrowDownRight : ArrowRight;
  return (
    <span
      title={`Dibanding Judul yang sama di pengajuan ke-${putaran}`}
      className={`inline-flex items-center gap-0.5 text-xs font-semibold ${d > 0 ? "text-green-700" : d < 0 ? "text-red-700" : "text-neutral-600"}`}
    >
      <Ikon className="size-3" aria-hidden="true" />
      {d > 0 ? `+${d}` : d === 0 ? "tetap" : d} vs ke-{putaran}
    </span>
  );
}

/** Card satu judul: klik untuk membuka hasil analisis sistemnya. */
function KartuJudul({
  j,
  akhir,
  sebelum,
}: {
  j: Judul;
  akhir: Map<string, { status: "DITERIMA" | "PERLU_REVISI" | "DITOLAK" }>;
  sebelum?: Judul;
}) {
  const k = LABEL_KEPUTUSAN[(j.keputusan?.keputusan ?? "MENUNGGU") as StatusKeputusan];
  const selesai = j.statusAnalisis === "SELESAI" && j.skorTotal !== null && j.rekomendasi;
  const judulBerubah = sebelum && sebelum.judul.trim() !== j.judul.trim();
  const rekAkhir = akhir.get(j.id)?.status;

  return (
    <Link
      href={`/analisis/${j.id}`}
      className={`group flex flex-col gap-3 rounded-xl border bg-white p-5 transition-colors hover:border-brand hover:shadow-sm ${
        j.keputusan?.keputusan === "DISETUJUI" ? "border-green-300 ring-2 ring-green-100" : "border-neutral-200"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-bold text-neutral-800">Judul {j.urutan}</span>
        <span className="flex flex-wrap justify-end gap-1.5">
          {judulBerubah && (
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800">Judul diubah</span>
          )}
        </span>
      </div>
      <p className="text-[15px] leading-snug font-semibold text-neutral-900">{j.judul}</p>
      {judulBerubah && <p className="text-xs text-neutral-500 line-through">{sebelum.judul}</p>}

      <div className="mt-auto flex flex-col gap-2 border-t border-neutral-100 pt-3">
        {selesai ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold text-neutral-900">{j.skorTotal}</span>
              <span className="text-xs text-neutral-600">/100</span>
              <Selisih dari={sebelum?.skorTotal} ke={j.skorTotal} putaran={sebelum?.putaran ?? 0} />
            </span>
            {rekAkhir && <StatusBadge status={rekAkhir} />}
          </div>
        ) : (
          <span
            className={`self-start rounded-full px-2 py-0.5 text-xs font-semibold ${LABEL_STATUS_ANALISIS[j.statusAnalisis].className}`}
          >
            {LABEL_STATUS_ANALISIS[j.statusAnalisis].label}
          </span>
        )}
        {selesai && j.rekomendasi && (
          <span className={`text-xs ${LABEL_SINKRON[j.rekomendasi].className}`}>Sinkron judul–isi: {LABEL_SINKRON[j.rekomendasi].label}</span>
        )}
        <span className={`text-[13px] ${k.className}`}>Keputusan: {k.label}</span>
        {j.keputusan?.catatan && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">“{j.keputusan.catatan}”</p>
        )}
        <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand">
          Lihat hasil analisis
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

/** Riwayat pengajuan sebelumnya: per putaran, judul-judulnya beserta keputusan dan catatan Kaprodi. */
function RiwayatPengajuan({ a, akhir }: { a: Ajuan; akhir: Map<string, { status: "DITERIMA" | "PERLU_REVISI" | "DITOLAK" }> }) {
  const putaranLama = [...new Set(a.judul.filter((j) => j.arsip).map((j) => j.putaran))].sort((x, y) => y - x);
  if (putaranLama.length === 0) return null;

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-[15px] font-semibold text-neutral-900">Riwayat pengajuan</h2>
        <p className="text-[13px] leading-relaxed text-neutral-600">
          Pengajuan sebelumnya tetap tersimpan. Klik judul untuk membuka hasil analisisnya (hanya-baca).
        </p>
      </div>
      <ol className="flex flex-col">
        {putaranLama.map((n, i) => {
          const judul = a.judul.filter((j) => j.putaran === n);
          const terakhir = i === putaranLama.length - 1;
          return (
            <li key={n} className="relative flex gap-3 pb-5 last:pb-0">
              {!terakhir && <span className="absolute top-4 bottom-0 left-[5px] w-px bg-neutral-200" aria-hidden="true" />}
              <span className="relative mt-1.5 size-[11px] shrink-0 rounded-full bg-amber-500 ring-4 ring-white" aria-hidden="true" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-sm font-semibold text-neutral-900">Pengajuan ke-{n}</span>
                  <span className="text-xs text-neutral-600">{formatTanggalWaktu.format(judul[0].dibuatPada)}</span>
                </div>
                <ul className="flex flex-col gap-2">
                  {judul.map((j) => {
                    const k = LABEL_KEPUTUSAN[(j.keputusan?.keputusan ?? "MENUNGGU") as StatusKeputusan];
                    const rekAkhir = akhir.get(j.id)?.status;
                    return (
                      <li key={j.id}>
                        <Link
                          href={`/analisis/${j.id}`}
                          className="flex flex-col gap-1.5 rounded-lg border border-neutral-200 px-3 py-2.5 hover:border-brand hover:bg-neutral-50"
                        >
                          <span className="text-[13px] leading-relaxed text-neutral-800">
                            <span className="font-semibold">Judul {j.urutan}. </span>
                            {j.judul}
                          </span>
                          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                            {j.skorTotal !== null && <span className="font-semibold text-neutral-900">Skor {j.skorTotal}/100</span>}
                            {rekAkhir && <StatusBadge status={rekAkhir} />}
                            <span className={k.className}>Keputusan: {k.label}</span>
                            <span className="inline-flex items-center gap-1 text-neutral-500">
                              <FileText className="size-3" aria-hidden="true" />
                              {j.namaFile}
                            </span>
                          </span>
                          {j.keputusan?.catatan && (
                            <span className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs leading-relaxed text-amber-900">
                              <span className="font-semibold">Catatan Kaprodi: </span>
                              {j.keputusan.catatan}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

async function DetailAjuan({ params }: { params: Promise<{ id: string }> }) {
  const pengguna = await wajibIzin("pengajuan:lihat");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [a, { maksPengajuan }] = await Promise.all([ambilAjuan(id), ambilBatasPengajuan()]);

  const aktif = a.judul.filter((j) => !j.arsip);
  const sebelumnya = (j: Judul) => a.judul.find((x) => x.arsip && x.putaran === j.putaran - 1 && x.urutan === j.urutan);
  // Rekomendasi akhir dihitung untuk semua judul (termasuk riwayat), tanpa membandingkan dengan pengajuan ini sendiri.
  const akhir = await hitungRekomendasiAkhir(
    a.judul.flatMap((j) => (j.rekomendasi ? [{ id: j.id, ajuanId: a.id, judul: j.judul, rekomendasi: j.rekomendasi }] : [])),
  );
  const status = (a.status ?? "MENUNGGU") as StatusKeputusan;
  const adaKeputusan = a.judul.some((j) => j.keputusan);
  const bolehRevisi = bolehUnggahRevisi(a.status, a.putaranKe, maksPengajuan);
  const batasTercapai = (a.status === "REVISI" || a.status === "DITOLAK") && !bolehRevisi;
  const sedangDianalisis = aktif.some((j) => j.statusAnalisis === "MENUNGGU" || j.statusAnalisis === "DIPROSES");

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-4">
        <Breadcrumbs item={[{ label: "Daftar Pengajuan", href: "/pengajuan" }, { label: a.namaMahasiswa }]} />
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full bg-neutral-100 px-2.5 py-1 text-xs ${LABEL_KEPUTUSAN[status].className}`}>
              {status === "MENUNGGU" ? "Menunggu keputusan" : LABEL_KEPUTUSAN[status].label}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-800">
              <History className="size-3.5" aria-hidden="true" />
              Pengajuan ke-{a.putaranKe} dari maks. {maksPengajuan} · {labelPutaran(a.putaranKe)}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">{a.namaMahasiswa}</h1>
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "NIM / Nomor BP", nilai: a.nim },
              { label: "Calon pembimbing", nilai: a.pembimbing ?? "—" },
              {
                label: a.putaranKe > 1 ? `Pengajuan ke-${a.putaranKe} diunggah` : "Diajukan",
                nilai: formatTanggalWaktu.format(a.putaranDiajukanPada),
              },
            ].map((x) => (
              <div key={x.label} className="flex flex-col gap-0.5">
                <dt className="text-xs text-neutral-600">{x.label}</dt>
                <dd className="text-sm font-medium text-neutral-900">{x.nilai}</dd>
              </div>
            ))}
          </dl>
        </header>

        <div className="flex flex-wrap gap-2">
          {bolehRevisi && punyaIzin(pengguna.peran, "pengajuan:buat") && (
            <Link
              href={`/pengajuan/${a.id}/revisi`}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <Upload className="size-4" aria-hidden="true" />
              Unggah pengajuan ke-{a.putaranKe + 1}
            </Link>
          )}
          {bolehDiubah(a.status) ? (
            punyaIzin(pengguna.peran, "pengajuan:ubah") && (
              <Dialog judul="Ubah data pengajuan" label="Ubah data" tampilan="tombol">
                <FormUbahPengajuan id={a.id} nama={a.namaMahasiswa} nim={a.nim} pembimbing={a.pembimbing} />
              </Dialog>
            )
          ) : (
            <span className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-neutral-100 px-3 text-[13px] text-neutral-700">
              <Lock className="size-4" aria-hidden="true" />
              Sudah disetujui, data dikunci
            </span>
          )}
          {punyaIzin(pengguna.peran, "pengajuan:hapus") && bolehDihapus(adaKeputusan) && (
            <TombolHapus
              aksi={hapusPengajuan}
              data={{ id: a.id, kembali: "1" }}
              tampilan="tombol"
              label="Hapus"
              judul="Hapus pengajuan ini?"
              pesan={
                <>
                  Pengajuan <strong>{a.namaMahasiswa}</strong> beserta semua judul, file PDF, dan skornya akan dihapus permanen.
                </>
              }
            />
          )}
        </div>
      </div>

      {a.status === "DITOLAK" && bolehRevisi && (
        <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <History className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Semua judul ditolak.</span> Mahasiswa boleh mengajukan judul baru. Klik{" "}
            <strong>Unggah pengajuan ke-{a.putaranKe + 1}</strong> (boleh 1–3 judul). Pengajuan ini tetap sama, dan judul yang
            ditolak masuk ke Riwayat pengajuan.
          </span>
        </p>
      )}
      {a.status === "REVISI" && bolehRevisi && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <History className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Menunggu revisi dari mahasiswa.</span> Setelah mahasiswa menyerahkan perbaikan, klik{" "}
            <strong>Unggah pengajuan ke-{a.putaranKe + 1}</strong> (boleh 1–3 judul). Pengajuan ini tetap sama, dan judul sekarang
            masuk ke Riwayat pengajuan.
          </span>
        </p>
      )}
      {batasTercapai && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Batas {maksPengajuan} kali pengajuan sudah tercapai.</span> Pengajuan baru tidak dapat diunggah lagi.
            {a.status === "REVISI" && " Tetapkan keputusan akhir (Disetujui atau Ditolak) pada judul di bawah."}
          </span>
        </p>
      )}
      {sedangDianalisis && <MuatUlangOtomatis />}

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold text-neutral-900">
            Judul di pengajuan ke-{a.putaranKe} ({aktif.length})
          </h2>
          <p className="text-[13px] text-neutral-600">
            Klik card judul untuk melihat hasil analisis sistem dan menetapkan keputusan. Hanya satu judul yang dapat disetujui.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {aktif.map((j) => (
            <KartuJudul key={j.id} j={j} akhir={akhir} sebelum={sebelumnya(j)} />
          ))}
        </div>
      </section>

      <RiwayatPengajuan a={a} akhir={akhir} />
    </div>
  );
}

function KerangkaDetail() {
  return (
    <div className="flex flex-col gap-7" aria-hidden="true">
      <div className="h-9 w-full max-w-md animate-pulse rounded-lg bg-neutral-200" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-56 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
        ))}
      </div>
    </div>
  );
}

export default function DetailPengajuanPage({ params }: PageProps<"/pengajuan/[id]">) {
  return (
    <Suspense fallback={<KerangkaDetail />}>
      <DetailAjuan params={params} />
    </Suspense>
  );
}
