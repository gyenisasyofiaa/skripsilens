"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { masuk, mintaResetPassword, resetPassword } from "@/app/(auth)/actions";
import { Kolom, TombolKirim, kelasInput } from "@/components/ui/Form";
import { STATE_AWAL } from "@/lib/validasi";

function KolomPassword({
  label,
  name,
  galat,
  autoComplete,
}: {
  label: string;
  name: string;
  galat?: string;
  autoComplete: string;
}) {
  const [lihat, setLihat] = useState(false);
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-neutral-900">{label}</span>
      <span className="relative">
        <input
          name={name}
          type={lihat ? "text" : "password"}
          required
          autoComplete={autoComplete}
          aria-invalid={galat ? true : undefined}
          className={`${kelasInput} pr-10`}
        />
        <button
          type="button"
          onClick={() => setLihat((v) => !v)}
          aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"}
          className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded text-neutral-500 hover:text-neutral-900"
        >
          {lihat ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </span>
      {galat && <span className="text-xs text-red-700">{galat}</span>}
    </label>
  );
}

function Alert({ jenis, children }: { jenis: "gagal" | "berhasil"; children: React.ReactNode }) {
  return (
    <p
      role={jenis === "gagal" ? "alert" : "status"}
      className={`rounded-lg border px-3 py-2.5 text-sm leading-relaxed ${
        jenis === "gagal" ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-900"
      }`}
    >
      {children}
    </p>
  );
}

export function FormMasuk({ lanjut }: { lanjut: string }) {
  const [state, kirim] = useActionState(masuk, STATE_AWAL);
  return (
    <form action={kirim} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-neutral-900">Masuk</h1>
        <p className="text-sm text-neutral-600">Gunakan akun yang diberikan Admin prodi.</p>
      </div>
      <input type="hidden" name="lanjut" value={lanjut} />
      {state.status === "gagal" && state.pesan && !state.galat && <Alert jenis="gagal">{state.pesan}</Alert>}
      <Kolom
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="username"
        autoFocus
        defaultValue={state.nilai?.email}
        galat={state.galat?.email}
      />
      <KolomPassword label="Password" name="password" autoComplete="current-password" galat={state.galat?.password} />
      <Link href="/lupa-password" className="-mt-1 self-end text-[13px] font-medium text-brand hover:underline">
        Lupa password?
      </Link>
      <TombolKirim memproses="Memeriksa..." ikon={<LogIn className="size-4" aria-hidden="true" />}>
        Masuk
      </TombolKirim>
    </form>
  );
}

export function FormLupaPassword() {
  const [state, kirim] = useActionState(mintaResetPassword, STATE_AWAL);
  return (
    <form action={kirim} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-neutral-900">Lupa password</h1>
        <p className="text-sm leading-relaxed text-neutral-600">
          Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat password baru.
        </p>
      </div>
      {state.status === "berhasil" && state.pesan && <Alert jenis="berhasil">{state.pesan}</Alert>}
      <Kolom
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="username"
        defaultValue={state.nilai?.email}
        galat={state.galat?.email}
      />
      <TombolKirim memproses="Mengirim...">Kirim tautan reset</TombolKirim>
      <p className="text-xs leading-relaxed text-neutral-500">
        Tidak menerima email? Hubungi Admin prodi, Admin dapat mengatur ulang password Anda dari menu Kelola Pengguna.
      </p>
      <Link href="/masuk" className="text-center text-[13px] font-medium text-brand hover:underline">
        Kembali ke halaman masuk
      </Link>
    </form>
  );
}

export function FormResetPassword({ token }: { token: string }) {
  const [state, kirim] = useActionState(resetPassword, STATE_AWAL);
  return (
    <form action={kirim} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-neutral-900">Buat password baru</h1>
        <p className="text-sm text-neutral-600">Minimal 8 karakter, berisi huruf dan angka.</p>
      </div>
      {state.status === "gagal" && state.pesan && (state.galat?.token || !state.galat) && (
        <Alert jenis="gagal">{state.galat?.token ? "Tautan reset tidak valid. Minta tautan baru." : state.pesan}</Alert>
      )}
      <input type="hidden" name="token" value={token} />
      <KolomPassword label="Password baru" name="password" autoComplete="new-password" galat={state.galat?.password} />
      <KolomPassword label="Ulangi password baru" name="konfirmasi" autoComplete="new-password" galat={state.galat?.konfirmasi} />
      <TombolKirim memproses="Menyimpan...">Simpan password</TombolKirim>
      <Link href="/lupa-password" className="text-center text-[13px] font-medium text-brand hover:underline">
        Minta tautan baru
      </Link>
    </form>
  );
}

export { KolomPassword };
