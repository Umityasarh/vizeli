/*
 * Tarih yardımcıları. Saatler telefonun saat diliminde, ay ve gün adları seçili dilde gösterilir
 * (Intl; yurt dışındaki kullanıcıya göre). Metin kalıpları sözlükte (dil/tr.ts → zaman).
 */
import { t, yerel } from '@/dil';

const iki = (n: number) => String(n).padStart(2, '0');
const bicim = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(yerel(), o);
const yerelIso = (d: Date) => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
const saat = (d: Date) => bicim({ hour: '2-digit', minute: '2-digit' }).format(d);

/* "2026-12-07T11:04:40+03:00" ya da milisaniye → "7 Aralık 11:04" (bu yıl değilse yıl da) */
export function saatliTarih(x: string | number, yilGoster = false): string {
  const ms = typeof x === 'number' ? x : Date.parse(x);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const yil = yilGoster || d.getFullYear() !== new Date().getFullYear();
  return `${bicim({ day: 'numeric', month: 'long', ...(yil ? { year: 'numeric' } : {}) }).format(d)} ${saat(d)}`;
}

/* "2027-01-17" → "17 Ocak 2027"; "2027-01" → "Ocak 2027" */
export function gunAd(iso: string, yilGoster = true): string {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, m[3] ? Number(m[3]) : 1, 12));
  if (!m[3]) return bicim({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
  return bicim({ day: 'numeric', month: 'long', ...(yilGoster ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(d);
}

/* "2027-01-16" → "16 Ocak Cumartesi" (rota günleri için; yıl yok) */
export function gunVeHafta(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return `${bicim({ day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d)} ${bicim({ weekday: 'long', timeZone: 'UTC' }).format(d)}`;
}

/* Haftanın günü (0 = Pazartesi) seçili dilde, uzun ad */
export function haftaGunu(i: number): string {
  return bicim({ weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + i, 12))); // 1 Ocak 2024 Pazartesi
}
const TR_GUNLER = ['pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi', 'pazar'];
/* Veride gün Türkçe adla gelir ("Salı"); seçili dile çevirir */
export function veriGunu(trAd: string): string {
  const i = TR_GUNLER.indexOf(trAd.toLocaleLowerCase('tr'));
  return i < 0 ? trAd : haftaGunu(i);
}

/* Bugünün tarihi telefonun saatine göre "YYYY-AA-GG" */
export function bugunIso(simdi = Date.now()): string {
  return yerelIso(new Date(simdi));
}

/* İki "YYYY-AA-GG" arasındaki gün farkı (b - a) */
export function gunFarki(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/* "3 gün önce", "bugün 11:04", "dün 09:30" */
export function ne_zaman(x: string | number, simdi = Date.now()): string {
  const ms = typeof x === 'number' ? x : Date.parse(x);
  if (!Number.isFinite(ms)) return '';
  const fark = simdi - ms;
  if (fark < 60_000) return t('zaman.azOnce');
  if (fark < 3_600_000) return t('zaman.dakikaOnce', { n: Math.floor(fark / 60_000) });
  const d = new Date(ms);
  const gun = gunFarki(yerelIso(d), bugunIso(simdi));
  if (gun === 0) return t('zaman.bugunSaat', { saat: saat(d) });
  if (gun === 1) return t('zaman.dunSaat', { saat: saat(d) });
  if (gun < 30) return t('zaman.gunOnce', { n: gun });
  return saatliTarih(ms);
}

/* Tahmini sonraki açılış için kısa metin: "bugün", "3 gün sonra", "tahmin 2 gün geçti" */
export function kalanGun(iso: string, simdi = Date.now()): string {
  const g = gunFarki(bugunIso(simdi), iso);
  if (g === 0) return t('zaman.bugun');
  if (g === 1) return t('zaman.yarin');
  if (g > 1) return t('zaman.gunSonra', { n: g });
  return t('zaman.tahminGecti', { n: -g });
}

/* Para tutarı seçili dil ve bölgeye göre (ör. "€80,00" ya da "80,00 €"). Para birimi her zaman veriyle birlikte gelir, sabit yazılmaz. */
export function para(tutar: number, birim: string): string {
  try {
    return new Intl.NumberFormat(yerel(), { style: 'currency', currency: birim }).format(tutar);
  } catch {
    return `${tutar} ${birim}`;
  }
}
