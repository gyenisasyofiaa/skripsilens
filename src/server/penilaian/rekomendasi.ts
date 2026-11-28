import "server-only";
import { cekDuplikasi, cekFormulaJudul } from "@/lib/rubrik-prodi";
import { tentukanRekomendasiAkhir, type RekomendasiAkhir } from "@/lib/rekomendasi-akhir";
import { ambilPeminatanAktif } from "@/server/syarat";
import { ambilJudulPembanding } from "@/server/syarat/judul";
import type { StatusRekomendasi } from "@/types/analisis";

/**
 * Hitung rekomendasi akhir untuk banyak pengajuan sekaligus. Dihitung saat
 * ditampilkan (bukan disimpan) supaya judul yang baru masuk repository atau
 * pengaturan peminatan yang berubah langsung ikut diperhitungkan.
 */
export async function hitungRekomendasiAkhir(
  daftar: { id: string; ajuanId: string; judul: string; rekomendasi: StatusRekomendasi }[],
): Promise<Map<string, RekomendasiAkhir>> {
  if (daftar.length === 0) return new Map();
  const [peminatan, pembanding] = await Promise.all([ambilPeminatanAktif(), ambilJudulPembanding()]);
  return new Map(
    daftar.map((p) => [
      p.id,
      tentukanRekomendasiAkhir({
        sinkron: p.rekomendasi,
        formula: cekFormulaJudul(p.judul, peminatan),
        duplikasi: cekDuplikasi(
          p.judul,
          pembanding.filter((j) => j.ajuanId !== p.ajuanId),
          peminatan,
        ),
      }),
    ]),
  );
}
