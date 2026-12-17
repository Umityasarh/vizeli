/*
 * Randevu radarı verisi. Site ile aynı kaynaklar:
 *  - summary.json ve events.json: toplayıcının (GitHub Actions) herkese açık Telegram duyurularından ürettiği veri
 *  - /api/bildirimler.php: Vizeli ekibinin resmî sitede gördüğü açılışlar ve onaylı kullanıcı bildirimleri
 * Son başarılı veri cihazda saklanır; internet yokken uygulama onu gösterir.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ApiHatasi, zamanAsimli } from '@/lib/api';
import { BILDIRIM_API, SITE, VERI_KOK } from '@/lib/ayar';
import { t } from '@/dil';

export type Tur = 'open' | 'waitlist' | 'seen';

export type Ulke = {
  slug: string;
  name: string;
  operator: string;
  last_posted_at: string | null;
  last_kind: Tur | null;
  last_dates: string[];
  last_cities: string[];
  open_days: string[];
  open_count: number;
  last_30_days: number;
  mean_gap_days: number | null;
  next_estimate: string | null;
  by_weekday: number[];
  by_hour: number[];
  top_weekday: string | null;
  top_hour: number | null;
};

export type Olay = {
  id: string;
  posted_at: string;
  country: string;
  cities: string[];
  visa_type: string | null;
  dates: string[];
  kind: Tur;
};

export type EkipGirisi = { ulke: string; sehirler: string[]; aylar: string[]; tur: 'o' | 'w' | 's' | 't'; zaman: number; not: string | null };
export type KullaniciBildirimi = { ulke: string; sehir: string; zaman: number; not: string | null; acik: string };

/* Vizeli'nin haftalık açılış tahmini (sitedeki veri/tahmin.json); "m" metni sitede yazıldığı gibi Türkçe gelir. */
export type Tahmin = { bit: string; ulkeler: Record<string, { g: string[]; m: string }> };

export type Radar = {
  uretim: string;
  tahmin?: Tahmin | null;
  ulkeler: Ulke[];
  katalog: { slug: string; name: string; operator: string }[];
  olaylar: Olay[];
  ekip: EkipGirisi[];
  bildirimler: KullaniciBildirimi[];
};

export type RadarSonucu = { radar: Radar; alindi: number; cevrimdisi: boolean };

const ONBELLEK = 'vizeli_radar_v1';

export const turAd = (k: Tur) => t(`tur.${k}`);
const EKIP: Record<EkipGirisi['tur'], Tur | 'tahmin'> = { o: 'open', w: 'waitlist', s: 'seen', t: 'tahmin' };
export const ekipTurAd = (k: EkipGirisi['tur']) => t(`tur.${EKIP[k]}`);

async function json<T>(adres: string): Promise<T> {
  const r = await zamanAsimli(adres, { headers: { Accept: 'application/json' }, cache: 'no-store' } as RequestInit);
  if (!r.ok) throw new ApiHatasi(t('hata.veriAlinamadi', { kod: r.status }), r.status);
  return (await r.json()) as T;
}

async function agdanAl(): Promise<Radar> {
  const t = Date.now();
  const [ozet, olaylar] = await Promise.all([
    json<{ generated_at: string; countries: Ulke[]; catalog: Radar['katalog'] }>(`${VERI_KOK}summary.json?t=${t}`),
    json<Olay[]>(`${VERI_KOK}events.json?t=${t}`),
  ]);
  /* Ekip ve kullanıcı bildirimleri sunucu veritabanından gelir; alınamazsa radar yine çalışır. */
  let ek: { bildirimler?: KullaniciBildirimi[]; vizeli?: EkipGirisi[] } = {};
  try {
    ek = await json(BILDIRIM_API);
  } catch {
    ek = {};
  }
  let tahmin: Tahmin | null = null;
  try {
    tahmin = await json<Tahmin>(`${SITE}/veri/tahmin.json?t=${t}`);
  } catch {
    tahmin = null;
  }
  return {
    uretim: ozet.generated_at,
    tahmin,
    ulkeler: ozet.countries ?? [],
    katalog: ozet.catalog ?? [],
    olaylar: Array.isArray(olaylar) ? olaylar : [],
    ekip: ek.vizeli ?? [],
    bildirimler: ek.bildirimler ?? [],
  };
}

export async function onbellektenAl(): Promise<RadarSonucu | null> {
  try {
    const s = await AsyncStorage.getItem(ONBELLEK);
    if (!s) return null;
    const o = JSON.parse(s) as { radar: Radar; alindi: number };
    return { ...o, cevrimdisi: true };
  } catch {
    return null;
  }
}

/* Önce ağdan dener; olmazsa son kaydedilen veriyi "çevrimdışı" işaretiyle döner. */
export async function radarAl(): Promise<RadarSonucu> {
  try {
    const radar = await agdanAl();
    const alindi = Date.now();
    AsyncStorage.setItem(ONBELLEK, JSON.stringify({ radar, alindi })).catch(() => {});
    return { radar, alindi, cevrimdisi: false };
  } catch (e) {
    const eski = await onbellektenAl();
    if (eski) return eski;
    throw e;
  }
}

/* Radar listesi: açılış görülen ülkeler en yeni duyurudan eskiye, hiç görülmeyenler en sonda. */
export function siraliUlkeler(r: Radar): Ulke[] {
  const var_ = new Set(r.ulkeler.map((u) => u.slug));
  const bos: Ulke[] = r.katalog
    .filter((k) => !var_.has(k.slug))
    .map((k) => ({
      ...k,
      last_posted_at: null,
      last_kind: null,
      last_dates: [],
      last_cities: [],
      open_days: [],
      open_count: 0,
      last_30_days: 0,
      mean_gap_days: null,
      next_estimate: null,
      by_weekday: [],
      by_hour: [],
      top_weekday: null,
      top_hour: null,
    }));
  const dolu = [...r.ulkeler].sort((a, b) => (b.last_posted_at ?? '').localeCompare(a.last_posted_at ?? ''));
  return [...dolu, ...bos.sort((a, b) => a.name.localeCompare(b.name, 'tr'))];
}

export function ulkeOlaylari(r: Radar, slug: string, adet = 12): Olay[] {
  return r.olaylar
    .filter((o) => o.country === slug)
    .sort((a, b) => b.posted_at.localeCompare(a.posted_at))
    .slice(0, adet);
}

export function ulkeEkip(r: Radar, ad: string): EkipGirisi[] {
  return r.ekip.filter((g) => g.ulke === ad).sort((a, b) => b.zaman - a.zaman);
}

export function ulkeBildirimleri(r: Radar, ad: string): KullaniciBildirimi[] {
  return r.bildirimler.filter((b) => b.ulke === ad).sort((a, b) => b.zaman - a.zaman);
}
