import { CircleHelp, Database, FilePlus, History, LayoutDashboard, Library, SlidersHorizontal } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  kind: "section" | "page";
};

export type NavGroup = {
  title: string;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Beranda",
    items: [
      { label: "Ringkasan", href: "/#ringkasan", icon: LayoutDashboard, kind: "section" },
      { label: "Pengajuan Terbaru", href: "/#terbaru", icon: History, kind: "section" },
      { label: "Panduan", href: "/#panduan", icon: CircleHelp, kind: "section" },
    ],
  },
  {
    title: "Analisis",
    items: [{ label: "Analisis Baru", href: "/analisis/baru", icon: FilePlus, kind: "page" }],
  },
  {
    title: "Syarat Prodi",
    items: [
      { label: "Pengaturan Syarat", href: "/pengaturan", icon: SlidersHorizontal, kind: "page" },
      { label: "Data Akademik", href: "/data-akademik", icon: Database, kind: "page" },
    ],
  },
  {
    title: "Referensi",
    items: [{ label: "Judul Terdahulu", href: "/judul-terdahulu", icon: Library, kind: "page" }],
  },
];