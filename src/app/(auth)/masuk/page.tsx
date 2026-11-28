import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormMasuk } from "@/components/auth/FormAuth";
import { tujuanAman } from "@/lib/sesi-konstanta";
import { ambilPenggunaSaatIni } from "@/server/auth/sesi";

export const metadata: Metadata = { title: "Masuk" };

async function IsiMasuk({ searchParams }: { searchParams: Promise<{ lanjut?: string | string[] }> }) {
  const [{ lanjut }, pengguna] = await Promise.all([searchParams, ambilPenggunaSaatIni()]);
  const tujuan = tujuanAman(Array.isArray(lanjut) ? lanjut[0] : lanjut);
  if (pengguna) redirect(tujuan);
  return <FormMasuk lanjut={tujuan} />;
}

function KerangkaForm() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="h-7 w-24 animate-pulse rounded bg-neutral-200" />
      <div className="h-16 animate-pulse rounded-lg bg-neutral-100" />
      <div className="h-16 animate-pulse rounded-lg bg-neutral-100" />
      <div className="h-10 animate-pulse rounded-lg bg-neutral-200" />
    </div>
  );
}

export default function MasukPage({ searchParams }: PageProps<"/masuk">) {
  return (
    <Suspense fallback={<KerangkaForm />}>
      <IsiMasuk searchParams={searchParams} />
    </Suspense>
  );
}
