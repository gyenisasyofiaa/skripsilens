import { Suspense } from "react";
import Sidebar from "@/components/layout/Sidebar";
import { wajibMasuk } from "@/server/auth/sesi";

/** Sidebar membaca sesi (cookie), jadi dirender di dalam Suspense agar sisa halaman tidak ikut menunggu. */
async function SidebarSesi() {
  const { nama, email, peran } = await wajibMasuk();
  return <Sidebar pengguna={{ nama, email, peran }} />;
}

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-dvh bg-neutral-50 print:bg-white">
      <Suspense
        fallback={
          <>
            <div className="fixed inset-y-0 left-0 hidden w-64 border-r border-neutral-200 bg-white lg:block" />
            <div className="sticky top-0 z-30 h-15 border-b border-neutral-200 bg-white lg:hidden" />
          </>
        }
      >
        <SidebarSesi />
      </Suspense>
      <main className="lg:pl-64 print:pl-0">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-12 lg:py-10 print:max-w-none print:p-0">{children}</div>
      </main>
    </div>
  );
}
