import { Suspense } from "react";
import type { Metadata } from "next";
import FormGantiPassword from "@/components/pengguna/FormGantiPassword";
import FormProfil from "@/components/pengguna/FormProfil";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import { wajibMasuk } from "@/server/auth/sesi";

export const metadata: Metadata = { title: "Akun Saya" };

async function Profil() {
  const p = await wajibMasuk();
  return <FormProfil key={`${p.nama}|${p.email}`} awal={{ nama: p.nama, email: p.email }} />;
}

export default function AkunPage() {
  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-2">
        <Breadcrumbs item={[{ label: "Akun Saya" }]} />
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">Akun Saya</h1>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
          <h2 className="text-[15px] font-semibold text-neutral-900">Profil</h2>
          <Suspense fallback={<div className="h-40 animate-pulse rounded-lg bg-neutral-100" />}>
            <Profil />
          </Suspense>
        </section>
        <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
          <h2 className="text-[15px] font-semibold text-neutral-900">Ganti password</h2>
          <FormGantiPassword />
        </section>
      </div>
    </div>
  );
}
