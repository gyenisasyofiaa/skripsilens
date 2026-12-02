/** Cookie pilihan tampilan sidebar. Dibaca di server agar tampilan pertama tidak berkedip. */
export const COOKIE_SIDEBAR_RINGKAS = "skripsilens_sidebar_ringkas";
export const COOKIE_SIDEBAR_TEMA = "skripsilens_sidebar_tema";

export type TemaSidebar = "terang" | "gelap";

export const bacaTemaSidebar = (nilai: string | undefined): TemaSidebar => (nilai === "gelap" ? "gelap" : "terang");
