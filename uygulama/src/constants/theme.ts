/* Vizeli renkleri ve yazı tipleri: sitenin (vizeli.online, site/index.html) açık ve koyu temasından alındı.
 * Telefon koyu moddaysa site de uygulama da koyu mora geçer. */

export const Colors = {
  light: {
    text: '#1e1530',
    background: '#f7f5fb',
    backgroundElement: '#ffffff',
    backgroundSelected: '#f0eaff',
    textSecondary: '#655c7a',
    line: '#e8e3f0',
    brand: '#6a35c9',
    brandText: '#ffffff',
    brandSoft: '#f0eaff',
    sun: '#ffc93c',
    navy: '#2a1850',
    ok: '#13794b',
    bad: '#b3362d',
    acik: '#16a34a',
    acikYazi: '#ffffff',
    bekleme: '#f59e0b',
    beklemeYazi: '#3a2500',
    gorulen: '#1d4ed8',
    gorulenZemin: '#dbeafe',
    tahminZemin: '#f3e8ff',
    tahminYazi: '#6d28d9',
    tahminCizgi: '#8b5cf6',
    golge: '#2a1850',
    hero: ['#2a1850', '#3d2676', '#5b3a9a'],
  },
  dark: {
    /* Koyu tema: sitenin koyu moru (site/index.html, prefers-color-scheme: dark). Ümit 1 Ocak 2027'de seçti;
       "insanın içini açsın" dedi, beğenmezse lib/gorunum.tsx'de VARSAYILAN = 'acik' ile uygulama hep açık açılır. */
    text: '#ffffff',
    background: '#3d3266',
    backgroundElement: '#4b3f7a',
    backgroundSelected: '#584a8c',
    textSecondary: '#d6cdee',
    line: '#65579c',
    brand: '#c4a8ff',
    brandText: '#18122b',
    brandSoft: '#584a8c',
    sun: '#ffc93c',
    navy: '#2e2552',
    ok: '#69d49c',
    bad: '#ff9a92',
    acik: '#34d399',
    acikYazi: '#06281b',
    bekleme: '#fbbf24',
    beklemeYazi: '#2a1d00',
    gorulen: '#d6e6ff',
    gorulenZemin: '#2a4c86',
    tahminZemin: '#544585',
    tahminYazi: '#ddd0ff',
    tahminCizgi: '#a78bfa',
    golge: '#000000',
    hero: ['#36246a', '#4a2f8a', '#6e48c4'],
  },
} as const;

export type ThemeColor = Exclude<keyof typeof Colors.light & keyof typeof Colors.dark, 'hero'>;

/* Sitedeki yazı tipleri: başlıklar Bricolage Grotesque, metin Nunito Sans (ikisi de SIL Open Font License).
 * React Native'de kalınlık yazı tipi dosyasıyla seçilir; bu yüzden her kalınlığın kendi adı var. */
export const Yazi = {
  baslik: { 600: 'BricolageGrotesque_600SemiBold', 700: 'BricolageGrotesque_700Bold', 800: 'BricolageGrotesque_800ExtraBold' },
  govde: { 400: 'NunitoSans_400Regular', 500: 'NunitoSans_500Medium', 600: 'NunitoSans_600SemiBold', 700: 'NunitoSans_700Bold', 800: 'NunitoSans_800ExtraBold' },
} as const;

export function yaziAilesi(tur: 'baslik' | 'govde', kalinlik: number | string | undefined): string {
  const k = Number(kalinlik === 'bold' ? 700 : kalinlik === 'normal' || kalinlik == null ? 400 : kalinlik);
  if (tur === 'baslik') return k >= 800 ? Yazi.baslik[800] : k >= 700 ? Yazi.baslik[700] : Yazi.baslik[600];
  return k >= 800 ? Yazi.govde[800] : k >= 700 ? Yazi.govde[700] : k >= 600 ? Yazi.govde[600] : k >= 500 ? Yazi.govde[500] : Yazi.govde[400];
}

/* Sitedeki --shadow: 0 1px 2px rgba(42,24,80,.06), 0 6px 20px rgba(42,24,80,.06) */
export const Golge = { boxShadow: '0 1px 2px rgba(42,24,80,0.06), 0 6px 20px rgba(42,24,80,0.08)' } as const;

/* Sitedeki sekme renkleri (nav.tabs, --c) */
export const SekmeRenk = {
  radar: '#6a35c9',
  merkez: '#6d4aff',
  bekleme: '#e8821a',
  basvuru: '#9333ea',
  evrak: '#db2777',
  sigorta: '#0891b2',
  butce: '#16a34a',
  cascade: '#0ea5e9',
  karne: '#d97706',
  kapida: '#0d9488',
  ukusa: '#dc2626',
  rehber: '#475569',
} as const;

export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 } as const;

export const MaxContentWidth = 720;
