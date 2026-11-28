import type { KodeBagian } from "@/generated/prisma/enums";

/** Susunan Bab 1 resmi Prodi Teknik Informatika FILKOM UPI YPTK. */
export const LABEL_BAGIAN: Record<KodeBagian, string> = {
  LATAR_BELAKANG: "1.1 Latar Belakang Masalah",
  RUMUSAN_MASALAH: "1.2 Perumusan Masalah",
  HIPOTESIS: "1.3 Hipotesis",
  BATASAN: "1.4 Batasan Masalah",
  TUJUAN: "1.5 Tujuan Penelitian",
  MANFAAT: "1.6 Manfaat Penelitian",
};

export const URUTAN_BAGIAN: KodeBagian[] = [
  "LATAR_BELAKANG",
  "RUMUSAN_MASALAH",
  "HIPOTESIS",
  "BATASAN",
  "TUJUAN",
  "MANFAAT",
];

export type KodeKriteria =
  | "JUDUL_LATAR_BELAKANG"
  | "JUDUL_RUMUSAN_MASALAH"
  | "RUMUSAN_TUJUAN"
  | "OBJEK_LOKASI"
  | "KESESUAIAN_METODE"
  | "JUDUL_HIPOTESIS"
  | "JUDUL_BATASAN"
  | "TUJUAN_MANFAAT";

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
    bobot: 20,
    butuh: ["LATAR_BELAKANG"],
    rubrik:
      "Masalah, fenomena, dan variabel yang diuraikan di Latar Belakang sama dengan yang dijanjikan judul. Latar Belakang mengarah ke penelitian yang disebut di judul, bukan ke topik lain.",
  },
  {
    kode: "JUDUL_RUMUSAN_MASALAH",
    nama: "Judul – rumusan masalah",
    bobot: 20,
    butuh: ["RUMUSAN_MASALAH"],
    rubrik:
      "Pertanyaan di Rumusan Masalah menanyakan hal yang tersirat di judul: variabel, objek, dan metode yang sama. Tidak ada rumusan yang keluar dari cakupan judul, dan inti judul tidak terlewat.",
  },
  {
    kode: "RUMUSAN_TUJUAN",
    nama: "Rumusan – tujuan",
    bobot: 15,
    butuh: ["RUMUSAN_MASALAH", "TUJUAN"],
    rubrik:
      "Setiap butir Rumusan Masalah punya Tujuan yang menjawabnya, dan setiap Tujuan berasal dari Rumusan Masalah. Jumlah, urutan, dan isi keduanya saling cocok.",
  },
  {
    kode: "OBJEK_LOKASI",
    nama: "Objek & lokasi penelitian",
    bobot: 10,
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
  {
    kode: "JUDUL_HIPOTESIS",
    nama: "Judul – hipotesis",
    bobot: 5,
    butuh: ["HIPOTESIS"],
    rubrik:
      "Hipotesis menyatakan dugaan tentang hasil metode/algoritma pada objek dan data yang disebut di judul, dan dapat diuji melalui penelitian tersebut.",
  },
  {
    kode: "JUDUL_BATASAN",
    nama: "Judul – batasan masalah",
    bobot: 5,
    butuh: ["BATASAN"],
    rubrik:
      "Batasan Masalah mempersempit penelitian pada metode, objek/studi kasus, dan sumber data yang sama dengan judul. Batasan tidak menambah metode atau objek lain di luar judul.",
  },
  {
    kode: "TUJUAN_MANFAAT",
    nama: "Tujuan – manfaat",
    bobot: 10,
    butuh: ["TUJUAN", "MANFAAT"],
    rubrik:
      "Manfaat Penelitian merupakan dampak dari tercapainya Tujuan dan relevan dengan objek/studi kasus di judul, bukan manfaat umum yang bisa berlaku untuk judul apa pun.",
  },
];

export function labelKebutuhan(kriteria: Kriteria) {
  return kriteria.butuh.map((kode) => LABEL_BAGIAN[kode]).join(" dan ");
}
