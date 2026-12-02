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
import { bolehDihapus, bolehDiubah, labelPutaran } from "@/lib/aturan-pengajuan";
import { FILTER_REKOMENDASI, rapikanParam } from "@/lib/daftar";
import { punyaIzin } from "@/lib/izin";
import { LABEL_KEPUTUSAN, LABEL_STATUS_ANALISIS, formatTanggalPendek } from "@/lib/label";
import { wajibIzin } from "@/server/auth/sesi";
import { KUNCI_FILTER_AJUAN, URUTAN_AJUAN, ambilDaftarAjuan, type BarisAjuan, type JudulRingkas } from "@/server/daftar/ajuan";
import { hapusPengajuan } from "./actions";
import Tooltip from "@/components/ui/Tooltip";

export const metadata: Metadata = { title: "Daftar Pengajuan" };

function Aksi({ a, bolehHapus }: { a: BarisAjuan; bolehHapus: boolean }) {
  return (
    <div className="flex items-center gap-0.5">
      {bolehDiubah(a.status === "MENUNGGU" ? null : a.status) ? (
        <Dialog judul="Ubah data pengajuan" label={`Ubah data ${a.namaMahasiswa}`}>
          <FormUbahPengajuan id={a.id} nama={a.namaMahasiswa} nim={a.nim} pembimbing={a.pembimbing} />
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
      {bolehHapus && bolehDihapus(a.adaKeputusan) && (
        <TombolHapus
          aksi={hapusPengajuan}
          data={{ id: a.id }}
          label={`Hapus pengajuan ${a.namaMahasiswa}`}
          judul="Hapus pengajuan ini?"
          pesan={
            <>
              Pengajuan <strong>{a.namaMahasiswa}</strong> beserta semua judul, file PDF, dan skornya akan dihapus permanen.
            </>
          }
        />
      )}
    </div>
  );
}

function BadgePutaran({ putaranKe }: { putaranKe: number }) {
  if (putaranKe <= 1) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800">
      <History className="size-3" aria-hidden="true" />
      {labelPutaran(putaranKe)}
    </span>
  );
}

function SkorJudul({ j }: { j: JudulRingkas }) {
  if (j.statusAnalisis !== "SELESAI" || j.skorTotal === null) {
    const s = LABEL_STATUS_ANALISIS[j.statusAnalisis];
    return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${s.className}`}>{s.label}</span>;
  }
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <span className="text-xs font-semibold whitespace-nowrap text-neutral-900">{j.skorTotal}/100</span>
      {j.rekomendasiAkhir && <StatusBadge status={j.rekomendasiAkhir} />}
    </span>
  );
}

function DaftarJudul({ a }: { a: BarisAjuan }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {a.judul.map((j) => (
        <li key={j.id} className="flex flex-col gap-1">
          <Link href={`/analisis/${j.id}`} className="text-[13px] leading-relaxed text-neutral-700 hover:text-brand">
            <span className="font-semibold text-neutral-900">Judul {j.urutan}. </span>
            {j.judul}
          </Link>
          <span className="flex flex-wrap items-center gap-2">
            <SkorJudul j={j} />
            {j.keputusan !== "MENUNGGU" && (
              <span className={`text-xs ${LABEL_KEPUTUSAN[j.keputusan].className}`}>{LABEL_KEPUTUSAN[j.keputusan].label}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

async function Tabel({ searchParams }: { searchParams: PageProps<"/pengajuan">["searchParams"] }) {
  const pengguna = await wajibIzin("pengajuan:lihat");
  const p = rapikanParam(await searchParams);
  const { daftar, total, halaman, per } = await ambilDaftarAjuan(p);
  const bolehHapus = punyaIzin(pengguna.peran, "pengajuan:hapus");
  const adaFilter = KUNCI_FILTER_AJUAN.some((k) => k !== "urut" && p[k]);
  // Nomor berlanjut antarhalaman: halaman 2 dengan 10 baris per halaman dimulai dari 11.
  const nomorAwal = (halaman - 1) * per + 1;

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
                Buat pengajuan baru
              </Link>
            }
          />
        )
      ) : (
        <>
          {/* Ponsel: kartu */}
          <ul className="flex flex-col gap-3 md:hidden">
            {daftar.map((d, i) => (
              <li key={d.id} className="flex flex-col gap-2.5 rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/pengajuan/${d.id}`} className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-neutral-900">
                      <span className="font-normal text-neutral-500 tabular-nums">{nomorAwal + i}.</span>
                      {d.namaMahasiswa}
                      <BadgePutaran putaranKe={d.putaranKe} />
                    </p>
                    <p className="text-xs text-neutral-600">
                      {d.nim} · {d.judul.length} judul · {formatTanggalPendek.format(d.putaranDiajukanPada)}
                    </p>
                  </Link>
                  <Aksi a={d} bolehHapus={bolehHapus} />
                </div>
                <DaftarJudul a={d} />
                <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-2.5">
                  <span className={`text-xs ${LABEL_KEPUTUSAN[d.status].className}`}>{LABEL_KEPUTUSAN[d.status].label}</span>
                  <Link href={`/pengajuan/${d.id}`} className="text-xs font-semibold text-brand">
                    Buka pengajuan
                  </Link>
                </div>
              </li>
            ))}
          </ul>

          {/* Tablet & desktop: tabel */}
          <div className="hidden overflow-x-auto rounded-xl border border-neutral-200 bg-white md:block">
            <table className="w-full min-w-200 text-left text-sm">
              <thead className="bg-neutral-50">
                <tr>
                  {["No", "Mahasiswa", "Judul usulan", "Status", "Diajukan", ""].map((k) => (
                    <th
                      key={k}
                      scope="col"
                      className={`border-b border-neutral-200 py-3 text-xs font-semibold text-neutral-600 ${k === "No" ? "w-12 pr-0 pl-4" : "px-4"}`}
                    >
                      {k || <span className="sr-only">Aksi</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {daftar.map((d, i) => (
                  <tr key={d.id} className="group hover:bg-neutral-50/60">
                    <td className="py-3.5 pr-0 pl-4 align-top text-neutral-500 tabular-nums">{nomorAwal + i}</td>
                    <td className="w-56 px-4 py-3.5 align-top">
                      <Link href={`/pengajuan/${d.id}`} className="font-semibold text-neutral-900 hover:text-brand">
                        {d.namaMahasiswa}
                      </Link>
                      <p className="text-xs text-neutral-600">
                        {d.nim} · {d.judul.length} judul
                      </p>
                      {d.putaranKe > 1 && (
                        <div className="mt-1.5">
                          <BadgePutaran putaranKe={d.putaranKe} />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <DaftarJudul a={d} />
                    </td>
                    <td className={`px-4 py-3.5 align-top whitespace-nowrap ${LABEL_KEPUTUSAN[d.status].className}`}>
                      {LABEL_KEPUTUSAN[d.status].label}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs whitespace-nowrap text-neutral-600">
                      {formatTanggalPendek.format(d.putaranDiajukanPada)}
                    </td>
                    <td className="px-2 py-2.5 align-top">
                      <div className="flex items-center justify-end gap-0.5">
                        <Aksi a={d} bolehHapus={bolehHapus} />
                        <Link
                          href={`/pengajuan/${d.id}`}
                          aria-label={`Buka pengajuan ${d.namaMahasiswa}`}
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
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
              <Tooltip teks="Satu baris per mahasiswa. Buka pengajuan untuk melihat Judul 1, 2, dan 3 beserta hasil analisisnya.">
                Daftar Pengajuan
              </Tooltip>
            </h1>
          </div>
          <Link href="/analisis/baru" className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
            <FilePlus className="size-4" aria-hidden="true" />
            Pengajuan Baru
          </Link>
        </div>
      </header>

      <section aria-label="Pencarian dan filter" className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4">
        <Suspense fallback={<div className="h-28" />}>
          <KotakCari placeholder="Cari nama, NIM, judul, atau pembimbing" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <PilihFilter
              nama="keputusan"
              label="Status pengajuan"
              opsi={Object.entries(LABEL_KEPUTUSAN).map(([nilai, { label }]) => ({ nilai, label }))}
            />
            <PilihFilter
              nama="rekomendasi"
              label="Rekomendasi sistem"
              opsi={Object.entries(FILTER_REKOMENDASI).map(([nilai, { label }]) => ({ nilai, label }))}
            />
            <PilihTanggal nama="dari" label="Diajukan dari" />
            <PilihTanggal nama="sampai" label="Sampai" />
            <PilihFilter
              nama="urut"
              label="Urutkan"
              semua={null}
              opsi={Object.entries(URUTAN_AJUAN).map(([nilai, { label }]) => ({ nilai, label }))}
            />
          </div>
          <ResetFilter kunci={KUNCI_FILTER_AJUAN} />
        </Suspense>
      </section>

      <Suspense fallback={<KerangkaTabel />}>
        <Tabel searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
