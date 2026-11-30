import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Download, UserPlus } from "lucide-react";
import FormBarisAkademik from "@/components/akademik/FormBarisAkademik";
import { KotakCari, PilihFilter, ResetFilter } from "@/components/daftar/KontrolDaftar";
import Paginasi from "@/components/daftar/Paginasi";
import TombolEkspor from "@/components/daftar/TombolEkspor";
import FormImpor from "@/components/impor/FormImpor";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import Dialog from "@/components/ui/Dialog";
import KeadaanKosong from "@/components/ui/KeadaanKosong";
import TombolHapus from "@/components/ui/TombolHapus";
import { rapikanParam } from "@/lib/daftar";
import { wajibIzin } from "@/server/auth/sesi";
import { KUNCI_FILTER_AKADEMIK, URUTAN_AKADEMIK, ambilDaftarAkademik, ambilDaftarPeriode } from "@/server/daftar/referensi";
import { hapusBarisAkademik, imporDataAkademik } from "./actions";

export const metadata: Metadata = {
  title: "Data Akademik",
};

function Kartu({ judul, aksi, children }: { judul: string; aksi?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-neutral-900">{judul}</h2>
        {aksi}
      </div>
      {children}
    </section>
  );
}

function Status({ ya, teksYa, teksTidak }: { ya: boolean; teksYa: string; teksTidak: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ya ? "bg-green-100 text-green-800" : "bg-neutral-100 text-neutral-700"}`}>
      {ya ? teksYa : teksTidak}
    </span>
  );
}

async function IsiDataAkademik({ searchParams }: { searchParams: PageProps<"/data-akademik">["searchParams"] }) {
  await wajibIzin("data-akademik:kelola");
  const p = rapikanParam(await searchParams);
  const pilihan = await ambilDaftarPeriode();
  const terpilih = pilihan.find((x) => x.id === p.periode) ?? pilihan.find((x) => x.aktif) ?? pilihan[0];

  const formImpor = (
    <Kartu judul="Impor data akademik mahasiswa">
      <p className="text-[13px] leading-relaxed text-neutral-600">
        Unggah sekali per semester. Data di periode itu akan diganti dengan isi file. Kolom:{" "}
        <code>nomor_bp, nama, sks_total, sks_peminatan, lulus_kp, krs_skripsi, mk_lulus</code>. Pisahkan mata kuliah di{" "}
        <code>mk_lulus</code> dengan tanda <code>|</code>.
      </p>
      <a
        href="/templat/data-akademik.csv"
        download
        className="inline-flex min-h-9 items-center gap-1.5 self-start text-[13px] font-medium text-brand hover:underline"
      >
        <Download className="size-4" aria-hidden="true" />
        Unduh templat CSV
      </a>
      {pilihan.length === 0 ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
          Belum ada periode. Kaprodi perlu membuat periode dulu di{" "}
          <Link href="/pengaturan" className="font-semibold underline">
            Pengaturan Syarat
          </Link>
          .
        </p>
      ) : (
        <FormImpor aksi={imporDataAkademik} label="File CSV" periode={pilihan} />
      )}
    </Kartu>
  );

  if (!terpilih) return formImpor;

  const { daftar, total, halaman, per } = await ambilDaftarAkademik(terpilih.id, p);
  const adaFilter = Boolean(p.cari || p.kp || p.krs);

  return (
    <div className="flex flex-col gap-6">
      <Kartu
        judul={`Data periode ${terpilih.label} (${terpilih.jumlah.toLocaleString("id-ID")} mahasiswa)`}
        aksi={
          <div className="flex flex-wrap gap-2">
            <TombolEkspor jenis="data-akademik" param={{ ...p, periode: terpilih.id }} />
            <Dialog judul="Tambah data mahasiswa" label="Tambah" tampilan="tombol" ikon={<UserPlus className="size-4" aria-hidden="true" />}>
              <FormBarisAkademik pengaturanId={terpilih.id} />
            </Dialog>
          </div>
        }
      >
        <div className="flex flex-wrap items-end gap-3">
          <Suspense>
            <KotakCari placeholder="Cari Nomor BP atau nama" />
            <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4 lg:w-auto">
              <PilihFilter
                nama="periode"
                label="Periode"
                semua={null}
                opsi={[terpilih, ...pilihan.filter((x) => x.id !== terpilih.id)].map((x) => ({
                  nilai: x.id,
                  label: `${x.label}${x.aktif ? " (aktif)" : ""}`,
                }))}
              />
              <PilihFilter nama="kp" label="Kerja Praktek" opsi={[{ nilai: "lulus", label: "Lulus" }, { nilai: "belum", label: "Belum" }]} />
              <PilihFilter nama="krs" label="KRS Skripsi" opsi={[{ nilai: "ya", label: "Sudah" }, { nilai: "tidak", label: "Belum" }]} />
              <PilihFilter
                nama="urut"
                label="Urutkan"
                semua={null}
                opsi={Object.entries(URUTAN_AKADEMIK).map(([nilai, { label }]) => ({ nilai, label }))}
              />
            </div>
            <ResetFilter kunci={KUNCI_FILTER_AKADEMIK} />
          </Suspense>
        </div>

        {daftar.length === 0 ? (
          <KeadaanKosong
            jenis={adaFilter ? "tidak-ditemukan" : "kosong"}
            judul={adaFilter ? "Tidak ada mahasiswa yang cocok" : "Belum ada data untuk periode ini"}
            pesan={adaFilter ? "Coba kata kunci lain atau reset filter." : "Impor file CSV dari bagian akademik, atau tambahkan satu per satu."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="border-b border-neutral-200 text-xs text-neutral-600">
                <tr>
                  {["No", "Nomor BP", "Nama", "SKS", "SKS peminatan", "KP", "KRS", "MK lulus", ""].map((k) => (
                    <th key={k} scope="col" className="py-2 pr-3 font-semibold">
                      {k || <span className="sr-only">Aksi</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {daftar.map((d, i) => (
                  <tr key={d.id}>
                    <td className="w-10 py-2 pr-3 text-neutral-500 tabular-nums">{(halaman - 1) * per + i + 1}</td>
                    <td className="py-2 pr-3 font-medium">{d.nomorBp}</td>
                    <td className="py-2 pr-3">{d.nama ?? "—"}</td>
                    <td className="py-2 pr-3">{d.sksTotal}</td>
                    <td className="py-2 pr-3">{d.sksPeminatan}</td>
                    <td className="py-2 pr-3">
                      <Status ya={d.lulusKp} teksYa="Lulus" teksTidak="Belum" />
                    </td>
                    <td className="py-2 pr-3">
                      <Status ya={d.krsSkripsi} teksYa="Ya" teksTidak="Tidak" />
                    </td>
                    <td className="max-w-xs py-2 pr-3 text-neutral-600">{d.mataKuliahLulus.join(", ") || "—"}</td>
                    <td className="py-1 text-right whitespace-nowrap">
                      <div className="flex justify-end">
                        <Dialog judul={`Ubah data ${d.nomorBp}`} label={`Ubah data ${d.nomorBp}`}>
                          <FormBarisAkademik pengaturanId={terpilih.id} awal={d} />
                        </Dialog>
                        <TombolHapus
                          aksi={hapusBarisAkademik}
                          data={{ id: d.id }}
                          label={`Hapus data ${d.nomorBp}`}
                          judul="Hapus data mahasiswa ini?"
                          pesan={`Checklist syarat untuk Nomor BP ${d.nomorBp} harus diisi manual setelah data dihapus.`}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginasi dasar="/data-akademik" param={p} halaman={halaman} per={per} total={total} />
      </Kartu>
      <div className="lg:max-w-2xl">{formImpor}</div>
    </div>
  );
}

export default function DataAkademikPage({ searchParams }: PageProps<"/data-akademik">) {
  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-2">
        <Breadcrumbs item={[{ label: "Syarat Prodi" }, { label: "Data Akademik" }]} />
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">Data Akademik</h1>
        <p className="max-w-3xl text-[15px] leading-relaxed text-neutral-600">
          Data dari file ini mengisi checklist syarat akademik secara otomatis berdasarkan Nomor BP. Kaprodi tetap dapat
          mengoreksi setiap butir di halaman detail pengajuan.
        </p>
      </header>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />}>
        <IsiDataAkademik searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
