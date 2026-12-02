import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText, FileUp } from "lucide-react";
import { KotakCari, PilihFilter } from "@/components/daftar/KontrolDaftar";
import Paginasi from "@/components/daftar/Paginasi";
import TombolEkspor from "@/components/daftar/TombolEkspor";
import FormImpor from "@/components/impor/FormImpor";
import FormJudul from "@/components/judul/FormJudul";
import SinkronRepository from "@/components/judul/SinkronRepository";
import UnggahBab1 from "@/components/judul/UnggahBab1";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import Dialog from "@/components/ui/Dialog";
import KeadaanKosong from "@/components/ui/KeadaanKosong";
import TombolHapus from "@/components/ui/TombolHapus";
import { buatHref, rapikanParam, type ParamDaftar } from "@/lib/daftar";
import { wajibIzin } from "@/server/auth/sesi";
import { URUTAN_JUDUL, ambilDaftarJudul } from "@/server/daftar/referensi";
import { ambilPeminatanAktif } from "@/server/syarat";
import { hapusBab1Terdahulu, hapusJudulTerdahulu, hapusSemuaJudulTerdahulu, imporJudulTerdahulu } from "./actions";
import InfoTip from "@/components/ui/InfoTip";

export const metadata: Metadata = {
  title: "Judul Terdahulu",
};

type SearchParams = PageProps<"/judul-terdahulu">["searchParams"];

function Kartu({ judul, info, aksi, children }: { judul: string; info?: string; aksi?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-neutral-900">
          {judul}
          {info && <InfoTip teks={info} rata="kanan" />}
        </h2>
        {aksi}
      </div>
      {children}
    </section>
  );
}

async function opsiPeminatan(dariData: { nilai: string; label: string }[]) {
  const aktif = await ambilPeminatanAktif();
  return [...new Set([...aktif.map((p) => p.nama), ...dariData.filter((d) => d.nilai !== "__tanpa__").map((d) => d.label)])].sort();
}

function ChipPeminatan({ p, nilai, label, jumlah }: { p: ParamDaftar; nilai?: string; label: string; jumlah: number }) {
  const aktif = (p.peminatan ?? "") === (nilai ?? "");
  return (
    <Link
      href={buatHref("/judul-terdahulu", p, { peminatan: nilai, halaman: undefined })}
      scroll={false}
      aria-current={aktif ? "true" : undefined}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium ${
        aktif ? "border-brand bg-brand text-white" : "border-neutral-300 bg-white text-neutral-700 hover:border-brand"
      }`}
    >
      {label}
      <span className={aktif ? "text-white/80" : "text-neutral-500"}>{jumlah}</span>
    </Link>
  );
}

async function DaftarJudul({ searchParams }: { searchParams: SearchParams }) {
  await wajibIzin("judul:kelola");
  const p = rapikanParam(await searchParams);
  const { daftar, total, halaman, per, peminatan, status, jumlahSemua, jumlahBab1 } = await ambilDaftarJudul(p);
  const pilihanPeminatan = await opsiPeminatan(peminatan);
  const adaFilter = Boolean(p.cari || p.peminatan || p.status || p.bab1);

  return (
    <Kartu
      judul={`Daftar judul (${jumlahSemua.toLocaleString("id-ID")}, ${jumlahBab1.toLocaleString("id-ID")} dengan Bab 1)`}
      aksi={
        <div className="flex flex-wrap items-center gap-3">
          <TombolEkspor jenis="judul-terdahulu" param={p} />
          {jumlahSemua > 0 && (
            <TombolHapus
              aksi={hapusSemuaJudulTerdahulu}
              tampilan="teks"
              label="Hapus semua"
              judul="Hapus semua judul terdahulu?"
              labelKonfirmasi="Ya, hapus semua"
              pesan={`${jumlahSemua.toLocaleString("id-ID")} judul akan dihapus dan cek duplikasi tidak punya pembanding sampai Anda mengimpor lagi. Unduh Excel dulu sebagai cadangan.`}
            />
          )}
        </div>
      }
    >
      <div className="flex flex-wrap items-end gap-3">
        <Suspense>
          <KotakCari placeholder="Cari judul, metode, atau objek, misal: k-means" label="Cari judul terdahulu" />
          <div className="grid w-full grid-cols-3 gap-3 sm:w-auto">
            <PilihFilter nama="status" label="Status" opsi={status.map((s) => ({ nilai: s, label: s }))} />
            <PilihFilter
              nama="bab1"
              label="Bab 1"
              opsi={[
                { nilai: "ada", label: "Sudah ada" },
                { nilai: "belum", label: "Belum ada" },
              ]}
            />
            <PilihFilter
              nama="urut"
              label="Urutkan"
              semua={null}
              opsi={Object.entries(URUTAN_JUDUL).map(([nilai, { label }]) => ({ nilai, label }))}
            />
          </div>
        </Suspense>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Saring per peminatan">
        <ChipPeminatan p={p} label="Semua" jumlah={jumlahSemua} />
        {peminatan.map((k) => (
          <ChipPeminatan key={k.nilai} p={p} nilai={k.nilai} label={k.label} jumlah={k.jumlah} />
        ))}
      </div>

      {daftar.length === 0 ? (
        <KeadaanKosong
          jenis={adaFilter ? "tidak-ditemukan" : "kosong"}
          judul={adaFilter ? "Tidak ada judul yang cocok" : "Belum ada judul terdahulu"}
          pesan={adaFilter ? "Coba kata kunci lain atau pilih peminatan Semua." : "Tambahkan manual atau impor CSV dari repository prodi."}
        />
      ) : (
        <ol className="flex flex-col divide-y divide-neutral-100">
          {daftar.map((j, i) => (
            <li key={j.id} className="flex items-start gap-2 py-3">
              <span className="w-8 shrink-0 text-right text-[13px] leading-relaxed text-neutral-500 tabular-nums">
                {(halaman - 1) * per + i + 1}.
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[13px] leading-relaxed font-medium text-neutral-900">{j.judul}</span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-600">
                  <span className={`rounded-full px-2 py-0.5 ${j.peminatan ? "bg-brand/10 font-medium text-brand" : "bg-neutral-100"}`}>
                    {j.peminatan ?? "Tanpa peminatan"}
                  </span>
                  {[j.status, j.tahun].filter(Boolean).join(" · ")}
                  {j.namaFileBab1 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 font-medium text-green-800">
                      <FileText className="size-3" aria-hidden="true" />
                      Bab 1
                    </span>
                  )}
                </span>
              </div>
              <Dialog
                judul="Bab 1 skripsi terdahulu"
                label={`${j.namaFileBab1 ? "Ganti" : "Unggah"} Bab 1 ${j.judul}`}
                ikon={<FileUp className="size-4" aria-hidden="true" />}
              >
                <div className="flex flex-col gap-4">
                  <p className="text-[13px] leading-relaxed font-medium text-neutral-900">{j.judul}</p>
                  <UnggahBab1 id={j.id} namaFileLama={j.namaFileBab1} />
                  {j.namaFileBab1 && (
                    <TombolHapus
                      aksi={hapusBab1Terdahulu}
                      data={{ id: j.id }}
                      tampilan="teks"
                      label="Hapus Bab 1"
                      judul="Hapus Bab 1 judul ini?"
                      pesan="Judulnya tetap ada, hanya teks Bab 1 yang dihapus dan tidak lagi dipakai untuk cek kemiripan isi."
                    />
                  )}
                </div>
              </Dialog>
              <Dialog judul="Ubah judul terdahulu" label={`Ubah judul ${j.judul}`}>
                <FormJudul awal={j} peminatan={pilihanPeminatan} />
              </Dialog>
              <TombolHapus
                aksi={hapusJudulTerdahulu}
                data={{ id: j.id }}
                label={`Hapus judul ${j.judul}`}
                judul="Hapus judul ini?"
                pesan={<>“{j.judul}” tidak lagi dipakai sebagai pembanding cek duplikasi.</>}
              />
            </li>
          ))}
        </ol>
      )}
      <Paginasi dasar="/judul-terdahulu" param={p} halaman={halaman} per={per} total={total} />
    </Kartu>
  );
}

async function FormSamping() {
  await wajibIzin("judul:kelola");
  const peminatan = (await ambilPeminatanAktif()).map((p) => p.nama);
  return <FormJudul peminatan={peminatan} />;
}

export default function JudulTerdahuluPage({ searchParams }: PageProps<"/judul-terdahulu">) {
  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-2">
        <Breadcrumbs item={[{ label: "Referensi" }, { label: "Judul Terdahulu" }]} />
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
          Judul Terdahulu
          <InfoTip teks="Daftar judul skripsi yang sudah pernah diteliti di prodi. Setiap pengajuan baru dibandingkan dengan daftar ini dan dengan pengajuan lain di SkripsiLens untuk cek duplikasi. Judul yang dilengkapi Bab 1 juga dipakai untuk membandingkan isi Bab 1 proposal baru." />
        </h1>
      </header>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />}>
          <DaftarJudul searchParams={searchParams} />
        </Suspense>

        <div className="flex flex-col gap-6">
          <Kartu
            judul="Sinkronkan dari repository"
            info="Ambil semua judul terbaru dari repository prodi, termasuk yang berstatus Sudah Wisuda. Judul baru ditambahkan, peminatan dan status judul lama diperbarui. Tidak ada judul yang dihapus."
          >
            <SinkronRepository />
          </Kartu>
          <Kartu judul="Tambah satu judul">
            <Suspense fallback={<div className="h-72 animate-pulse rounded-lg bg-neutral-100" />}>
              <FormSamping />
            </Suspense>
          </Kartu>
          <Kartu judul="Unggah Bab 1 sekaligus">
            <UnggahBab1 />
          </Kartu>
          <Kartu judul="Impor dari CSV">
            <p className="text-[13px] leading-relaxed text-neutral-600">
              Kolom: <code>judul</code> (wajib), <code>peminatan, status, tahun</code>. Judul yang sudah ada dilewati. File
              CSV dari tombol unduh juga bisa diimpor ulang.
            </p>
            <a
              href="/templat/judul-terdahulu.csv"
              download
              className="inline-flex min-h-9 items-center gap-1.5 self-start text-[13px] font-medium text-brand hover:underline"
            >
              <Download className="size-4" aria-hidden="true" />
              Unduh templat CSV
            </a>
            <FormImpor aksi={imporJudulTerdahulu} label="File CSV" />
          </Kartu>
        </div>
      </div>
    </div>
  );
}
