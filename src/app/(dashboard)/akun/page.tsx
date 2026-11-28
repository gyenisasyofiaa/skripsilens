import { Suspense } from "react";
import type { Metadata } from "next";
import FormGantiPassword from "@/components/pengguna/FormGantiPassword";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import { LABEL_PERAN } from "@/lib/izin";
import { wajibMasuk } from "@/server/auth/sesi";

export const metadata: Metadata = { title: "Akun Saya" };

async function Profil() {
  const p = await wajibMasuk();
  const info = [
    { label: "Nama", nilai: p.nama },
    { label: "Email", nilai: p.email },
    { label: "Peran", nilai: LABEL_PERAN[p.peran] },
  ];
  return (
    <dl className="flex flex-col gap-3">
      {info.map((i) => (
        <div key={i.label} className="flex flex-col gap-0.5">
          <dt className="text-xs text-neutral-600">{i.label}</dt>
          <dd className="text-sm font-medium text-neutral-900">{i.nilai}</dd>
        </div>
      ))}
      <p className="text-xs leading-relaxed text-neutral-600">Untuk mengubah nama, email, atau peran, hubungi Admin prodi.</p>
    </dl>
  );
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
