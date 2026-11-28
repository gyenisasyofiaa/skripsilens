import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, FilePlus, History, Lock } from "lucide-react";
import StatusBadge from "@/components/analisis/StatusBadge";
import { KotakCari, PilihFilter, PilihTanggal, ResetFilter } from "@/components/daftar/KontrolDaftar";
import Paginasi from "@/components/daftar/Paginasi";
import TombolEkspor from "@/components/daftar/TombolEkspor";
import FormUbahPengajuan from "@/components/pengajuan/FormUbahPengajuan";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import Dialog from "@/components/ui/Dialog";
import KeadaanKosong from "@/components/ui/KeadaanKosong";
import TombolHapus from "@/components/ui/TombolHapus";
import { bolehDihapus, bolehDiubah, labelVersi } from "@/lib/aturan-pengajuan";
import { rapikanParam } from "@/lib/daftar";
import { punyaIzin } from "@/lib/izin";
import { LABEL_KEPUTUSAN, LABEL_STATUS_ANALISIS, formatTanggalPendek } from "@/lib/label";
import { LABEL_SINKRON } from "@/lib/rekomendasi-akhir";
import { wajibIzin } from "@/server/auth/sesi";
import { KUNCI_FILTER_PENGAJUAN, URUTAN_PENGAJUAN, ambilDaftarPengajuan, type BarisPengajuan } from "@/server/daftar/pengajuan";
import { hapusPengajuan } from "./actions";

export const metadata: Metadata = { title: "Daftar Pengajuan" };

function Aksi({ p, bolehHapus }: { p: BarisPengajuan; bolehHapus: boolean }) {
  const keputusan = p.keputusan === "MENUNGGU" ? null : p.keputusan;
  return (
    <div className="flex items-center gap-0.5">
      {bolehDiubah(keputusan) ? (
        <Dialog judul="Ubah data pengajuan" label={`Ubah data ${p.namaMahasiswa}`}>
          <FormUbahPengajuan id={p.id} nama={p.namaMahasiswa} nim={p.nim} pembimbing={p.pembimbing} judul={p.judul} />
        </Dialog>
      ) : (
        <span
          title="Sudah disetujui, data dikunci"
          aria-label="Sudah disetujui, data dikunci"
          className="flex size-9 items-center justify-center text-neutral-400"
        >
          <Lock className="size-4" aria-hidden="true" />
        </span>
      )}
      {bolehHapus && bolehDihapus({ keputusan, versiKe: p.versiKe }) && (
        <TombolHapus
          aksi={hapusPengajuan}
          data={{ id: p.id }}
          label={`Hapus pengajuan ${p.namaMahasiswa}`}
          judul="Hapus pengajuan ini?"
          pesan={
            <>
              Pengajuan <strong>{p.namaMahasiswa}</strong> beserta file PDF, skor, dan keputusannya akan dihapus permanen.
            </>
          }
        />
      )}
    </div>
  );
}

function BadgeVersi({ versiKe }: { versiKe: number }) {
  if (versiKe <= 1) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800">
      <History className="size-3" aria-hidden="true" />
      {labelVersi(versiKe)}
    </span>
  );
}

function SelHasil({ p }: { p: BarisPengajuan }) {
  if (p.statusAnalisis !== "SELESAI" || p.skorTotal === null || !p.rekomendasi) {
    const s = LABEL_STATUS_ANALISIS[p.statusAnalisis];
    return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${s.className}`}>{s.label}</span>;
  }
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span className="text-sm font-semibold text-neutral-900">
        {p.skorTotal}
        <span className="font-normal text-neutral-600">/100 </span>
        <span className={`text-xs font-medium ${LABEL_SINKRON[p.rekomendasi].className}`}>{LABEL_SINKRON[p.rekomendasi].label}</span>
      </span>
      <span className="flex flex-wrap gap-1.5">
        {p.rekomendasiAkhir && <StatusBadge status={p.rekomendasiAkhir} />}
        {p.duplikat && (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Sudah pernah diteliti</span>
        )}
      </span>
    </div>
  );
}

async function Tabel({ searchParams }: { searchParams: PageProps<"/pengajuan">["searchParams"] }) {
  const pengguna = await wajibIzin("pengajuan:lihat");
  const p = rapikanParam(await searchParams);
  const { daftar, total, halaman, per } = await ambilDaftarPengajuan(p);
  const bolehHapus = punyaIzin(pengguna.peran, "pengajuan:hapus");
  const adaFilter = KUNCI_FILTER_PENGAJUAN.some((k) => k !== "urut" && p[k]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <TombolEkspor jenis="pengajuan" param={p} />
      </div>

      {daftar.length === 0 ? (
        adaFilter ? (
          <KeadaanKosong
            jenis="tidak-ditemukan"
            judul="Tidak ada pengajuan yang cocok"
            pesan="Coba kata kunci lain, ubah rentang tanggal, atau reset filter."
          />
        ) : (
          <KeadaanKosong
            judul="Belum ada pengajuan"
            pesan="Pengajuan judul yang diunggah akan muncul di sini lengkap dengan skor dan rekomendasinya."
            aksi={
              <Link href="/analisis/baru" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
                <FilePlus className="size-4" aria-hidden="true" />
                Buat analisis baru
              </Link>
            }
          />
        )
      ) : (
        <>
          {/* Ponsel: kartu */}
          <ul className="flex flex-col gap-3 md:hidden">
            {daftar.map((d) => (
              <li key={d.id} className="flex flex-col gap-2.5 rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/analisis/${d.id}`} className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-neutral-900">
                      {d.namaMahasiswa}
                      <BadgeVersi versiKe={d.versiKe} />
                    </p>
                    <p className="text-xs text-neutral-600">
                      {d.nim} · {formatTanggalPendek.format(d.dibuatPada)}
                    </p>
                  </Link>
                  <Aksi p={d} bolehHapus={bolehHapus} />
                </div>
                <Link href={`/analisis/${d.id}`} className="text-[13px] leading-relaxed text-neutral-700">
                  {d.judul}
                </Link>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <SelHasil p={d} />
                  <span className={`text-xs ${LABEL_KEPUTUSAN[d.keputusan].className}`}>{LABEL_KEPUTUSAN[d.keputusan].label}</span>
                </div>
              </li>
            ))}
          </ul>

          {/* Tablet & desktop: tabel */}
          <div className="hidden overflow-x-auto rounded-xl border border-neutral-200 bg-white md:block">
            <table className="w-full min-w-200 text-left text-sm">
              <thead className="bg-neutral-50">
                <tr>
                  {["Mahasiswa", "Judul", "Hasil analisis", "Keputusan", "Diajukan", ""].map((k) => (
                    <th key={k} scope="col" className="border-b border-neutral-200 px-4 py-3 text-xs font-semibold text-neutral-600">
                      {k || <span className="sr-only">Aksi</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {daftar.map((d) => (
                  <tr key={d.id} className="group hover:bg-neutral-50/60">
                    <td className="px-4 py-3.5 align-top">
                      <Link href={`/analisis/${d.id}`} className="font-semibold text-neutral-900 hover:text-brand">
                        {d.namaMahasiswa}
                      </Link>
                      <p className="text-xs text-neutral-600">{d.nim}</p>
                      {d.versiKe > 1 && (
                        <div className="mt-1.5">
                          <BadgeVersi versiKe={d.versiKe} />
                        </div>
                      )}
                    </td>
                    <td className="max-w-sm px-4 py-3.5 align-top text-neutral-700">
                      <Link href={`/analisis/${d.id}`} className="hover:text-brand">
                        {d.judul}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <SelHasil p={d} />
                    </td>
                    <td className={`px-4 py-3.5 align-top ${LABEL_KEPUTUSAN[d.keputusan].className}`}>
                      {LABEL_KEPUTUSAN[d.keputusan].label}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs whitespace-nowrap text-neutral-600">
                      {formatTanggalPendek.format(d.dibuatPada)}
                    </td>
                    <td className="px-2 py-2.5 align-top">
                      <div className="flex items-center justify-end gap-0.5">
                        <Aksi p={d} bolehHapus={bolehHapus} />
                        <Link
                          href={`/analisis/${d.id}`}
                          aria-label={`Buka detail ${d.namaMahasiswa}`}
                          className="flex size-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                        >
                          <ChevronRight className="size-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Paginasi dasar="/pengajuan" param={p} halaman={halaman} per={per} total={total} />
    </div>
  );
}

function KerangkaTabel() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <div className="h-10 w-40 self-end animate-pulse rounded-lg bg-neutral-100" />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
      ))}
    </div>
  );
}

export default function DaftarPengajuanPage({ searchParams }: PageProps<"/pengajuan">) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Breadcrumbs item={[{ label: "Daftar Pengajuan" }]} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">Daftar Pengajuan</h1>
            <p className="max-w-2xl text-[15px] leading-relaxed text-neutral-600">
              Semua pengajuan judul. Cari, saring, urutkan, lalu buka detail untuk meninjau dan memutuskan.
            </p>
          </div>
          <Link href="/analisis/baru" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
            <FilePlus className="size-4" aria-hidden="true" />
            Analisis Baru
          </Link>
        </div>
      </header>

      <section aria-label="Pencarian dan filter" className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4">
        <Suspense fallback={<div className="h-28" />}>
          <KotakCari placeholder="Cari nama, NIM, judul, atau pembimbing" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <PilihFilter
              nama="status"
              label="Status analisis"
              opsi={Object.entries(LABEL_STATUS_ANALISIS).map(([nilai, { label }]) => ({ nilai, label }))}
            />
            <PilihFilter
              nama="sinkron"
              label="Sinkron judul–isi"
              opsi={Object.entries(LABEL_SINKRON).map(([nilai, { label }]) => ({ nilai, label }))}
            />
            <PilihFilter
              nama="keputusan"
              label="Keputusan"
              opsi={Object.entries(LABEL_KEPUTUSAN).map(([nilai, { label }]) => ({ nilai, label }))}
            />
            <PilihTanggal nama="dari" label="Diajukan dari" />
            <PilihTanggal nama="sampai" label="Sampai" />
            <PilihFilter
              nama="urut"
              label="Urutkan"
              semua={null}
              opsi={Object.entries(URUTAN_PENGAJUAN).map(([nilai, { label }]) => ({ nilai, label }))}
            />
          </div>
          <ResetFilter kunci={KUNCI_FILTER_PENGAJUAN} />
        </Suspense>
      </section>

      <Suspense fallback={<KerangkaTabel />}>
        <Tabel searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
