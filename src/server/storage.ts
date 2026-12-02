import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { LABEL_MAKS_PDF, MAKS_UKURAN_PDF } from "@/lib/batas-unggah";

const FOLDER_UNGGAHAN = "storage/uploads";
const TANDA_PDF = "%PDF-";

/**
 * PDF asli hanya disimpan sebagai arsip; aplikasi memakai teks hasil ekstraksi yang ada di database.
 * Di Vercel disk hanya-baca, jadi PDF tidak disimpan (tanpa fitur yang hilang).
 */
const SIMPAN_PDF = !process.env.VERCEL;

export class BerkasTidakValidError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BerkasTidakValidError";
  }
}

export function pathAbsolut(pathRelatif: string) {
  return path.join(/*turbopackIgnore: true*/ process.cwd(), pathRelatif);
}

/** Periksa ukuran dan tanda PDF, lalu kembalikan isinya tanpa menyimpan ke disk. */
export async function bacaPdf(file: File) {
  if (file.size === 0) {
    throw new BerkasTidakValidError("File kosong.");
  }
  if (file.size > MAKS_UKURAN_PDF) {
    throw new BerkasTidakValidError(`Ukuran file maksimal ${LABEL_MAKS_PDF}.`);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const awalFile = buffer.subarray(0, TANDA_PDF.length).toString("latin1");

  if (awalFile !== TANDA_PDF) {
    throw new BerkasTidakValidError("File bukan PDF yang valid.");
  }

  return buffer;
}

export async function simpanPdf(file: File) {
  const buffer = await bacaPdf(file);
  if (!SIMPAN_PDF) return { pathFile: `tidak-disimpan/${randomUUID()}.pdf`, buffer };

  await mkdir(pathAbsolut(FOLDER_UNGGAHAN), { recursive: true });
  const pathFile = `${FOLDER_UNGGAHAN}/${randomUUID()}.pdf`;
  await writeFile(pathAbsolut(pathFile), buffer);

  return { pathFile, buffer };
}

export async function hapusFile(pathFile: string) {
  if (!pathFile.startsWith(`${FOLDER_UNGGAHAN}/`)) return;
  await unlink(pathAbsolut(pathFile)).catch(() => {});
}