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

export type JudulPembanding = { id: string; judul: string; sumber: string };

export type HasilDuplikasi = {
  judul: string;
  sumber: string;
  kemiripan: number;
  metodeSama: boolean;
  objekSama: boolean;
  identik: boolean;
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

const AMBANG_MIRIP = 0.5;
const AMBANG_IDENTIK = 0.8;

export function cekDuplikasi(
  judul: string,
  pembanding: JudulPembanding[],
  peminatan: PeminatanAcuan[],
  maks = 3,
): HasilDuplikasi[] {
  const tokenJudul = token(judul);
  const metodeJudul = kataKunciMetode(judul, peminatan);
  const objekJudul = token(judul.match(POLA_OBJEK)?.[1] ?? "");

  return pembanding
    .map((p) => {
      const kemiripan = jaccard(tokenJudul, token(p.judul));
      const metodeLain = kataKunciMetode(p.judul, peminatan);
      const metodeSama = metodeJudul.length > 0 && metodeJudul.some((m) => metodeLain.includes(m));
      const objekLain = token(p.judul.match(POLA_OBJEK)?.[1] ?? "");
      const objekSama = objekJudul.length > 0 && jaccard(objekJudul, objekLain) >= 0.6;
      return {
        judul: p.judul,
        sumber: p.sumber,
        kemiripan: Math.round(kemiripan * 100),
        metodeSama,
        objekSama,
        identik: (metodeSama && objekSama) || kemiripan >= AMBANG_IDENTIK,
      };
    })
    .filter((h) => h.identik || h.kemiripan >= AMBANG_MIRIP * 100)
    .sort((a, b) => Number(b.identik) - Number(a.identik) || b.kemiripan - a.kemiripan)
    .slice(0, maks);
}
