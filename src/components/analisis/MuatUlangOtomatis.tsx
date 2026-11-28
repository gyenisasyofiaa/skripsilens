"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";

const JEDA_MS = 3000;

export default function MuatUlangOtomatis() {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => router.refresh(), JEDA_MS);
    return () => clearInterval(timer);
  }, [router]);

  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900"
    >
      <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />
      Dokumen sedang dianalisis. Halaman ini diperbarui otomatis.
    </p>
  );
}
