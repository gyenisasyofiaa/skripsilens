/**
 * Rubrik khas prodi yang dinilai langsung dari judul (tanpa AI), sehingga hasilnya
 * transparan dan tetap jalan walau kunci API belum diatur:
 * 1. Kelengkapan formula judul: metode + tujuan + objek/studi kasus + sumber data.
 * 2. Kesesuaian peminatan berdasarkan kata kunci yang diatur Kaprodi.
 * 3. Cek duplikasi dengan judul terdahulu (metode dan objek identik).
 */

export type PeminatanAcuan = { nama: string; kataKunci: string[] };

export type KomponenFormula = "METODE" | "TUJUAN" | "OBJEK" | "SUMBER_DATA";

export const LABEL_KOMPONEN: Record<KomponenFormula, string> = {
  METODE: "Metode / algoritma",
  TUJUAN: "Tujuan penelitian",
  OBJEK: "Objek / studi kasus",
  SUMBER_DATA: "Sumber data",
};

export type HasilFormula = {
  komponen: { kode: KomponenFormula; ada: boolean; temuan: string | null }[];
  lengkap: boolean;
};

export type HasilPeminatan = {
  terpilih: string | null;
  skor: { nama: string; cocok: string[] }[];
};

export type JudulPembanding = {
  id: string;
  /** Diisi untuk judul dari pengajuan di SkripsiLens (dipakai agar judul sependaftaran tidak dibandingkan). */
  ajuanId?: string;
  judul: string;
  /** Asal judul, misal "Repository Skripsi IF UPI YPTK" atau "Pengajuan di SkripsiLens". */
  asal: string;
  peminatan: string | null;
  status: string | null;
};

export type TingkatKemiripan = "IDENTIK" | "SANGAT_MIRIP" | "SERUPA";

export type HasilDuplikasi = JudulPembanding & {
  kemiripan: number;
  metodeBersama: string[];
  objekSama: boolean;
  /** Objek judul baru (ditampilkan saat objeknya sama). */
  objek: string | null;
  objekLain: string | null;
  kataBersama: string[];
  identik: boolean;
  tingkat: TingkatKemiripan;
};

const KATA_TUJUAN = [
  "analisis",
  "analisa",
  "penerapan",
  "implementasi",
  "prediksi",
  "peramalan",
  "klasifikasi",
  "pengelompokan",
  "clustering",
  "deteksi",
  "pendeteksian",
  "identifikasi",
  "diagnosa",
  "diagnosis",
  "rekomendasi",
  "penentuan",
  "pemetaan",
  "optimasi",
  "optimalisasi",
  "perancangan",
  "pengenalan",
  "seleksi",
  "pemilihan",
  "evaluasi",
  "pengukuran",
  "penilaian",
  "sistem pakar",
  "sistem pendukung keputusan",
];

const POLA_METODE_UMUM = /\b(?:metode|algoritma|algoritme|model|teknik|pendekatan)\s+([\p{L}\d.\-]+(?:\s+[\p{L}\d.\-]+){0,3})/iu;
const POLA_OBJEK =
  /\b(?:studi\s+kasus\s*:?|pada|di)\s+(.+?)(?=\s+(?:menggunakan|dengan|berdasarkan|berbasis|melalui)\b|[,(]|$)/iu;
const POLA_SUMBER_DATA =
  /\b(?:berdasarkan|data|dataset|bersumber\s+dari|dari\s+data)\s+(.+?)(?=\s+(?:menggunakan|dengan|pada|di)\b|[,(]|$)/iu;

const STOPWORDS = new Set(
  "dan atau di ke dari pada untuk dengan yang dalam terhadap sebagai berbasis menggunakan metode algoritma studi kasus berdasarkan oleh serta antara the of a an in on for using with based".split(
    " ",
  ),
);

export function normalisasiJudul(teks: string) {
  return teks
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\d.\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function token(teks: string) {
  return normalisasiJudul(teks)
    .split(" ")
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ""))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function mengandung(teksNormal: string, kunci: string) {
  const k = normalisasiJudul(kunci);
  if (!k) return false;
  const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^\\p{L}\\d])${escaped}(?:$|[^\\p{L}\\d])`, "u").test(teksNormal);
}

/** Kata kunci yang cocok, tanpa kata kunci yang sudah tercakup kata kunci lain yang lebih panjang ("fuzzy" ⊂ "fuzzy c-means"). */
function cocokkan(teksNormal: string, daftar: string[], semuaKunci: string[]) {
  const cocokSemua = semuaKunci.filter((k) => mengandung(teksNormal, k)).map(normalisasiJudul);
  return [
    ...new Set(
      daftar
        .filter((k) => mengandung(teksNormal, k))
        .map(normalisasiJudul)
        .filter((k) => !cocokSemua.some((lain) => lain !== k && lain.includes(k))),
    ),
  ];
}

function kataKunciMetode(judul: string, peminatan: PeminatanAcuan[]) {
  const semua = peminatan.flatMap((p) => p.kataKunci);
  return cocokkan(normalisasiJudul(judul), semua, semua);
}

export function cekFormulaJudul(judul: string, peminatan: PeminatanAcuan[]): HasilFormula {
  const normal = normalisasiJudul(judul);

  const metodeKunci = kataKunciMetode(judul, peminatan);
  const metodeUmum = judul.match(POLA_METODE_UMUM)?.[0] ?? null;
  const metode = metodeKunci.length > 0 ? metodeKunci.join(", ") : metodeUmum;

  const tujuan = KATA_TUJUAN.find((k) => mengandung(normal, k)) ?? null;
  const objek = judul.match(POLA_OBJEK)?.[1]?.trim() ?? null;
  const sumberData = judul.match(POLA_SUMBER_DATA)?.[0]?.trim() ?? null;

  const komponen: HasilFormula["komponen"] = [
    { kode: "METODE", ada: Boolean(metode), temuan: metode },
    { kode: "TUJUAN", ada: Boolean(tujuan), temuan: tujuan },
    { kode: "OBJEK", ada: Boolean(objek), temuan: objek },
    { kode: "SUMBER_DATA", ada: Boolean(sumberData), temuan: sumberData },
  ];

  return { komponen, lengkap: komponen.every((k) => k.ada) };
}

/** Peminatan dipilih dari kata kunci yang paling banyak cocok di judul (bobot 3) dan Latar Belakang (bobot 1). */
export function tentukanPeminatan(
  judul: string,
  latarBelakang: string | null,
  peminatan: PeminatanAcuan[],
): HasilPeminatan {
  const judulNormal = normalisasiJudul(judul);
  const lbNormal = latarBelakang ? normalisasiJudul(latarBelakang) : "";

  const semua = peminatan.flatMap((p) => p.kataKunci);
  let terbaik: { nama: string; nilai: number } | null = null;
  const skor = peminatan.map((p) => {
    const cocokJudul = cocokkan(judulNormal, p.kataKunci, semua);
    const cocokLb = lbNormal
      ? cocokkan(lbNormal, p.kataKunci, semua).filter((k) => !cocokJudul.includes(k))
      : [];
    const nilai = cocokJudul.length * 3 + cocokLb.length;
    if (nilai > 0 && (!terbaik || nilai > terbaik.nilai)) terbaik = { nama: p.nama, nilai };
    return { nama: p.nama, cocok: [...cocokJudul, ...cocokLb] };
  });

  return { terpilih: (terbaik as { nama: string } | null)?.nama ?? null, skor };
}

function jaccard(a: string[], b: string[]) {
  const sa = new Set(a);
  const sb = new Set(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let irisan = 0;
  for (const t of sa) if (sb.has(t)) irisan += 1;
  return irisan / (sa.size + sb.size - irisan);
}

/** Ambang kemiripan (0–1). Nilai bawaan bisa ditimpa dari parameter fakta F1/F2 di Basis Aturan. */
export type AmbangDuplikasi = { identik: number; sangatMirip: number; sangatMiripMetodeSama: number };

export const AMBANG_DUPLIKASI_BAWAAN: AmbangDuplikasi = { identik: 0.8, sangatMirip: 0.5, sangatMiripMetodeSama: 0.35 };
const AMBANG_SERUPA = 0.25;

/**
 * Membandingkan judul dengan judul terdahulu dan mengembalikan yang paling mirip.
 * IDENTIK: metode dan objek sama, atau kemiripan kata ≥ ambang identik (bawaan 80%).
 * SANGAT_MIRIP: kemiripan ≥ ambang sangat mirip (bawaan 50%), atau ≥ 35% dengan metode yang sama.
 * SERUPA: kemiripan ≥ 25% (topik serupa, hanya informasi).
 */
export function cekDuplikasi(
  judul: string,
  pembanding: JudulPembanding[],
  peminatan: PeminatanAcuan[],
  maks = 5,
  ambang: AmbangDuplikasi = AMBANG_DUPLIKASI_BAWAAN,
): HasilDuplikasi[] {
  const tokenJudul = token(judul);
  const metodeJudul = kataKunciMetode(judul, peminatan);
  const kataMetode = new Set(metodeJudul.flatMap((m) => m.split(/[\s-]+/)));
  const objek = judul.match(POLA_OBJEK)?.[1]?.trim() ?? null;
  const objekJudul = token(objek ?? "");

  const hasil: HasilDuplikasi[] = [];
  for (const p of pembanding) {
    const tokenLain = token(p.judul);
    const kemiripan = jaccard(tokenJudul, tokenLain);
    const metodeLain = kataKunciMetode(p.judul, peminatan);
    const metodeBersama = metodeJudul.filter((m) => metodeLain.includes(m));
    const objekLain = p.judul.match(POLA_OBJEK)?.[1]?.trim() ?? null;
    // Objek sama jika frasanya mirip, atau hampir semua kata objek judul baru ada di judul lama.
    const objekSama =
      objekJudul.length > 0 &&
      (jaccard(objekJudul, token(objekLain ?? "")) >= 0.6 ||
        objekJudul.filter((t) => tokenLain.includes(t)).length / objekJudul.length >= 0.8);
    const kataBersama = [
      ...new Set(
        tokenJudul.filter((t) => tokenLain.includes(t) && !kataMetode.has(t) && !metodeJudul.some((m) => m.includes(t))),
      ),
    ];
    const identik = (metodeBersama.length > 0 && objekSama) || kemiripan >= ambang.identik;
    const tingkat: TingkatKemiripan | null = identik
      ? "IDENTIK"
      : kemiripan >= ambang.sangatMirip || (metodeBersama.length > 0 && kemiripan >= ambang.sangatMiripMetodeSama)
        ? "SANGAT_MIRIP"
        : kemiripan >= AMBANG_SERUPA
          ? "SERUPA"
          : null;
    if (!tingkat) continue;
    hasil.push({ ...p, kemiripan: Math.round(kemiripan * 100), metodeBersama, objekSama, objek, objekLain, kataBersama, identik, tingkat });
  }

  return hasil
    .sort((a, b) => Number(b.identik) - Number(a.identik) || b.kemiripan - a.kemiripan)
    .slice(0, maks);
}
