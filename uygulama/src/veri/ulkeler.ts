/*
 * Radardaki ülkeler. Sunucu ve veri ülkeyi Türkçe adıyla tanır (takip listesi de öyle saklanır);
 * ekranda seçili dilde gösterilir. Yeni dil eklenince buraya o dildeki ad eklenir.
 */
import { gecerliDil } from '@/dil';

type Kayit = { iso: string; tr: string; en: string };

export const ULKELER: Record<string, Kayit> = {
  almanya: { iso: 'DE', tr: 'Almanya', en: 'Germany' },
  avusturya: { iso: 'AT', tr: 'Avusturya', en: 'Austria' },
  belcika: { iso: 'BE', tr: 'Belçika', en: 'Belgium' },
  bulgaristan: { iso: 'BG', tr: 'Bulgaristan', en: 'Bulgaria' },
  cekya: { iso: 'CZ', tr: 'Çekya', en: 'Czechia' },
  danimarka: { iso: 'DK', tr: 'Danimarka', en: 'Denmark' },
  estonya: { iso: 'EE', tr: 'Estonya', en: 'Estonia' },
  finlandiya: { iso: 'FI', tr: 'Finlandiya', en: 'Finland' },
  fransa: { iso: 'FR', tr: 'Fransa', en: 'France' },
  hirvatistan: { iso: 'HR', tr: 'Hırvatistan', en: 'Croatia' },
  hollanda: { iso: 'NL', tr: 'Hollanda', en: 'Netherlands' },
  ingiltere: { iso: 'GB', tr: 'İngiltere', en: 'United Kingdom' },
  ispanya: { iso: 'ES', tr: 'İspanya', en: 'Spain' },
  isvec: { iso: 'SE', tr: 'İsveç', en: 'Sweden' },
  isvicre: { iso: 'CH', tr: 'İsviçre', en: 'Switzerland' },
  italya: { iso: 'IT', tr: 'İtalya', en: 'Italy' },
  izlanda: { iso: 'IS', tr: 'İzlanda', en: 'Iceland' },
  letonya: { iso: 'LV', tr: 'Letonya', en: 'Latvia' },
  lihtenstayn: { iso: 'LI', tr: 'Lihtenştayn', en: 'Liechtenstein' },
  litvanya: { iso: 'LT', tr: 'Litvanya', en: 'Lithuania' },
  luksemburg: { iso: 'LU', tr: 'Lüksemburg', en: 'Luxembourg' },
  macaristan: { iso: 'HU', tr: 'Macaristan', en: 'Hungary' },
  malta: { iso: 'MT', tr: 'Malta', en: 'Malta' },
  norvec: { iso: 'NO', tr: 'Norveç', en: 'Norway' },
  polonya: { iso: 'PL', tr: 'Polonya', en: 'Poland' },
  portekiz: { iso: 'PT', tr: 'Portekiz', en: 'Portugal' },
  romanya: { iso: 'RO', tr: 'Romanya', en: 'Romania' },
  slovakya: { iso: 'SK', tr: 'Slovakya', en: 'Slovakia' },
  slovenya: { iso: 'SI', tr: 'Slovenya', en: 'Slovenia' },
  yunanistan: { iso: 'GR', tr: 'Yunanistan', en: 'Greece' },
};

/* Schengen bölgesindeki ülkeler (Türkçe adla): vize ve kalış hesabında seçilir */
export const SCHENGEN: string[] = Object.entries(ULKELER)
  .filter(([k]) => k !== 'ingiltere')
  .map(([, v]) => v.tr);

const TR_AD: Record<string, Kayit> = Object.fromEntries(Object.values(ULKELER).map((k) => [k.tr.toLocaleLowerCase('tr'), k]));

/* Türkçe adı (sunucudaki kimlik) seçili dildeki ada çevirir; bilinmeyen ülke olduğu gibi kalır. */
export function ulkeAdi(trAd: string): string {
  const k = TR_AD[trAd.toLocaleLowerCase('tr')];
  if (!k) return trAd;
  const d = gecerliDil();
  return d === 'tr' ? k.tr : k[d] ?? k.tr;
}
