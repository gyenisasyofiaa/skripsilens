/**
 * Data akademik SEMENTARA (dummy) untuk uji checklist syarat, dibuat dari mahasiswa di repository prodi.
 *
 * Nama dan NO BP asli dari repository; SKS, KP, KRS, dan mata kuliah lulus adalah nilai karangan yang
 * deterministik (sama setiap kali dijalankan untuk NO BP yang sama). Sebagian besar lolos syarat,
 * sebagian kecil sengaja gagal di satu butir supaya tampilan "syarat belum lengkap" ikut teruji.
 * Ganti dengan file asli dari bagian akademik begitu tersedia.
 */
import { KOLOM_AKADEMIK, type BarisAkademik } from "./csv";

export type SyaratSementara = {
  minSksTotal: number;
  minSksPeminatan: number;
  mataKuliahWajib: string[];
};

export type MahasiswaRepository = { nomorBp: string | null; nama: string | null; status?: string | null };

/** Jenis kegagalan yang disimulasikan (null = lolos semua syarat). */
export type Skenario = null | "sks-total" | "sks-peminatan" | "kp" | "krs" | "mata-kuliah";

export const KETERANGAN_SKENARIO: Record<Exclude<Skenario, null>, string> = {
  "sks-total": "SKS total kurang",
  "sks-peminatan": "SKS peminatan kurang",
  kp: "belum lulus KP",
  krs: "belum KRS skripsi",
  "mata-kuliah": "mata kuliah wajib belum lulus",
};

const GAGAL: Exclude<Skenario, null>[] = ["sks-total", "sks-peminatan", "kp", "krs", "mata-kuliah"];

/** Hash FNV-1a 32-bit: angka acak yang tetap untuk teks yang sama. */
function hash(teks: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < teks.length; i++) {
    h ^= teks.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const normalisasiNomorBp = (nilai: string | null | undefined) => (nilai ?? "").replace(/\s+/g, "");
export const nomorBpValid = (nilai: string) => /^\d{5,15}$/.test(nilai);

/** Ambil mahasiswa unik (per NO BP) yang NO BP-nya valid, urut NO BP. */
export function pilihMahasiswa(daftar: MahasiswaRepository[], opsi: { semuaStatus?: boolean } = {}) {
  const hasil = new Map<string, { nomorBp: string; nama: string | null }>();
  for (const m of daftar) {
    if (!opsi.semuaStatus && (m.status ?? "").trim().toLowerCase() !== "dalam proses") continue;
    const nomorBp = normalisasiNomorBp(m.nomorBp);
    if (!nomorBpValid(nomorBp)) continue;
    const nama = m.nama?.trim() || null;
    const lama = hasil.get(nomorBp);
    if (!lama || (!lama.nama && nama)) hasil.set(nomorBp, { nomorBp, nama });
  }
  return [...hasil.values()].sort((a, b) => a.nomorBp.localeCompare(b.nomorBp));
}

/**
 * Tentukan skenario per NO BP. Sekitar `persenGagal`% mahasiswa gagal di tepat satu butir,
 * jenis kegagalannya bergiliran supaya setiap butir syarat punya contoh.
 */
export function tentukanSkenario(nomorBp: string, persenGagal = 20): Skenario {
  const h = hash(nomorBp);
  if (h % 100 >= persenGagal) return null;
  return GAGAL[Math.floor(h / 100) % GAGAL.length];
}

export function buatBarisSementara(
  m: { nomorBp: string; nama: string | null },
  syarat: SyaratSementara,
  persenGagal = 20,
): BarisAkademik & { skenario: Skenario } {
  const h = hash(`akademik:${m.nomorBp}`);
  let skenario = tentukanSkenario(m.nomorBp, persenGagal);
  // Tanpa mata kuliah wajib, butir itu tidak bisa gagal: ganti dengan belum lulus KP.
  if (skenario === "mata-kuliah" && syarat.mataKuliahWajib.length === 0) skenario = "kp";
  const lolosTotal = syarat.minSksTotal + (h % 15); // min .. min+14
  const lolosPeminatan = syarat.minSksPeminatan + ((h >>> 8) % 10); // min .. min+9
  const mataKuliah = [...syarat.mataKuliahWajib];

  return {
    nomorBp: m.nomorBp,
    nama: m.nama,
    sksTotal: skenario === "sks-total" ? Math.max(0, syarat.minSksTotal - 2 - ((h >>> 4) % 10)) : lolosTotal,
    sksPeminatan:
      skenario === "sks-peminatan" ? Math.max(0, syarat.minSksPeminatan - 3 - ((h >>> 12) % 6)) : lolosPeminatan,
    lulusKp: skenario !== "kp",
    krsSkripsi: skenario !== "krs",
    mataKuliahLulus: skenario === "mata-kuliah" ? mataKuliah.slice(0, -1) : mataKuliah,
    skenario,
  };
}

/** Buang penanda skenario supaya baris siap disimpan / dibandingkan dengan hasil impor. */
export const tanpaSkenario = ({ skenario, ...b }: BarisAkademik & { skenario: Skenario }): BarisAkademik => (
  void skenario, b
);

const selCsv = (nilai: string) => (/[",\r\n]/.test(nilai) ? `"${nilai.replace(/"/g, '""')}"` : nilai);

/** CSV berformat impor Data Akademik (sama dengan public/templat/data-akademik.csv). */
export function keCsvAkademik(baris: BarisAkademik[]) {
  const isi = baris.map((b) =>
    [
      b.nomorBp,
      b.nama ?? "",
      String(b.sksTotal),
      String(b.sksPeminatan),
      b.lulusKp ? "ya" : "tidak",
      b.krsSkripsi ? "ya" : "tidak",
      b.mataKuliahLulus.join("|"),
    ]
      .map(selCsv)
      .join(","),
  );
  return [KOLOM_AKADEMIK.join(","), ...isi].join("\n") + "\n";
}
