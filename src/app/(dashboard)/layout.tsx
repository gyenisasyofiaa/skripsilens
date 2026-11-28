import { Suspense } from "react";
import Sidebar from "@/components/layout/Sidebar";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-dvh bg-neutral-50">
      {/* Sidebar membaca usePathname(), jadi harus di dalam Suspense agar halaman dinamis bisa di-prerender. */}
      <Suspense fallback={<div className="fixed inset-y-0 left-0 hidden w-64 border-r border-neutral-200 bg-white lg:block" />}>
        <Sidebar />
      </Suspense>
      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-12 lg:py-10">
          {children}
        </div>
      </main>
    </div>
  );
}
