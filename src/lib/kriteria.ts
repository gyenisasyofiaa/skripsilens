import type { KodeBagian } from "@/generated/prisma/enums";

export const LABEL_BAGIAN: Record<KodeBagian, string> = {
  LATAR_BELAKANG: "Latar Belakang",
  RUMUSAN_MASALAH: "Rumusan Masalah",
  TUJUAN: "Tujuan Penelitian",
  BATASAN: "Batasan Masalah",
  MANFAAT: "Manfaat Penelitian",
};

export type KodeKriteria =
  | "JUDUL_LATAR_BELAKANG"
  | "JUDUL_RUMUSAN_MASALAH"
  | "RUMUSAN_TUJUAN"
  | "OBJEK_LOKASI"
  | "KESESUAIAN_METODE";

export type Kriteria = {
  kode: KodeKriteria;
  nama: string;
  bobot: number;
  butuh: KodeBagian[];
  rubrik: string;
};

export const KRITERIA: Kriteria[] = [
  {
    kode: "JUDUL_LATAR_BELAKANG",
    nama: "Judul – latar belakang",
    bobot: 25,
    butuh: ["LATAR_BELAKANG"],
    rubrik:
      "Masalah, fenomena, dan variabel yang diuraikan di Latar Belakang sama dengan yang dijanjikan judul. Latar Belakang mengarah ke penelitian yang disebut di judul, bukan ke topik lain.",
  },
  {
    kode: "JUDUL_RUMUSAN_MASALAH",
    nama: "Judul – rumusan masalah",
    bobot: 25,
    butuh: ["RUMUSAN_MASALAH"],
    rubrik:
      "Pertanyaan di Rumusan Masalah menanyakan hal yang tersirat di judul: variabel, objek, dan metode yang sama. Tidak ada rumusan yang keluar dari cakupan judul, dan inti judul tidak terlewat.",
  },
  {
    kode: "RUMUSAN_TUJUAN",
    nama: "Rumusan – tujuan",
    bobot: 20,
    butuh: ["RUMUSAN_MASALAH", "TUJUAN"],
    rubrik:
      "Setiap butir Rumusan Masalah punya Tujuan yang menjawabnya, dan setiap Tujuan berasal dari Rumusan Masalah. Jumlah, urutan, dan isi keduanya saling cocok.",
  },
  {
    kode: "OBJEK_LOKASI",
    nama: "Objek & lokasi penelitian",
    bobot: 15,
    butuh: ["LATAR_BELAKANG"],
    rubrik:
      "Objek atau subjek penelitian dan lokasi/instansi yang disebut di judul muncul secara konsisten di Latar Belakang, dengan nama yang sama. Jika judul tidak menyebut lokasi, nilai konsistensi objeknya saja.",
  },
  {
    kode: "KESESUAIAN_METODE",
    nama: "Kesesuaian metode",
    bobot: 15,
    butuh: ["LATAR_BELAKANG"],
    rubrik:
      "Metode, pendekatan, algoritma, atau model yang disebut di judul juga disebut di Latar Belakang beserta alasan pemilihannya, dan cocok untuk masalah yang diuraikan. Metode di Latar Belakang tidak bertentangan dengan judul.",
  },
];

export function labelKebutuhan(kriteria: Kriteria) {
  return kriteria.butuh.map((kode) => LABEL_BAGIAN[kode]).join(" dan ");
}
