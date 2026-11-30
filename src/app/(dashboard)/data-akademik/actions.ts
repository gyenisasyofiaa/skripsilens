"use server";

import { refresh } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { bacaDataAkademik } from "@/lib/csv";
import { nilaiForm, skemaDataAkademik, skemaId, validasiForm, type StateForm } from "@/lib/validasi";
import { periksaIzin } from "@/server/auth/sesi";
import { perbaruiInferensiNanti } from "@/server/pakar/jadwal";
import { prisma } from "@/server/db/client";
import { bacaBerkasCsv } from "@/server/impor/berkas";
import type { StateImpor } from "@/types/impor";
import { hapusKoreksiMahasiswaBaru } from "@/server/syarat";

export async function imporDataAkademik(_s: StateImpor, data: FormData): Promise<StateImpor> {
  const akses = await periksaIzin("data-akademik:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const pengaturanId = data.get("pengaturanId");
  if (typeof pengaturanId !== "string" || !pengaturanId) {
    return { status: "gagal", pesan: "Pilih periode tujuan impor." };
  }
  const teks = await bacaBerkasCsv(data);
  if (typeof teks !== "string") return teks;

  const { data: baris, galat } = bacaDataAkademik(teks);
  if (baris.length === 0) {
    return { status: "gagal", pesan: "Tidak ada baris valid yang dapat diimpor.", galat: galat.slice(0, 20) };
  }

  let koreksiDihapus = 0;
  try {
    const sudahAda = new Set(
      (await prisma.dataAkademik.findMany({ where: { pengaturanId }, select: { nomorBp: true } })).map((d) => d.nomorBp),
    );
    // Data per periode diganti seluruhnya agar sama persis dengan file terbaru dari bagian akademik.
    await prisma.$transaction([
      prisma.dataAkademik.deleteMany({ where: { pengaturanId } }),
      prisma.dataAkademik.createMany({ data: baris.map((b) => ({ ...b, pengaturanId })) }),
    ]);
    koreksiDihapus = await hapusKoreksiMahasiswaBaru(
      pengaturanId,
      baris.map((b) => b.nomorBp).filter((bp) => !sudahAda.has(bp)),
    );
  } catch (error) {
    console.error("Gagal mengimpor data akademik:", error);
    return { status: "gagal", pesan: "Impor gagal disimpan. Coba lagi." };
  }

  perbaruiInferensiNanti();

  refresh();
  return {
    status: "berhasil",
    pesan: `${baris.length} data mahasiswa diimpor${galat.length ? `, ${galat.length} baris dilewati` : ""}.${
      koreksiDihapus ? ` ${koreksiDihapus} koreksi manual syarat diganti dengan data impor.` : ""
    }`,
    galat: galat.slice(0, 20),
  };
}

/** Tambah atau ubah satu baris data akademik (tanpa perlu impor ulang seluruh file). */
export async function simpanBarisAkademik(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("data-akademik:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaDataAkademik, data);
  if (!hasil.ok) return hasil.state;
  const { id, ...isi } = hasil.data;

  try {
    if (id) {
      const { count } = await prisma.dataAkademik.updateMany({ where: { id, pengaturanId: isi.pengaturanId }, data: isi });
      if (!count) return { status: "gagal", pesan: "Data tidak ditemukan." };
    } else {
      await prisma.dataAkademik.create({ data: isi });
      await hapusKoreksiMahasiswaBaru(isi.pengaturanId, [isi.nomorBp]);
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const pesan = `Nomor BP ${isi.nomorBp} sudah ada di periode ini.`;
      return { status: "gagal", pesan, galat: { nomorBp: pesan }, nilai: nilaiForm(data) };
    }
    throw e;
  }
  perbaruiInferensiNanti();
  refresh();
  return { status: "berhasil", pesan: id ? "Data mahasiswa diperbarui." : "Data mahasiswa ditambahkan." };
}

export async function hapusBarisAkademik(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("data-akademik:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaId, data);
  if (!hasil.ok) return { status: "gagal", pesan: "Data tidak valid." };
  await prisma.dataAkademik.deleteMany({ where: { id: hasil.data.id } });
  perbaruiInferensiNanti();
  refresh();
  return { status: "berhasil", pesan: "Data mahasiswa dihapus." };
}
