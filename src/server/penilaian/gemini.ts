import "server-only";
import { ApiError, FunctionCallingConfigMode, GoogleGenAI, ThinkingLevel, type Content } from "@google/genai";
import type { KodeBagian } from "@/generated/prisma/enums";
import type { Kriteria, KodeKriteria } from "@/lib/kriteria";
import { cekKutipan } from "./kutipan";
import { NAMA_TOOL, SYSTEM_PROMPT, buatPesanPengguna, buatTool } from "./prompt";

/** Bisa diganti lewat GEMINI_MODEL di .env.local. */
export const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

/**
 * Model yang dicoba berurutan bila model sebelumnya sibuk (503), kena batas (429), atau galat server.
 * Bisa diganti lewat GEMINI_MODEL_CADANGAN (dipisah koma) di .env.local.
 */
const MODEL_CADANGAN = (process.env.GEMINI_MODEL_CADANGAN ?? "gemini-3.6-flash,gemini-3.5-flash-lite")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const DAFTAR_MODEL = [...new Set([MODEL, ...MODEL_CADANGAN])];
const STATUS_PINDAH_MODEL = new Set([429, 500, 502, 503, 504]);
const MAKS_PERCOBAAN = 3;
const MAKS_KUTIPAN = 3;

export class PenilaianGagalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PenilaianGagalError";
  }
}

export type PenilaianKriteria = {
  kode: KodeKriteria;
  skor: number;
  kutipan: string[];
  saran: string;
};

export type HasilPenilaianModel = {
  penilaian: PenilaianKriteria[];
  modelVersi: string;
};

type HasilPeriksa =
  | { ok: true; penilaian: PenilaianKriteria[] }
  | { ok: false; pesan: string; parsial: PenilaianKriteria[] | null };

function periksaInput(
  input: unknown,
  kriteriaDinilai: Kriteria[],
  isiBagian: Map<KodeBagian, string>,
): HasilPeriksa {
  const daftar =
    input && typeof input === "object" && "penilaian" in input && Array.isArray(input.penilaian)
      ? (input.penilaian as unknown[])
      : null;
  if (!daftar) {
    return { ok: false, pesan: "Input harus berisi array `penilaian`.", parsial: null };
  }

  const masalahStruktur: string[] = [];
  const masalahKutipan: string[] = [];
  const hasil: PenilaianKriteria[] = [];

  for (const kriteria of kriteriaDinilai) {
    const entri = daftar.filter(
      (e): e is Record<string, unknown> =>
        Boolean(e) && typeof e === "object" && (e as Record<string, unknown>).kode === kriteria.kode,
    );

    if (entri.length !== 1) {
      masalahStruktur.push(`${kriteria.kode}: harus ada tepat satu entri (ditemukan ${entri.length}).`);
      continue;
    }

    const { skor, kutipan, saran } = entri[0];
    if (typeof skor !== "number" || !Number.isInteger(skor) || skor < 0 || skor > 100) {
      masalahStruktur.push(`${kriteria.kode}: skor harus bilangan bulat 0–100.`);
      continue;
    }
    if (typeof saran !== "string" || saran.trim().length === 0) {
      masalahStruktur.push(`${kriteria.kode}: saran tidak boleh kosong.`);
      continue;
    }

    const daftarKutipan = Array.isArray(kutipan)
      ? kutipan.filter((k): k is string => typeof k === "string")
      : [];
    const sumber = kriteria.butuh.flatMap((kode) => isiBagian.get(kode) ?? []);
    const cek = cekKutipan(daftarKutipan, sumber);

    if (cek.tidakValid.length > 0) {
      masalahKutipan.push(
        `${kriteria.kode}: kutipan berikut tidak ditemukan kata per kata di bagian ${kriteria.butuh.join("/")}: ${cek.tidakValid
          .map((k) => `"${k}"`)
          .join("; ")}`,
      );
    } else if (cek.valid.length === 0) {
      masalahKutipan.push(`${kriteria.kode}: berikan minimal satu kutipan.`);
    }

    hasil.push({
      kode: kriteria.kode,
      skor,
      kutipan: cek.valid.slice(0, MAKS_KUTIPAN),
      saran: saran.trim(),
    });
  }

  if (masalahStruktur.length === 0 && masalahKutipan.length === 0) {
    return { ok: true, penilaian: hasil };
  }

  return {
    ok: false,
    pesan: `Penilaian belum dapat disimpan:\n${[...masalahStruktur, ...masalahKutipan]
      .map((m) => `- ${m}`)
      .join("\n")}\n\nPerbaiki lalu panggil ${NAMA_TOOL} lagi dengan penilaian lengkap untuk semua kriteria.`,
    parsial: masalahStruktur.length === 0 ? hasil : null,
  };
}

let klien: GoogleGenAI | undefined;

function ambilKlien() {
  klien ??= new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    // Satu kali ulang singkat per model; bila tetap gagal, nilaiDenganGemini pindah ke model cadangan.
    httpOptions: { retryOptions: { attempts: 2, initialDelay: 1, maxDelay: 5 } },
  });
  return klien;
}

const ALASAN_DIBLOKIR = new Set(["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII"]);

export async function nilaiDenganGemini(
  judul: string,
  bagian: { kode: KodeBagian; isi: string }[],
  kriteriaDinilai: Kriteria[],
): Promise<HasilPenilaianModel> {
  for (const [i, model] of DAFTAR_MODEL.entries()) {
    try {
      return await nilaiDenganModel(model, judul, bagian, kriteriaDinilai);
    } catch (error) {
      const terakhir = i === DAFTAR_MODEL.length - 1;
      if (terakhir || !(error instanceof ApiError) || !STATUS_PINDAH_MODEL.has(error.status)) throw error;
      console.warn(`Model ${model} tidak tersedia (status ${error.status}); mencoba ${DAFTAR_MODEL[i + 1]}.`);
    }
  }
  throw new PenilaianGagalError("Tidak ada model Gemini yang dikonfigurasi.");
}

async function nilaiDenganModel(
  model: string,
  judul: string,
  bagian: { kode: KodeBagian; isi: string }[],
  kriteriaDinilai: Kriteria[],
): Promise<HasilPenilaianModel> {
  const ai = ambilKlien();
  const isiBagian = new Map(bagian.map((b) => [b.kode, b.isi]));
  const tool = buatTool(kriteriaDinilai);
  const contents: Content[] = [
    { role: "user", parts: [{ text: buatPesanPengguna(judul, bagian, kriteriaDinilai) }] },
  ];

  for (let percobaan = 1; percobaan <= MAKS_PERCOBAAN; percobaan++) {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        maxOutputTokens: 16000,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        tools: [{ functionDeclarations: [tool] }],
        toolConfig: {
          functionCallingConfig: { mode: FunctionCallingConfigMode.ANY, allowedFunctionNames: [NAMA_TOOL] },
        },
      },
    });

    const blokir = response.promptFeedback?.blockReason;
    const kandidat = response.candidates?.[0];
    const alasan = kandidat?.finishReason;
    if (blokir || (alasan && ALASAN_DIBLOKIR.has(alasan))) {
      throw new PenilaianGagalError(
        `Model menolak menilai dokumen ini (kategori: ${blokir ?? alasan}). Tinjau dokumen secara manual.`,
      );
    }
    if (alasan === "MAX_TOKENS") {
      throw new PenilaianGagalError("Respons model terpotong sebelum penilaian selesai.");
    }

    // Simpan giliran model apa adanya (termasuk thought signature) agar percakapan bisa dilanjutkan.
    if (kandidat?.content) contents.push(kandidat.content);
    const modelVersi = response.modelVersion ?? model;

    const panggilan = response.functionCalls?.find((f) => f.name === NAMA_TOOL);

    if (!panggilan) {
      contents.push({
        role: "user",
        parts: [{ text: `Panggil tool ${NAMA_TOOL} untuk menyimpan penilaian Anda.` }],
      });
      continue;
    }

    const hasil = periksaInput(panggilan.args, kriteriaDinilai, isiBagian);
    if (hasil.ok) {
      return { penilaian: hasil.penilaian, modelVersi };
    }

    if (percobaan === MAKS_PERCOBAAN && hasil.parsial) {
      // Struktur sudah benar; kutipan yang tetap tidak ditemukan dibuang.
      return { penilaian: hasil.parsial, modelVersi };
    }

    contents.push({
      role: "user",
      parts: [
        {
          functionResponse: {
            id: panggilan.id,
            name: NAMA_TOOL,
            response: { error: hasil.pesan },
          },
        },
      ],
    });
  }

  throw new PenilaianGagalError(
    `Model tidak menghasilkan penilaian yang valid setelah ${MAKS_PERCOBAAN} percobaan.`,
  );
}
