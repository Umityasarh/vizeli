/*
 * Sitedeki "Randevu Radarı · Tahmini randevu açılma dönemi" kartı: ülke seçimi, üç kutu (son hareket, son 30 gün,
 * tahmin), özet cümle, açılış takvimi, aylara ve haftanın günlerine göre çubuklar, kaynak notu.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Kart } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Radar } from '@/lib/radar';
import { acilisliUlkeler, baslangicAyi, gunAnahtari, gunBasi, tekEnYuksek, turSayilari, ulkeAnaliz, type Acilis, type Kisa, type UlkeAnaliz } from '@/lib/radar-hesap';
import { haftaGunu, saatliTarih } from '@/lib/tarih';
import { useTakip } from '@/lib/takip';
import { t, tl, yerel } from '@/dil';
import { ulkeAdi } from '@/veri/ulkeler';

const bicim = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(yerel(), o);
const kisaTarih = (d: Date) => bicim({ day: 'numeric', month: 'short' }).format(d);
const ayYil = (d: Date) => bicim({ month: 'long', year: 'numeric' }).format(d);
const ayKisa = (d: Date) => bicim({ month: 'short' }).format(d).replace('.', '');
const ayUzun = (d: Date) => bicim({ month: 'long' }).format(d);
const isoGun = (s: string) => {
  const [y, m, g] = s.split('-').map(Number);
  return new Date(y, m - 1, g || 1);
};
const buyukHarf = (s: string) => s.charAt(0).toLocaleUpperCase(yerel()) + s.slice(1);

function useRenkler() {
  const tema = useTheme();
  return {
    zemin: { o: tema.acik, w: tema.bekleme, s: tema.gorulenZemin } as Record<Kisa, string>,
    yazi: { o: tema.acikYazi, w: tema.beklemeYazi, s: tema.gorulen } as Record<Kisa, string>,
  };
}

function sikMetni(g: number) {
  const r = Math.round(g);
  return r <= 1 ? t('radarOzet.sikHerGun') : t('radarOzet.sikOrt', { n: r });
}

/* Seçili ülkenin özeti; ad yoksa ve "secilebilir" ise kullanıcı listeden seçer */
export function RadarOzet({ radar, ad, onAdDegis, ayrintiDugmesi = true }: { radar: Radar; ad: string; onAdDegis?: (ad: string) => void; ayrintiDugmesi?: boolean }) {
  const tema = useTheme();
  const takip = useTakip();
  const [secim, setSecim] = useState(false);
  const a = useMemo(() => ulkeAnaliz(radar, ad), [radar, ad]);
  const takipte = takip.takipte(ad);
  const slug = radar.ulkeler.find((u) => u.name === ad)?.slug ?? radar.katalog.find((k) => k.name === ad)?.slug;

  return (
    <Kart style={{ padding: 18, gap: 14 }}>
      <View>
        <View style={styles.ustSatir}>
          <ThemedText type="eyebrow" themeColor="brand">
            {t('radarOzet.ust')}
          </ThemedText>
          <View style={[styles.beta, { borderColor: tema.brand + '66' }]}>
            <ThemedText type="tiny" themeColor="brand" style={{ fontWeight: 700, fontSize: 11 }}>
              {t('radarOzet.beta')}
            </ThemedText>
          </View>
        </View>
        <ThemedText type="subtitle" style={{ marginTop: 4 }}>
          {t('radarOzet.baslik')}
        </ThemedText>
      </View>

      <View style={{ gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('radarOzet.ulke')}: ${ulkeAdi(ad)}`}
          disabled={!onAdDegis}
          onPress={() => setSecim(true)}
          style={[styles.secici, { borderColor: tema.line, backgroundColor: tema.background }]}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('radarOzet.ulke')}
          </ThemedText>
          <ThemedText type="smallBold" style={{ flex: 1, textAlign: 'right', fontSize: 16 }}>
            {ulkeAdi(ad)}
          </ThemedText>
          {onAdDegis ? <ThemedText themeColor="textSecondary">⌄</ThemedText> : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(takipte ? 'radar.takibiBirak' : 'radar.haberVer', { ad: ulkeAdi(ad) })}
          onPress={() => takip.degistir(ad)}
          disabled={takip.bekleyen === ad}
          style={({ pressed }) => [
            styles.haber,
            { borderColor: takipte ? tema.brand : tema.line, backgroundColor: takipte ? tema.brandSoft : tema.backgroundElement, opacity: pressed || takip.bekleyen === ad ? 0.6 : 1 },
          ]}>
          <ThemedText type="smallBold" style={{ color: takipte ? tema.brand : tema.text }}>
            {takipte ? `✓ ${t('radarOzet.takipte')}` : `🔔 ${t('radarOzet.haberVer')}`}
          </ThemedText>
        </Pressable>
      </View>

      {a.son ? (
        <>
          <Kutular a={a} />
          <OzetCumle a={a} radar={radar} />
          <Takvim a={a} radar={radar} />
          <AyCubuklari a={a} radar={radar} />
          <GunCubuklari a={a} />
          <SezonNotu a={a} />
        </>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          {t('radarOzet.bos')}
        </ThemedText>
      )}

      <ThemedText type="tiny" themeColor="textSecondary">
        {t('radarOzet.satmaz')}
      </ThemedText>
      <ThemedText type="tiny" themeColor="textSecondary">
        ⓘ {t('radarOzet.kaynak', { zaman: saatliTarih(radar.uretim, true) })}
      </ThemedText>
      {ayrintiDugmesi && slug ? (
        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/ulke/[slug]', params: { slug } })}>
          <ThemedText type="link">{t('radarOzet.tumAyrinti')}</ThemedText>
        </Pressable>
      ) : null}

      {onAdDegis ? (
        <UlkeSecici
          acik={secim}
          ulkeler={acilisliUlkeler(radar)}
          secili={ad}
          onKapat={() => setSecim(false)}
          onSec={(x) => {
            setSecim(false);
            onAdDegis(x);
          }}
        />
      ) : null}
    </Kart>
  );
}

function Kutular({ a }: { a: UlkeAnaliz }) {
  const tema = useTheme();
  const son = a.son as Acilis;
  const bugun = gunBasi(new Date());
  const ne = (d: Date) => {
    const n = Math.round((bugun.getTime() - gunBasi(d).getTime()) / 86_400_000);
    return n <= 0 ? t('zaman.bugun') : t('zaman.gunOnce', { n });
  };
  const turAdi = t(`tur.${({ o: 'open', w: 'waitlist', s: 'seen' } as const)[son.k]}`);
  const kutular: { etiket: string; deger: string; alt: string; vurgu?: boolean }[] = [
    { etiket: t('radarOzet.sonHareket'), deger: kisaTarih(son.t), alt: `${turAdi}${son.c.length ? `, ${son.c.join(', ')}` : ''} · ${ne(son.t)}` },
    { etiket: t('radarOzet.son30'), deger: t('radarOzet.son30Deger', { n: a.son30 }), alt: a.son30 ? t('radarOzet.son30Alt') : t('radarOzet.son30Yok') },
  ];
  if (a.vizeliTahmin) {
    const g = a.vizeliTahmin.gunler.map(isoGun);
    const deger = g.length > 1 ? `${g[0].getDate()}–${kisaTarih(g[g.length - 1])}` : g.length ? kisaTarih(g[0]) : '—';
    kutular.push({ etiket: t('radarOzet.vizeliTahmini'), deger, alt: a.vizeliTahmin.metin, vurgu: true });
  } else if (a.tahmin && a.aralik != null) {
    const gecen = Math.round((bugun.getTime() - gunBasi(son.t).getTime()) / 86_400_000);
    kutular.push(
      a.tahmin < bugun
        ? { etiket: t('radarOzet.sonraki'), deger: t('radarOzet.herAn'), alt: buyukHarf(t('radarOzet.herAnAlt', { sik: sikMetni(a.aralik), n: gecen })), vurgu: true }
        : { etiket: t('radarOzet.sonraki'), deger: `≈ ${kisaTarih(a.tahmin)}`, alt: t('radarOzet.tahminiAlt', { sik: sikMetni(a.aralik) }), vurgu: true },
    );
  } else kutular.push({ etiket: t('radarOzet.sonraki'), deger: t('radarOzet.veriAz'), alt: t('radarOzet.veriAzAlt', { n: a.gunler.length }), vurgu: true });

  return (
    <View style={[styles.kutular, { borderColor: tema.line }]}>
      {kutular.map((k, i) => (
        <View key={k.etiket} style={[styles.kutu, i > 0 && { borderTopWidth: 1, borderColor: tema.line }]}>
          <View style={{ flex: 1 }}>
            <ThemedText type="small" themeColor="textSecondary">
              {k.etiket}
            </ThemedText>
            <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: 2, fontWeight: 400, fontSize: 13, lineHeight: 17 }}>
              {k.alt}
            </ThemedText>
          </View>
          <View style={[k.vurgu && styles.vurgu, k.vurgu && { backgroundColor: tema.sun }]}>
            <ThemedText type="heading" style={{ fontSize: 17, color: k.vurgu ? tema.navy : tema.text }}>
              {k.deger}
            </ThemedText>
          </View>
        </View>
      ))}
    </View>
  );
}

function OzetCumle({ a, radar }: { a: UlkeAnaliz; radar: Radar }) {
  const n = a.acilislar.length;
  const son = a.son as Acilis;
  const tw = n >= 5 ? tekEnYuksek(a.hafta) : -1;
  const th = n >= 5 ? tekEnYuksek(a.saat) : -1;
  let s = t('radarOzet.ozet', { ad: ulkeAdi(a.ad), op: a.op ? ` (${a.op})` : '', ay: ayYil(baslangicAyi(radar)), n });
  if (tw >= 0) s += t('radarOzet.enSik', { gun: haftaGunu(tw) }) + (th >= 0 ? t('radarOzet.enSikSaat', { saat: String(th).padStart(2, '0') }) : '') + '.';
  else if (n >= 5) s += t('radarOzet.belirgin');
  if (son.d.length) {
    const tam = son.d.filter((q) => q.length === 10).sort();
    const ay = son.d.filter((q) => q.length === 7).sort();
    const parca: string[] = [];
    if (tam.length) {
      const grup = new Map<string, number[]>();
      tam.forEach((q) => {
        const d = isoGun(q);
        const k = ayKisa(d);
        grup.set(k, [...(grup.get(k) ?? []), d.getDate()]);
      });
      parca.push([...grup].map(([k, g]) => `${g.join(', ')} ${k}`).join('; '));
    }
    ay.forEach((q) => parca.push(ayYil(isoGun(q))));
    s += t('radarOzet.sonTarihler', { t: parca.join('; ') });
  }
  return <ThemedText type="small" style={{ lineHeight: 22 }}>{s}</ThemedText>;
}

function Takvim({ a, radar }: { a: UlkeAnaliz; radar: Radar }) {
  const tema = useTheme();
  const renk = useRenkler();
  const bugun = gunBasi(new Date());
  const buAy = new Date(bugun.getFullYear(), bugun.getMonth(), 1);
  const ilk = baslangicAyi(radar);
  let son = new Date(buAy.getFullYear(), buAy.getMonth() + 1, 1);
  if (a.tahmin) {
    const ta = new Date(a.tahmin.getFullYear(), a.tahmin.getMonth(), 1);
    if (ta > son) son = ta;
  }
  const [ay, setAy] = useState(buAy);
  const vtGun = new Set(a.vizeliTahmin?.gunler ?? []);
  const tahminAnahtar = !a.vizeliTahmin && a.tahmin && a.tahmin >= bugun ? gunAnahtari(a.tahmin) : null;

  const y = ay.getFullYear();
  const m = ay.getMonth();
  const bosluk = (new Date(y, m, 1).getDay() + 6) % 7;
  const gunSay = new Date(y, m + 1, 0).getDate();
  const hucreler: (Date | null)[] = [...Array<null>(bosluk).fill(null), ...Array.from({ length: gunSay }, (_, i) => new Date(y, m, i + 1))];
  while (hucreler.length % 7) hucreler.push(null);

  const lejant: [string, object][] = [
    [t('radarOzet.lejantAcildi'), { backgroundColor: renk.zemin.o }],
    [t('radarOzet.lejantBekleme'), { backgroundColor: renk.zemin.w }],
    [t('radarOzet.lejantGorulen'), { backgroundColor: renk.zemin.s, borderWidth: 1, borderColor: renk.yazi.s }],
    [t('radarOzet.lejantTahmin'), { borderWidth: 1.5, borderStyle: 'dashed', borderColor: tema.brand }],
    [t('radarOzet.lejantUye'), { backgroundColor: '#f59e0b', width: 8, height: 8, borderRadius: 4, margin: 2 }],
    [t('radarOzet.lejantEkip'), { backgroundColor: '#2563eb', width: 8, height: 8, borderRadius: 4, margin: 2 }],
  ];

  return (
    <View style={[styles.cerceve, { borderColor: tema.line }]}>
      <ThemedText type="heading" style={{ fontSize: 16 }}>
        {t('radarOzet.takvim')}
      </ThemedText>
      <View style={styles.ayBas}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('tarih.oncekiAy')}
          disabled={ay <= ilk}
          onPress={() => setAy(new Date(y, m - 1, 1))}
          hitSlop={8}
          style={[styles.ayOk, { opacity: ay <= ilk ? 0.3 : 1 }]}>
          <ThemedText themeColor="textSecondary" style={{ fontSize: 22 }}>
            ‹
          </ThemedText>
        </Pressable>
        <ThemedText type="smallBold">{buyukHarf(ayYil(ay))}</ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('tarih.sonrakiAy')}
          disabled={ay >= son}
          onPress={() => setAy(new Date(y, m + 1, 1))}
          hitSlop={8}
          style={[styles.ayOk, { opacity: ay >= son ? 0.3 : 1 }]}>
          <ThemedText themeColor="textSecondary" style={{ fontSize: 22 }}>
            ›
          </ThemedText>
        </Pressable>
      </View>
      <View style={styles.izgara}>
        {tl('zaman.haftaKisa').map((g) => (
          <View key={g} style={styles.hucre}>
            <ThemedText type="tiny" themeColor="textSecondary">
              {g}
            </ThemedText>
          </View>
        ))}
        {hucreler.map((d, i) => {
          if (!d) return <View key={`b${i}`} style={styles.hucre} />;
          const k = gunAnahtari(d);
          const tur = a.gunTuru[k];
          const tahmin = (vtGun.has(k) && d >= bugun) || k === tahminAnahtar;
          const bugunMu = d.getTime() === bugun.getTime();
          const gelecek = d > bugun && !tur && !tahmin;
          return (
            <View key={k} style={styles.hucre}>
              <View
                accessible
                accessibilityLabel={`${d.getDate()} ${tur ? t(`radarOzet.${({ o: 'lejantAcildi', w: 'lejantBekleme', s: 'lejantGorulen' } as const)[tur]}`) : tahmin ? t('radarOzet.lejantTahmin') : ''}`}
                style={[
                  styles.gun,
                  tur && { backgroundColor: renk.zemin[tur] },
                  !tur && tahmin && { borderWidth: 1.5, borderStyle: 'dashed', borderColor: tema.brand },
                  bugunMu && { borderWidth: 2, borderColor: tema.text, borderStyle: 'solid' },
                ]}>
                <ThemedText
                  type="small"
                  style={{ fontWeight: tur || tahmin ? 700 : 500, color: tur ? renk.yazi[tur] : tahmin ? tema.brand : gelecek ? tema.textSecondary : tema.text }}>
                  {d.getDate()}
                </ThemedText>
                {a.ekipGunu.has(k) ? <View style={[styles.nokta, { left: 3, backgroundColor: '#2563eb', borderColor: tema.backgroundElement }]} /> : null}
                {a.uyeGunu.has(k) ? <View style={[styles.nokta, { right: 3, backgroundColor: '#f59e0b', borderColor: tema.backgroundElement }]} /> : null}
              </View>
            </View>
          );
        })}
      </View>
      <View style={[styles.lejant, { borderColor: tema.line }]}>
        {lejant.map(([ad, st]) => (
          <View key={ad} style={styles.lejantSatir}>
            <View style={[{ width: 12, height: 12, borderRadius: 3 }, st]} />
            <ThemedText type="tiny" themeColor="textSecondary" style={{ flex: 1 }}>
              {ad}
            </ThemedText>
          </View>
        ))}
      </View>
    </View>
  );
}

function Cubuk({ L, en, etiket, secili, onPress, erisim }: { L: Acilis[]; en: number; etiket: string; secili?: boolean; onPress?: () => void; erisim: string }) {
  const tema = useTheme();
  const renk = useRenkler();
  const n = turSayilari(L);
  const top = L.length;
  const h = top ? Math.max(6, (top / en) * 64) : 2;
  const ic = (
    <>
      <ThemedText type="tiny" style={{ fontSize: 11, color: tema.textSecondary }}>
        {top || ''}
      </ThemedText>
      <View style={{ width: '100%', maxWidth: 22, height: h, borderRadius: 4, overflow: 'hidden', backgroundColor: top ? undefined : tema.line, flexDirection: 'column-reverse' }}>
        {(['o', 'w', 's'] as const)
          .filter((k) => n[k])
          .map((k) => (
            <View key={k} style={{ height: `${(n[k] / top) * 100}%`, backgroundColor: k === 's' ? renk.yazi.s : renk.zemin[k] }} />
          ))}
      </View>
      <ThemedText type="tiny" style={{ fontSize: 11, color: secili ? tema.brand : tema.textSecondary, fontWeight: secili ? 800 : 500 }}>
        {etiket}
      </ThemedText>
    </>
  );
  if (!onPress)
    return (
      <View accessible accessibilityLabel={erisim} style={styles.cubuk}>
        {ic}
      </View>
    );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={erisim} onPress={onPress} style={styles.cubuk}>
      {ic}
    </Pressable>
  );
}

function AyCubuklari({ a, radar }: { a: UlkeAnaliz; radar: Radar }) {
  const bugun = new Date();
  const buAy = new Date(bugun.getFullYear(), bugun.getMonth(), 1);
  const aylar: { d: Date; L: Acilis[] }[] = [];
  for (let d = baslangicAyi(radar); d <= buAy; d = new Date(d.getFullYear(), d.getMonth() + 1, 1))
    aylar.push({ d, L: a.acilislar.filter((o) => o.t.getFullYear() === d.getFullYear() && o.t.getMonth() === d.getMonth()) });
  const en = Math.max(1, ...aylar.map((x) => x.L.length));
  return (
    <View style={{ gap: 8 }}>
      <ThemedText type="heading" style={{ fontSize: 16 }}>
        {t('radarOzet.aylar')}
      </ThemedText>
      <View style={styles.cubuklar}>
        {aylar.slice(-12).map((x) => (
          <Cubuk key={x.d.getTime()} L={x.L} en={en} etiket={buyukHarf(ayKisa(x.d))} erisim={t('radarOzet.ayAcilis', { ay: ayUzun(x.d), n: x.L.length })} />
        ))}
      </View>
    </View>
  );
}

function GunCubuklari({ a }: { a: UlkeAnaliz }) {
  const en = Math.max(1, ...a.hafta);
  const tw = a.acilislar.length >= 5 ? tekEnYuksek(a.hafta) : -1;
  return (
    <View style={{ gap: 8 }}>
      <ThemedText type="heading" style={{ fontSize: 16 }}>
        {t('radarOzet.gunler')}
      </ThemedText>
      <View style={styles.cubuklar}>
        {tl('zaman.haftaKisa').map((g, i) => (
          <Cubuk key={g} L={a.acilislar.filter((o) => (o.t.getDay() + 6) % 7 === i)} en={en} etiket={g} secili={i === tw} erisim={`${haftaGunu(i)}: ${a.hafta[i]}`} />
        ))}
      </View>
    </View>
  );
}

function SezonNotu({ a }: { a: UlkeAnaliz }) {
  const n = a.acilislar.length;
  const say = new Map<number, number>();
  a.acilislar.forEach((o) => say.set(o.t.getMonth(), (say.get(o.t.getMonth()) ?? 0) + 1));
  const enCok = [...say]
    .sort((x, y) => y[1] - x[1])
    .slice(0, 2)
    .filter(([, v]) => v > 1)
    .map(([k]) => k)
    .sort((x, y) => x - y)
    .map((k) => buyukHarf(ayUzun(new Date(2026, k, 1))));
  let s = n >= 5 && enCok.length ? t('radarOzet.sezon', { ad: ulkeAdi(a.ad), aylar: enCok.join(t('radarOzet.ve')) }) : '';
  if (/VFS/.test(a.op)) s += t('radarOzet.vfs');
  else s += (a.op ? t('radarOzet.operator', { ad: ulkeAdi(a.ad), op: a.op }) : '') + t('radarOzet.schengen');
  return (
    <ThemedText type="small" themeColor="textSecondary">
      {s}
    </ThemedText>
  );
}

function UlkeSecici({ acik, ulkeler, secili, onKapat, onSec }: { acik: boolean; ulkeler: string[]; secili: string; onKapat: () => void; onSec: (ad: string) => void }) {
  const tema = useTheme();
  const ic = useSafeAreaInsets();
  const sirali = [...ulkeler].sort((x, y) => ulkeAdi(x).localeCompare(ulkeAdi(y), yerel()));
  return (
    <Modal visible={acik} animationType="slide" presentationStyle="pageSheet" onRequestClose={onKapat}>
      <View style={{ flex: 1, backgroundColor: tema.background, paddingTop: Spacing.three }}>
        <View style={styles.modalBas}>
          <ThemedText type="subtitle">{t('radarOzet.ulkeSec')}</ThemedText>
          <Pressable accessibilityRole="button" onPress={onKapat} hitSlop={10}>
            <ThemedText type="link">{t('genel.vazgec')}</ThemedText>
          </Pressable>
        </View>
        <FlatList
          data={sirali}
          keyExtractor={(x) => x}
          contentContainerStyle={{ paddingHorizontal: Spacing.three, paddingBottom: ic.bottom + Spacing.four }}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: item === secili }}
              onPress={() => onSec(item)}
              style={({ pressed }) => [styles.modalSatir, { borderColor: tema.line, opacity: pressed ? 0.6 : 1 }]}>
              <ThemedText style={{ flex: 1, fontWeight: item === secili ? 800 : 500, color: item === secili ? tema.brand : tema.text }}>{ulkeAdi(item)}</ThemedText>
              {item === secili ? <ThemedText themeColor="brand">✓</ThemedText> : null}
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  ustSatir: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  beta: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 },
  secici: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1 },
  haber: { minHeight: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  kutular: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  kutu: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  vurgu: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  cerceve: { borderWidth: 1, borderRadius: 12, padding: 14 },
  ayBas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 6 },
  ayOk: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  izgara: { flexDirection: 'row', flexWrap: 'wrap' },
  hucre: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 2 },
  gun: { width: '92%', maxWidth: 44, aspectRatio: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  nokta: { position: 'absolute', top: 3, width: 7, height: 7, borderRadius: 4, borderWidth: 1 },
  lejant: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
  lejantSatir: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 6 },
  cubuklar: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 100 },
  cubuk: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 3, height: '100%' },
  modalBas: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.three, marginBottom: Spacing.two },
  modalSatir: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});
