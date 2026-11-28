import "server-only";
import { after } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { jalankanInferensiBanyak } from "./index";

/**
 * Menjadwalkan inferensi ulang setelah respons terkirim, untuk perubahan data yang memengaruhi
 * fakta banyak judul sekaligus (judul terdahulu, data akademik, pengaturan syarat, basis aturan).
 * Judul riwayat (arsip) tidak dihitung ulang supaya hasilnya tetap seperti saat diputuskan.
 */
export function perbaruiInferensiNanti(where: Prisma.PengajuanWhereInput = { arsip: false }) {
  after(async () => {
    try {
      const hasil = await jalankanInferensiBanyak(where);
      if (hasil.gagal > 0) console.error(`Inferensi ulang: ${hasil.gagal} judul gagal.`);
    } catch (error) {
      console.error("Inferensi ulang gagal:", error);
    }
  });
}
