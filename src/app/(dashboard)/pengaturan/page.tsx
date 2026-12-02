import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, Plus } from "lucide-react";
import FormPengaturan from "@/components/pengaturan/FormPengaturan";
import { PEMINATAN_DEFAULT, SYARAT_CONTOH } from "@/lib/peminatan-default";
import { prisma } from "@/server/db/client";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import TombolHapus from "@/components/ui/TombolHapus";
import { wajibIzin } from "@/server/auth/sesi";
import { aktifkanPengaturan, hapusPengaturan } from "./actions";
import InfoTip from "@/components/ui/InfoTip";

export const metadata: Metadata = {
  title: "Pengaturan Syarat",
};

function labelPeriode(p: { tahunAjaran: string; semester: string }) {
  return `${p.tahunAjaran} · ${p.semester === "GANJIL" ? "Ganjil" : "Genap"}`;
}

async function IsiPengaturan({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await wajibIzin("pengaturan:kelola");
  const { periode } = await searchParams;

  const daftar = await prisma.pengaturanSyarat.findMany({
    orderBy: [{ tahunAjaran: "desc" }, { semester: "desc" }],
    include: { peminatan: { orderBy: { urutan: "asc" } }, _count: { select: { dataAkademik: true } } },
  });

  const baru = periode === "baru" || daftar.length === 0;
  const terpilih = baru ? null : (daftar.find((p) => p.id === periode) ?? daftar.find((p) => p.aktif) ?? daftar[0]);
  const acuan = terpilih ?? daftar.find((p) => p.aktif);

  const nilaiAwal = terpilih
    ? {
        id: terpilih.id,
        tahunAjaran: terpilih.tahunAjaran,
        semester: terpilih.semester,
        minSksTotal: terpilih.minSksTotal,
        minSksPeminatan: terpilih.minSksPeminatan,
        maksPengajuan: terpilih.maksPengajuan,
        maksJudul: terpilih.maksJudul,
        wajibKp: terpilih.wajibKp,
        wajibKrs: terpilih.wajibKrs,
        mataKuliahWajib: terpilih.mataKuliahWajib,
        peminatan: terpilih.peminatan.map((p) => ({ nama: p.nama, kataKunci: p.kataKunci })),
      }
    : {
        id: "",
        tahunAjaran: "",
        semester: "GANJIL" as const,
        // Periode baru menyalin periode aktif; jika belum ada, pakai nilai contoh.
        minSksTotal: acuan?.minSksTotal ?? SYARAT_CONTOH.minSksTotal,
        minSksPeminatan: acuan?.minSksPeminatan ?? SYARAT_CONTOH.minSksPeminatan,
        maksPengajuan: acuan?.maksPengajuan ?? SYARAT_CONTOH.maksPengajuan,
        maksJudul: acuan?.maksJudul ?? SYARAT_CONTOH.maksJudul,
        wajibKp: acuan?.wajibKp ?? SYARAT_CONTOH.wajibKp,
        wajibKrs: acuan?.wajibKrs ?? SYARAT_CONTOH.wajibKrs,
        mataKuliahWajib: acuan?.mataKuliahWajib ?? SYARAT_CONTOH.mataKuliahWajib,
        peminatan: acuan?.peminatan.map((p) => ({ nama: p.nama, kataKunci: p.kataKunci })) ?? PEMINATAN_DEFAULT,
      };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <section className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-neutral-900">
            Periode
            <InfoTip teks="Pengajuan baru memakai syarat periode aktif. Pengajuan lama tetap memakai periode saat diunggah." />
          </h2>
          <Link
            href="/pengaturan?periode=baru"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-neutral-300 px-3 text-[13px] font-medium text-neutral-800 hover:bg-neutral-50"
          >
            <Plus className="size-4" aria-hidden="true" />
            Periode baru
          </Link>
        </div>
        {daftar.length === 0 ? (
          <p className="text-[13px] leading-relaxed text-neutral-600">
            Belum ada periode. Isi formulir untuk membuat periode pertama; periode pertama otomatis aktif.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {daftar.map((p) => (
              <li
                key={p.id}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 ${
                  terpilih?.id === p.id ? "border-brand bg-blue-50/50" : "border-neutral-200"
                }`}
              >
                <Link href={`/pengaturan?periode=${p.id}`} className="flex min-w-0 flex-col">
                  <span className="text-sm font-semibold text-neutral-900">{labelPeriode(p)}</span>
                  <span className="text-xs text-neutral-600">{p._count.dataAkademik} data mahasiswa</span>
                </Link>
                {p.aktif ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
                    <CircleCheck className="size-3.5" aria-hidden="true" />
                    Aktif
                  </span>
                ) : (
                  <div className="flex items-center gap-1">
                    <form action={aktifkanPengaturan.bind(null, p.id)}>
                      <button type="submit" className="text-xs font-medium text-brand hover:underline">
                        Jadikan aktif
                      </button>
                    </form>
                    <TombolHapus
                      aksi={hapusPengaturan}
                      data={{ id: p.id }}
                      label={`Hapus periode ${labelPeriode(p)}`}
                      judul={`Hapus periode ${labelPeriode(p)}?`}
                      pesan={`Syarat dan ${p._count.dataAkademik} data akademik di periode ini ikut terhapus. Pengajuan lama tetap tersimpan.`}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <FormPengaturan key={terpilih?.id ?? "baru"} nilaiAwal={nilaiAwal} />
    </div>
  );
}

export default function PengaturanPage({ searchParams }: PageProps<"/pengaturan">) {
  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-2">
        <Breadcrumbs item={[{ label: "Syarat Prodi" }, { label: "Pengaturan Syarat" }]} />
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">Pengaturan Syarat</h1>
        <p className="max-w-3xl text-[15px] leading-relaxed text-neutral-600">
          Atur syarat pengajuan judul per tahun ajaran dan semester. Angka di sini dipakai untuk checklist syarat di
          setiap pengajuan, jadi sesuaikan dengan pedoman prodi terbaru.
        </p>
      </header>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />}>
        <IsiPengaturan searchParams={searchParams as Promise<{ periode?: string }>} />
      </Suspense>
    </div>
  );
}
