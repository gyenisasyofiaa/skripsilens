/**
 * Mesin inferensi forward chaining (penalaran maju, data-driven).
 *
 * memori_kerja ← fakta dasar yang bernilai benar
 * ulangi (satu putaran = satu iterasi):
 *   untuk setiap aturan aktif yang belum pernah aktif, urut menurut nomor:
 *     jika semua premisnya ada di memori_kerja (keadaan di awal iterasi) → aturan aktif
 *   tambahkan konsekuen aturan yang aktif ke memori_kerja
 * berhenti bila tidak ada aturan baru yang aktif (titik tetap)
 * kesimpulan ← tujuan dengan prioritas tertinggi: DITOLAK > PERLU REVISI > DITERIMA
 * bila tidak ada tujuan yang tercapai → aturan R0 (PERLU REVISI)
 *
 * Fungsi ini murni (tanpa database), dipakai di server dan di simulasi menu Basis Aturan.
 */
import { KESIMPULAN_BAWAAN, PENJELASAN_R0, PRIORITAS_HASIL, type HasilPakar, type JenisFakta } from "./bawaan";

export type FaktaMesin = { kode: string; jenis: JenisFakta; hasil?: HasilPakar | null };

export type AturanMesin = {
  kode: string;
  urutan: number;
  premis: string[];
  konsekuen: string;
  penjelasan: string;
  aktif: boolean;
};

export type LangkahInferensi = {
  iterasi: number;
  aturan: string;
  premis: string[];
  konsekuen: string;
  /** false bila konsekuen sudah ada di memori kerja (aturan tetap dicatat sebagai alasan). */
  baru: boolean;
};

export type AlasanInferensi = { aturan: string; hasil: HasilPakar; penjelasan: string };

export type HasilInferensiMesin = {
  kesimpulan: HasilPakar;
  /** Kode tujuan yang menjadi kesimpulan, misal "G1"; null bila memakai R0. */
  tujuan: string | null;
  faktaAwal: string[];
  memoriKerja: string[];
  langkah: LangkahInferensi[];
  /** Semua aturan yang menghasilkan tujuan, urut dari yang paling berat. */
  alasan: AlasanInferensi[];
  jumlahIterasi: number;
  /** true bila tidak ada aturan yang menghasilkan tujuan, sehingga kesimpulan diambil dari R0. */
  memakaiR0: boolean;
};

/** Batas aman jumlah iterasi. Setiap aturan hanya aktif sekali, jadi iterasi ≤ jumlah aturan + 1. */
const MAKS_ITERASI = 1000;

export function jalankanForwardChaining(
  faktaBenar: string[],
  aturan: AturanMesin[],
  fakta: FaktaMesin[],
): HasilInferensiMesin {
  const hasilTujuan = new Map(
    fakta.filter((f) => f.jenis === "TUJUAN" && f.hasil).map((f) => [f.kode, f.hasil as HasilPakar]),
  );
  const daftarAturan = aturan.filter((a) => a.aktif).sort((a, b) => a.urutan - b.urutan || a.kode.localeCompare(b.kode));

  const faktaAwal = [...new Set(faktaBenar)];
  const memori = new Set(faktaAwal);
  const sudahAktif = new Set<string>();
  const langkah: LangkahInferensi[] = [];
  let iterasi = 0;

  while (iterasi < MAKS_ITERASI) {
    iterasi += 1;
    const keadaanAwal = new Set(memori);
    const aktifSekarang = daftarAturan.filter(
      (a) => !sudahAktif.has(a.kode) && a.premis.length > 0 && a.premis.every((p) => keadaanAwal.has(p)),
    );
    if (aktifSekarang.length === 0) {
      iterasi -= 1;
      break;
    }
    for (const a of aktifSekarang) {
      sudahAktif.add(a.kode);
      langkah.push({ iterasi, aturan: a.kode, premis: [...a.premis], konsekuen: a.konsekuen, baru: !memori.has(a.konsekuen) });
      memori.add(a.konsekuen);
    }
  }

  const penjelasan = new Map(daftarAturan.map((a) => [a.kode, a.penjelasan]));
  const alasan: AlasanInferensi[] = langkah
    .filter((l) => hasilTujuan.has(l.konsekuen))
    .map((l) => ({ aturan: l.aturan, hasil: hasilTujuan.get(l.konsekuen)!, penjelasan: penjelasan.get(l.aturan) ?? "" }))
    .sort((a, b) => PRIORITAS_HASIL[b.hasil] - PRIORITAS_HASIL[a.hasil]);

  const tercapai = [...memori].filter((k) => hasilTujuan.has(k));
  const tujuan =
    tercapai.sort((a, b) => PRIORITAS_HASIL[hasilTujuan.get(b)!] - PRIORITAS_HASIL[hasilTujuan.get(a)!])[0] ?? null;
  const memakaiR0 = tujuan === null;
  const kesimpulan = tujuan ? hasilTujuan.get(tujuan)! : KESIMPULAN_BAWAAN;

  return {
    kesimpulan,
    tujuan,
    faktaAwal,
    memoriKerja: [...memori],
    langkah,
    alasan: memakaiR0 ? [{ aturan: "R0", hasil: KESIMPULAN_BAWAAN, penjelasan: PENJELASAN_R0 }] : alasan,
    jumlahIterasi: iterasi,
    memakaiR0,
  };
}

/** Ringkasan satu baris, misal "F3, F4, F6, F7, F11 → R3, R4, R8 → H1, H4, H7 → R17 → DITERIMA". */
export function ringkasJejak(h: Pick<HasilInferensiMesin, "faktaAwal" | "langkah" | "kesimpulan" | "memakaiR0">, labelHasil: Record<HasilPakar, string>) {
  const urutKode = (a: string, b: string) => a.localeCompare(b, "id", { numeric: true });
  const bagian = [[...h.faktaAwal].sort(urutKode).join(", ")];
  const iterasi = [...new Set(h.langkah.map((l) => l.iterasi))];
  for (const i of iterasi) {
    const langkah = h.langkah.filter((l) => l.iterasi === i);
    bagian.push(langkah.map((l) => l.aturan).join(", "));
    const konsekuen = [...new Set(langkah.filter((l) => !l.konsekuen.startsWith("G")).map((l) => l.konsekuen))];
    if (konsekuen.length) bagian.push(konsekuen.join(", "));
  }
  if (h.memakaiR0) bagian.push("R0");
  bagian.push(labelHasil[h.kesimpulan]);
  return bagian.filter(Boolean).join(" → ");
}
