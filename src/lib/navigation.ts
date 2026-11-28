import { BrainCircuit, CircleHelp, Database, FilePlus, History, LayoutDashboard, Library, ListChecks, SlidersHorizontal, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Izin } from "@/lib/izin";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  kind: "section" | "page";
  /** Menu hanya tampil untuk peran yang punya izin ini. */
  izin?: Izin;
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
    items: [
      { label: "Daftar Pengajuan", href: "/pengajuan", icon: ListChecks, kind: "page" },
      { label: "Pengajuan Baru", href: "/analisis/baru", icon: FilePlus, kind: "page", izin: "pengajuan:buat" },
    ],
  },
  {
    title: "Syarat Prodi",
    items: [
      { label: "Pengaturan Syarat", href: "/pengaturan", icon: SlidersHorizontal, kind: "page", izin: "pengaturan:kelola" },
      { label: "Data Akademik", href: "/data-akademik", icon: Database, kind: "page" },
    ],
  },
  {
    title: "Sistem Pakar",
    items: [{ label: "Basis Aturan", href: "/basis-aturan", icon: BrainCircuit, kind: "page", izin: "aturan:lihat" }],
  },
  {
    title: "Referensi",
    items: [{ label: "Judul Terdahulu", href: "/judul-terdahulu", icon: Library, kind: "page" }],
  },
  {
    title: "Administrasi",
    items: [{ label: "Kelola Pengguna", href: "/pengguna", icon: Users, kind: "page", izin: "pengguna:kelola" }],
  },
];