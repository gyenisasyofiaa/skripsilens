import { Suspense } from "react";
import type { Metadata } from "next";
import { UserPlus } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { KotakCari, PilihFilter } from "@/components/daftar/KontrolDaftar";
import Paginasi from "@/components/daftar/Paginasi";
import FormPengguna from "@/components/pengguna/FormPengguna";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import Dialog from "@/components/ui/Dialog";
import KeadaanKosong from "@/components/ui/KeadaanKosong";
import TombolHapus from "@/components/ui/TombolHapus";
import { bacaHalaman, pilihDari, rapikanParam } from "@/lib/daftar";
import { LABEL_PERAN, type Peran } from "@/lib/izin";
import { wajibIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { hapusPengguna } from "./actions";

export const metadata: Metadata = { title: "Kelola Pengguna" };

const formatTanggal = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

async function DaftarPengguna({ searchParams }: { searchParams: PageProps<"/pengguna">["searchParams"] }) {
  const saya = await wajibIzin("pengguna:kelola");
  const p = rapikanParam(await searchParams);
  const cari = p.cari?.trim();
  const peran = pilihDari(p.peran, ["ADMIN", "KAPRODI"] as Peran[]);
  const { halaman, per, lewati } = bacaHalaman(p);

  const where: Prisma.PenggunaWhereInput = {
    ...(cari && {
      OR: [{ nama: { contains: cari, mode: "insensitive" } }, { email: { contains: cari, mode: "insensitive" } }],
    }),
    ...(peran && { peran }),
  };
  const [total, daftar] = await Promise.all([
    prisma.pengguna.count({ where }),
    prisma.pengguna.findMany({
      where,
      orderBy: [{ nama: "asc" }, { id: "asc" }],
      skip: lewati,
      take: per,
      select: { id: true, nama: true, email: true, peran: true, aktif: true, terakhirMasuk: true },
    }),
  ]);

  if (daftar.length === 0) {
    return (
      <KeadaanKosong
        jenis={cari || peran ? "tidak-ditemukan" : "kosong"}
        judul={cari || peran ? "Tidak ada akun yang cocok" : "Belum ada akun"}
        pesan={cari || peran ? "Coba kata kunci lain atau hapus filter peran." : "Tambahkan akun pertama dengan tombol Tambah akun."}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white">
        {daftar.map((u, i) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:flex-nowrap">
            <span className="w-6 shrink-0 text-right text-sm text-neutral-500 tabular-nums">{lewati + i + 1}.</span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-neutral-900">
                {u.nama}
                {u.id === saya.id && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700">Anda</span>}
                {!u.aktif && <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-800">Nonaktif</span>}
              </span>
              <span className="truncate text-xs text-neutral-600">{u.email}</span>
            </div>
            <div className="flex flex-col text-xs sm:w-48">
              <span className={`font-semibold ${u.peran === "ADMIN" ? "text-brand" : "text-neutral-900"}`}>{LABEL_PERAN[u.peran]}</span>
              <span className="text-neutral-600">
                {u.terakhirMasuk ? `Masuk ${formatTanggal.format(u.terakhirMasuk)}` : "Belum pernah masuk"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Dialog judul={`Ubah akun ${u.nama}`} label={`Ubah akun ${u.nama}`}>
                <FormPengguna awal={u} />
              </Dialog>
              {u.id !== saya.id && (
                <TombolHapus
                  aksi={hapusPengguna}
                  data={{ id: u.id }}
                  label={`Hapus akun ${u.nama}`}
                  judul="Hapus akun ini?"
                  pesan={
                    <>
                      Akun <strong>{u.nama}</strong> tidak bisa masuk lagi. Keputusan yang pernah dibuatnya tetap tersimpan.
                      Pilih <em>Nonaktifkan</em> lewat tombol ubah jika hanya ingin menutup akses sementara.
                    </>
                  }
                />
              )}
            </div>
          </li>
        ))}
      </ul>
      <Paginasi dasar="/pengguna" param={p} halaman={halaman} per={per} total={total} />
    </div>
  );
}

export default function PenggunaPage({ searchParams }: PageProps<"/pengguna">) {
  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-2">
        <Breadcrumbs item={[{ label: "Kelola Pengguna" }]} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">Kelola Pengguna</h1>
            <p className="max-w-2xl text-[15px] leading-relaxed text-neutral-600">
              Tambah akun Kaprodi atau Admin prodi. Tidak ada pendaftaran mandiri, jadi hanya akun dari halaman ini yang
              bisa masuk.
            </p>
          </div>
          <Dialog judul="Tambah akun" label="Tambah akun" tampilan="utama" ikon={<UserPlus className="size-4" aria-hidden="true" />}>
            <FormPengguna />
          </Dialog>
        </div>
      </header>
      <div className="flex flex-wrap items-end gap-3">
        <Suspense>
          <KotakCari placeholder="Cari nama atau email" />
          <div className="w-48">
            <PilihFilter
              nama="peran"
              label="Peran"
              semua="Semua peran"
              opsi={(Object.keys(LABEL_PERAN) as Peran[]).map((k) => ({ nilai: k, label: LABEL_PERAN[k] }))}
            />
          </div>
        </Suspense>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />}>
        <DaftarPengguna searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
