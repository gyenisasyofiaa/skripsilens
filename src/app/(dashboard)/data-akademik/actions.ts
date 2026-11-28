"use server";

import { refresh } from "next/cache";
import { bacaDataAkademik } from "@/lib/csv";
import { prisma } from "@/server/db/client";
import { bacaBerkasCsv } from "@/server/impor/berkas";
import type { StateImpor } from "@/types/impor";

export async function imporDataAkademik(_s: StateImpor, data: FormData): Promise<StateImpor> {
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

  try {
    // Data per periode diganti seluruhnya agar sama persis dengan file terbaru dari bagian akademik.
    await prisma.$transaction([
      prisma.dataAkademik.deleteMany({ where: { pengaturanId } }),
      prisma.dataAkademik.createMany({ data: baris.map((b) => ({ ...b, pengaturanId })) }),
    ]);
  } catch (error) {
    console.error("Gagal mengimpor data akademik:", error);
    return { status: "gagal", pesan: "Impor gagal disimpan. Coba lagi." };
  }

  refresh();
  return {
    status: "berhasil",
    pesan: `${baris.length} data mahasiswa diimpor${galat.length ? `, ${galat.length} baris dilewati` : ""}.`,
    galat: galat.slice(0, 20),
  };
}
