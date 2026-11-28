import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { FormResetPassword } from "@/components/auth/FormAuth";

export const metadata: Metadata = { title: "Reset Password" };

async function IsiReset({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  const nilai = Array.isArray(token) ? token[0] : token;
  if (!nilai) {
    return (
      <div className="flex flex-col gap-3 text-center">
        <h1 className="text-xl font-bold text-neutral-900">Tautan tidak lengkap</h1>
        <p className="text-sm text-neutral-600">Buka tautan reset dari email Anda, atau minta tautan baru.</p>
        <Link href="/lupa-password" className="text-[13px] font-medium text-brand hover:underline">
          Minta tautan baru
        </Link>
      </div>
    );
  }
  return <FormResetPassword token={nilai} />;
}

export default function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  return (
    <Suspense fallback={<div className="h-72 animate-pulse rounded-lg bg-neutral-100" aria-hidden="true" />}>
      <IsiReset searchParams={searchParams} />
    </Suspense>
  );
}
