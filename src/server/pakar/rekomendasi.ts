import "server-only";
import { jalankanForwardChaining, type AlasanInferensi, type LangkahInferensi } from "@/lib/pakar/inferensi";
import { PENJELASAN_R0, PRIORITAS_HASIL, type HasilPakar, type JenisFakta, type ParameterFakta } from "@/lib/pakar/bawaan";
import { prisma } from "@/server/db/client";
import { ambilKonteksInferensi, type KonteksInferensi } from "./index";
import { kumpulkanFaktaDasar } from "./fakta";

/** Isi salinan basis aturan di tabel versi (lihat salinBasis). */
export type IsiVersi = {
  fakta: { kode: string; jenis: JenisFakta; deskripsi: string; urutan: number; hasil: HasilPakar | null; parameter?: ParameterFakta }[];
  aturan: { kode: string; urutan: number; premis: string[]; konsekuen: string; penjelasan: string; aktif: boolean }[];
};

export type RekomendasiAkhir = {
  status: HasilPakar;
  /** Aturan yang menghasilkan tujuan, urut dari yang paling berat (R0 bila tidak ada). */
  alasan: AlasanInferensi[];
  /** Fakta F1 (judul identik) bernilai benar. */
  duplikat: boolean;
};

export function bacaIsiVersi(isi: unknown): IsiVersi {
  const o = (isi ?? {}) as Partial<IsiVersi>;
  return { fakta: Array.isArray(o.fakta) ? o.fakta : [], aturan: Array.isArray(o.aturan) ? o.aturan : [] };
}

/** Alasan rekomendasi dari langkah yang tersimpan, memakai teks aturan pada versi saat inferensi dijalankan. */
export function alasanDariLangkah(langkah: LangkahInferensi[], isi: IsiVersi, kesimpulan: HasilPakar): AlasanInferensi[] {
  const hasilTujuan = new Map(isi.fakta.filter((f) => f.jenis === "TUJUAN" && f.hasil).map((f) => [f.kode, f.hasil!]));
  const penjelasan = new Map(isi.aturan.map((a) => [a.kode, a.penjelasan]));
  const alasan = langkah
    .filter((l) => hasilTujuan.has(l.konsekuen))
    .map((l) => ({ aturan: l.aturan, hasil: hasilTujuan.get(l.konsekuen)!, penjelasan: penjelasan.get(l.aturan) ?? "" }))
    .sort((a, b) => PRIORITAS_HASIL[b.hasil] - PRIORITAS_HASIL[a.hasil]);
  return alasan.length ? alasan : [{ aturan: "R0", hasil: kesimpulan, penjelasan: PENJELASAN_R0 }];
}

const faktaBenar = (faktaAwal: unknown, kode: string) =>
  Array.isArray(faktaAwal) && faktaAwal.some((f) => f && typeof f === "object" && f.kode === kode && f.benar === true);

/**
 * Rekomendasi akhir banyak judul dari hasil inferensi yang tersimpan. Judul yang belum punya
 * hasil inferensi (misal data lama) dihitung langsung tanpa disimpan.
 */
export async function hitungRekomendasiAkhir(daftar: { id: string }[]): Promise<Map<string, RekomendasiAkhir>> {
  const hasil = new Map<string, RekomendasiAkhir>();
  if (daftar.length === 0) return hasil;

  const tersimpan = await prisma.hasilInferensi.findMany({
    where: { pengajuanId: { in: daftar.map((d) => d.id) } },
    select: { pengajuanId: true, kesimpulan: true, faktaAwal: true, langkah: true, versi: { select: { id: true, isi: true } } },
  });
  const isiPerVersi = new Map<string, IsiVersi>();
  for (const h of tersimpan) {
    if (!isiPerVersi.has(h.versi.id)) isiPerVersi.set(h.versi.id, bacaIsiVersi(h.versi.isi));
    hasil.set(h.pengajuanId, {
      status: h.kesimpulan,
      alasan: alasanDariLangkah(h.langkah as LangkahInferensi[], isiPerVersi.get(h.versi.id)!, h.kesimpulan),
      duplikat: faktaBenar(h.faktaAwal, "F1"),
    });
  }

  let konteks: KonteksInferensi | null = null;
  for (const { id } of daftar) {
    if (hasil.has(id)) continue;
    konteks ??= await ambilKonteksInferensi();
    const fakta = await kumpulkanFaktaDasar(id, konteks);
    if (!fakta) continue;
    const h = jalankanForwardChaining(
      fakta.filter((f) => f.benar).map((f) => f.kode),
      konteks.basis.aturan,
      konteks.basis.fakta,
    );
    hasil.set(id, { status: h.kesimpulan, alasan: h.alasan, duplikat: fakta.some((f) => f.kode === "F1" && f.benar) });
  }
  return hasil;
}

/** Hasil inferensi tersimpan satu judul beserta salinan basis aturan versinya, untuk jejak penalaran. */
export async function ambilJejakInferensi(pengajuanId: string) {
  const [h, terbaru] = await Promise.all([
    prisma.hasilInferensi.findUnique({
      where: { pengajuanId },
      select: {
        kesimpulan: true,
        faktaAwal: true,
        langkah: true,
        dijalankanPada: true,
        versi: { select: { nomor: true, isi: true } },
      },
    }),
    prisma.versiBasisAturan.findFirst({ orderBy: { nomor: "desc" }, select: { nomor: true } }),
  ]);
  if (!h) return null;
  const isi = bacaIsiVersi(h.versi.isi);
  const langkah = h.langkah as LangkahInferensi[];
  return {
    kesimpulan: h.kesimpulan,
    faktaAwal: (Array.isArray(h.faktaAwal) ? h.faktaAwal : []) as { kode: string; benar: boolean; nilai: string; deskripsi: string }[],
    langkah,
    alasan: alasanDariLangkah(langkah, isi, h.kesimpulan),
    isi,
    dijalankanPada: h.dijalankanPada,
    versiNomor: h.versi.nomor,
    versiTerbaruNomor: terbaru?.nomor ?? h.versi.nomor,
  };
}

export type JejakInferensi = NonNullable<Awaited<ReturnType<typeof ambilJejakInferensi>>>;
