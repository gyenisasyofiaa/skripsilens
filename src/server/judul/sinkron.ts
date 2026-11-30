import "server-only";
import { bacaJsonDataTables, bacaTabelHtml, cariAjaxDataTables, dekodeHalaman, type BarisRepository } from "@/lib/repository-prodi";
import { susunRencanaSinkron, type RencanaSinkron } from "@/lib/sinkron-judul";
import { prisma } from "@/server/db/client";
import { ambilPeminatanAktif } from "@/server/syarat";

/** Alamat repository skripsi prodi. Bisa diganti lewat env REPOSITORY_PRODI_URL. */
export const URL_REPOSITORY = process.env.REPOSITORY_PRODI_URL || "https://www.repository.if-upiyptk.info/";

const BATAS_WAKTU = 60_000;

export class SinkronGagalError extends Error {}

async function ambilTeks(url: string, init?: RequestInit) {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(BATAS_WAKTU),
      headers: { "User-Agent": "SkripsiLens/1.0 (sinkron judul terdahulu)", ...init?.headers },
    });
  } catch {
    throw new SinkronGagalError(`Repository tidak bisa dihubungi (${url}). Periksa koneksi internet server.`);
  }
  if (!res.ok) throw new SinkronGagalError(`Repository membalas status ${res.status}.`);
  return dekodeHalaman(new Uint8Array(await res.arrayBuffer()));
}

/** Ambil semua baris judul dari repository prodi (HTML, atau ajax DataTables bila tabelnya diisi lewat ajax). */
export async function ambilDariRepository(url = URL_REPOSITORY): Promise<BarisRepository[]> {
  const html = await ambilTeks(url);
  const { baris, header } = bacaTabelHtml(html);
  const ajax = cariAjaxDataTables(html);

  // Tabel server-side: HTML hanya berisi kepala tabel (atau satu halaman); data lengkap dari ajax.
  if (ajax && header.length > 0) {
    const alamat = new URL(ajax, url);
    alamat.searchParams.set("draw", "1");
    alamat.searchParams.set("start", "0");
    alamat.searchParams.set("length", "-1");
    try {
      const dariAjax = bacaJsonDataTables(JSON.parse(await ambilTeks(alamat.toString())), header);
      if (dariAjax.length > baris.length) return dariAjax;
    } catch (error) {
      if (baris.length === 0) throw error instanceof SinkronGagalError ? error : new SinkronGagalError("Data ajax repository tidak bisa dibaca.");
    }
  }

  if (baris.length === 0) {
    throw new SinkronGagalError("Tabel judul tidak ditemukan di halaman repository. Mungkin tampilan situsnya berubah.");
  }
  return baris;
}

export async function rencanakanSinkron(url = URL_REPOSITORY): Promise<RencanaSinkron> {
  const [masuk, lama, peminatan] = await Promise.all([
    ambilDariRepository(url),
    prisma.judulTerdahulu.findMany({
      select: { id: true, judul: true, peminatan: true, status: true, nama: true, nomorBp: true, tahun: true },
    }),
    ambilPeminatanAktif(),
  ]);
  return susunRencanaSinkron(masuk, lama, peminatan);
}

/** Simpan rencana: tambah judul baru, perbarui yang berubah. Tidak menghapus apa pun. */
export async function terapkanSinkron(rencana: RencanaSinkron) {
  await prisma.$transaction(
    async (tx) => {
      if (rencana.baru.length) await tx.judulTerdahulu.createMany({ data: rencana.baru });
      for (const u of rencana.ubah) await tx.judulTerdahulu.update({ where: { id: u.id }, data: u.data });
    },
    { timeout: 60_000 },
  );
  return { ditambah: rencana.baru.length, diperbarui: rencana.ubah.length };
}
