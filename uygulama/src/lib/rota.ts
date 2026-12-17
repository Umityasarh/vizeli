/*
 * "Vizeli oldum" gün gün rota. vizeli.online'daki rota aracının (site/index.html, "Vizeli rota (vize sonrası)")
 * birebir karşılığı: aynı hazır şehirler, aynı şehir listesi (site/veri/sehirler.json), aynı durak dosyaları
 * (site/veri/duraklar/<ÜLKE>.json), yoksa OpenStreetMap'ten canlı sorgu; aynı gün bölme ve aynı yolculuk paketi.
 */
import { SITE } from '@/lib/ayar';
import { HAZIR_ROTA, ILGI_VARSAYILAN, ORTAK, ULKE_KOD, YEMEK, type Durak, type Sehir } from '@/veri/rota-veri';

export type SehirSecenek = { n: string; en: string; lat: number; lon: number; p: number };

/* ---------- veri ---------- */

let sehirDosyasi: Record<string, [string, string, number, number, number][]> | null = null;

export function hazirSehirler(ulke: string): string[] {
  return Object.keys(HAZIR_ROTA).filter((n) => HAZIR_ROTA[n].ulke === ulke && !HAZIR_ROTA[n].osm);
}

/* GeoNames (CC BY 4.0) nüfus verisinden ülke başına en kalabalık şehirler */
export async function sehirler(ulke: string): Promise<SehirSecenek[]> {
  const iso = ULKE_KOD[ulke];
  if (!sehirDosyasi) {
    const r = await fetch(`${SITE}/veri/sehirler.json`);
    if (!r.ok) throw new Error(String(r.status));
    sehirDosyasi = await r.json();
  }
  return (sehirDosyasi?.[iso] ?? []).map((x) => ({ n: x[0], en: x[1], lat: x[2], lon: x[3], p: x[4] }));
}

const durakDosyasi: Record<string, Record<string, { iata?: string; s: Durak[] }>> = {};
const canliOnbellek: Record<string, Sehir> = {};

async function hazirDosya(iso: string) {
  if (durakDosyasi[iso]) return durakDosyasi[iso];
  try {
    const r = await fetch(`${SITE}/veri/duraklar/${iso}.json`);
    durakDosyasi[iso] = r.ok ? await r.json() : {};
  } catch {
    durakDosyasi[iso] = {};
  }
  return durakDosyasi[iso];
}

const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

async function overpass(q: string, i = 0): Promise<{ elements?: any[]; remark?: string }> {
  try {
    const r = await fetch(OVERPASS[i], { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    if (j.remark && !(j.elements || []).length) throw new Error('zaman aşımı');
    return j;
  } catch (e) {
    if (i + 1 < OVERPASS.length) return overpass(q, i + 1);
    throw e;
  }
}

/* OSM türü → ilgi alanı ve tahmini süre (sitedeki "tur" işlevi) */
function osmTur(t: Record<string, string>): { k: string[]; h: number; b?: number } {
  if (t.tourism === 'museum' || t.tourism === 'gallery') return { k: ['muze'], h: 2, b: 1 };
  if (t.historic === 'castle' || t.historic === 'palace' || t.castle_type) return { k: ['tarih', 'manzara'], h: 1.5, b: 1 };
  if (t.historic === 'archaeological_site' || t.historic === 'ruins') return { k: ['tarih'], h: 1.5 };
  if (t.historic === 'monument' || t.historic === 'memorial') return { k: ['tarih'], h: 0.5 };
  if (t.amenity === 'place_of_worship' || t.building === 'cathedral' || t.building === 'basilica' || t.building === 'church') return { k: ['tarih'], h: 0.75 };
  if (t.historic) return { k: ['tarih'], h: 0.75 };
  if (t.tourism === 'viewpoint') return { k: ['manzara'], h: 0.5 };
  if (t.tourism === 'zoo' || t.tourism === 'theme_park' || t.tourism === 'aquarium') return { k: ['doga'], h: 3, b: 1 };
  if (t.leisure === 'park' || t.leisure === 'garden' || t.leisure === 'nature_reserve') return { k: ['doga'], h: 1 };
  if (t.amenity === 'marketplace') return { k: ['yemek', 'sokak'], h: 1 };
  if (t.shop) return { k: ['alis'], h: 1.5 };
  if (t.place === 'square') return { k: ['sokak'], h: 0.5 };
  return { k: ['sokak', 'tarih'], h: 1 };
}

async function canli(c: SehirSecenek, ulke: string): Promise<Sehir> {
  const anahtar = `${c.lat.toFixed(3)},${c.lon.toFixed(3)}`;
  if (canliOnbellek[anahtar]) return canliOnbellek[anahtar];
  const a = `(around:${c.p > 500000 ? 6000 : c.p > 100000 ? 4000 : 2500},${c.lat},${c.lon})`;
  const q =
    `[out:json][timeout:60];(nwr${a}[tourism~"^(museum|gallery|attraction|viewpoint|zoo|aquarium|theme_park)$"][wikidata];nwr${a}[historic][wikidata][name];nwr${a}[leisure~"^(park|garden)$"][wikidata];nwr${a}[amenity=marketplace][name];nwr${a}[place=square][wikidata];nwr${a}[building~"^(cathedral|basilica)$"][wikidata];nwr${a}[shop~"^(mall|department_store)$"][wikidata];);out center tags;` +
    `nwr(around:45000,${c.lat},${c.lon})[aeroway=aerodrome][iata];out center tags 10;`;
  const j = await overpass(q);
  let st: Durak[] = [];
  const ap: { i: string; d: number; s: number }[] = [];
  const gor: Record<string, 1> = {};
  (j.elements || []).forEach((x: any) => {
    const t = x.tags || {};
    const la = x.lat || x.center?.lat;
    const lo = x.lon || x.center?.lon;
    if (!la) return;
    if (t.aeroway === 'aerodrome') {
      if (t.aerodrome === 'private') return;
      ap.push({ i: t.iata, d: Math.hypot(la - c.lat, lo - c.lon), s: /international|uluslararası/i.test(`${t.name || ''} ${t['aerodrome:type'] || ''} ${t.aerodrome || ''}`) ? 0 : 1 });
      return;
    }
    const n = t['name:tr'] || t.name;
    if (!n || gor[n]) return;
    gor[n] = 1;
    const y = osmTur(t);
    const dil = Math.min(Object.keys(t).filter((k) => /^name:.{2,3}$/.test(k)).length, 60);
    st.push({
      n,
      en: t['name:en'] || t.name,
      la,
      lo,
      k: y.k,
      h: y.h,
      b: y.b || 0,
      m: t.wikipedia && t['name:tr'] ? 1 : 0,
      w: Math.round((dil / 6 + (t.wikipedia ? 1 : 0) + (t['name:tr'] ? 1 : 0) + (t.tourism === 'museum' || t.historic === 'castle' ? 0.5 : 0)) * 100) / 100,
      u: t.website || t['contact:website'] || (t.wikipedia && /^tr:/.test(t.wikipedia) ? 'https://tr.wikipedia.org/wiki/' + encodeURIComponent(t.wikipedia.slice(3)) : `https://www.openstreetmap.org/${x.type}/${x.id}`),
      r: !!(t.website || t['contact:website']),
    });
  });
  st.sort((a, b) => (b.w ?? 0) - (a.w ?? 0));
  st = st.slice(0, 45);
  ap.sort((a, b) => a.s - b.s || a.d - b.d);
  const v: Sehir = { ulke, iata: ap.length ? ap[0].i : '', t: 'OpenStreetMap', osm: 1, lat: c.lat, lon: c.lon, s: st };
  if (st.length >= 3) canliOnbellek[anahtar] = v;
  return v;
}

/* Durakları yakınlığa göre bölgelere ayır (basit k-ortalama); bölgeye en bilinen durağın adı verilir */
function bolgele(C: Sehir, G: number, cevresi: (ad: string) => string) {
  const S = C.s;
  const kk = Math.max(2, Math.min(G + 1, 6, S.length));
  if (!S.length) return;
  let M = S.slice(0, kk).map((x) => [x.la!, x.lo!]);
  for (let it = 0; it < 8; it++) {
    const T = M.map(() => [0, 0, 0]);
    S.forEach((x) => {
      let b = 0;
      let bd = 1e9;
      M.forEach((m, i) => {
        const d = Math.hypot(x.la! - m[0], (x.lo! - m[1]) * Math.cos((x.la! * Math.PI) / 180));
        if (d < bd) {
          bd = d;
          b = i;
        }
      });
      x.c = b;
      T[b][0] += x.la!;
      T[b][1] += x.lo!;
      T[b][2]++;
    });
    M = M.map((m, i) => (T[i][2] ? [T[i][0] / T[i][2], T[i][1] / T[i][2]] : m));
  }
  const ad = M.map((_, i) => {
    const e = S.filter((x) => x.c === i).sort((a, b) => (b.w ?? 0) - (a.w ?? 0))[0];
    return e ? cevresi(e.n) : '';
  });
  S.forEach((x) => {
    x.z = ad[x.c!];
  });
  C.zo = ad.filter(Boolean);
}

/* Şehrin duraklarını getirir: hazır rota, yoksa sitenin hazır dosyası, yoksa canlı sorgu. En az 3 durak yoksa null. */
export async function sehirVerisi(ad: string, ulke: string, secenek: SehirSecenek | undefined, gun: number, cevresi: (ad: string) => string): Promise<Sehir | null> {
  const hz = HAZIR_ROTA[ad];
  if (hz && !hz.osm) return hz;
  if (!secenek) return null;
  const H = await hazirDosya(ULKE_KOD[ulke]);
  const h = H[ad];
  let C: Sehir;
  if (h && h.s && h.s.length >= 3) C = { ulke, iata: h.iata || '', t: 'OpenStreetMap', osm: 1, lat: secenek.lat, lon: secenek.lon, s: JSON.parse(JSON.stringify(h.s)) };
  else C = JSON.parse(JSON.stringify(await canli(secenek, ulke)));
  if (C.s.length < 3) return null;
  C.en = secenek.en;
  bolgele(C, gun, cevresi);
  return C;
}

/* ---------- plan ---------- */

export type Gun = { tarih: string | null; duraklar: (Durak & { dilim: 'sabah' | 'ogle' | 'aksam' })[]; saat: number; bolgeler: string[]; gezi: boolean };
export type Paket = { anahtar: string; ikon: string; baslik: string; alt: string; adres: string | null };
export type Rota = { sehir: string; ulke: string; gunler: Gun[]; paket: Paket[]; fazla: Paket[]; osm: boolean; kaynak: string };
export type RotaGirdi = { sehir: string; ulke: string; gun: number; tempo: number; tarih: string | null; kisi: number; ilgi: string[] };

const iki = (n: number) => String(n).padStart(2, '0');
export function isoGun(d: Date) {
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
}
export function gunEkle(iso: string, n: number) {
  const x = new Date(iso + 'T12:00:00');
  x.setDate(x.getDate() + n);
  return x;
}
const km = (a: Durak | { la: number; lo: number }, b: Durak | { la: number; lo: number }) => Math.hypot(a.la! - b.la!, (a.lo! - b.lo!) * Math.cos((a.la! * Math.PI) / 180)) * 111;

export function planla(C: Sehir, g: RotaGirdi, metin: PaketMetni): Rota {
  const { sehir: city, gun: G, tempo: cap, tarih: D0, kisi: K } = g;
  const I = g.ilgi.length ? g.ilgi : ILGI_VARSAYILAN;
  const L = C.s
    .map((x, i) => {
      const sc = x.k.filter((k) => I.includes(k)).length;
      return { x, i, ok: sc, sc: (x.w || 0) + (x.m ? 1.5 : 0) + sc * 0.6 + (C.osm ? 0 : (C.s.length - i) * 0.2) };
    })
    .filter((o) => o.ok >= 1)
    .sort((a, b) => b.sc - a.sc || a.i - b.i);
  const D: { st: Durak[]; h: number; z: Record<string, 1>; trip?: boolean }[] = [];
  for (let i = 0; i < G; i++) D.push({ st: [], h: 0, z: {} });
  let trip: (typeof L)[number] | undefined;
  let nd = G;
  if (G >= 4) {
    trip = L.filter((o) => o.x.d)[0];
    if (trip) nd = G - 1;
  }
  const budget = nd * cap * 0.9;
  const sel: Durak[] = [];
  let used = 0;
  L.forEach((o) => {
    if (o.x.d) return;
    if (used + o.x.h <= budget) {
      sel.push(o.x);
      used += o.x.h;
    }
  });
  const ZM: Record<string, { la: number; lo: number; n: number }> = {};
  sel.forEach((x) => {
    const z = x.z || '?';
    const m = (ZM[z] ||= { la: 0, lo: 0, n: 0 });
    m.la += x.la || 0;
    m.lo += x.lo || 0;
    m.n++;
  });
  const ZS = Object.keys(ZM);
  ZS.forEach((z) => {
    ZM[z].la /= ZM[z].n;
    ZM[z].lo /= ZM[z].n;
  });
  let zsira: string[] = [];
  const kal = ZS.slice();
  let cz: string | null = sel.length ? sel[0].z || '?' : null;
  while (cz !== null) {
    zsira.push(cz);
    kal.splice(kal.indexOf(cz), 1);
    if (!kal.length) break;
    let nx = kal[0];
    const simdi: string = cz;
    kal.forEach((z) => {
      if (km(ZM[simdi], ZM[z]) < km(ZM[simdi], ZM[nx])) nx = z;
    });
    cz = nx;
  }
  if (sel.some((x) => x.la == null)) zsira = (C.zo || []).slice();
  const zi = (z?: string) => {
    const k = zsira.indexOf(z || '?');
    return k < 0 ? 99 : k;
  };
  sel.sort((a, b) => zi(a.z) - zi(b.z));
  const hedef = used / nd;
  let di = 0;
  sel.forEach((x) => {
    while (di < nd - 1 && (D[di].h + x.h > cap || D[di].h + x.h / 2 > hedef)) di++;
    const d = D[di];
    if (d.h + x.h > cap + 0.5 && d.st.length) return;
    d.st.push(x);
    d.h += x.h;
    d.z[x.z || ''] = 1;
  });
  if (trip) {
    const td = D[G - 1];
    td.st.push(trip.x);
    td.h = trip.x.h;
    td.trip = true;
    td.z[trip.x.z || ''] = 1;
  }
  const ord = (x: Durak) => (x.k.includes('gece') ? 3 : x.k.includes('yemek') ? 1.5 : x.k.includes('muze') || x.k.includes('tarih') ? 0 : 1);
  const yolla = (Ls: Durak[], bas: Durak | null) => {
    if (Ls.length < 3 || Ls.some((x) => x.la == null)) return Ls.sort((a, b) => ord(a) - ord(b));
    const gece = Ls.filter((x) => x.k.includes('gece'));
    const gun = Ls.filter((x) => !x.k.includes('gece'));
    const o: Durak[] = [];
    let c = bas || gun[0];
    if (bas) {
      let b0 = gun[0];
      gun.forEach((x) => {
        if (km(bas, x) < km(bas, b0)) b0 = x;
      });
      c = b0;
    }
    while (gun.length) {
      const i = gun.indexOf(c);
      o.push(gun.splice(i, 1)[0]);
      if (!gun.length) break;
      let nx = gun[0];
      gun.forEach((x) => {
        if (km(c, x) < km(c, nx)) nx = x;
      });
      c = nx;
    }
    return o.concat(gece);
  };
  let son: Durak | null = null;
  const gunler: Gun[] = [];
  D.forEach((d, j) => {
    if (!d.st.length) return;
    d.st = yolla(d.st, son);
    son = d.st[d.st.length - 1];
    let t = 0;
    const dur = d.st.map((x) => {
      const dilim: 'sabah' | 'ogle' | 'aksam' = x.k.includes('gece') ? 'aksam' : t < 3 ? 'sabah' : t < 6 ? 'ogle' : 'aksam';
      t += x.h;
      return { ...x, dilim };
    });
    gunler.push({ tarih: D0 ? isoGun(gunEkle(D0, j)) : null, duraklar: dur, saat: d.h, bolgeler: Object.keys(d.z).filter(Boolean), gezi: !!d.trip });
  });

  /* yolculuk paketi: öne çıkanlar üstte, kalanlar "Daha fazla göster" altında */
  const ISO = ULKE_KOD[g.ulke] || '';
  const AVR = /^(AT|BE|BG|CH|CZ|DE|DK|EE|ES|FI|FR|GB|GR|HR|HU|IS|IT|LT|LU|LV|MT|NL|NO|PL|PT|RO|SE|SI|SK)$/.test(ISO);
  const GC =
    /^(amsterdam|barcelona|berlin|dubai|dublin|london|londra|new york|paris|rome|roma|singapore|singapur|las vegas|san francisco|los angeles|miami|chicago|boston)$/i.test(C.en || city) ||
    /^(amsterdam|barcelona|berlin|dubai|dublin|londra|new york|paris|roma|singapur|las vegas|san francisco|los angeles|miami|chicago|boston)$/i.test(city);
  let ucak: string | null = null;
  let otel: string | null = null;
  let ucakAlt = metin.onceTarih;
  let otelAlt = metin.onceTarih;
  if (D0) {
    const dn = isoGun(gunEkle(D0, G));
    const dm = (x: string) => x.slice(8, 10) + x.slice(5, 7);
    ucak = C.iata ? `https://www.aviasales.com/search/IST${dm(D0)}${C.iata}${dm(dn)}${K}?currency=try&locale=tr&marker=820708` : 'https://www.aviasales.com/?currency=try&locale=tr&marker=820708';
    ucakAlt = metin.ucakAlt(city, D0, dn, K);
    const q: Record<string, string | number> = { ss: `${C.en || city}, ${C.ulke}`, checkin: D0, checkout: dn, group_adults: K, no_rooms: 1, group_children: 0, lang: 'tr', selected_currency: 'TRY' };
    (
      [
        ['checkin', D0],
        ['checkout', dn],
      ] as const
    ).forEach(([k, v]) => {
      const p = v.split('-');
      q[k + '_year'] = p[0];
      q[k + '_month'] = String(+p[1]);
      q[k + '_monthday'] = String(+p[2]);
    });
    otel = 'https://www.booking.com/searchresults.tr.html?' + Object.keys(q).map((k) => `${k}=${encodeURIComponent(String(q[k]))}`).join('&');
    otelAlt = metin.otelAlt(city, G, K);
  }
  const transfer = AVR ? ORTAK.transfer : ORTAK.transfer2 || ORTAK.transfer;
  const araba = /^(GE|AE|TH|ID|GR)$/.test(ISO) ? ORTAK.araba2 || ORTAK.araba : ORTAK.araba;
  const bilet = ORTAK.bilet ? 'https://tp.media/r?campaign_id=137&marker=820708&p=4110&trs=616871&u=' + encodeURIComponent('https://www.klook.com/search/result/?query=' + encodeURIComponent(C.en || city)) : null;
  const p = metin.paket;
  const paket: Paket[] = [
    { anahtar: 'ucak', ikon: '✈️', baslik: p.ucak, alt: ucakAlt, adres: ucak },
    { anahtar: 'otel', ikon: '🏨', baslik: p.otel, alt: otelAlt, adres: otel },
    { anahtar: 'esim', ikon: '📶', baslik: p.esim, alt: p.esimAlt, adres: ORTAK.esim ?? null },
    { anahtar: 'araba', ikon: '🚗', baslik: p.araba, alt: p.arabaAlt, adres: araba ?? null },
    ...(GC ? [{ anahtar: 'kart', ikon: '🎟️', baslik: p.kart, alt: p.kartAlt, adres: ORTAK.kart ?? null }] : []),
    { anahtar: 'bilet', ikon: '🎫', baslik: p.bilet, alt: p.biletAlt(city), adres: bilet },
  ];
  const fazla: Paket[] = [
    { anahtar: 'transfer', ikon: '🚕', baslik: p.transfer, alt: p.transferAlt, adres: transfer ?? null },
    { anahtar: 'rehber', ikon: '🎧', baslik: p.rehber, alt: p.rehberAlt, adres: ORTAK.rehber ?? null },
    { anahtar: 'emanet', ikon: '🧳', baslik: p.emanet, alt: p.emanetAlt, adres: ORTAK.emanet ?? null },
    ...(AVR ? [{ anahtar: 'tazminat', ikon: '⏱️', baslik: p.tazminat, alt: p.tazminatAlt, adres: ORTAK.tazminat ?? null }] : []),
    { anahtar: 'etkinlik', ikon: '🎶', baslik: p.etkinlik, alt: p.etkinlikAlt, adres: null },
  ];
  return { sehir: city, ulke: g.ulke, gunler, paket, fazla, osm: !!C.osm, kaynak: C.t };
}

export type PaketMetni = {
  onceTarih: string;
  ucakAlt: (sehir: string, gidis: string, donus: string, kisi: number) => string;
  otelAlt: (sehir: string, gece: number, kisi: number) => string;
  paket: {
    ucak: string;
    otel: string;
    esim: string;
    esimAlt: string;
    araba: string;
    arabaAlt: string;
    kart: string;
    kartAlt: string;
    bilet: string;
    biletAlt: (sehir: string) => string;
    transfer: string;
    transferAlt: string;
    rehber: string;
    rehberAlt: string;
    emanet: string;
    emanetAlt: string;
    tazminat: string;
    tazminatAlt: string;
    etkinlik: string;
    etkinlikAlt: string;
  };
};

/* ---------- bağlantılar ---------- */

export const haritaAdresi = (yer: string, sehir: string) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${yer}, ${sehir}`);

export const klookAdresi = (x: Durak, sehir: string) =>
  'https://tp.media/r?campaign_id=137&marker=820708&p=4110&trs=616871&u=' + encodeURIComponent('https://www.klook.com/search/result/?query=' + encodeURIComponent(x.en ? `${x.en} ${sehir}` : sehir));

export const biletVarMi = (x: Durak) => !!(x.b || (x.w ?? 0) >= 5);

/* Öğün önerileri: ülkenin bilinen yemek kültüründen genel fikirler + o günün duraklarına yakın yerler için harita araması */
export type Ogun = { anahtar: 'kahvalti' | 'ogle' | 'kahve' | 'aksam'; fikir: string; yer: string; adres: string };
export function ogunler(duraklar: Durak[], ulke: string, sehir: string, varsayilan: string[]): Ogun[] {
  let P: (Durak & { q?: 1 })[] = duraklar.filter((x) => x.la != null);
  if (!P.length) P = duraklar.map((x) => ({ ...x, q: 1 as const }));
  if (!P.length) return [];
  const Y = YEMEK[ulke] || varsayilan;
  const nk = (x: Durak) => `${x.la!.toFixed(5)},${x.lo!.toFixed(5)}`;
  const a = P[0];
  const o = P[Math.min(1, P.length - 1)];
  const k = P[Math.floor(P.length / 2)];
  const s = P[P.length - 1];
  const lnk = (q: string, x: Durak & { q?: 1 }) =>
    x.q ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${q} near ${x.n}, ${sehir}`) : `https://www.google.com/maps/search/${encodeURIComponent(q)}/@${nk(x)},16z`;
  return [
    { anahtar: 'kahvalti', fikir: Y[0], yer: a.n, adres: lnk('breakfast', a) },
    { anahtar: 'ogle', fikir: Y[1], yer: o.n, adres: lnk('lunch restaurant', o) },
    { anahtar: 'kahve', fikir: Y[2], yer: k.n, adres: lnk('cafe', k) },
    { anahtar: 'aksam', fikir: Y[3], yer: s.n, adres: lnk('dinner restaurant', s) },
  ];
}
