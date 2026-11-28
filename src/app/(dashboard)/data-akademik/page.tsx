import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Download } from "lucide-react";
import FormImpor from "@/components/impor/FormImpor";
import { prisma } from "@/server/db/client";
import { hapusSemuaJudulTerdahulu, imporDataAkademik, imporJudulTerdahulu } from "./actions";

export const metadata: Metadata = {
  title: "Data Akademik",
};

const JUMLAH_PRATINJAU = 50;

function Kartu({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <h2 className="text-[15px] font-semibold text-neutral-900">{judul}</h2>
      {children}
    </section>
  );
}

function TautanTemplat({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      download
      className="inline-flex min-h-9 items-center gap-1.5 self-start text-[13px] font-medium text-brand hover:underline"
    >
      <Download className="size-4" aria-hidden="true" />
      {label}
    </a>
  );
}

async function IsiDataAkademik() {
  await connection();

  const [periode, judulTerdahulu] = await Promise.all([
    prisma.pengaturanSyarat.findMany({
      orderBy: [{ tahunAjaran: "desc" }, { semester: "desc" }],
      include: {
        dataAkademik: { orderBy: { nomorBp: "asc" }, take: JUMLAH_PRATINJAU },
        _count: { select: { dataAkademik: true } },
      },
    }),
    prisma.judulTerdahulu.count(),
  ]);

  const aktif = periode.find((p) => p.aktif) ?? periode[0];
  const pilihan = periode.map((p) => ({
    id: p.id,
    label: `${p.tahunAjaran} · ${p.semester === "GANJIL" ? "Ganjil" : "Genap"}`,
    aktif: p.aktif,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Kartu judul="Impor data akademik mahasiswa">
          <p className="text-[13px] leading-relaxed text-neutral-600">
            Unggah sekali per semester. Data di periode itu akan diganti dengan isi file. Kolom:{" "}
            <code>nomor_bp, nama, sks_total, sks_peminatan, lulus_kp, krs_skripsi, mk_lulus</code>. Pisahkan mata
            kuliah di <code>mk_lulus</code> dengan tanda <code>|</code>.
          </p>
          <TautanTemplat href="/templat/data-akademik.csv" label="Unduh templat CSV" />
          {pilihan.length === 0 ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
              Buat periode dulu di <Link href="/pengaturan" className="font-semibold underline">Pengaturan Syarat</Link>.
            </p>
          ) : (
            <FormImpor aksi={imporDataAkademik} label="File CSV" periode={pilihan} />
          )}
        </Kartu>

        <Kartu judul="Judul terdahulu (cek duplikasi)">
          <p className="text-[13px] leading-relaxed text-neutral-600">
            Daftar judul dari Repository Skripsi prodi. Judul pengajuan baru dibandingkan dengan daftar ini dan dengan
            pengajuan lain di SkripsiLens. Kolom: <code>judul</code> (wajib), <code>peminatan, status, tahun</code>. Nama dan Nomor BP tidak diperlukan.
          </p>
          <p className="text-sm font-semibold text-neutral-900">{judulTerdahulu} judul tersimpan</p>
          <TautanTemplat href="/templat/judul-terdahulu.csv" label="Unduh templat CSV" />
          <FormImpor aksi={imporJudulTerdahulu} label="File CSV" />
          {judulTerdahulu > 0 && (
            <form action={hapusSemuaJudulTerdahulu}>
              <button type="submit" className="text-xs font-medium text-red-700 hover:underline">
                Hapus semua judul terdahulu
              </button>
            </form>
          )}
        </Kartu>
      </div>

      {aktif && (
        <Kartu judul={`Data periode ${pilihan.find((p) => p.id === aktif.id)?.label} (${aktif._count.dataAkademik} mahasiswa)`}>
          {aktif.dataAkademik.length === 0 ? (
            <p className="text-sm text-neutral-600">Belum ada data untuk periode ini.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13px]">
                <thead className="border-b border-neutral-200 text-xs text-neutral-600">
                  <tr>
                    {["Nomor BP", "Nama", "SKS", "SKS peminatan", "KP", "KRS", "MK lulus"].map((k) => (
                      <th key={k} className="py-2 pr-3 font-semibold">
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {aktif.dataAkademik.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2 pr-3 font-medium">{d.nomorBp}</td>
                      <td className="py-2 pr-3">{d.nama ?? "—"}</td>
                      <td className="py-2 pr-3">{d.sksTotal}</td>
                      <td className="py-2 pr-3">{d.sksPeminatan}</td>
                      <td className="py-2 pr-3">{d.lulusKp ? "Lulus" : "Belum"}</td>
                      <td className="py-2 pr-3">{d.krsSkripsi ? "Ya" : "Tidak"}</td>
                      <td className="py-2 pr-3 text-neutral-600">{d.mataKuliahLulus.join(", ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {aktif._count.dataAkademik > JUMLAH_PRATINJAU && (
                <p className="mt-2 text-xs text-neutral-600">Menampilkan {JUMLAH_PRATINJAU} data pertama.</p>
              )}
            </div>
          )}
        </Kartu>
      )}
    </div>
  );
}

export default function DataAkademikPage() {
  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">Data Akademik</h1>
        <p className="max-w-3xl text-[15px] leading-relaxed text-neutral-600">
          Data dari file ini mengisi checklist syarat akademik secara otomatis berdasarkan Nomor BP. Kaprodi tetap dapat
          mengoreksi setiap butir di halaman detail pengajuan.
        </p>
      </header>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />}>
        <IsiDataAkademik />
      </Suspense>
    </div>
  );
}
