import type { BarisRepository } from "@/lib/repository-prodi";
import { normalisasiJudul, tentukanPeminatan, type PeminatanAcuan } from "@/lib/rubrik-prodi";

export type JudulLama = {
  id: string;
  judul: string;
  peminatan: string | null;
  status: string | null;
  nama: string | null;
  nomorBp: string | null;
  tahun: number | null;
};

type Kolom = "judul" | "peminatan" | "status" | "nama" | "nomorBp" | "tahun";
const KOLOM: Exclude<Kolom, "judul">[] = ["peminatan", "status", "nama", "nomorBp", "tahun"];
const LABEL_KOLOM: Record<Kolom, string> = {
  judul: "judul",
  peminatan: "peminatan",
  status: "status",
  nama: "nama",
  nomorBp: "NO BP",
  tahun: "tahun",
};

export type PerubahanJudul = { id: string; judul: string; data: Partial<Pick<JudulLama, Kolom>>; ringkas: string[] };

export type RencanaSinkron = {
  /** Jumlah judul unik di sumber. */
  total: number;
  baru: (BarisRepository & { peminatan: string | null })[];
  ubah: PerubahanJudul[];
  tetap: number;
  /** Judul tanpa label peminatan di repository yang peminatannya ditentukan dari kata kunci. */
  dariKataKunci: number;
  perPeminatan: Record<string, number>;
  perStatus: Record<string, number>;
};

/** Tanda judul yang tersimpan rusak: huruf tak terbaca (U+FFFD) atau entitas HTML yang belum diurai (&amp;). */
const POLA_RUSAK = /\uFFFD|&amp;|&#\d+;/i;

/**
 * Kunci cadangan hanya dari huruf a–z dan angka: judul yang hurufnya sempat rusak saat dibaca
 * ("NA�VE") tetap dikenali sama dengan judul yang benar ("NAÏVE"), supaya tidak tersimpan dobel.
 */
function kunciKasar(judul: string) {
  return judul.replace(/&amp;/gi, "&").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Bandingkan baris dari repository dengan judul terdahulu di database. Tidak ada yang dihapus:
 * judul baru ditambahkan, judul yang sudah ada (judul sama, abaikan huruf besar/kecil dan tanda baca)
 * diperbarui hanya untuk kolom yang terisi di sumber dan nilainya berbeda.
 * - Label peminatan disamakan dengan nama peminatan aktif bila cocok (abaikan huruf besar/kecil).
 * - Judul tanpa label peminatan (umumnya skripsi lama) diberi peminatan dari kata kunci, bila ada yang cocok.
 * - Judul lama yang tersimpan rusak (� atau &amp;) diganti dengan judul yang benar dari sumber.
 */
export function susunRencanaSinkron(masuk: BarisRepository[], lama: JudulLama[], peminatan: PeminatanAcuan[]): RencanaSinkron {
  const peta = new Map(lama.map((j) => [normalisasiJudul(j.judul.replace(/&amp;/gi, "&")), j]));
  const petaKasar = new Map(lama.map((j) => [kunciKasar(j.judul), j]));
  const namaAktif = new Map(peminatan.map((p) => [p.nama.toLowerCase(), p.nama]));
  const dilihat = new Set<string>();
  const rencana: RencanaSinkron = { total: 0, baru: [], ubah: [], tetap: 0, dariKataKunci: 0, perPeminatan: {}, perStatus: {} };

  for (const b of masuk) {
    const kunci = normalisasiJudul(b.judul);
    if (!kunci || dilihat.has(kunci)) continue;
    dilihat.add(kunci);
    rencana.total += 1;

    let label = b.peminatan ? (namaAktif.get(b.peminatan.toLowerCase()) ?? b.peminatan) : null;
    if (!label) {
      label = tentukanPeminatan(b.judul, null, peminatan).terpilih;
      if (label) rencana.dariKataKunci += 1;
    }
    const isi = { ...b, peminatan: label };
    const p = isi.peminatan ?? "Tanpa peminatan";
    const s = isi.status ?? "Tanpa status";
    rencana.perPeminatan[p] = (rencana.perPeminatan[p] ?? 0) + 1;
    rencana.perStatus[s] = (rencana.perStatus[s] ?? 0) + 1;

    const ada = peta.get(kunci) ?? petaKasar.get(kunciKasar(b.judul));
    if (!ada) {
      rencana.baru.push(isi);
      continue;
    }
    const data: PerubahanJudul["data"] = {};
    const ringkas: string[] = [];
    if (POLA_RUSAK.test(ada.judul) && !POLA_RUSAK.test(isi.judul) && ada.judul !== isi.judul) {
      data.judul = isi.judul;
      ringkas.push(`${LABEL_KOLOM.judul}: huruf rusak diperbaiki`);
    }
    for (const k of KOLOM) {
      const nilai = isi[k];
      // Peminatan hasil kata kunci tidak menimpa peminatan yang sudah diisi (misal diatur manual Kaprodi).
      if (k === "peminatan" && !b.peminatan && ada.peminatan) continue;
      if (nilai !== null && nilai !== ada[k]) {
        (data as Record<string, unknown>)[k] = nilai;
        ringkas.push(`${LABEL_KOLOM[k]}: ${ada[k] ?? "-"} → ${nilai}`);
      }
    }
    if (ringkas.length) rencana.ubah.push({ id: ada.id, judul: ada.judul, data, ringkas });
    else rencana.tetap += 1;
  }
  return rencana;
}
