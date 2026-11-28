import { GraduationCap } from "lucide-react";

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-neutral-50 px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex items-center justify-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-lg bg-brand text-white">
            <GraduationCap className="size-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-base font-bold text-neutral-900">JudulAI</span>
            <span className="text-xs text-neutral-600">Asisten Kaprodi · SkripsiLens</span>
          </div>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-7">{children}</div>
        <p className="text-center text-xs leading-relaxed text-neutral-500">
          Sistem internal program studi. Akun dibuat oleh Admin prodi.
        </p>
      </div>
    </main>
  );
}
