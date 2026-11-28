import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { LABEL_HASIL, type HasilPakar, type JenisFakta, type ParameterFakta } from "@/lib/pakar/bawaan";
import type { FaktaDasar } from "@/lib/pakar/fakta";
import { jalankanForwardChaining, type AturanMesin, type FaktaMesin, type LangkahInferensi } from "@/lib/pakar/inferensi";
import { prisma } from "@/server/db/client";
import { ambilKonteksFakta, kumpulkanFaktaDasar, type KonteksFakta } from "./fakta";

export type FaktaBasis = FaktaMesin & { id: string; deskripsi: string; urutan: number; parameter: ParameterFakta };
export type AturanBasis = AturanMesin & { id: string };
export type BasisAturan = { fakta: FaktaBasis[]; aturan: AturanBasis[] };

/** Fakta dasar yang tersimpan di hasil inferensi (ditambah deskripsi saat inferensi dijalankan). */
export type FaktaTersimpan = FaktaDasar & { deskripsi: string };

type KlienDb = Prisma.TransactionClient | typeof prisma;

export async function ambilBasisAturan(db: KlienDb = prisma): Promise<BasisAturan> {
  const [fakta, aturan] = await Promise.all([
    db.fakta.findMany({ orderBy: [{ urutan: "asc" }, { kode: "asc" }] }),
    db.aturan.findMany({
      orderBy: [{ urutan: "asc" }, { kode: "asc" }],
      include: { konsekuen: { select: { kode: true } }, premis: { include: { fakta: { select: { kode: true, urutan: true } } } } },
    }),
  ]);
  return {
    fakta: fakta.map((f) => ({
      id: f.id,
      kode: f.kode,
      jenis: f.jenis as JenisFakta,
      hasil: f.hasil as HasilPakar | null,
      deskripsi: f.deskripsi,
      urutan: f.urutan,
      parameter: (f.parameter ?? {}) as ParameterFakta,
    })),
    aturan: aturan.map((a) => ({
      id: a.id,
      kode: a.kode,
      urutan: a.urutan,
      premis: a.premis.sort((x, y) => x.fakta.urutan - y.fakta.urutan).map((p) => p.fakta.kode),
      konsekuen: a.konsekuen.kode,
      penjelasan: a.penjelasan,
      aktif: a.aktif,
    })),
  };
}

/** Salinan basis aturan untuk tabel versi (tanpa id internal). */
export function salinBasis(b: BasisAturan) {
  return {
    fakta: b.fakta.map(({ kode, jenis, deskripsi, urutan, parameter, hasil }) => ({ kode, jenis, deskripsi, urutan, parameter, hasil: hasil ?? null })),
    aturan: b.aturan.map(({ kode, urutan, premis, konsekuen, penjelasan, aktif }) => ({ kode, urutan, premis, konsekuen, penjelasan, aktif })),
  };
}

/**
 * Membuat versi baru basis aturan. Dipanggil setiap kali Kaprodi menyimpan perubahan,
 * dan otomatis saat inferensi pertama kali dijalankan bila belum ada versi.
 */
export async function buatVersi(
  catatan: string,
  dibuatOlehId: string | null,
  tx: KlienDb = prisma,
) {
  const basis = await ambilBasisAturan(tx);
  const terakhir = await tx.versiBasisAturan.findFirst({ orderBy: { nomor: "desc" }, select: { nomor: true } });
  return tx.versiBasisAturan.create({
    data: { nomor: (terakhir?.nomor ?? 0) + 1, isi: salinBasis(basis), catatan, dibuatOlehId },
    select: { id: true, nomor: true },
  });
}

export async function ambilVersiTerbaru() {
  const versi = await prisma.versiBasisAturan.findFirst({ orderBy: { nomor: "desc" }, select: { id: true, nomor: true } });
  return versi ?? buatVersi("Basis aturan bawaan", null);
}

export type KonteksInferensi = KonteksFakta & { basis: BasisAturan; versi: { id: string; nomor: number } };

export async function ambilKonteksInferensi(): Promise<KonteksInferensi> {
  const [konteks, basis, versi] = await Promise.all([ambilKonteksFakta(), ambilBasisAturan(), ambilVersiTerbaru()]);
  return { ...konteks, basis, versi };
}

/**
 * Menjalankan forward chaining untuk satu judul dan menyimpan kesimpulan serta jejak penalarannya.
 * Judul yang analisisnya belum selesai dilewati (hasil inferensi lama, bila ada, dihapus).
 */
export async function jalankanInferensi(pengajuanId: string, konteks?: KonteksInferensi) {
  const k = konteks ?? (await ambilKonteksInferensi());
  const faktaDasar = await kumpulkanFaktaDasar(pengajuanId, k);
  if (!faktaDasar) {
    await prisma.hasilInferensi.deleteMany({ where: { pengajuanId } });
    return null;
  }

  const hasil = jalankanForwardChaining(
    faktaDasar.filter((f) => f.benar).map((f) => f.kode),
    k.basis.aturan,
    k.basis.fakta,
  );
  const deskripsi = new Map(k.basis.fakta.map((f) => [f.kode, f.deskripsi]));
  const faktaAwal: FaktaTersimpan[] = faktaDasar.map((f) => ({ ...f, deskripsi: deskripsi.get(f.kode) ?? f.kode }));
  const data = {
    versiId: k.versi.id,
    kesimpulan: hasil.kesimpulan,
    faktaAwal: faktaAwal as unknown as Prisma.InputJsonValue,
    langkah: hasil.langkah as unknown as Prisma.InputJsonValue,
    dijalankanPada: new Date(),
  };
  await prisma.hasilInferensi.upsert({ where: { pengajuanId }, create: { pengajuanId, ...data }, update: data });
  return hasil;
}

/** Menjalankan ulang inferensi untuk banyak judul dengan satu konteks bersama. Galat per judul tidak menghentikan yang lain. */
export async function jalankanInferensiBanyak(where: Prisma.PengajuanWhereInput) {
  const daftar = await prisma.pengajuan.findMany({
    where: { ...where, statusAnalisis: "SELESAI" },
    select: { id: true },
  });
  if (daftar.length === 0) return { berhasil: 0, gagal: 0 };
  const konteks = await ambilKonteksInferensi();
  let berhasil = 0;
  let gagal = 0;
  for (const { id } of daftar) {
    try {
      await jalankanInferensi(id, konteks);
      berhasil += 1;
    } catch (error) {
      gagal += 1;
      console.error(`Inferensi judul ${id} gagal:`, error);
    }
  }
  return { berhasil, gagal };
}

/** Versi inferensi untuk ditampilkan, termasuk kesimpulan dalam bentuk label. */
export type JejakTersimpan = {
  kesimpulan: HasilPakar;
  label: string;
  faktaAwal: FaktaTersimpan[];
  langkah: LangkahInferensi[];
  versiNomor: number;
  dijalankanPada: Date;
};

export function bacaJejak(h: {
  kesimpulan: HasilPakar;
  faktaAwal: unknown;
  langkah: unknown;
  dijalankanPada: Date;
  versi: { nomor: number };
}): JejakTersimpan {
  return {
    kesimpulan: h.kesimpulan,
    label: LABEL_HASIL[h.kesimpulan],
    faktaAwal: (Array.isArray(h.faktaAwal) ? h.faktaAwal : []) as FaktaTersimpan[],
    langkah: (Array.isArray(h.langkah) ? h.langkah : []) as LangkahInferensi[],
    versiNomor: h.versi.nomor,
    dijalankanPada: h.dijalankanPada,
  };
}
