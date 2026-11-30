import "server-only";
import writeXlsxFile from "write-excel-file/node";

export type KolomEkspor<T> = { judul: string; nilai: (baris: T, indeks: number) => string | number | null; lebar?: number };

/** Kolom nomor urut (1, 2, 3, ...) untuk diletakkan paling kiri di file ekspor. */
export function kolomNomor<T>(judul = "No"): KolomEkspor<T> {
  return { judul, nilai: (_, i) => i + 1, lebar: 6 };
}

/**
 * Cegah "CSV/Formula injection": teks yang diawali = + - @ akan dijalankan Excel sebagai rumus,
 * jadi diberi awalan tanda kutip satu agar dibaca sebagai teks biasa.
 */
function amankanSel(nilai: string) {
  return /^[=+\-@\t\r]/.test(nilai) ? `'${nilai}` : nilai;
}

function keCsv<T>(kolom: KolomEkspor<T>[], baris: T[]) {
  const sel = (v: string | number | null) => {
    const s = v === null ? "" : typeof v === "number" ? String(v) : amankanSel(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const isi = [kolom.map((k) => sel(k.judul)), ...baris.map((b, i) => kolom.map((k) => sel(k.nilai(b, i))))];
  // BOM UTF-8 agar Excel membaca huruf seperti "–" dengan benar.
  return `﻿${isi.map((r) => r.join(",")).join("\r\n")}\r\n`;
}

async function keXlsx<T>(kolom: KolomEkspor<T>[], baris: T[], namaSheet: string) {
  const data = [
    kolom.map((k) => ({ value: k.judul, fontWeight: "bold" as const, backgroundColor: "#E5E7EB" })),
    ...baris.map((b, i) =>
      kolom.map((k) => {
        const v = k.nilai(b, i);
        return v === null ? null : typeof v === "number" ? { value: v, type: Number } : { value: amankanSel(v), type: String };
      }),
    ),
  ];
  return writeXlsxFile(data, { columns: kolom.map((k) => ({ width: k.lebar ?? 18 })), sheet: namaSheet, stickyRowsCount: 1 }).toBuffer();
}

export async function responsEkspor<T>({
  kolom,
  baris,
  format,
  namaFile,
  namaSheet,
}: {
  kolom: KolomEkspor<T>[];
  baris: T[];
  format: "csv" | "xlsx";
  namaFile: string;
  namaSheet: string;
}) {
  const tanggal = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(new Date());
  const nama = `${namaFile}-${tanggal}.${format}`;
  const isi =
    format === "csv"
      ? keCsv(kolom, baris)
      : new Uint8Array(await keXlsx(kolom, baris, namaSheet));

  return new Response(isi, {
    headers: {
      "Content-Type":
        format === "csv" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nama}"`,
      "Cache-Control": "no-store",
    },
  });
}
