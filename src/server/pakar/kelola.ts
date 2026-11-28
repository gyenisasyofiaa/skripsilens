import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { ATURAN_BAWAAN, FAKTA_BAWAAN } from "@/lib/pakar/bawaan";
import { validasiParameter, type ParameterAktif } from "@/lib/pakar/fakta";
import { POLA_KODE_ANTARA, validasiAturan } from "@/lib/pakar/validasi";
import { prisma } from "@/server/db/client";
import { ambilBasisAturan, buatVersi } from "./index";

/**
 * Operasi pengelolaan basis aturan (dipakai server action menu Basis Aturan).
 * Setiap perubahan disimpan dalam satu transaksi bersama versi barunya. Pemeriksaan hak akses,
 * refresh halaman, dan inferensi ulang dilakukan oleh pemanggil.
 */
export type HasilKelola = { ok: true; pesan: string } | { ok: false; pesan: string; galat?: Record<string, string> };

async function simpanDenganVersi(catatan: string, penggunaId: string | null, ubah: (tx: Prisma.TransactionClient) => Promise<void>) {
  await prisma.$transaction(async (tx) => {
    await ubah(tx);
    await buatVersi(catatan, penggunaId, tx);
  });
}

export type IsianAturan = {
  id?: string;
  kode: string;
  urutan: number;
  premis: string[];
  konsekuen: string;
  penjelasan: string;
  aktif: boolean;
};

export async function simpanAturanBasis(isian: IsianAturan, penggunaId: string | null): Promise<HasilKelola> {
  const a = { ...isian, kode: isian.kode.trim().toUpperCase(), penjelasan: isian.penjelasan.trim() };
  const basis = await ambilBasisAturan();
  if (a.id && !basis.aturan.some((x) => x.id === a.id)) return { ok: false, pesan: "Aturan tidak ditemukan." };
  const galat = validasiAturan(a, basis.aturan, basis.fakta);
  if (Object.keys(galat).length) return { ok: false, pesan: "Periksa kembali isian aturan.", galat };

  const idFakta = new Map(basis.fakta.map((f) => [f.kode, f.id]));
  const premis = [...new Set(a.premis)].map((kode) => ({ faktaId: idFakta.get(kode)! }));
  const isi = { kode: a.kode, urutan: a.urutan, konsekuenId: idFakta.get(a.konsekuen)!, penjelasan: a.penjelasan, aktif: a.aktif };

  try {
    await simpanDenganVersi(a.id ? `Ubah aturan ${a.kode}` : `Tambah aturan ${a.kode}`, penggunaId, async (tx) => {
      if (a.id) {
        await tx.premisAturan.deleteMany({ where: { aturanId: a.id } });
        await tx.aturan.update({ where: { id: a.id }, data: { ...isi, premis: { create: premis } } });
      } else {
        await tx.aturan.create({ data: { ...isi, premis: { create: premis } } });
      }
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2002" || e.code === "P2025")) {
      return { ok: false, pesan: "Aturan berubah di tempat lain. Muat ulang halaman lalu coba lagi." };
    }
    throw e;
  }
  return { ok: true, pesan: a.id ? `Aturan ${a.kode} diperbarui.` : `Aturan ${a.kode} ditambahkan.` };
}

export async function ubahStatusAturanBasis(id: string, aktif: boolean, penggunaId: string | null): Promise<HasilKelola> {
  const aturan = await prisma.aturan.findUnique({ where: { id }, select: { kode: true } });
  if (!aturan) return { ok: false, pesan: "Aturan tidak ditemukan." };
  await simpanDenganVersi(`${aktif ? "Aktifkan" : "Nonaktifkan"} aturan ${aturan.kode}`, penggunaId, async (tx) => {
    await tx.aturan.update({ where: { id }, data: { aktif } });
  });
  return { ok: true, pesan: `Aturan ${aturan.kode} ${aktif ? "diaktifkan" : "dinonaktifkan"}.` };
}

export async function hapusAturanBasis(id: string, penggunaId: string | null): Promise<HasilKelola> {
  const aturan = await prisma.aturan.findUnique({ where: { id }, select: { id: true, kode: true } });
  if (!aturan) return { ok: false, pesan: "Aturan tidak ditemukan." };
  await simpanDenganVersi(`Hapus aturan ${aturan.kode}`, penggunaId, async (tx) => {
    await tx.aturan.delete({ where: { id: aturan.id } });
  });
  return { ok: true, pesan: `Aturan ${aturan.kode} dihapus.` };
}

export async function simpanParameterBasis(p: ParameterAktif, penggunaId: string | null): Promise<HasilKelola> {
  const galat = validasiParameter(p);
  if (galat) return { ok: false, pesan: galat };
  const parameter: Record<string, Record<string, number>> = {
    F1: { ambangPersen: p.ambangIdentikPersen },
    F2: { ambangPersen: p.ambangSangatMiripPersen, ambangMetodeSamaPersen: p.ambangMetodeSamaPersen },
    F4: { minSkor: p.minSkorSinkron },
    F8: { batasSkor: p.batasSkorTidakSinkron },
  };
  await simpanDenganVersi("Ubah ambang fakta dasar", penggunaId, async (tx) => {
    for (const [kode, isi] of Object.entries(parameter)) await tx.fakta.update({ where: { kode }, data: { parameter: isi } });
  });
  return { ok: true, pesan: "Ambang fakta disimpan. Rekomendasi semua judul aktif sedang dihitung ulang." };
}

export async function simpanFaktaAntaraBasis(
  isian: { id?: string; kode: string; deskripsi: string },
  penggunaId: string | null,
): Promise<HasilKelola> {
  const kode = isian.kode.trim().toUpperCase();
  const deskripsi = isian.deskripsi.trim();
  const galat: Record<string, string> = {};
  if (!POLA_KODE_ANTARA.test(kode)) galat.kode = "Kode fakta antara berformat H diikuti angka, misal H9.";
  if (deskripsi.length < 3 || deskripsi.length > 200) galat.deskripsi = "Deskripsi 3–200 karakter.";
  const lain = galat.kode ? null : await prisma.fakta.findUnique({ where: { kode }, select: { id: true } });
  if (lain && lain.id !== isian.id) galat.kode = `Kode ${kode} sudah dipakai.`;
  if (Object.keys(galat).length) return { ok: false, pesan: "Periksa kembali isian fakta.", galat };

  if (isian.id) {
    const lama = await prisma.fakta.findUnique({ where: { id: isian.id }, select: { jenis: true } });
    if (lama?.jenis !== "ANTARA") return { ok: false, pesan: "Hanya fakta antara yang dapat diubah di sini." };
  }
  const urutan = isian.id
    ? undefined
    : ((await prisma.fakta.aggregate({ where: { jenis: "ANTARA" }, _max: { urutan: true } }))._max.urutan ?? 20) + 1;

  await simpanDenganVersi(isian.id ? `Ubah fakta ${kode}` : `Tambah fakta ${kode}`, penggunaId, async (tx) => {
    if (isian.id) await tx.fakta.update({ where: { id: isian.id }, data: { kode, deskripsi } });
    else await tx.fakta.create({ data: { kode, deskripsi, jenis: "ANTARA", urutan: urutan! } });
  });
  return { ok: true, pesan: isian.id ? `Fakta ${kode} diperbarui.` : `Fakta ${kode} ditambahkan.` };
}

export async function hapusFaktaAntaraBasis(id: string, penggunaId: string | null): Promise<HasilKelola> {
  const fakta = await prisma.fakta.findUnique({
    where: { id },
    select: { id: true, kode: true, jenis: true, _count: { select: { premisDi: true, konsekuenDi: true } } },
  });
  if (!fakta || fakta.jenis !== "ANTARA") return { ok: false, pesan: "Hanya fakta antara yang dapat dihapus." };
  if (fakta._count.premisDi + fakta._count.konsekuenDi > 0) {
    return { ok: false, pesan: `${fakta.kode} masih dipakai aturan. Hapus atau ubah aturannya dulu.` };
  }
  await simpanDenganVersi(`Hapus fakta ${fakta.kode}`, penggunaId, async (tx) => {
    await tx.fakta.delete({ where: { id: fakta.id } });
  });
  return { ok: true, pesan: `Fakta ${fakta.kode} dihapus.` };
}

export async function kembalikanBasisBawaan(penggunaId: string | null): Promise<HasilKelola> {
  await simpanDenganVersi("Kembalikan ke basis aturan bawaan", penggunaId, async (tx) => {
    await tx.premisAturan.deleteMany();
    await tx.aturan.deleteMany();
    await tx.fakta.deleteMany({ where: { kode: { notIn: FAKTA_BAWAAN.map((f) => f.kode) } } });
    for (const f of FAKTA_BAWAAN) {
      const isi = { jenis: f.jenis, deskripsi: f.deskripsi, urutan: f.urutan, parameter: f.parameter ?? {}, hasil: f.hasil ?? null };
      await tx.fakta.upsert({ where: { kode: f.kode }, create: { kode: f.kode, ...isi }, update: isi });
    }
    const idFakta = new Map((await tx.fakta.findMany({ select: { id: true, kode: true } })).map((f) => [f.kode, f.id]));
    for (const a of ATURAN_BAWAAN) {
      await tx.aturan.create({
        data: {
          kode: a.kode,
          urutan: a.urutan,
          penjelasan: a.penjelasan,
          konsekuenId: idFakta.get(a.konsekuen)!,
          premis: { create: a.premis.map((p) => ({ faktaId: idFakta.get(p)! })) },
        },
      });
    }
  });
  return { ok: true, pesan: "Basis aturan dikembalikan ke bawaan." };
}
