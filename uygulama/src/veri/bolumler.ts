import { router } from 'expo-router';

/* Sitedeki bölüm sekmeleri (vizeli.online nav.tabs): anahtar, renk, simge. Sıra sitenin telefonda gösterdiği sıra. Siteden üretildi. */
export type BolumAnahtar = "plan" | "merkez" | "atama" | "basvuru" | "evrak" | "sigorta" | "butce" | "rota" | "ucak" | "arac" | "cascade" | "kapida" | "ukusa" | "rehber";
export type Bolum = { k: BolumAnahtar; renk: string; ikon: string };

export const BOLUMLER: Bolum[] = [
  { k: "plan", renk: "#6a35c9", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/><path d=\"M12 12l6-6\"/><circle cx=\"12\" cy=\"12\" r=\"1\" fill=\"currentColor\"/></svg>" },
  { k: "merkez", renk: "#6d4aff", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z\"/><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"/></svg>" },
  { k: "atama", renk: "#e8821a", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/></svg>" },
  { k: "basvuru", renk: "#9333ea", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z\"/><path d=\"M14 3v5h5M9 13h6M9 17h4\"/></svg>" },
  { k: "evrak", renk: "#db2777", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\"/><path d=\"M9 4V3h6v1M9 13l2 2 4-4\"/></svg>" },
  { k: "sigorta", renk: "#0891b2", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z\"/><path d=\"M9 12l2 2 4-4\"/></svg>" },
  { k: "butce", renk: "#16a34a", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"5\" y=\"3\" width=\"14\" height=\"18\" rx=\"3\"/><path d=\"M8 7h8M8 12h2M12 12h2M8 16h2M12 16h2\"/></svg>" },
  { k: "rota", renk: "#f59e0b", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"6\" cy=\"19\" r=\"2\"/><circle cx=\"18\" cy=\"5\" r=\"2\"/><path d=\"M8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16\"/></svg>" },
  { k: "ucak", renk: "#2563eb", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 16l20-6-3-2-7 2-6-6H4l3 7-3 1-2-2H1l1 6z\"/></svg>" },
  { k: "arac", renk: "#d97706", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2.5\"/><circle cx=\"8.5\" cy=\"11\" r=\"2\"/><path d=\"M5.5 16c.6-1.5 1.7-2.2 3-2.2s2.4.7 3 2.2M14 10h4M14 13.5h3\"/></svg>" },
  { k: "cascade", renk: "#0ea5e9", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 20h4v-5h4v-5h4V5h4\"/></svg>" },
  { k: "kapida", renk: "#0d9488", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18\"/></svg>" },
  { k: "ukusa", renk: "#dc2626", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 21V4M5 4h11l-2 4 2 4H5\"/></svg>" },
  { k: "rehber", renk: "#475569", ikon: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z\"/><path d=\"M4 21V5M9 8h6\"/></svg>" },
];

/* Bir bölüme git: alt menüde sekmesi olan bölüm o sekmede, öteki bölümler sitenin sayfasıyla uygulamanın içinde açılır. */
export function bolumAc(bolum: string, hedef?: string) {
  if (bolum === 'plan') return router.navigate('/radar');
  if (bolum === 'butce') return router.navigate('/butce');
  if (bolum === 'ucak') return router.navigate('/bilet');
  router.push({ pathname: '/site/[bolum]', params: hedef ? { bolum, hedef } : { bolum } });
}
