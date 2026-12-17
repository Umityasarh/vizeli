/*
 * Kalış hakkı (90/180 ya da vizedeki gün sayısı) ve vize kademesi hesabı.
 * Sitedeki hesapla aynı kural (site/index.html, "90/180" ve "cascade" bölümleri); ekran metni içermez.
 * Tarihler "YYYY-AA-GG"; giriş ve çıkış günü kalışa dahildir.
 */

export type Kalis = { giris: string; cikis: string };
export type Kural =
  | { tur: 'schengen' }
  | { tur: 'vize'; bas: string; bit: string; gun: number; giris: number } // giris 0 = çok giriş
  | { tur: 'ozel'; n: number; m: number };
export type Vize = { id: string; ulke: string; tip: 'tek' | 'cok'; bas: string; bit: string; uygun: boolean };

/* ---- gün sayıları ---- */
export function gunNo(iso: string): number {
  return Math.round(Date.parse(`${iso}T00:00:00Z`) / 86400000);
}
export function isoGun(n: number): string {
  return new Date(n * 86400000).toISOString().slice(0, 10);
}
export function gecerliIso(iso: string | undefined | null): iso is string {
  return !!iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) && Number.isFinite(Date.parse(`${iso}T00:00:00Z`));
}

/* Kalışların kapsadığı günler (üst üste binen kalış iki kez sayılmaz) */
function gunler(kalislar: Kalis[]): Set<number> {
  const s = new Set<number>();
  for (const k of kalislar) {
    const a = gunNo(k.giris);
    const b = gunNo(k.cikis);
    for (let d = a; d <= b && d - a < 5000; d++) s.add(d);
  }
  return s;
}

/* Bir günde, o gün dahil son M günde kaç gün içeride bulunulmuş */
function sayi(gun: number, s: Set<number>, m: number): number {
  let c = 0;
  for (let i = 0; i < m; i++) if (s.has(gun - i)) c++;
  return c;
}

export function sinir(k: Kural): { n: number; m: number } {
  return k.tur === 'ozel' ? { n: k.n, m: k.m } : { n: 90, m: 180 };
}

/* Kural eksik ya da hatalıysa neden; değilse null */
export function kuralHatasi(k: Kural): 'ozel' | 'vize' | null {
  if (k.tur === 'ozel' && (!(k.n > 0) || !(k.m > 0) || k.n > k.m)) return 'ozel';
  if (k.tur === 'vize' && (!gecerliIso(k.bas) || !gecerliIso(k.bit) || !(k.gun > 0) || gunNo(k.bit) < gunNo(k.bas))) return 'vize';
  return null;
}

type Vz = { a: number; b: number; g: number; e: number };
const vz = (k: Kural): Vz | null => (k.tur === 'vize' && !kuralHatasi(k) ? { a: gunNo(k.bas), b: gunNo(k.bit), g: k.gun, e: k.giris } : null);

function vizeKullanilan(s: Set<number>, v: Vz, kadar?: number): number {
  let c = 0;
  for (let d = v.a; d <= v.b && (kadar === undefined || d <= kadar); d++) if (s.has(d)) c++;
  return c;
}
function vizeGirisSayisi(kalislar: Kalis[], v: Vz): number {
  return kalislar.filter((x) => {
    const a = gunNo(x.giris);
    return a >= v.a && a <= v.b;
  }).length;
}

/* O gün içeride olmak kurala uyuyor mu */
function uygun(gun: number, s: Set<number>, k: Kural): boolean {
  const L = sinir(k);
  if (sayi(gun, s, L.m) > L.n) return false;
  const v = vz(k);
  if (v) {
    if (gun < v.a || gun > v.b) return false;
    if (vizeKullanilan(s, v, gun) > v.g) return false;
  }
  return true;
}

/* Bu tarihte girilirse kaç gün kalınabilir (0: giriş hakkı yok) */
export function enFazlaKalis(giris: string, kalislar: Kalis[], k: Kural): number {
  if (kuralHatasi(k)) return 0;
  const g = gunNo(giris);
  const v = vz(k);
  const icerde = gunler(kalislar).has(g);
  if (v && v.e > 0 && !icerde && vizeGirisSayisi(kalislar, v) >= v.e) return 0;
  const s = gunler(kalislar);
  const ust = Math.max(sinir(k).m, 400);
  let n = 0;
  for (let t = 0; t < ust; t++) {
    s.add(g + t);
    if (!uygun(g + t, s, k)) break;
    n++;
  }
  return n;
}

/* Bugünden sonra giriş hakkının açıldığı ilk gün; yoksa null */
export function ilkGirisGunu(bugun: string, kalislar: Kalis[], k: Kural): string | null {
  if (kuralHatasi(k)) return null;
  const g = gunNo(bugun);
  const ust = Math.max(sinir(k).m, 400);
  for (let q = 1; q <= ust; q++) {
    const d = isoGun(g + q);
    if (enFazlaKalis(d, kalislar, k) > 0) return d;
  }
  return null;
}

export type Ozet = {
  hata: 'ozel' | 'vize' | null;
  icerde: boolean;
  kalabilir: number; // bugün girilirse (içerideysen: bugünden itibaren)
  enGecCikis: string | null;
  ilkGiris: string | null; // kalabilir 0 ise
  kullanilan: number; // son M günde
  m: number;
  n: number;
  vize?: { kullanilan: number; hak: number; giris: number; girisHakki: number; bitti: boolean; bit: string };
  serit: boolean[]; // son M gün, eskiden yeniye, her eleman bir gün
};

export function ozet(bugun: string, kalislar: Kalis[], k: Kural): Ozet {
  const L = sinir(k);
  const hata = kuralHatasi(k);
  const s = gunler(kalislar);
  const g = gunNo(bugun);
  const kalabilir = hata ? 0 : enFazlaKalis(bugun, kalislar, k);
  const serit: boolean[] = [];
  const m = L.m > 0 ? L.m : 180;
  for (let i = m - 1; i >= 0; i--) serit.push(s.has(g - i));
  const v = vz(k);
  return {
    hata,
    icerde: s.has(g),
    kalabilir,
    enGecCikis: kalabilir ? isoGun(g + kalabilir - 1) : null,
    ilkGiris: !hata && !kalabilir ? ilkGirisGunu(bugun, kalislar, k) : null,
    kullanilan: sayi(g, s, m),
    m,
    n: L.n,
    vize: v
      ? {
          kullanilan: vizeKullanilan(s, v),
          hak: v.g,
          giris: vizeGirisSayisi(kalislar, v),
          girisHakki: v.e,
          bitti: g > v.b,
          bit: isoGun(v.b),
        }
      : undefined,
    serit,
  };
}

/* ---- Vize kademesi (AB'nin Türkiye için kademeli vize kuralı, 29.07.2025) ---- */
export type Kademe = 0 | 1 | 2 | 3 | 4 | 5; // 0: henüz vize yok
export type KademeSonuc = { simdiki: Kademe; siradaki: Kademe; durum: 'vizeYok' | 'uygunDegil' | 'enUst' | 'son3' | 'son1' | 'son3yil2' | 'son3yil1' | 'son3yil0' };

export function vizeGunu(v: Vize): number {
  return gunNo(v.bit) - gunNo(v.bas) + 1;
}
export function vizeKademesi(v: Vize): Kademe {
  const n = vizeGunu(v);
  if (n >= 1500) return 5;
  if (n >= 900) return 4;
  if (n >= 300 && v.tip === 'cok') return 3;
  if (n >= 150 && v.tip === 'cok') return 2;
  return 1;
}

export function kademe(vizeler: Vize[], bugun: string): KademeSonuc {
  const L = vizeler.filter((v) => gecerliIso(v.bas) && gecerliIso(v.bit)).sort((a, b) => (a.bas < b.bas ? -1 : a.bas > b.bas ? 1 : 0));
  if (!L.length) return { simdiki: 0, siradaki: 1, durum: 'vizeYok' };
  const son = L[L.length - 1];
  const cur = vizeKademesi(son);
  const sinir3 = isoGun(gunNo(bugun) - 1096);
  const n3 = L.filter((v) => v.uygun && v.bas >= sinir3).length;
  if (!son.uygun) return { simdiki: cur, siradaki: cur, durum: 'uygunDegil' };
  if (cur >= 5) return { simdiki: cur, siradaki: 5, durum: 'enUst' };
  if (cur === 4) return { simdiki: cur, siradaki: 5, durum: 'son3' };
  if (cur === 3) return { simdiki: cur, siradaki: 4, durum: 'son1' };
  if (n3 >= 2) return { simdiki: cur, siradaki: 3, durum: 'son3yil2' };
  if (n3 === 1) return { simdiki: cur, siradaki: 2, durum: 'son3yil1' };
  return { simdiki: cur, siradaki: 1, durum: 'son3yil0' };
}
