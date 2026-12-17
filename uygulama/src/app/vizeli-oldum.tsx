/*
 * "Vizeli oldum": gün gün rota. vizeli.online'daki "Rotamı çıkar" ekranının karşılığı
 * (site/index.html, #rota): form, gün gün duraklar, yemek önerileri ve yolculuk paketi
 * (ilk 6 kart, kalanlar "Daha fazla göster" ile aynı ızgarada açılır).
 */
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { SeciciAlan, type SeciciBolum } from '@/components/secici';
import { TarihAlani } from '@/components/tarih-sec';
import { ThemedText } from '@/components/themed-text';
import { Cipler, Dugme, Ekran, Kart, Uyari } from '@/components/ui';
import { Spacing, Yazi } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HesapApi } from '@/lib/api';
import { SITE } from '@/lib/ayar';
import { useOturum } from '@/lib/oturum';
import {
  biletVarMi,
  gunEkle,
  haritaAdresi,
  hazirSehirler,
  isoGun,
  klookAdresi,
  ogunler,
  planla,
  sehirler,
  sehirVerisi,
  type Gun,
  type Paket,
  type PaketMetni,
  type Rota,
  type SehirSecenek,
} from '@/lib/rota';
import { gunAd, gunVeHafta } from '@/lib/tarih';
import { t, tl, yerel, type Anahtar } from '@/dil';
import { ILGI, ILGI_VARSAYILAN, ULKE_KOD } from '@/veri/rota-veri';
import { ulkeAdi } from '@/veri/ulkeler';

const ac = (adres: string) => openBrowserAsync(adres);
const sayi = (x: number) => String(Math.round(x * 2) / 2).replace('.', yerel().startsWith('tr') ? ',' : '.');

function paketMetni(): PaketMetni {
  const gunAy = (iso: string) => gunAd(iso, false);
  return {
    onceTarih: t('rota.onceTarih'),
    ucakAlt: (sehir, gidis, donus, kisi) => t('rota.ucakAlt', { sehir, gidis: gunAy(gidis), donus: gunAy(donus), kisi }),
    otelAlt: (sehir, gece, kisi) => t('rota.otelAlt', { sehir, gece, kisi }),
    paket: {
      ucak: t('rota.paket.ucak'),
      otel: t('rota.paket.otel'),
      esim: t('rota.paket.esim'),
      esimAlt: t('rota.paket.esimAlt'),
      araba: t('rota.paket.araba'),
      arabaAlt: t('rota.paket.arabaAlt'),
      kart: t('rota.paket.kart'),
      kartAlt: t('rota.paket.kartAlt'),
      bilet: t('rota.paket.bilet'),
      biletAlt: (sehir) => t('rota.paket.biletAlt', { sehir }),
      transfer: t('rota.paket.transfer'),
      transferAlt: t('rota.paket.transferAlt'),
      rehber: t('rota.paket.rehber'),
      rehberAlt: t('rota.paket.rehberAlt'),
      emanet: t('rota.paket.emanet'),
      emanetAlt: t('rota.paket.emanetAlt'),
      tazminat: t('rota.paket.tazminat'),
      tazminatAlt: t('rota.paket.tazminatAlt'),
      etkinlik: t('rota.paket.etkinlik'),
      etkinlikAlt: t('rota.paket.etkinlikAlt'),
    },
  };
}

const ilgiAdi = (k: string) => {
  const v = t(`rota.ilgi.${k}` as Anahtar);
  return v.startsWith('rota.') ? ILGI[k] || k : v;
};

export default function VizeliOldumEkrani() {
  const tema = useTheme();
  const { uye, yenile } = useOturum();
  const kaydirma = useRef<ScrollViewInstance>(null);
  const bugun = isoGun(new Date());
  const yarin = isoGun(gunEkle(bugun, 1));

  const [ulke, setUlke] = useState('İtalya');
  const [sehir, setSehir] = useState<string | null>(null);
  const [liste, setListe] = useState<SehirSecenek[] | null>(null);
  const [listeHata, setListeHata] = useState(false);
  const [gun, setGun] = useState(3);
  const [tarih, setTarih] = useState<string | null>(isoGun(gunEkle(bugun, 30)));
  const [kisi, setKisi] = useState(2);
  const [tempo, setTempo] = useState(7);
  const [ilgi, setIlgi] = useState<string[]>(ILGI_VARSAYILAN);
  const [durum, setDurum] = useState<{ tur: 'bilgi' | 'hata'; metin: string } | null>(null);
  const [rota, setRota] = useState<Rota | null>(null);
  const [calisiyor, setCalisiyor] = useState(false);
  const [kayit, setKayit] = useState<{ yukleniyor?: boolean; metin?: string; tur?: 'tamam' | 'hata' }>({});
  const sonucY = useRef(0);

  useEffect(() => {
    let iptal = false;
    setListe(null);
    setListeHata(false);
    sehirler(ulke)
      .then((L) => {
        if (!iptal) setListe(L);
      })
      .catch(() => {
        if (!iptal) {
          setListe([]);
          setListeHata(true);
        }
      });
    return () => {
      iptal = true;
    };
  }, [ulke]);

  const hazir = useMemo(() => hazirSehirler(ulke), [ulke]);
  const sehirBolumleri: SeciciBolum[] = useMemo(() => {
    const B: SeciciBolum[] = [];
    if (hazir.length) B.push({ baslik: t('rota.hazirRota'), ogeler: hazir.map((n) => ({ deger: n, ad: n })) });
    const dg = (liste ?? []).filter((c) => !hazir.includes(c.n));
    if (dg.length) B.push({ baslik: hazir.length ? t('rota.digerSehirler') : t('rota.sehirler'), ogeler: dg.map((c) => ({ deger: c.n, ad: c.n })) });
    return B;
  }, [hazir, liste]);
  const ulkeBolumleri: SeciciBolum[] = useMemo(
    () => [{ ogeler: Object.keys(ULKE_KOD).map((n) => ({ deger: n, ad: ulkeAdi(n) })).sort((a, b) => a.ad.localeCompare(b.ad, yerel())) }],
    [],
  );

  async function cikar() {
    setKayit({});
    if (!sehir) {
      setRota(null);
      setDurum({ tur: 'bilgi', metin: t('rota.onceSehir') });
      return;
    }
    const secenek = liste?.find((c) => c.n === sehir);
    setCalisiyor(true);
    setRota(null);
    setDurum(hazir.includes(sehir) ? null : { tur: 'bilgi', metin: t('rota.hazirlaniyor', { sehir }) });
    try {
      const C = await sehirVerisi(sehir, ulke, secenek, gun, (ad) => t('rota.cevresi', { ad }));
      if (!C) {
        setDurum({ tur: 'hata', metin: t('rota.yetersiz', { sehir }) });
        return;
      }
      setRota(planla(C, { sehir, ulke, gun, tempo, tarih, kisi, ilgi }, paketMetni()));
      setDurum(null);
      setTimeout(() => kaydirma.current?.scrollTo({ y: Math.max(0, sonucY.current - 12), animated: true }), 200);
    } catch {
      setDurum({ tur: 'hata', metin: t('rota.ulasilamadi') });
    } finally {
      setCalisiyor(false);
    }
  }

  async function kaydet() {
    if (!rota) return;
    if (!uye) {
      setKayit({ metin: t('rota.kaydetGiris'), tur: 'hata' });
      return;
    }
    setKayit({ yukleniyor: true });
    try {
      /* başlık ve veri sitedeki kayıtla aynı biçimde: "Roma, 3 gün · 2027-01-16" */
      await HesapApi.planKaydet('rota', `${rota.sehir}, ${gun} gün${tarih ? ` · ${tarih}` : ''}`, { sehir: rota.sehir, gun, tarih: tarih ?? '', kisi, tempo, ilgi });
      setKayit({ metin: t('rota.kaydedildi'), tur: 'tamam' });
      yenile();
    } catch (e) {
      setKayit({ metin: (e as Error).message, tur: 'hata' });
    }
  }

  return (
    <Ekran kaydirmaRef={kaydirma} ustBosluk={false} ust={t('vizeliYol.ust')} baslik={t('rota.baslik')} alt={t('rota.alt')}>
      <Kart>
        <View style={styles.ikili}>
          <SeciciAlan
            etiket={t('rota.ulke')}
            deger={ulke}
            gorunen={ulkeAdi(ulke)}
            bos={t('rota.ulkeSec')}
            bolumler={ulkeBolumleri}
            aramali
            onSec={(u) => {
              if (u === ulke) return;
              setUlke(u);
              setSehir(null);
              setRota(null);
              setDurum(null);
            }}
          />
          <SeciciAlan
            etiket={t('rota.sehir')}
            deger={sehir}
            bos={liste === null && !hazir.length ? t('rota.sehirYukleniyor') : t('rota.sehirSec')}
            bolumler={sehirBolumleri}
            aramali
            devreDisi={!sehirBolumleri.length}
            not={listeHata && !hazir.length ? t('rota.sehirAlinamadi') : null}
            onSec={(s) => {
              setSehir(s);
              setDurum(null);
            }}
          />
        </View>

        <View style={{ height: Spacing.three }} />
        <TarihAlani etiket={t('rota.tarih')} deger={tarih} onDegis={setTarih} enAz={yarin} />

        <ThemedText type="smallBold" style={styles.etiket}>
          {t('rota.gun')}
        </ThemedText>
        <Cipler<number> secenekler={[1, 2, 3, 4, 5, 6, 7].map((n) => [n, String(n)])} deger={gun} onDegis={setGun} />
        <ThemedText type="smallBold" style={styles.etiket}>
          {t('rota.kisi')}
        </ThemedText>
        <Cipler<number> secenekler={[1, 2, 3, 4, 5, 6].map((n) => [n, String(n)])} deger={kisi} onDegis={setKisi} />
        <ThemedText type="smallBold" style={styles.etiket}>
          {t('rota.tempo')}
        </ThemedText>
        <Cipler<number> secenekler={[5, 7, 9].map((n, i) => [n, tl('rota.tempoAd')[i]])} deger={tempo} onDegis={setTempo} />

        <ThemedText type="smallBold" style={styles.etiket}>
          {t('rota.ilgiBaslik')}
        </ThemedText>
        <ThemedText type="tiny" themeColor="textSecondary" style={{ marginBottom: 8 }}>
          {t('rota.ilgiNot')}
        </ThemedText>
        <View style={styles.ilgiler}>
          {Object.keys(ILGI).map((k) => {
            const sec = ilgi.includes(k);
            return (
              <Pressable
                key={k}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: sec }}
                onPress={() => setIlgi(sec ? ilgi.filter((x) => x !== k) : [...ilgi, k])}
                style={[styles.ilgi, { backgroundColor: sec ? tema.brandSoft : tema.backgroundElement, borderColor: sec ? tema.brand : tema.line }]}>
                <ThemedText type="small" style={{ color: sec ? tema.brand : tema.text, fontFamily: Yazi.govde[sec ? 800 : 600] }}>
                  {sec ? '✓ ' : ''}
                  {ilgiAdi(k)}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        <Dugme baslik={t('rota.cikar')} yukleniyor={calisiyor} onPress={cikar} style={{ marginTop: Spacing.three }} />
      </Kart>

      <View
        onLayout={(e) => {
          sonucY.current = e.nativeEvent.layout.y;
        }}>
        {durum ? <Uyari metin={durum.metin} tur={durum.tur} /> : null}
        {rota ? (
          <>
            {rota.gunler.map((g, i) => (
              <GunKarti key={i} g={g} no={i + 1} rota={rota} />
            ))}
            <PaketBolumu rota={rota} />
            <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: 8 }}>
              {t('rota.paketNot')}
            </ThemedText>
            <Pressable accessibilityRole="link" onPress={() => ac(`${SITE}/#butce`)} style={{ marginTop: 8, minHeight: 32, justifyContent: 'center' }}>
              <ThemedText type="link">{t('rota.butce')}</ThemedText>
            </Pressable>
            <Dugme baslik={t('rota.kaydet')} tur="ikincil" yukleniyor={kayit.yukleniyor} onPress={kaydet} style={{ marginTop: Spacing.three }} />
            {kayit.metin ? <Uyari metin={kayit.metin} tur={kayit.tur} /> : null}
            {kayit.tur === 'hata' && !uye ? <Dugme baslik={t('genel.girisYap')} tur="sade" onPress={() => router.push('/giris')} /> : null}
            <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: Spacing.three }}>
              {rota.osm ? t('rota.kaynakOsm') : t('rota.kaynakHazir', { site: rota.kaynak })}
            </ThemedText>
          </>
        ) : null}
      </View>
    </Ekran>
  );
}

function GunKarti({ g, no, rota }: { g: Gun; no: number; rota: Rota }) {
  const tema = useTheme();
  const [yemek, setYemek] = useState(false);
  const ek = g.gezi ? t('rota.geziGunu') : g.bolgeler.slice(0, 2).join(', ');
  const ogun = useMemo(() => (g.gezi ? [] : ogunler(g.duraklar, rota.ulke, rota.sehir, tl('rota.yemekVarsayilan'))), [g, rota]);
  return (
    <Kart>
      <ThemedText type="heading">
        {t('rota.gunBaslik', { n: no })}
        {g.tarih ? ` · ${gunVeHafta(g.tarih)}` : ''}
      </ThemedText>
      {ek ? (
        <ThemedText type="smallBold" themeColor="brand">
          {ek}
        </ThemedText>
      ) : null}
      <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: 2, marginBottom: Spacing.two }}>
        {t('rota.yaklasik', { saat: sayi(g.saat) })}
      </ThemedText>
      {g.duraklar.map((x, i) => (
        <View key={x.n + i} style={[styles.durak, { borderTopColor: tema.line, borderTopWidth: i ? StyleSheet.hairlineWidth : 0 }]}>
          <View style={[styles.dilim, { backgroundColor: x.dilim === 'aksam' ? tema.navy : tema.brandSoft }]}>
            <ThemedText type="tiny" style={{ color: x.dilim === 'aksam' ? '#ffffff' : tema.brand, fontFamily: Yazi.govde[800] }}>
              {t(`rota.${x.dilim}` as Anahtar)}
            </ThemedText>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              <ThemedText type="smallBold" style={{ fontSize: 15 }}>
                {x.n}
              </ThemedText>
              {x.b ? (
                <View style={[styles.etiketKutu, { borderColor: tema.bekleme }]}>
                  <ThemedText type="tiny" style={{ color: tema.bekleme, fontFamily: Yazi.govde[800], fontSize: 10 }}>
                    {t('rota.biletRez').toLocaleUpperCase(yerel())}
                  </ThemedText>
                </View>
              ) : null}
            </View>
            <ThemedText type="tiny" themeColor="textSecondary">
              {[x.k.map(ilgiAdi).join(' · '), t('rota.tahmini', { saat: sayi(x.h) }), x.t].filter(Boolean).join(' · ')}
            </ThemedText>
            <View style={styles.baglantilar}>
              <Baglanti yazi={rota.osm && !x.r ? t('rota.bilgi') : t('rota.resmiSite')} adres={x.u} />
              <Baglanti yazi={t('rota.harita')} adres={haritaAdresi(x.n, rota.sehir)} />
              {biletVarMi(x) ? <Baglanti yazi={t('rota.klook')} adres={klookAdresi(x, rota.sehir)} /> : null}
            </View>
          </View>
        </View>
      ))}
      {ogun.length ? (
        <View style={[styles.yemek, { borderColor: tema.line }]}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: yemek }} onPress={() => setYemek(!yemek)} style={styles.yemekBas}>
            <ThemedText type="smallBold" style={{ flex: 1 }}>
              {t('rota.yemekBaslik')}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={{ transform: [{ rotate: yemek ? '180deg' : '0deg' }] }}>
              ⌄
            </ThemedText>
          </Pressable>
          {yemek ? (
            <View style={{ gap: 10, paddingTop: 4 }}>
              {ogun.map((o) => (
                <View key={o.anahtar}>
                  <ThemedText type="small">
                    <ThemedText type="smallBold">{t(`rota.ogunAd.${o.anahtar}` as Anahtar)}</ThemedText> {o.fikir}
                  </ThemedText>
                  <Baglanti yazi={t('rota.yakinindakiler', { yer: o.yer })} adres={o.adres} />
                </View>
              ))}
              <ThemedText type="tiny" themeColor="textSecondary">
                {t('rota.yemekNot')}
              </ThemedText>
            </View>
          ) : null}
        </View>
      ) : null}
    </Kart>
  );
}

function Baglanti({ yazi, adres }: { yazi: string; adres: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => ac(adres)} hitSlop={6}>
      <ThemedText type="small" themeColor="brand" style={{ fontFamily: Yazi.govde[700] }}>
        {yazi}
      </ThemedText>
    </Pressable>
  );
}

function PaketBolumu({ rota }: { rota: Rota }) {
  const tema = useTheme();
  const [acik, setAcik] = useState(false);
  const kartlar = acik ? [...rota.paket, ...rota.fazla] : rota.paket;
  return (
    <View style={{ marginTop: Spacing.two }}>
      <ThemedText type="eyebrow" themeColor="brand" style={{ marginBottom: 8 }}>
        {t('rota.paketBaslik')}
      </ThemedText>
      <View style={styles.izgara}>
        {kartlar.map((p) => (
          <PaketKarti key={p.anahtar} p={p} />
        ))}
      </View>
      {rota.fazla.length ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: acik }} onPress={() => setAcik(!acik)} style={styles.dahaFazla}>
          <ThemedText type="smallBold" style={{ color: tema.brand }}>
            {acik ? t('rota.dahaAz') : t('rota.dahaFazla', { n: rota.fazla.length })}
          </ThemedText>
          <ThemedText style={{ color: tema.brand, transform: [{ rotate: acik ? '180deg' : '0deg' }] }}>⌄</ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

function PaketKarti({ p }: { p: Paket }) {
  const tema = useTheme();
  const yok = !p.adres;
  return (
    <Pressable
      accessibilityRole={yok ? undefined : 'link'}
      disabled={yok}
      onPress={() => p.adres && ac(p.adres)}
      style={({ pressed }) => [
        styles.paket,
        { backgroundColor: yok ? tema.background : tema.backgroundElement, borderColor: tema.line, borderStyle: yok ? 'dashed' : 'solid', opacity: pressed ? 0.7 : 1 },
      ]}>
      <ThemedText style={{ fontSize: 22 }}>{p.ikon}</ThemedText>
      <ThemedText type="smallBold" style={{ color: yok ? tema.textSecondary : tema.text }}>
        {p.baslik}
        {yok ? '' : ' ↗'}
      </ThemedText>
      <ThemedText type="tiny" themeColor="textSecondary">
        {p.alt}
        {yok ? ` · ${t('rota.yakinda')}` : ''}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ikili: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  etiket: { marginBottom: 6 },
  ilgiler: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ilgi: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  durak: { flexDirection: 'row', gap: 10, paddingVertical: 10 },
  dilim: { width: 62, alignItems: 'center', borderRadius: 8, paddingVertical: 4, alignSelf: 'flex-start' },
  etiketKutu: { borderWidth: 1.5, borderRadius: 4, paddingHorizontal: 5, transform: [{ rotate: '-2deg' }] },
  baglantilar: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 2 },
  yemek: { borderTopWidth: 1, marginTop: 6, paddingTop: 6 },
  yemekBas: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  izgara: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  paket: { width: '47%', flexGrow: 1, minHeight: 104, borderWidth: 1, borderRadius: 16, padding: 12, gap: 3 },
  dahaFazla: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 4 },
});
