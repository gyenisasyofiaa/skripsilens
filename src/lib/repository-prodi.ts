/**
 * Membaca tabel Repository Skripsi IF UPI YPTK (https://www.repository.if-upiyptk.info/).
 * Kolom yang dikenali dari judul kolomnya: NO, NO BP, NAMA MAHASISWA, JUDUL SKRIPSI, PEMBIMBING 1,
 * PEMBIMBING 2, PEMINATAN, STATUS, WISUDA. Urutan kolom boleh berubah selama judul kolomnya tetap.
 *
 * Halaman memakai DataTables. Jika semua baris ada di HTML, cukup HTML-nya yang dibaca. Jika tabel
 * diisi lewat ajax (server-side), alamat ajax-nya diambil dari skrip halaman dan datanya dibaca dari JSON.
 */

export type BarisRepository = {
  judul: string;
  peminatan: string | null;
  status: string | null;
  nama: string | null;
  nomorBp: string | null;
  /** Tahun wisuda bila tertulis di kolom WISUDA (misal "2026 Oktober"). */
  tahun: number | null;
};

const ENTITAS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function teksSel(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (asli, kode: string) => {
      if (kode[0] === "#") {
        const n = kode[1] === "x" || kode[1] === "X" ? parseInt(kode.slice(2), 16) : parseInt(kode.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : asli;
      }
      return ENTITAS[kode.toLowerCase()] ?? asli;
    })
    .replace(/\s+/g, " ")
    .trim();
}

type Kolom = { judul: number; peminatan: number; status: number; nama: number; nomorBp: number; wisuda: number; no: number };

/** Petakan judul kolom ke indeksnya. Mengembalikan null bila kolom JUDUL tidak ada. */
export function petakanKolom(header: string[]): Kolom | null {
  const h = header.map((x) => x.toUpperCase());
  const cari = (uji: (s: string) => boolean) => h.findIndex(uji);
  const kolom = {
    no: cari((s) => s === "NO" || s === "NO."),
    nomorBp: cari((s) => s.includes("BP")),
    nama: cari((s) => s.includes("NAMA")),
    judul: cari((s) => s.includes("JUDUL")),
    peminatan: cari((s) => s.includes("PEMINATAN")),
    status: cari((s) => s.includes("STATUS")),
    wisuda: cari((s) => s.includes("WISUDA") && !s.includes("STATUS")),
  };
  return kolom.judul === -1 ? null : kolom;
}

function rapikanLabel(teks: string | undefined) {
  const t = (teks ?? "").replace(/\s+/g, " ").trim();
  if (!t || t === "-") return null;
  // "DATA SAINS" -> "Data Sains"; singkatan pendek seperti "AI" tetap kapital.
  return t
    .toLowerCase()
    .split(" ")
    .map((k) => (k.length <= 2 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1)))
    .join(" ");
}

/** Satu baris tabel (teks per sel) menjadi BarisRepository; null untuk baris yang bukan data. */
export function barisDariSel(sel: string[], k: Kolom): BarisRepository | null {
  const ambil = (i: number) => (i >= 0 ? (sel[i] ?? "").trim() : "");
  const judul = ambil(k.judul).replace(/\s+/g, " ").slice(0, 300);
  if (judul.length < 10) return null;
  // Baris rincian (abstrak) yang disisipkan di bawah baris utama tidak punya nomor urut.
  if (k.no >= 0 && !/^\d+$/.test(ambil(k.no))) return null;

  const status = rapikanLabel(ambil(k.status));
  const tahun = ambil(k.wisuda).match(/\b(19|20)\d{2}\b/)?.[0];
  const nomorBp = ambil(k.nomorBp).replace(/\D/g, "");
  return {
    judul,
    peminatan: rapikanLabel(ambil(k.peminatan)),
    status,
    nama: ambil(k.nama).replace(/\s+/g, " ").slice(0, 100) || null,
    nomorBp: nomorBp ? nomorBp.slice(0, 20) : null,
    tahun: tahun ? Number(tahun) : null,
  };
}

/** Baca tabel pertama yang punya kolom JUDUL dari HTML halaman repository. */
export function bacaTabelHtml(html: string): { baris: BarisRepository[]; header: string[] } {
  for (const tabel of html.match(/<table[\s\S]*?<\/table>/gi) ?? []) {
    const tr = tabel.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
    const semuaSel = tr.map((r) => (r.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/gi) ?? []).map(teksSel));
    const iHeader = semuaSel.findIndex((s) => s.some((x) => /JUDUL/i.test(x)) && s.some((x) => /PEMINATAN/i.test(x)));
    if (iHeader === -1) continue;
    const header = semuaSel[iHeader];
    const kolom = petakanKolom(header);
    if (!kolom) continue;
    const baris = semuaSel
      .slice(iHeader + 1)
      .filter((s) => s.length >= header.length - 1)
      .map((s) => barisDariSel(s, kolom))
      .filter((b): b is BarisRepository => b !== null);
    return { baris, header };
  }
  return { baris: [], header: [] };
}

/** Alamat ajax DataTables di skrip halaman, misal `ajax: "data.php"` atau `"ajax": { "url": "..." }`. */
export function cariAjaxDataTables(html: string): string | null {
  const m =
    html.match(/["']?ajax["']?\s*:\s*\{[^}]*?["']?url["']?\s*:\s*["']([^"']+)["']/i) ??
    html.match(/["']?ajax["']?\s*:\s*["']([^"']+)["']/i) ??
    html.match(/["']?sAjaxSource["']?\s*:\s*["']([^"']+)["']/i);
  return m?.[1] ?? null;
}

/** Data JSON DataTables ({ data: [...] } atau { aaData: [...] }), baris berupa array atau objek. */
export function bacaJsonDataTables(json: unknown, header: string[]): BarisRepository[] {
  const isi = (json as { data?: unknown; aaData?: unknown })?.data ?? (json as { aaData?: unknown })?.aaData ?? json;
  if (!Array.isArray(isi)) return [];
  const kolom = petakanKolom(header);
  return isi
    .map((r) => {
      if (Array.isArray(r) && kolom) return barisDariSel(r.map((x) => teksSel(String(x ?? ""))), kolom);
      if (r && typeof r === "object") {
        // Objek: cocokkan nama properti dengan judul kolom (misal judul_skripsi, peminatan, no_bp).
        const entri = Object.entries(r as Record<string, unknown>);
        const kunci = entri.map(([k]) => k.replace(/[_-]+/g, " ").toUpperCase());
        const k = petakanKolom(kunci);
        return k ? barisDariSel(entri.map(([, v]) => teksSel(String(v ?? ""))), { ...k, no: -1 }) : null;
      }
      return null;
    })
    .filter((b): b is BarisRepository => b !== null);
}
