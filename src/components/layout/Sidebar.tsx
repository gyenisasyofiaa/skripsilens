"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { GraduationCap, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, X } from "lucide-react";
import { keluar } from "@/app/(auth)/actions";
import { LABEL_PERAN, punyaIzin, type Peran } from "@/lib/izin";
import { NAV_GROUPS, type NavItem } from "@/lib/navigation";
import { COOKIE_SIDEBAR_RINGKAS, COOKIE_SIDEBAR_TEMA, type TemaSidebar } from "@/lib/sidebar";

export type PenggunaSidebar = { nama: string; email: string; peran: Peran };

/** Jumlah item yang perlu perhatian, per href menu (misal { "/pengajuan": 4 }). */
export type BadgeSidebar = Record<string, number>;

const DEFAULT_SECTION = "/#ringkasan";
const SETAHUN = 60 * 60 * 24 * 365;

function simpanCookie(nama: string, nilai: string) {
  document.cookie = `${nama}=${nilai}; path=/; max-age=${SETAHUN}; samesite=lax`;
}

function isItemActive(item: NavItem, pathname: string, activeSection: string) {
  if (item.kind === "page") {
    // Halaman detail /analisis/[id] termasuk bagian Daftar Pengajuan.
    if (item.href === "/pengajuan" && pathname.startsWith("/analisis/") && pathname !== "/analisis/baru") return true;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }
  return pathname === "/" && item.href === activeSection;
}

/**
 * Warna sidebar per tema. Sidebar punya tema sendiri (gelap/terang) yang dipilih pengguna,
 * terpisah dari isi halaman yang tetap terang.
 */
const WARNA = {
  terang: {
    panel: "bg-white border-r border-neutral-200",
    judul: "text-neutral-500",
    garis: "border-neutral-200",
    item: "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900",
    aktif: "bg-brand/10 text-brand font-semibold",
    namaApp: "text-neutral-900",
    subApp: "text-neutral-500",
    tombol: "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900",
    keluar: "text-neutral-600 hover:bg-red-50 hover:text-red-700",
    cincinTitik: "ring-white",
  },
  gelap: {
    panel: "bg-[#1f2024] border-r border-white/5",
    judul: "text-neutral-400",
    garis: "border-white/10",
    item: "text-neutral-400 hover:bg-white/5 hover:text-white",
    aktif: "bg-white/10 text-white font-semibold",
    namaApp: "text-white",
    subApp: "text-neutral-400",
    tombol: "text-neutral-400 hover:bg-white/5 hover:text-white",
    keluar: "text-neutral-400 hover:bg-red-500/10 hover:text-red-300",
    cincinTitik: "ring-[#1f2024]",
  },
} satisfies Record<TemaSidebar, Record<string, string>>;

type Warna = (typeof WARNA)[TemaSidebar];

function Logo() {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
      <GraduationCap className="size-5" aria-hidden="true" />
    </span>
  );
}

function Brand({ warna, ringkas = false }: { warna: Warna; ringkas?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Logo />
      {!ringkas && (
        <div className="flex min-w-0 flex-col leading-tight">
          <span className={`text-[15px] font-bold ${warna.namaApp}`}>SkripsiLens</span>
          <span className={`text-xs ${warna.subApp}`}>Asisten Kaprodi</span>
        </div>
      )}
    </div>
  );
}

/** Label menu yang muncul di samping ikon saat sidebar ringkas (ditempatkan fixed agar tidak terpotong scroll). */
type Petunjuk = { label: string; top: number } | null;

type NavLinksProps = {
  peran: Peran;
  pathname: string;
  activeSection: string;
  badge: BadgeSidebar;
  warna: Warna;
  ringkas: boolean;
  onNavigate: (item: NavItem) => void;
  onPetunjuk: (p: Petunjuk) => void;
};

function NavLinks({ peran, pathname, activeSection, badge, warna, ringkas, onNavigate, onPetunjuk }: NavLinksProps) {
  // Menu disaring per peran. Ini hanya tampilan; halaman dan aksinya tetap diperiksa di server.
  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => !item.izin || punyaIzin(peran, item.izin)),
  })).filter((g) => g.items.length > 0);

  function tampilkanPetunjuk(label: string, el: HTMLElement) {
    if (!ringkas) return;
    const r = el.getBoundingClientRect();
    onPetunjuk({ label, top: r.top + r.height / 2 });
  }

  return (
    <nav aria-label="Navigasi utama" className="flex flex-col">
      {groups.map((group, i) => (
        <div
          key={group.title}
          className={`flex flex-col gap-0.5 ${i > 0 ? `mt-4 border-t pt-4 ${warna.garis}` : ""}`}
        >
          {ringkas ? (
            <span className="sr-only">{group.title}</span>
          ) : (
            <span className={`px-3 pb-2 text-[11px] font-medium uppercase tracking-[0.08em] ${warna.judul}`}>
              {group.title}
            </span>
          )}
          {group.items.map((item) => {
            const active = isItemActive(item, pathname, activeSection);
            const Icon = item.icon;
            const jumlah = badge[item.href] ?? 0;
            const labelAria = jumlah > 0 ? `${item.label} (${jumlah} perlu perhatian)` : undefined;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  onPetunjuk(null);
                  onNavigate(item);
                }}
                onMouseEnter={(e) => tampilkanPetunjuk(item.label, e.currentTarget)}
                onMouseLeave={() => onPetunjuk(null)}
                onFocus={(e) => tampilkanPetunjuk(item.label, e.currentTarget)}
                onBlur={() => onPetunjuk(null)}
                aria-current={active ? "page" : undefined}
                aria-label={ringkas ? (labelAria ?? item.label) : labelAria}
                className={`relative flex min-h-11 items-center rounded-xl text-sm transition-colors ${
                  ringkas ? "justify-center" : "gap-3 px-3"
                } ${active ? warna.aktif : `font-medium ${warna.item}`}`}
              >
                <span className="relative flex shrink-0">
                  <Icon className="size-[18px]" aria-hidden="true" />
                  {ringkas && jumlah > 0 && (
                    <span
                      aria-hidden="true"
                      className={`absolute -top-1 -right-1 size-2 rounded-full bg-orange-500 ring-2 ${warna.cincinTitik}`}
                    />
                  )}
                </span>
                {!ringkas && <span className="flex-1 truncate">{item.label}</span>}
                {!ringkas && jumlah > 0 && (
                  <span
                    aria-hidden="true"
                    className="flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-500 px-1.5 text-[11px] font-semibold text-white"
                  >
                    {jumlah > 99 ? "99+" : jumlah}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

type BagianBawahProps = {
  pengguna: PenggunaSidebar;
  warna: Warna;
  tema: TemaSidebar;
  ringkas: boolean;
  onGantiTema: () => void;
  onNavigate: () => void;
  onPetunjuk: (p: Petunjuk) => void;
};

/** Akun, tema, dan logout di bagian paling bawah sidebar. */
function BagianBawah({ pengguna, warna, tema, ringkas, onGantiTema, onNavigate, onPetunjuk }: BagianBawahProps) {
  const inisial = pengguna.nama
    .split(" ")
    .slice(0, 2)
    .map((k) => k[0])
    .join("")
    .toUpperCase();

  const petunjuk = (label: string) => ({
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
      if (!ringkas) return;
      const r = e.currentTarget.getBoundingClientRect();
      onPetunjuk({ label, top: r.top + r.height / 2 });
    },
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      if (!ringkas) return;
      const r = e.currentTarget.getBoundingClientRect();
      onPetunjuk({ label, top: r.top + r.height / 2 });
    },
    onMouseLeave: () => onPetunjuk(null),
    onBlur: () => onPetunjuk(null),
  });

  const labelTema = tema === "gelap" ? "Tema terang" : "Tema gelap";
  const IkonTema = tema === "gelap" ? Sun : Moon;
  const kelasBaris = `flex min-h-11 w-full items-center rounded-xl text-sm font-medium transition-colors ${
    ringkas ? "justify-center" : "gap-3 px-3"
  }`;

  return (
    <div className={`mt-auto flex flex-col gap-0.5 border-t pt-4 ${warna.garis}`}>
      <Link
        href="/akun"
        onClick={() => {
          onPetunjuk(null);
          onNavigate();
        }}
        aria-label={ringkas ? `Akun saya: ${pengguna.nama}` : undefined}
        {...petunjuk("Akun saya")}
        className={`flex min-h-12 items-center rounded-xl transition-colors ${ringkas ? "justify-center" : "gap-3 px-2"} ${warna.item}`}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
          {inisial}
        </span>
        {!ringkas && (
          <span className="flex min-w-0 flex-col leading-tight">
            <span className={`truncate text-[13px] font-semibold ${warna.namaApp}`}>{pengguna.nama}</span>
            <span className={`truncate text-xs ${warna.subApp}`}>{LABEL_PERAN[pengguna.peran]}</span>
          </span>
        )}
      </Link>
      <button
        type="button"
        onClick={onGantiTema}
        aria-label={ringkas ? labelTema : undefined}
        {...petunjuk(labelTema)}
        className={`${kelasBaris} ${warna.item}`}
      >
        <IkonTema className="size-[18px] shrink-0" aria-hidden="true" />
        {!ringkas && labelTema}
      </button>
      <form action={keluar} className="flex">
        <button
          type="submit"
          aria-label={ringkas ? "Keluar" : undefined}
          {...petunjuk("Keluar")}
          className={`${kelasBaris} ${warna.keluar}`}
        >
          <LogOut className="size-[18px] shrink-0" aria-hidden="true" />
          {!ringkas && "Keluar"}
        </button>
      </form>
    </div>
  );
}

type SidebarProps = {
  pengguna: PenggunaSidebar;
  badge?: BadgeSidebar;
  /** Nilai awal dari cookie, supaya tampilan pertama dari server sudah sesuai pilihan terakhir. */
  ringkasAwal?: boolean;
  temaAwal?: TemaSidebar;
};

export default function Sidebar({ pengguna, badge = {}, ringkasAwal = false, temaAwal = "terang" }: SidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState(DEFAULT_SECTION);
  const [ringkas, setRingkas] = useState(ringkasAwal);
  const [tema, setTema] = useState<TemaSidebar>(temaAwal);
  const [petunjuk, setPetunjuk] = useState<Petunjuk>(null);
  const warna = WARNA[tema];

  function handleNavigate(item: NavItem) {
    if (item.kind === "section") setActiveSection(item.href);
    setOpen(false);
  }

  function gantiRingkas() {
    const baru = !ringkas;
    setRingkas(baru);
    setPetunjuk(null);
    simpanCookie(COOKIE_SIDEBAR_RINGKAS, baru ? "1" : "0");
  }

  function gantiTema() {
    const baru: TemaSidebar = tema === "gelap" ? "terang" : "gelap";
    setTema(baru);
    simpanCookie(COOKIE_SIDEBAR_TEMA, baru);
  }

  useEffect(() => {
    if (!open) return;

    const desktop = window.matchMedia("(min-width: 64rem)");

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    function handleScreenChange() {
      if (desktop.matches) setOpen(false);
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    desktop.addEventListener("change", handleScreenChange);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
      desktop.removeEventListener("change", handleScreenChange);
    };
  }, [open]);

  const LabelRingkas = ringkas ? "Lebarkan sidebar" : "Ringkas sidebar";
  const IkonRingkas = ringkas ? PanelLeftOpen : PanelLeftClose;

  return (
    <MotionConfig reducedMotion="user">
      <div className="contents print:hidden">
        <aside
          data-sidebar={ringkas ? "ringkas" : "lebar"}
          data-tema-sidebar={tema}
          className={`fixed inset-y-0 left-0 z-30 hidden flex-col overflow-x-hidden overflow-y-auto py-6 transition-[width] duration-200 lg:flex ${
            ringkas ? "w-[76px] px-3" : "w-64 px-4"
          } ${warna.panel}`}
        >
          <div className={`mb-7 flex items-center ${ringkas ? "flex-col gap-3" : "justify-between pl-1"}`}>
            <Brand warna={warna} ringkas={ringkas} />
            <button
              type="button"
              onClick={gantiRingkas}
              aria-label={LabelRingkas}
              title={LabelRingkas}
              aria-expanded={!ringkas}
              className={`flex size-9 items-center justify-center rounded-lg transition-colors ${warna.tombol}`}
            >
              <IkonRingkas className="size-[18px]" aria-hidden="true" />
            </button>
          </div>
          <NavLinks
            peran={pengguna.peran}
            pathname={pathname}
            activeSection={activeSection}
            badge={badge}
            warna={warna}
            ringkas={ringkas}
            onNavigate={handleNavigate}
            onPetunjuk={setPetunjuk}
          />
          <div className="mt-6 flex flex-1 flex-col">
            <BagianBawah
              pengguna={pengguna}
              warna={warna}
              tema={tema}
              ringkas={ringkas}
              onGantiTema={gantiTema}
              onNavigate={() => setOpen(false)}
              onPetunjuk={setPetunjuk}
            />
          </div>
        </aside>

        {ringkas && petunjuk && (
          <div
            role="tooltip"
            className="pointer-events-none fixed left-[84px] z-50 hidden -translate-y-1/2 rounded-lg bg-neutral-900 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white shadow-lg lg:block"
            style={{ top: petunjuk.top }}
          >
            {petunjuk.label}
          </div>
        )}

        <header className="sticky top-0 z-30 flex h-15 items-center justify-between border-b border-neutral-200 bg-white px-4 lg:hidden">
          <Brand warna={WARNA.terang} />
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Buka menu"
            aria-expanded={open}
            aria-controls="mobile-drawer"
            className="relative flex size-11 items-center justify-center rounded-lg text-neutral-900 hover:bg-neutral-100"
          >
            <Menu className="size-[22px]" aria-hidden="true" />
            {Object.values(badge).some((n) => n > 0) && (
              <span aria-hidden="true" className="absolute top-2.5 right-2.5 size-2 rounded-full bg-orange-500 ring-2 ring-white" />
            )}
          </button>
        </header>

        <AnimatePresence>
          {open && (
            <motion.div
              key="overlay"
              aria-hidden="true"
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-neutral-900/40 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />
          )}
          {open && (
            <motion.aside
              key="drawer"
              id="mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi"
              data-tema-sidebar={tema}
              className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto px-4 pt-3 pb-6 shadow-xl lg:hidden ${warna.panel}`}
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.25, ease: "easeOut" }}
            >
              <div className="mb-6 flex h-12 items-center justify-between pl-1">
                <Brand warna={warna} />
                <button
                  type="button"
                  autoFocus
                  onClick={() => setOpen(false)}
                  aria-label="Tutup menu"
                  className={`flex size-11 items-center justify-center rounded-lg ${warna.tombol}`}
                >
                  <X className="size-[22px]" aria-hidden="true" />
                </button>
              </div>
              <NavLinks
                peran={pengguna.peran}
                pathname={pathname}
                activeSection={activeSection}
                badge={badge}
                warna={warna}
                ringkas={false}
                onNavigate={handleNavigate}
                onPetunjuk={setPetunjuk}
              />
              <div className="mt-6 flex flex-1 flex-col">
                <BagianBawah
                  pengguna={pengguna}
                  warna={warna}
                  tema={tema}
                  ringkas={false}
                  onGantiTema={gantiTema}
                  onNavigate={() => setOpen(false)}
                  onPetunjuk={setPetunjuk}
                />
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
