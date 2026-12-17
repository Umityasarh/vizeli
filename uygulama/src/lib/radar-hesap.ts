/*
 * Sitedeki Randevu Radarı kartının hesabı (site/index.html, VZ.radarRun), aynı kurallarla:
 *  - Aynı ülke için 60 dakika içindeki duyurular tek açılış sayılır.
 *  - Bir günün rengi o günkü en güçlü türdür: açıldı > bekleme listesi > açık görüldü.
 *  - Sonraki açılış tahmini, en az 5 farklı açılış günü varsa ortalama aralıktan hesaplanır.
 *  - Vizeli ekibinin girdiği tahmin ("t"), yoksa haftalık tahmin dosyası öne çıkar.
 * Saatler telefonun saat dilimindedir.
 */
import type { Radar, Tur } from '@/lib/radar';

export type Kisa = 'o' | 'w' | 's';
const KISA: Record<Tur, Kisa> = { open: 'o', waitlist: 'w', seen: 's' };
const GUC: Record<Kisa, number> = { s: 1, w: 2, o: 3 };
const GUCTEN: Record<number, Kisa> = { 1: 's', 2: 'w', 3: 'o' };

export type Acilis = { t: Date; t2: Date; k: Kisa; r: number; c: string[]; d: string[]; v: boolean };

export type VizeliTahmin = { gunler: string[]; metin: string };

export type UlkeAnaliz = {
  ad: string;
  op: string;
  acilislar: Acilis[];
  gunTuru: Record<string, Kisa>;
  ekipGunu: Set<string>;
  uyeGunu: Set<string>;
  gunler: string[];
  hafta: number[];
  saat: number[];
  aralik: number | null;
  son: Acilis | null;
  son30: number;
  tahmin: Date | null;
  vizeliTahmin: VizeliTahmin | null;
};

const iki = (n: number) => String(n).padStart(2, '0');
export const gunAnahtari = (d: Date) => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
export const gunBasi = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const isoGun = (s: string) => {
  const [y, m, g] = s.split('-').map(Number);
  return new Date(y, m - 1, g);
};

/* İndeksi tek başına en yüksek olan (eşitlik varsa -1) */
export function tekEnYuksek(a: number[]): number {
  const m = Math.max(...a);
  const i = a.indexOf(m);
  return m > 0 && a.indexOf(m, i + 1) < 0 ? i : -1;
}

/* Radardaki en eski duyurunun ayı: ay grafiği buradan başlar */
export function baslangicAyi(r: Radar): Date {
  let en = Infinity;
  for (const o of r.olaylar) {
    const ms = Date.parse(o.posted_at);
    if (ms < en) en = ms;
  }
  const d = Number.isFinite(en) ? new Date(en) : new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

/* Açılış görülen ülkelerin adları (Türkçe, veride geldiği gibi) */
export function acilisliUlkeler(r: Radar): string[] {
  const adlar = new Set<string>();
  const slugAd = new Map(r.katalog.map((k) => [k.slug, k.name] as const));
  r.ulkeler.forEach((u) => slugAd.set(u.slug, u.name));
  r.olaylar.forEach((o) => {
    const ad = slugAd.get(o.country);
    if (ad) adlar.add(ad);
  });
  r.ekip.forEach((g) => g.tur !== 't' && adlar.add(g.ulke));
  return [...adlar];
}

/* Sitede ilk açılışta seçilen ülke: en son hareketi olan */
export function varsayilanUlke(r: Radar): string | null {
  let en: { ad: string; t: number } | null = null;
  for (const ad of acilisliUlkeler(r)) {
    const a = ulkeAnaliz(r, ad);
    if (a.son && (!en || a.son.t2.getTime() > en.t)) en = { ad, t: a.son.t2.getTime() };
  }
  return en?.ad ?? null;
}

export function ulkeAnaliz(r: Radar, ad: string, simdi = new Date()): UlkeAnaliz {
  const bugun = gunBasi(simdi);
  const kat = r.ulkeler.find((u) => u.name === ad) ?? r.katalog.find((k) => k.name === ad);
  const slug = kat?.slug;
  type Ham = { t: Date; k: Kisa; c: string[]; d: string[]; v: boolean };
  const ham: Ham[] = [];
  if (slug)
    r.olaylar
      .filter((o) => o.country === slug)
      .forEach((o) => ham.push({ t: new Date(o.posted_at), k: KISA[o.kind], c: o.cities ?? [], d: o.dates ?? [], v: false }));
  r.ekip
    .filter((g) => g.ulke === ad && g.tur !== 't')
    .forEach((g) => ham.push({ t: new Date(g.zaman * 1000), k: g.tur as Kisa, c: g.sehirler ?? [], d: g.aylar ?? [], v: true }));
  ham.sort((a, b) => a.t.getTime() - b.t.getTime());

  const A: Acilis[] = [];
  for (const x of ham) {
    const l = A[A.length - 1];
    if (l && x.t.getTime() - l.t2.getTime() <= 3_600_000) {
      l.t2 = x.t;
      l.k = x.k;
      l.r = Math.max(l.r, GUC[x.k]);
      if (x.v) l.v = true;
      x.c.forEach((q) => !l.c.includes(q) && l.c.push(q));
      x.d.forEach((q) => !l.d.includes(q) && l.d.push(q));
    } else A.push({ t: x.t, t2: x.t, k: x.k, r: GUC[x.k], c: [...x.c], d: [...x.d], v: x.v });
  }

  const gucler: Record<string, number> = {};
  const ekipGunu = new Set<string>();
  A.forEach((o) => {
    const k = gunAnahtari(o.t);
    gucler[k] = Math.max(gucler[k] ?? 0, o.r);
    if (o.v) ekipGunu.add(k);
  });
  const gunTuru: Record<string, Kisa> = {};
  Object.entries(gucler).forEach(([k, v]) => (gunTuru[k] = GUCTEN[v]));
  const gunler = Object.keys(gucler).sort();

  const hafta = [0, 0, 0, 0, 0, 0, 0];
  const saat = new Array<number>(24).fill(0);
  A.forEach((o) => {
    hafta[(o.t.getDay() + 6) % 7]++;
    saat[o.t.getHours()]++;
  });
  const n = gunler.length;
  const aralik = n >= 5 ? (isoGun(gunler[n - 1]).getTime() - isoGun(gunler[0]).getTime()) / 86_400_000 / (n - 1) : null;
  const son = A[A.length - 1] ?? null;
  const son30 = A.filter((o) => (bugun.getTime() - gunBasi(o.t).getTime()) / 86_400_000 < 30).length;
  let tahmin: Date | null = null;
  if (aralik != null && son) {
    tahmin = gunBasi(son.t);
    tahmin.setDate(tahmin.getDate() + Math.round(aralik));
  }

  /* Vizeli tahmini: ekibin girdiği (bugün ya da sonrasını içeren en yeni), yoksa haftalık dosya */
  let vizeliTahmin: VizeliTahmin | null = null;
  const vt = r.ekip
    .filter((g) => g.tur === 't' && g.ulke === ad && (g.aylar ?? []).some((q) => q.length === 10 && isoGun(q) >= bugun))
    .sort((a, b) => b.zaman - a.zaman)[0];
  if (vt) {
    const gd = vt.aylar.filter((q) => q.length === 10).sort();
    vizeliTahmin = { gunler: gd, metin: vt.not ?? (vt.sehirler ?? []).join(', ') };
  } else {
    const T = r.tahmin;
    const x = T?.ulkeler?.[ad];
    if (T && x && isoGun(T.bit) >= bugun) vizeliTahmin = { gunler: [...(x.g ?? [])].sort(), metin: x.m };
  }

  const uyeGunu = new Set<string>();
  r.bildirimler.filter((b) => b.ulke === ad).forEach((b) => uyeGunu.add(gunAnahtari(new Date(b.zaman * 1000))));

  return { ad, op: kat?.operator ?? '', acilislar: A, gunTuru, ekipGunu, uyeGunu, gunler, hafta, saat, aralik, son, son30, tahmin, vizeliTahmin };
}

/* Bir ayın açılışlarını türlere ayırır (çubuk grafiğin renkli dilimleri) */
export function turSayilari(L: Acilis[]): Record<Kisa, number> {
  const n: Record<Kisa, number> = { o: 0, w: 0, s: 0 };
  L.forEach((o) => n[GUCTEN[o.r]]++);
  return n;
}
