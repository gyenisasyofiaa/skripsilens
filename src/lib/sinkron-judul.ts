import type { BarisRepository } from "@/lib/repository-prodi";
import { normalisasiJudul } from "@/lib/rubrik-prodi";

export type JudulLama = {
  id: string;
  judul: string;
  peminatan: string | null;
  status: string | null;
  nama: string | null;
  nomorBp: string | null;
  tahun: number | null;
};

type Kolom = "peminatan" | "status" | "nama" | "nomorBp" | "tahun";
const KOLOM: Kolom[] = ["peminatan", "status", "nama", "nomorBp", "tahun"];
const LABEL_KOLOM: Record<Kolom, string> = { peminatan: "peminatan", status: "status", nama: "nama", nomorBp: "NO BP", tahun: "tahun" };

export type PerubahanJudul = { id: string; judul: string; data: Partial<Pick<JudulLama, Kolom>>; ringkas: string[] };

export type RencanaSinkron = {
  /** Jumlah judul unik di sumber. */
  total: number;
  baru: (BarisRepository & { peminatan: string | null })[];
  ubah: PerubahanJudul[];
  tetap: number;
  perPeminatan: Record<string, number>;
  perStatus: Record<string, number>;
};

/**
 * Bandingkan baris dari repository dengan judul terdahulu di database. Tidak ada yang dihapus:
 * judul baru ditambahkan, judul yang sudah ada (judul sama, abaikan huruf besar/kecil dan tanda baca)
 * diperbarui hanya untuk kolom yang terisi di sumber dan nilainya berbeda.
 * Label peminatan disamakan dengan nama peminatan aktif bila cocok (abaikan huruf besar/kecil).
 */
export function susunRencanaSinkron(masuk: BarisRepository[], lama: JudulLama[], namaPeminatan: string[]): RencanaSinkron {
  const peta = new Map(lama.map((j) => [normalisasiJudul(j.judul), j]));
  const namaAktif = new Map(namaPeminatan.map((n) => [n.toLowerCase(), n]));
  const dilihat = new Set<string>();
  const rencana: RencanaSinkron = { total: 0, baru: [], ubah: [], tetap: 0, perPeminatan: {}, perStatus: {} };

  for (const b of masuk) {
    const kunci = normalisasiJudul(b.judul);
    if (!kunci || dilihat.has(kunci)) continue;
    dilihat.add(kunci);
    rencana.total += 1;

    const isi = { ...b, peminatan: b.peminatan ? (namaAktif.get(b.peminatan.toLowerCase()) ?? b.peminatan) : null };
    const p = isi.peminatan ?? "Tanpa peminatan";
    const s = isi.status ?? "Tanpa status";
    rencana.perPeminatan[p] = (rencana.perPeminatan[p] ?? 0) + 1;
    rencana.perStatus[s] = (rencana.perStatus[s] ?? 0) + 1;

    const ada = peta.get(kunci);
    if (!ada) {
      rencana.baru.push(isi);
      continue;
    }
    const data: PerubahanJudul["data"] = {};
    const ringkas: string[] = [];
    for (const k of KOLOM) {
      const nilai = isi[k];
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
