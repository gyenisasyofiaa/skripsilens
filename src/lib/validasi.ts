import { z } from "zod";

/**
 * Skema validasi input. Semua Server Action memvalidasi ulang di server dengan skema ini,
 * karena validasi di browser (atribut required, minLength) bisa dilewati.
 */

/** Hasil standar Server Action yang dipakai bersama useActionState dan toast. */
export type StateForm = {
  status: "awal" | "berhasil" | "gagal";
  pesan?: string;
  /** Pesan galat per nama kolom form. */
  galat?: Record<string, string>;
  /**
   * Isian terakhir, agar form tidak kosong lagi saat gagal (React 19 mengosongkan
   * form setelah action selesai). Password tidak pernah dikembalikan.
   */
  nilai?: Record<string, string>;
};

export const STATE_AWAL: StateForm = { status: "awal" };

const teks = (min: number, max: number, label: string) =>
  z
    .string()
    .transform((s) => s.replace(/\s+/g, " ").trim())
    .pipe(
      z
        .string()
        .min(min, min <= 1 ? `${label} wajib diisi.` : `${label} minimal ${min} karakter.`)
        .max(max, `${label} maksimal ${max} karakter.`),
    );

const teksOpsional = (max: number, label: string) =>
  z
    .string()
    .optional()
    .transform((s) => s?.replace(/\s+/g, " ").trim() || null)
    .pipe(z.string().max(max, `${label} maksimal ${max} karakter.`).nullable());

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Format email tidak valid.").max(150, "Email terlalu panjang."));

export const skemaPasswordBaru = z
  .string()
  .min(8, "Password minimal 8 karakter.")
  .max(72, "Password maksimal 72 karakter.")
  .regex(/[A-Za-z]/, "Password harus mengandung huruf.")
  .regex(/\d/, "Password harus mengandung angka.");

export const skemaMasuk = z.object({
  email,
  password: z.string().min(1, "Password wajib diisi.").max(200),
});

export const skemaLupaPassword = z.object({ email });

export const skemaResetPassword = z
  .object({
    token: z.string().min(20).max(200),
    password: skemaPasswordBaru,
    konfirmasi: z.string(),
  })
  .refine((d) => d.password === d.konfirmasi, { path: ["konfirmasi"], message: "Konfirmasi password tidak sama." });

export const skemaGantiPassword = z
  .object({
    passwordLama: z.string().min(1, "Password lama wajib diisi."),
    password: skemaPasswordBaru,
    konfirmasi: z.string(),
  })
  .refine((d) => d.password === d.konfirmasi, { path: ["konfirmasi"], message: "Konfirmasi password tidak sama." });

export const skemaPeran = z.enum(["ADMIN", "KAPRODI"], { error: "Pilih peran." });

export const skemaPenggunaBaru = z.object({
  nama: teks(3, 100, "Nama"),
  email,
  peran: skemaPeran,
  password: skemaPasswordBaru,
});

export const skemaUbahPengguna = z.object({
  id: z.uuid(),
  nama: teks(3, 100, "Nama"),
  email,
  peran: skemaPeran,
  aktif: z.literal("on").optional().transform((v) => v === "on"),
  /** Kosongkan jika password tidak diubah. */
  password: z
    .string()
    .optional()
    .transform((s) => s || undefined)
    .pipe(skemaPasswordBaru.optional()),
});

export const skemaNim = z
  .string()
  .transform((s) => s.replace(/\s+/g, ""))
  .pipe(z.string().regex(/^\d{5,15}$/, "NIM hanya berisi angka, 5 sampai 15 digit."));

export const skemaPengajuanBaru = z.object({
  nama: teks(3, 100, "Nama mahasiswa"),
  nim: skemaNim,
  judul: teks(10, 300, "Judul"),
  pembimbing: teksOpsional(100, "Nama pembimbing"),
});

/** Isian unggah revisi (pengajuan ke-2, ke-3, ...). Judul boleh berubah karena akan dinilai ulang. */
export const skemaRevisi = z.object({
  judul: teks(10, 300, "Judul"),
});

/** Judul sengaja tidak bisa diubah: skor sinkron judul–isi dihitung dari judul yang diunggah. */
export const skemaUbahPengajuan = z.object({
  id: z.uuid(),
  nama: teks(3, 100, "Nama mahasiswa"),
  nim: skemaNim,
  pembimbing: teksOpsional(100, "Nama pembimbing"),
});

const tahun = z
  .string()
  .optional()
  .transform((s) => (s?.trim() ? Number(s) : null))
  .pipe(z.number().int("Tahun harus bilangan bulat.").min(1990, "Tahun minimal 1990.").max(2100, "Tahun maksimal 2100.").nullable());

export const skemaJudulTerdahulu = z.object({
  judul: teks(10, 300, "Judul"),
  peminatan: teksOpsional(100, "Peminatan"),
  status: teksOpsional(50, "Status"),
  tahun,
});

export const skemaUbahJudulTerdahulu = skemaJudulTerdahulu.extend({ id: z.uuid() });

const sks = (label: string) =>
  z.coerce
    .number({ error: `${label} harus angka.` })
    .int(`${label} harus bilangan bulat.`)
    .min(0, `${label} tidak boleh negatif.`)
    .max(300, `${label} maksimal 300.`);

export const skemaDataAkademik = z.object({
  id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  pengaturanId: z.uuid("Pilih periode."),
  nomorBp: skemaNim,
  nama: teksOpsional(100, "Nama"),
  sksTotal: sks("SKS total"),
  sksPeminatan: sks("SKS peminatan"),
  lulusKp: z.literal("on").optional().transform((v) => v === "on"),
  krsSkripsi: z.literal("on").optional().transform((v) => v === "on"),
  mataKuliahLulus: z
    .string()
    .optional()
    .transform((s) =>
      (s ?? "")
        .split(/[|\n,]/)
        .map((m) => m.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().max(100)).max(100)),
});

export const skemaId = z.object({ id: z.uuid() });

function formKeObjek(data: FormData) {
  const mentah: Record<string, string> = {};
  for (const [kunci, nilai] of data.entries()) {
    if (typeof nilai === "string" && !kunci.startsWith("$")) mentah[kunci] = nilai;
  }
  return mentah;
}

/** Isian form untuk dikembalikan ke browser, tanpa kolom rahasia. */
export function nilaiForm(data: FormData) {
  return Object.fromEntries(
    Object.entries(formKeObjek(data)).filter(([k]) => !/password|konfirmasi|token/i.test(k)),
  );
}

/** Ubah FormData menjadi objek biasa lalu validasi. Kolom kosong dianggap tidak diisi. */
export function validasiForm<T extends z.ZodType>(skema: T, data: FormData) {
  const mentah = formKeObjek(data);
  const hasil = skema.safeParse(mentah);
  if (hasil.success) return { ok: true as const, data: hasil.data as z.output<T> };

  const galat: Record<string, string> = {};
  for (const isu of hasil.error.issues) {
    const kolom = String(isu.path[0] ?? "form");
    galat[kolom] ??= isu.message;
  }
  return {
    ok: false as const,
    state: { status: "gagal", pesan: "Periksa kembali isian yang ditandai.", galat, nilai: nilaiForm(data) } satisfies StateForm,
  };
}
