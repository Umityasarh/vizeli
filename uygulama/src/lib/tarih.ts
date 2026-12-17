/* Tarih yardımcıları. Radar saatleri Türkiye saatiyle (UTC+3) gösterilir; sitede de böyle. */

export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

const TR_FARK = 3 * 3600 * 1000;

/* Bir anı Türkiye saatine göre parçalara ayırır (cihazın saat diliminden bağımsız). */
function trParca(t: number) {
  const d = new Date(t + TR_FARK);
  return { y: d.getUTCFullYear(), a: d.getUTCMonth(), g: d.getUTCDate(), s: d.getUTCHours(), dk: d.getUTCMinutes() };
}

const iki = (n: number) => String(n).padStart(2, '0');

/* "2026-12-07T11:04:40+03:00" ya da milisaniye → "7 Aralık 11:04" */
export function saatliTarih(x: string | number, yilGoster = false): string {
  const t = typeof x === 'number' ? x : Date.parse(x);
  if (!Number.isFinite(t)) return '';
  const p = trParca(t);
  const yil = yilGoster || p.y !== trParca(Date.now()).y ? ` ${p.y}` : '';
  return `${p.g} ${AYLAR[p.a]}${yil} ${iki(p.s)}:${iki(p.dk)}`;
}

/* "2027-01-17" → "17 Ocak 2027"; "2027-01" → "Ocak 2027" */
export function gunAd(iso: string, yilGoster = true): string {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(iso);
  if (!m) return iso;
  const ay = AYLAR[Number(m[2]) - 1] ?? '';
  const yil = yilGoster ? ` ${m[1]}` : '';
  return m[3] ? `${Number(m[3])} ${ay}${yil}` : `${ay} ${m[1]}`;
}

/* Bugünün tarihi Türkiye saatine göre "YYYY-AA-GG" */
export function bugunIso(simdi = Date.now()): string {
  const p = trParca(simdi);
  return `${p.y}-${iki(p.a + 1)}-${iki(p.g)}`;
}

/* İki "YYYY-AA-GG" arasındaki gün farkı (b - a) */
export function gunFarki(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/* "3 gün önce", "bugün 11:04", "dün 09:30" */
export function ne_zaman(x: string | number, simdi = Date.now()): string {
  const t = typeof x === 'number' ? x : Date.parse(x);
  if (!Number.isFinite(t)) return '';
  const fark = simdi - t;
  if (fark < 60_000) return 'az önce';
  if (fark < 3_600_000) return `${Math.floor(fark / 60_000)} dakika önce`;
  const p = trParca(t);
  const gun = gunFarki(`${p.y}-${iki(p.a + 1)}-${iki(p.g)}`, bugunIso(simdi));
  const saat = `${iki(p.s)}:${iki(p.dk)}`;
  if (gun === 0) return `bugün ${saat}`;
  if (gun === 1) return `dün ${saat}`;
  if (gun < 30) return `${gun} gün önce`;
  return saatliTarih(t);
}

/* Tahmini sonraki açılış için kısa metin: "bugün", "3 gün sonra", "2 gün geçti" */
export function kalanGun(iso: string, simdi = Date.now()): string {
  const g = gunFarki(bugunIso(simdi), iso);
  if (g === 0) return 'bugün';
  if (g === 1) return 'yarın';
  if (g > 1) return `${g} gün sonra`;
  return `tahmin ${-g} gün geçti`;
}
