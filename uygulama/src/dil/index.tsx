/*
 * Dil katmanı. Bütün ekran metinleri tr.ts / en.ts sözlüklerinden gelir; ekranlara metin yazılmaz.
 * Dil: kullanıcının seçtiği, yoksa telefonun dili. Telefon dili desteklenmiyorsa İngilizce.
 * Tarih ve sayı biçimi telefonun bölgesine göre (yerel()).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { en } from './en';
import { tr, type Sozluk } from './tr';

export type Dil = 'tr' | 'en';
export const DILLER: { kod: Dil; ad: string }[] = [
  { kod: 'tr', ad: 'Türkçe' },
  { kod: 'en', ad: 'English' },
];
const SOZLUKLER: Record<Dil, Sozluk> = { tr, en };
const VARSAYILAN: Dil = 'en'; // desteklenmeyen telefon dillerinde
const SECIM = 'vizeli_dil';

type Yaprak = string | string[] | { one: string; other: string };
type Yollar<T, O extends string = ''> = {
  [K in keyof T & string]: T[K] extends Yaprak ? `${O}${K}` : Yollar<T[K], `${O}${K}.`>;
}[keyof T & string];
export type Anahtar = Yollar<Sozluk>;
type Degerler = Record<string, string | number>;

/* Telefonun dili ve bölgesi */
export function cihazDili(): Dil {
  const k = getLocales()[0]?.languageCode ?? '';
  return (DILLER.some((d) => d.kod === k) ? k : VARSAYILAN) as Dil;
}
function cihazBolgesi(): string | null {
  return getLocales()[0]?.regionCode ?? null;
}

let gecerli: Dil = cihazDili();

/* Tarih ve sayı biçimleri için: seçili dil + telefonun bölgesi ("tr-TR", "en-DE" gibi) */
export function yerel(): string {
  const b = cihazBolgesi();
  return b ? `${gecerli}-${b}` : gecerli;
}
export function gecerliDil(): Dil {
  return gecerli;
}

function bul(s: unknown, anahtar: string): Yaprak | undefined {
  return anahtar.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), s) as Yaprak | undefined;
}

/* Metin: t('radar.baslik'), t('ulke.basvuru', { kurum: 'VFS' }), çoğul için { n } */
export function t(anahtar: Anahtar, d?: Degerler): string {
  let v = bul(SOZLUKLER[gecerli], anahtar) ?? bul(tr, anahtar);
  if (v && typeof v === 'object' && !Array.isArray(v)) v = Number(d?.n) === 1 ? v.one : v.other;
  if (typeof v !== 'string') return anahtar;
  return d ? v.replace(/\{(\w+)\}/g, (m, k: string) => (k in d ? String(d[k]) : m)) : v;
}
/* Liste değerleri (ör. kısa gün adları) */
export function tl(anahtar: Anahtar): string[] {
  const v = bul(SOZLUKLER[gecerli], anahtar) ?? bul(tr, anahtar);
  return Array.isArray(v) ? v : [];
}

type Deger = { dil: Dil; secim: Dil | null; dilSec: (d: Dil | null) => void };
const Baglam = createContext<Deger | null>(null);

export function DilSaglayici({ children }: { children: ReactNode }) {
  const [secim, setSecim] = useState<Dil | null>(null);
  const [hazir, setHazir] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(SECIM)
      .then((s) => {
        if (s && s in SOZLUKLER) {
          gecerli = s as Dil;
          setSecim(s as Dil);
        }
      })
      .catch(() => {})
      .finally(() => setHazir(true));
  }, []);

  const dilSec = useCallback((d: Dil | null) => {
    gecerli = d ?? cihazDili();
    setSecim(d);
    (d ? AsyncStorage.setItem(SECIM, d) : AsyncStorage.removeItem(SECIM)).catch(() => {});
  }, []);

  const dil = secim ?? cihazDili();
  const deger = useMemo(() => ({ dil, secim, dilSec }), [dil, secim, dilSec]);
  if (!hazir) return null;
  /* Dil değişince ağaç yeniden kurulur; böylece her ekran yeni sözlükle çizilir. */
  return (
    <Baglam.Provider value={deger}>
      <Fragment key={dil}>{children}</Fragment>
    </Baglam.Provider>
  );
}

export function useDil(): Deger {
  const d = useContext(Baglam);
  if (!d) throw new Error('DilSaglayici eksik');
  return d;
}
