/**
 * Kemiripan isi Bab 1 proposal baru dengan Bab 1 skripsi terdahulu (dan proposal lain), tanpa AI:
 * 1. Kemiripan topik: cosine TF-IDF atas kata bermakna (stopword dibuang). Kata umum yang muncul
 *    di hampir semua Bab 1 ("penelitian", "sistem") otomatis berbobot kecil karena IDF.
 * 2. Tumpang tindih kalimat: persentase rangkaian 8 kata berturut-turut di proposal yang juga
 *    ada di dokumen pembanding. Ini menandai kalimat yang disalin, walau topiknya berbeda.
 */

export type DokumenPembanding = {
  id: string;
  judul: string;
  /** Asal dokumen, misal "Repository Skripsi IF UPI YPTK (2024)". */
  asal: string;
  teks: string;
};

export type TingkatKemiripanIsi = "TINGGI" | "SEDANG" | "RENDAH";

export type HasilKemiripanIsi = {
  id: string;
  judul: string;
  asal: string;
  /** Kemiripan topik 0–100. */
  kemiripan: number;
  /** Persentase rangkaian kata proposal yang sama persis dengan dokumen ini, 0–100. */
  tumpangTindih: number;
  /** Contoh kalimat yang sama (diambil dari proposal), paling banyak 3. */
  cuplikan: string[];
  tingkat: TingkatKemiripanIsi;
};

const PANJANG_RANGKAIAN = 8;
const MAKS_KATA_CUPLIKAN = 40;
const MIN_KEMIRIPAN_TAMPIL = 20;

const STOPWORDS = new Set(
  `ada adalah agar akan akibat aku amat anda antara apa apabila atas atau bagaimana bagi bahkan bahwa banyak baru
  beberapa begitu belum berbagai berada berdasarkan berikut bersama besar bisa bukan cara dalam dan dapat dari daripada
  dengan di dia dilakukan diri dua hal hanya harus hingga ia ini itu jadi jika juga jumlah kami kamu karena ke kecil
  kemudian kepada ketika lain lagi lebih maka masih melalui melakukan memiliki menggunakan menjadi menurut merupakan
  mereka misalnya mungkin namun oleh pada para perlu saat saja salah sama sampai sangat satu saya sebagai sebuah
  sebelum sedang sehingga sejak sekitar selain selama seluruh semua sendiri seperti serta setelah setiap sudah suatu
  tanpa telah tentang terdapat terhadap tersebut tetapi tidak untuk yaitu yakni yang
  the of and to in is for on with by as an be are this that from at or it its using based`.split(/\s+/),
);

function kataKata(teks: string) {
  return teks
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\d\s-]/gu, " ")
    .split(/\s+/)
    .map((k) => k.replace(/^-+|-+$/g, ""))
    .filter((k) => k.length > 1);
}

function frekuensi(kata: string[]) {
  const tf = new Map<string, number>();
  for (const k of kata) {
    if (k.length < 3 || STOPWORDS.has(k) || /^\d+$/.test(k)) continue;
    tf.set(k, (tf.get(k) ?? 0) + 1);
  }
  return tf;
}

function rangkaian(kata: string[]) {
  const hasil: string[] = [];
  for (let i = 0; i + PANJANG_RANGKAIAN <= kata.length; i++) hasil.push(kata.slice(i, i + PANJANG_RANGKAIAN).join(" "));
  return hasil;
}

function vektor(tf: Map<string, number>, idf: Map<string, number>) {
  const v = new Map<string, number>();
  let norma = 0;
  for (const [k, n] of tf) {
    const bobot = (1 + Math.log(n)) * (idf.get(k) ?? 0);
    v.set(k, bobot);
    norma += bobot * bobot;
  }
  return { v, norma: Math.sqrt(norma) };
}

function cosine(a: ReturnType<typeof vektor>, b: ReturnType<typeof vektor>) {
  if (a.norma === 0 || b.norma === 0) return 0;
  const [kecil, besar] = a.v.size < b.v.size ? [a.v, b.v] : [b.v, a.v];
  let dot = 0;
  for (const [k, w] of kecil) dot += w * (besar.get(k) ?? 0);
  return dot / (a.norma * b.norma);
}

/** Gabungkan rangkaian yang cocok berturut-turut menjadi potongan kalimat utuh dari proposal. */
function ambilCuplikan(kata: string[], cocok: boolean[]) {
  const potongan: { mulai: number; akhir: number }[] = [];
  for (let i = 0; i < cocok.length; i++) {
    if (!cocok[i]) continue;
    const akhir = i + PANJANG_RANGKAIAN;
    const terakhir = potongan.at(-1);
    if (terakhir && i <= terakhir.akhir) terakhir.akhir = akhir;
    else potongan.push({ mulai: i, akhir });
  }
  return potongan
    .sort((a, b) => b.akhir - b.mulai - (a.akhir - a.mulai))
    .slice(0, 3)
    .map(({ mulai, akhir }) => {
      const isi = kata.slice(mulai, Math.min(akhir, mulai + MAKS_KATA_CUPLIKAN)).join(" ");
      return akhir - mulai > MAKS_KATA_CUPLIKAN ? `${isi}…` : isi;
    });
}

export function tingkatKemiripanIsi(kemiripan: number, tumpangTindih: number): TingkatKemiripanIsi {
  if (tumpangTindih >= 15 || kemiripan >= 60) return "TINGGI";
  if (tumpangTindih >= 3 || kemiripan >= 35) return "SEDANG";
  return "RENDAH";
}

/**
 * Bandingkan teks Bab 1 proposal dengan dokumen pembanding. Mengembalikan dokumen yang topiknya
 * mirip (≥ 20%) atau punya kalimat yang sama, diurutkan dari yang paling mirip.
 */
export function cekKemiripanIsi(teks: string, pembanding: DokumenPembanding[], maks = 5): HasilKemiripanIsi[] {
  const kataProposal = kataKata(teks);
  if (kataProposal.length < PANJANG_RANGKAIAN || pembanding.length === 0) return [];

  const dokumen = pembanding.map((d) => {
    const kata = kataKata(d.teks);
    return { ...d, tf: frekuensi(kata), rangkaian: new Set(rangkaian(kata)) };
  });
  const tfProposal = frekuensi(kataProposal);

  // IDF dihitung dari semua dokumen pembanding + proposal.
  const df = new Map<string, number>();
  for (const tf of [tfProposal, ...dokumen.map((d) => d.tf)]) for (const k of tf.keys()) df.set(k, (df.get(k) ?? 0) + 1);
  const n = dokumen.length + 1;
  const idf = new Map([...df].map(([k, jumlah]) => [k, Math.log((n + 1) / (jumlah + 1)) + 1]));

  const vProposal = vektor(tfProposal, idf);
  const rangkaianProposal = rangkaian(kataProposal);

  const hasil: HasilKemiripanIsi[] = [];
  for (const d of dokumen) {
    const kemiripan = Math.round(cosine(vProposal, vektor(d.tf, idf)) * 100);
    const cocok = rangkaianProposal.map((r) => d.rangkaian.has(r));
    const jumlahCocok = cocok.filter(Boolean).length;
    const tumpangTindih = Math.round((jumlahCocok / rangkaianProposal.length) * 100);
    if (kemiripan < MIN_KEMIRIPAN_TAMPIL && jumlahCocok === 0) continue;
    hasil.push({
      id: d.id,
      judul: d.judul,
      asal: d.asal,
      kemiripan,
      tumpangTindih,
      cuplikan: jumlahCocok > 0 ? ambilCuplikan(kataProposal, cocok) : [],
      tingkat: tingkatKemiripanIsi(kemiripan, tumpangTindih),
    });
  }

  const urutan: Record<TingkatKemiripanIsi, number> = { TINGGI: 0, SEDANG: 1, RENDAH: 2 };
  return hasil
    .sort((a, b) => urutan[a.tingkat] - urutan[b.tingkat] || b.tumpangTindih - a.tumpangTindih || b.kemiripan - a.kemiripan)
    .slice(0, maks);
}
