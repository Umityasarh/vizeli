/*
 * Ana sayfa: sitenin (vizeli.online) ilk ekranı. Üstte logo hapı, mor tanıtım kartı ve "Nereye gidiyorsun?" araması,
 * altında "Vize yolculuğu / Vizeli oldum" seçimi ve seçime göre adımlar. Radar kendi sekmesinde.
 */
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from 'react-native-svg';

import { UstHap } from '@/components/logo';
import { ThemedText } from '@/components/themed-text';
import { Ekran, Kart } from '@/components/ui';
import { Golge, Spacing, Yazi } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { SITE } from '@/lib/ayar';
import { useRadar } from '@/lib/radar-baglam';
import { t, tl, yerel } from '@/dil';
import { HERO_SVG, VIZE_ADIMLARI, VIZELI_ADIMLARI, type Adim } from '@/veri/site-parca';
import { ORTAK } from '@/veri/rota-veri';
import { ulkeAdi } from '@/veri/ulkeler';

const POPULER = ['İtalya', 'Almanya', 'Fransa'];

/* Arka plan geçişi (sitedeki gibi); Svg ile çizilir, ek paket gerekmez */
function Gecis({ renkler, yuvarlak, aci = 'capraz' }: { renkler: readonly string[]; yuvarlak: number; aci?: 'capraz' | 'yatay' }) {
  const id = `g${renkler.join('').replace(/#/g, '')}`;
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2={aci === 'capraz' ? '1' : '0'}>
          {renkler.map((r, i) => (
            <Stop key={r + i} offset={renkler.length === 1 ? 0 : i / (renkler.length - 1)} stopColor={r} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" rx={yuvarlak} ry={yuvarlak} fill={`url(#${id})`} />
    </Svg>
  );
}

export default function AnaSayfa() {
  const { sonuc, yukleniyor, yenile } = useRadar();
  const [mod, setMod] = useState<'vize' | 'vizeli'>('vize');

  return (
    <Ekran ustParca={<UstHap />} yenileniyor={yukleniyor && !!sonuc} onYenile={yenile}>
      <Hero />
      <ModSecici mod={mod} onDegis={setMod} />
      {mod === 'vize' ? <VizeYolu /> : <VizeliYolu />}
    </Ekran>
  );
}

function Hero() {
  const tema = useTheme();
  const { sonuc } = useRadar();
  const [ara, setAra] = useState('');
  const [bulunamadi, setBulunamadi] = useState(false);

  function goster(metin: string) {
    const a = metin.trim().toLocaleLowerCase(yerel());
    if (!a || !sonuc) return;
    const r = sonuc.radar;
    const tum = [...r.ulkeler.map((u) => ({ slug: u.slug, name: u.name })), ...r.katalog];
    const u = tum.find((x) => x.name.toLocaleLowerCase('tr') === a || ulkeAdi(x.name).toLocaleLowerCase(yerel()) === a) ??
      tum.find((x) => x.name.toLocaleLowerCase('tr').startsWith(a) || ulkeAdi(x.name).toLocaleLowerCase(yerel()).startsWith(a));
    setBulunamadi(!u);
    if (u) router.push({ pathname: '/ulke/[slug]', params: { slug: u.slug } });
  }

  return (
    <View style={[styles.hero, Golge]}>
      <Gecis renkler={tema.hero} yuvarlak={24} />
      <View accessible accessibilityRole="image" accessibilityLabel={t('anasayfa.heroCizim')} style={{ width: '100%', aspectRatio: 360 / 170 }}>
        <SvgXml xml={HERO_SVG} width="100%" height="100%" />
      </View>
      <ThemedText style={styles.heroUst}>{t('anasayfa.heroUst')}</ThemedText>
      <ThemedText type="title" style={styles.heroBaslik} accessibilityRole="header">
        {t('anasayfa.heroBaslik')} <ThemedText type="title" style={[styles.heroBaslik, { color: '#ffc93c' }]}>{t('anasayfa.heroVurgu')}</ThemedText>
      </ThemedText>
      <ThemedText style={styles.heroAlt}>{t('anasayfa.heroAlt')}</ThemedText>

      <ThemedText type="heading" style={{ color: '#ffffff', marginTop: 20, marginBottom: 8, fontSize: 16 }}>
        {t('anasayfa.nereye')}
      </ThemedText>
      <View style={styles.arama}>
        <ThemedText type="smallBold" style={{ color: '#2a1850' }}>
          İST →
        </ThemedText>
        <TextInput
          value={ara}
          onChangeText={(v) => {
            setAra(v);
            setBulunamadi(false);
          }}
          onSubmitEditing={() => goster(ara)}
          returnKeyType="search"
          placeholder={t('anasayfa.nereyeIpucu')}
          placeholderTextColor="#8a80a0"
          accessibilityLabel={t('anasayfa.nereye')}
          style={{ flex: 1, minWidth: 0, fontSize: 16, color: '#1e1530', fontFamily: Yazi.govde[400], paddingVertical: 10 }}
        />
        <Pressable accessibilityRole="button" onPress={() => goster(ara)} style={({ pressed }) => [styles.goster, { opacity: pressed ? 0.8 : 1 }]}>
          <ThemedText type="smallBold" style={{ color: '#2a1850', fontSize: 15 }}>
            {t('anasayfa.goster')}
          </ThemedText>
        </Pressable>
      </View>
      {bulunamadi ? <ThemedText type="small" style={{ color: '#ffd9d5', marginTop: 8 }}>{t('anasayfa.bulunamadi')}</ThemedText> : null}
      <View style={styles.populer}>
        <ThemedText type="tiny" style={{ color: 'rgba(255,255,255,0.75)' }}>
          {t('anasayfa.populer')}
        </ThemedText>
        {POPULER.map((p) => (
          <Pressable key={p} accessibilityRole="button" onPress={() => goster(p)} style={({ pressed }) => [styles.populerCip, { opacity: pressed ? 0.7 : 1 }]}>
            <ThemedText type="tiny" style={{ color: '#ffffff', fontWeight: 700 }}>
              {ulkeAdi(p)}
            </ThemedText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function ModSecici({ mod, onDegis }: { mod: 'vize' | 'vizeli'; onDegis: (m: 'vize' | 'vizeli') => void }) {
  const tema = useTheme();
  const dugmeler = [
    { k: 'vize' as const, ikon: '🛂', ad: t('anasayfa.modVize'), alt: t('anasayfa.modVizeAlt'), renk: ['#4a2f8a', '#6e48c4', '#8b5cf6'], yazi: '#ffffff', altYazi: 'rgba(255,255,255,0.85)' },
    { k: 'vizeli' as const, ikon: '😎', ad: t('anasayfa.modVizeli'), alt: t('anasayfa.modVizeliAlt'), renk: ['#f59e0b', '#fbbf24', '#fde68a'], yazi: '#3b2300', altYazi: '#5c3b00' },
  ];
  return (
    <View accessibilityRole="tablist" accessibilityLabel={t('anasayfa.modSec')} style={[styles.mod, Golge, { backgroundColor: tema.backgroundElement, borderColor: tema.line }]}>
      {dugmeler.map((d) => {
        const secili = mod === d.k;
        return (
          <Pressable key={d.k} accessibilityRole="tab" accessibilityState={{ selected: secili }} onPress={() => onDegis(d.k)} style={styles.modDugme}>
            {secili ? <Gecis renkler={d.renk} yuvarlak={17} aci="yatay" /> : null}
            <View style={[styles.modIkon, { backgroundColor: secili ? 'rgba(255,255,255,0.22)' : tema.brandSoft, transform: secili ? [{ rotate: '-8deg' }, { scale: 1.08 }] : [] }]}>
              <ThemedText style={{ fontSize: 22, lineHeight: 28 }}>{d.ikon}</ThemedText>
            </View>
            <ThemedText type="heading" style={{ fontSize: 15, lineHeight: 19, color: secili ? d.yazi : tema.text }}>
              {d.ad}
            </ThemedText>
            <ThemedText type="tiny" style={{ fontSize: 11, lineHeight: 14, color: secili ? d.altYazi : tema.textSecondary }}>
              {d.alt}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/* Sitedeki "Vizeye giden yol": numaralı adımlar, dokununca açılır */
type Git = { yazi: string; is: () => void; ikincil?: boolean };

function Adimlar({ adimlar, adlar, altlar, metinler, onGit, gitYazi }: { adimlar: Adim[]; adlar: string[]; altlar: string[]; metinler: string[]; onGit: (a: Adim, i: number) => Git | Git[] | null; gitYazi?: string }) {
  const tema = useTheme();
  const [acik, setAcik] = useState<number | null>(null);
  return (
    <View style={{ marginTop: Spacing.three }}>
      <View style={[styles.yolCizgi, { backgroundColor: tema.line }]} />
      {adimlar.map((a, i) => {
        const ac = acik === i;
        const g = onGit(a, i);
        const gitler = g ? (Array.isArray(g) ? g : [g]) : [];
        return (
          <View key={i} style={styles.adim}>
            <View style={[styles.adimNo, { backgroundColor: ac ? '#f59e0b' : '#6e48c4', borderColor: tema.backgroundElement }]}>
              <ThemedText style={{ color: '#ffffff', fontFamily: Yazi.govde[800], fontSize: 15 }}>{i + 1}</ThemedText>
            </View>
            <View style={[styles.adimKart, { borderColor: ac ? '#6e48c4' : tema.line, backgroundColor: ac ? tema.brandSoft : tema.backgroundElement }]}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: ac }} onPress={() => setAcik(ac ? null : i)} style={styles.adimUst}>
                <View style={[styles.adimIkon, { backgroundColor: tema.backgroundElement, borderColor: ac ? '#6e48c4' : tema.line }]}>
                  <SvgXml xml={a.ikon} width={26} height={26} color={ac ? '#6e48c4' : tema.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText type="heading" style={{ fontSize: 16, lineHeight: 20 }}>
                    {adlar[i]}
                  </ThemedText>
                  <ThemedText type="tiny" themeColor="textSecondary" style={{ fontSize: 13 }}>
                    {altlar[i]}
                  </ThemedText>
                </View>
                <ThemedText themeColor="textSecondary" style={{ fontSize: 18, transform: [{ rotate: ac ? '180deg' : '0deg' }] }}>
                  ⌄
                </ThemedText>
              </Pressable>
              {ac ? (
                <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>
                  <ThemedText type="small">{metinler[i]}</ThemedText>
                  {gitler.length ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {gitler.map((git) => (
                        <Pressable
                          key={git.yazi}
                          accessibilityRole="button"
                          onPress={git.is}
                          style={({ pressed }) => [
                            styles.adimGit,
                            git.ikincil ? { borderWidth: 1.5, borderColor: tema.line } : { backgroundColor: tema.brand },
                            { opacity: pressed ? 0.8 : 1 },
                          ]}>
                          <ThemedText type="smallBold" style={{ color: git.ikincil ? tema.text : tema.brandText }}>
                            {git.yazi}
                          </ThemedText>
                        </Pressable>
                      ))}
                    </View>
                  ) : gitYazi ? (
                    <View style={[styles.adimGit, { backgroundColor: tema.line }]}>
                      <ThemedText type="smallBold" themeColor="textSecondary">
                        {gitYazi}
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function YolBasligi({ ust, baslik, vurgu, alt }: { ust: string; baslik: string; vurgu: string; alt: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <ThemedText type="eyebrow" themeColor="brand">
        {ust}
      </ThemedText>
      <ThemedText type="subtitle" style={{ textAlign: 'center', marginTop: 4 }}>
        {baslik} <ThemedText type="subtitle" style={{ color: '#b8742a' }}>{vurgu}</ThemedText>
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: 6 }}>
        {alt}
      </ThemedText>
    </View>
  );
}

function VizeYolu() {
  return (
    <Kart style={{ padding: 18 }}>
      <YolBasligi ust={t('yol.ust')} baslik={t('yol.baslik')} vurgu={t('yol.vurgu')} alt={t('yol.alt')} />
      <Adimlar
        adimlar={VIZE_ADIMLARI}
        adlar={tl('yol.adimAd')}
        altlar={tl('yol.adimAlt')}
        metinler={tl('yol.adimMetin')}
        onGit={(a) =>
          a.git === 'plan'
            ? { yazi: t('yol.radarda'), is: () => router.push('/radar') }
            : a.git
              ? { yazi: t('yol.sitede'), is: () => openBrowserAsync(`${SITE}/#${a.git}`) }
              : null
        }
      />
      <ThemedText type="tiny" themeColor="textSecondary" style={{ textAlign: 'center' }}>
        {t('yol.sitedeNot')}
      </ThemedText>
    </Kart>
  );
}

/* Vizeli oldum adımlarının düğmeleri sitedeki gibi: rota uygulamada açılır, diğerleri ortaklık bağlantıları */
function vizeliGit(i: number): Git[] | null {
  const dis = (yazi: string, adres: string | undefined, ikincil = false): Git[] => (adres ? [{ yazi, is: () => openBrowserAsync(adres), ikincil }] : []);
  const L: Git[][] = [
    [{ yazi: t('vizeliYol.git.rota'), is: () => router.push('/vizeli-oldum') }],
    [{ yazi: t('vizeliYol.git.onceRota'), is: () => router.push('/vizeli-oldum') }],
    dis(t('vizeliYol.git.esim'), ORTAK.esim),
    [...dis(t('vizeliYol.git.transfer'), ORTAK.transfer), ...dis(t('vizeliYol.git.araba'), ORTAK.araba, true)],
    [...dis(t('vizeliYol.git.kart'), ORTAK.kart), ...dis(t('vizeliYol.git.bilet'), ORTAK.bilet, true)],
    [],
    dis(t('vizeliYol.git.tazminat'), ORTAK.tazminat),
  ];
  return L[i]?.length ? L[i] : null;
}

function VizeliYolu() {
  const tema = useTheme();
  return (
    <Kart style={{ padding: 18 }}>
      <YolBasligi ust={t('vizeliYol.ust')} baslik={t('vizeliYol.baslik')} vurgu={t('vizeliYol.vurgu')} alt={t('vizeliYol.alt')} />
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/vizelerim')}
        style={({ pressed }) => [styles.karne, { borderColor: '#f59e0b', backgroundColor: tema.backgroundSelected, opacity: pressed ? 0.8 : 1 }]}>
        <ThemedText style={{ fontSize: 28 }}>🎫</ThemedText>
        <View style={{ flex: 1 }}>
          <ThemedText type="heading" style={{ fontSize: 16 }}>
            {t('vizeliYol.karneBaslik')}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('vizeliYol.karneMetin')}
          </ThemedText>
          <ThemedText type="link" style={{ marginTop: 4 }}>
            {t('vizeliYol.karneGit')}
          </ThemedText>
        </View>
      </Pressable>
      <Adimlar
        adimlar={VIZELI_ADIMLARI}
        adlar={tl('vizeliYol.adimAd')}
        altlar={tl('vizeliYol.adimAlt')}
        metinler={tl('vizeliYol.adimMetin')}
        gitYazi={t('vizeliYol.yakinda')}
        onGit={(_, i) => vizeliGit(i)}
      />
      <ThemedText type="tiny" themeColor="textSecondary" style={{ textAlign: 'center' }}>
        {t('vizeliYol.ortakNot')}
      </ThemedText>
    </Kart>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24, padding: 20, paddingTop: 12, marginBottom: Spacing.three, overflow: 'hidden' },
  heroUst: { color: '#ffc93c', fontFamily: Yazi.govde[800], fontSize: 12, letterSpacing: 1.6, textTransform: 'uppercase', marginTop: 4 },
  heroBaslik: { color: '#ffffff', fontSize: 32, lineHeight: 36, marginTop: 6 },
  heroAlt: { color: 'rgba(255,255,255,0.88)', fontSize: 15, lineHeight: 22, marginTop: 10 },
  arama: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ffffff', borderRadius: 16, paddingLeft: 14, paddingRight: 6, paddingVertical: 4 },
  goster: { backgroundColor: '#ffc93c', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  populer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 12 },
  populerCip: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  mod: { flexDirection: 'row', padding: 6, borderRadius: 22, borderWidth: 1, marginBottom: Spacing.three, gap: 6 },
  modDugme: { flex: 1, borderRadius: 17, padding: 12, gap: 6, minHeight: 112 },
  modIkon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  yolCizgi: { position: 'absolute', left: 18, top: 10, bottom: 30, width: 4, borderRadius: 2 },
  adim: { paddingLeft: 50, marginBottom: 14 },
  adimNo: { position: 'absolute', left: 0, top: 14, width: 40, height: 40, borderRadius: 20, borderWidth: 4, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  adimKart: { borderWidth: 1, borderRadius: 18 },
  adimUst: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  adimIkon: { width: 46, height: 46, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  adimGit: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  karne: { flexDirection: 'row', gap: 12, borderWidth: 1.5, borderRadius: 18, padding: 14, marginTop: Spacing.three },
});
