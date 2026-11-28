import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { KodeBagian } from "@/generated/prisma/enums";
import type { Kriteria, KodeKriteria } from "@/lib/kriteria";
import { cekKutipan } from "./kutipan";
import { NAMA_TOOL, SYSTEM_PROMPT, buatPesanPengguna, buatTool } from "./prompt";

export const MODEL = "claude-sonnet-5-5";
const BETA_FALLBACK = "server-side-fallback-2026-07-01";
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

let klien: Anthropic | undefined;

function ambilKlien() {
  klien ??= new Anthropic();
  return klien;
}

export async function nilaiDenganClaude(
  judul: string,
  bagian: { kode: KodeBagian; isi: string }[],
  kriteriaDinilai: Kriteria[],
): Promise<HasilPenilaianModel> {
  const client = ambilKlien();
  const isiBagian = new Map(bagian.map((b) => [b.kode, b.isi]));
  const tool = buatTool(kriteriaDinilai);
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: buatPesanPengguna(judul, bagian, kriteriaDinilai) },
  ];

  for (let percobaan = 1; percobaan <= MAKS_PERCOBAAN; percobaan++) {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: [BETA_FALLBACK],
      fallbacks: "default",
      output_config: { effort: "medium" },
      cache_control: { type: "ephemeral" },
      system: SYSTEM_PROMPT,
      tools: [tool],
      tool_choice: { type: "auto", disable_parallel_tool_use: true },
      messages,
    });

    if (response.stop_reason === "refusal") {
      const kategori = response.stop_details?.category;
      throw new PenilaianGagalError(
        `Model menolak menilai dokumen ini${kategori ? ` (kategori: ${kategori})` : ""}. Tinjau dokumen secara manual.`,
      );
    }
    if (response.stop_reason === "max_tokens") {
      throw new PenilaianGagalError("Respons model terpotong sebelum penilaian selesai.");
    }

    messages.push({ role: "assistant", content: response.content });

    const toolUse = response.content.find(
      (block): block is Anthropic.Beta.BetaToolUseBlock =>
        block.type === "tool_use" && block.name === NAMA_TOOL,
    );

    if (!toolUse) {
      messages.push({
        role: "user",
        content: `Panggil tool ${NAMA_TOOL} untuk menyimpan penilaian Anda.`,
      });
      continue;
    }

    const hasil = periksaInput(toolUse.input, kriteriaDinilai, isiBagian);
    if (hasil.ok) {
      return { penilaian: hasil.penilaian, modelVersi: response.model };
    }

    if (percobaan === MAKS_PERCOBAAN && hasil.parsial) {
      // Struktur sudah benar; kutipan yang tetap tidak ditemukan dibuang.
      return { penilaian: hasil.parsial, modelVersi: response.model };
    }

    messages.push({
      role: "user",
      content: [{ type: "tool_result", tool_use_id: toolUse.id, is_error: true, content: hasil.pesan }],
    });
  }

  throw new PenilaianGagalError(
    `Model tidak menghasilkan penilaian yang valid setelah ${MAKS_PERCOBAAN} percobaan.`,
  );
}
