/*
 * Vizelerim: kalış hakkı (Schengen 90/180, vizedeki gün sayısı ya da başka bir kural) ve sıradaki vize kademesi.
 * Hesap sitedekiyle aynı (lib/kalis.ts). Bilgiler yalnızca bu telefonda saklanır.
 */
import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { TarihAlani } from '@/components/tarih-sec';
import { Bolum, Cipler, Dugme, Ekran, Girdi, Kart, Onay, Uyari, Yukleniyor } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t, tl, yerel, type Anahtar } from '@/dil';
import { enFazlaKalis, gunNo, isoGun, kademe, ozet, vizeGunu, type Kural, type Vize } from '@/lib/kalis';
import { bugunIso, gunAd } from '@/lib/tarih';
import { useVizelerim } from '@/lib/vizelerim';
import { SCHENGEN, ulkeAdi } from '@/veri/ulkeler';

const sayiAl = (s: string) => {
  const n = parseInt(s.replace(/\D/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

export default function VizelerimEkrani() {
  const v = useVizelerim();
  const bugun = bugunIso();
  const oz = useMemo(() => ozet(bugun, v.kalislar, v.kural), [bugun, v.kalislar, v.kural]);
  const kd = useMemo(() => kademe(v.vizeler, bugun), [v.vizeler, bugun]);

  if (!v.hazir) return <Yukleniyor />;
  const bosMu = !v.kalislar.length && !v.vizeler.length && v.kural.tur === 'schengen';

  return (
    <Ekran ustBosluk={false} baslik={t('sekme.vizelerim')} alt={t('vizelerim.alt')}>
      <Bilet oz={oz} kalisVar={v.kalislar.length > 0} />
      <KuralBolumu kural={v.kural} degis={v.kuralDegis} />
      <OzetNotlari oz={oz} />
      <KalisBolumu kalislar={v.kalislar} ekle={v.kalisEkle} sil={v.kalisSil} />
      <PlanBolumu kalislar={v.kalislar} kural={v.kural} />
      <KademeBolumu sonuc={kd} />
      <VizeBolumu vizeler={v.vizeler} ekle={v.vizeEkle} sil={v.vizeSil} />
      <ThemedText type="tiny" themeColor="textSecondary" style={{ textAlign: 'center', marginTop: Spacing.four }}>
        {t('vizelerim.gizlilikNot')}
      </ThemedText>
      {!bosMu ? (
        <Dugme
          baslik={t('vizelerim.telefondaSil')}
          tur="sade"
          style={{ marginTop: Spacing.two }}
          onPress={() =>
            Alert.alert(t('vizelerim.telefondaSil'), t('vizelerim.telefondaSilSoru'), [
              { text: t('genel.vazgec'), style: 'cancel' },
              { text: t('vizelerim.sil'), style: 'destructive', onPress: v.hepsiniSil },
            ])
          }
        />
      ) : null}
    </Ekran>
  );
}

/* Üstteki sonuç: bugün girersen kaç gün, en geç çıkış, son dönemin şeridi */
function Bilet({ oz, kalisVar }: { oz: ReturnType<typeof ozet>; kalisVar: boolean }) {
  const tema = useTheme();
  const hataMetni = oz.hata === 'ozel' ? t('vizelerim.hataOzel') : oz.hata === 'vize' ? t('vizelerim.hataVize') : null;
  // Şerit: en fazla 36 kare, her kare birkaç gün
  const kareGun = Math.max(1, Math.ceil(oz.m / 36));
  const kareler: boolean[] = [];
  for (let i = 0; i < oz.serit.length; i += kareGun) kareler.push(oz.serit.slice(i, i + kareGun).some(Boolean));
  return (
    <Kart style={{ backgroundColor: tema.navy, borderColor: tema.navy }}>
      <ThemedText type="small" style={{ color: '#d6cdee' }}>
        {oz.icerde ? t('vizelerim.icerdeysen') : t('vizelerim.bugunGirersen')}
      </ThemedText>
      {hataMetni ? (
        <ThemedText style={{ color: '#ffffff', marginTop: Spacing.two }}>{hataMetni}</ThemedText>
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
            <ThemedText style={{ color: tema.sun, fontSize: 52, lineHeight: 58, fontWeight: 800 }} accessibilityLabel={`${oz.kalabilir} ${t('vizelerim.gunKalabilirsin')}`}>
              {oz.kalabilir}
            </ThemedText>
            <ThemedText type="heading" style={{ color: '#ffffff', flexShrink: 1 }}>
              {oz.kalabilir ? t('vizelerim.gunKalabilirsin') : t('vizelerim.hakYok')}
            </ThemedText>
          </View>
          <View style={[styles.biletAlt, { borderColor: '#ffffff33' }]}>
            <ThemedText type="small" style={{ color: '#d6cdee' }}>
              {oz.kalabilir ? t('vizelerim.enGecCikis') : t('vizelerim.ilkGiris')}
            </ThemedText>
            <ThemedText type="smallBold" style={{ color: '#ffffff' }}>
              {oz.kalabilir ? gunAd(oz.enGecCikis!) : oz.ilkGiris ? gunAd(oz.ilkGiris) : '–'}
            </ThemedText>
          </View>
          {!oz.kalabilir && !oz.ilkGiris ? (
            <ThemedText type="tiny" style={{ color: '#d6cdee', marginTop: 4 }}>
              {t('vizelerim.ilkGirisYok')}
            </ThemedText>
          ) : null}
        </>
      )}
      <View style={styles.serit} accessibilityLabel={t('vizelerim.kullanilan', { m: oz.m, k: oz.kullanilan })}>
        {kareler.map((dolu, i) => (
          <View key={i} style={[styles.kare, { backgroundColor: i === kareler.length - 1 ? tema.sun : dolu ? '#c4a8ff' : '#ffffff22' }]} />
        ))}
      </View>
      <ThemedText type="tiny" style={{ color: '#d6cdee', marginTop: 6 }}>
        {t('vizelerim.serit', { m: oz.m })} {t('vizelerim.kullanilan', { m: oz.m, k: oz.kullanilan })}
      </ThemedText>
      {!kalisVar ? (
        <ThemedText type="tiny" style={{ color: '#d6cdee', marginTop: 4 }}>
          {t('vizelerim.kalisYok')}
        </ThemedText>
      ) : null}
    </Kart>
  );
}

function OzetNotlari({ oz }: { oz: ReturnType<typeof ozet> }) {
  const notlar: string[] = [];
  if (!oz.hata && oz.kullanilan > oz.n) notlar.push(t('vizelerim.asmis', { m: oz.m, k: oz.kullanilan, n: oz.n }));
  if (oz.vize) {
    const bit = gunAd(oz.vize.bit);
    notlar.push(oz.vize.bitti ? t('vizelerim.vizeBitti', { bit }) : t('vizelerim.vizeOzet', { hak: oz.vize.hak, k: oz.vize.kullanilan, bit }));
    if (oz.vize.girisHakki > 0) {
      notlar.push(t('vizelerim.girisOzet', { hak: oz.vize.girisHakki, k: oz.vize.giris }));
      if (oz.vize.giris >= oz.vize.girisHakki) notlar.push(t('vizelerim.girisBitti'));
    }
  }
  if (!notlar.length) return null;
  return <Uyari metin={notlar.join(' ')} />;
}

function KuralBolumu({ kural, degis }: { kural: Kural; degis: (k: Kural) => void }) {
  const not: Record<Kural['tur'], Anahtar> = { schengen: 'vizelerim.notSchengen', vize: 'vizelerim.notVize', ozel: 'vizelerim.notOzel' };
  return (
    <Bolum baslik={t('vizelerim.kuralBaslik')}>
      <Cipler<Kural['tur']>
        secenekler={[
          ['schengen', t('vizelerim.kSchengen')],
          ['vize', t('vizelerim.kVize')],
          ['ozel', t('vizelerim.kOzel')],
        ]}
        deger={kural.tur}
        onDegis={(tur) => {
          if (tur === kural.tur) return;
          if (tur === 'schengen') degis({ tur });
          else if (tur === 'vize') degis({ tur, bas: '', bit: '', gun: 0, giris: 0 });
          else degis({ tur, n: 90, m: 180 });
        }}
      />
      <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.three }}>
        {t(not[kural.tur])}
      </ThemedText>
      {kural.tur === 'vize' ? (
        <>
          <View style={styles.yanyana}>
            <TarihAlani etiket={t('vizelerim.vizeBas')} deger={kural.bas || null} onDegis={(bas) => degis({ ...kural, bas })} />
            <TarihAlani etiket={t('vizelerim.vizeBit')} deger={kural.bit || null} enAz={kural.bas || null} onDegis={(bit) => degis({ ...kural, bit })} />
          </View>
          <Girdi
            etiket={t('vizelerim.vizeGun')}
            keyboardType="number-pad"
            value={kural.gun ? String(kural.gun) : ''}
            onChangeText={(s) => degis({ ...kural, gun: sayiAl(s) })}
            maxLength={4}
          />
          <ThemedText type="smallBold" style={{ marginBottom: 6 }}>
            {t('vizelerim.vizeGiris')}
          </ThemedText>
          <Cipler<number>
            secenekler={[
              [1, t('vizelerim.giris1')],
              [2, t('vizelerim.giris2')],
              [0, t('vizelerim.girisCok')],
            ]}
            deger={kural.giris}
            onDegis={(giris) => degis({ ...kural, giris })}
          />
        </>
      ) : null}
      {kural.tur === 'ozel' ? (
        <View style={styles.yanyana}>
          <View style={{ flex: 1 }}>
            <Girdi etiket={t('vizelerim.ozelN')} keyboardType="number-pad" value={kural.n ? String(kural.n) : ''} onChangeText={(s) => degis({ ...kural, n: sayiAl(s) })} maxLength={4} />
          </View>
          <View style={{ flex: 1 }}>
            <Girdi etiket={t('vizelerim.ozelM')} keyboardType="number-pad" value={kural.m ? String(kural.m) : ''} onChangeText={(s) => degis({ ...kural, m: sayiAl(s) })} maxLength={4} />
          </View>
        </View>
      ) : null}
    </Bolum>
  );
}

function Silinebilir({ baslik, alt, onSil }: { baslik: string; alt: string; onSil: () => void }) {
  return (
    <Kart style={styles.satirKart}>
      <View style={{ flex: 1 }}>
        <ThemedText type="smallBold">{baslik}</ThemedText>
        <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: 2 }}>
          {alt}
        </ThemedText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('vizelerim.sil')}: ${baslik}`}
        hitSlop={8}
        onPress={() =>
          Alert.alert(t('vizelerim.silSoru'), baslik, [
            { text: t('genel.vazgec'), style: 'cancel' },
            { text: t('vizelerim.sil'), style: 'destructive', onPress: onSil },
          ])
        }>
        <ThemedText type="smallBold" themeColor="bad">
          {t('vizelerim.sil')}
        </ThemedText>
      </Pressable>
    </Kart>
  );
}

function KalisBolumu({ kalislar, ekle, sil }: { kalislar: { giris: string; cikis: string }[]; ekle: (k: { giris: string; cikis: string }) => void; sil: (i: number) => void }) {
  const [giris, setGiris] = useState<string | null>(null);
  const [cikis, setCikis] = useState<string | null>(null);
  const [hata, setHata] = useState(false);
  return (
    <Bolum baslik={t('vizelerim.kalislar')}>
      <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.three }}>
        {t('vizelerim.kalisNot')}
      </ThemedText>
      {kalislar.map((k, i) => (
        <Silinebilir
          key={`${k.giris}-${k.cikis}-${i}`}
          baslik={`${gunAd(k.giris)} → ${gunAd(k.cikis)}`}
          alt={t('vizelerim.gun', { n: gunNo(k.cikis) - gunNo(k.giris) + 1 })}
          onSil={() => sil(i)}
        />
      ))}
      <View style={[styles.yanyana, { marginTop: Spacing.two }]}>
        <TarihAlani etiket={t('vizelerim.giris')} deger={giris} onDegis={(d) => { setGiris(d); setHata(false); }} />
        <TarihAlani etiket={t('vizelerim.cikis')} deger={cikis} enAz={giris} onDegis={(d) => { setCikis(d); setHata(false); }} />
      </View>
      {hata ? <Uyari metin={t('vizelerim.kalisHata')} tur="hata" /> : null}
      <Dugme
        baslik={t('vizelerim.kalisEkle')}
        tur="ikincil"
        onPress={() => {
          if (!giris || !cikis || cikis < giris) return setHata(true);
          ekle({ giris, cikis });
          setGiris(null);
          setCikis(null);
        }}
      />
    </Bolum>
  );
}

function PlanBolumu({ kalislar, kural }: { kalislar: { giris: string; cikis: string }[]; kural: Kural }) {
  const [tarih, setTarih] = useState<string | null>(null);
  let sonuc: string | null = null;
  if (tarih) {
    const n = enFazlaKalis(tarih, kalislar, kural);
    sonuc = n
      ? t('vizelerim.planSonuc', { tarih: gunAd(tarih), n, cikis: gunAd(isoGun(gunNo(tarih) + n - 1)) })
      : t('vizelerim.planYok', { tarih: gunAd(tarih) });
  }
  return (
    <Bolum baslik={t('vizelerim.plan')}>
      <TarihAlani etiket={t('vizelerim.planTarih')} deger={tarih} enAz={bugunIso()} onDegis={setTarih} />
      {sonuc ? <Uyari metin={sonuc} tur={sonuc && tarih && enFazlaKalis(tarih, kalislar, kural) ? 'tamam' : 'hata'} /> : null}
    </Bolum>
  );
}

function KademeBolumu({ sonuc }: { sonuc: ReturnType<typeof kademe> }) {
  const tema = useTheme();
  const adlar = tl('vizelerim.kademeler');
  const aciklama = tl('vizelerim.kademeAciklama');
  const { simdiki: cur, siradaki: nx, durum } = sonuc;
  const durdu = durum === 'uygunDegil';
  const bas =
    durum === 'vizeYok'
      ? t('vizelerim.sonucIlk')
      : durum === 'enUst'
        ? t('vizelerim.sonucUst')
        : durdu
          ? t('vizelerim.sonucDurdu')
          : t('vizelerim.sonuc', { kademe: (adlar[nx - 1] ?? '').toLocaleLowerCase(yerel()) });
  return (
    <Bolum baslik={t('vizelerim.kademeBaslik')}>
      <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.three }}>
        {t('vizelerim.kademeAlt')}
      </ThemedText>
      <Kart>
        {adlar.map((ad, i) => {
          const k = i + 1;
          const sen = k === cur;
          const sira = k === nx && !sen;
          const gecti = k < cur;
          const renk = sen ? tema.brand : sira ? tema.bekleme : gecti ? tema.ok : tema.line;
          const etiket = sen ? (durdu ? `${t('vizelerim.sonVizen')} · ${t('vizelerim.ilerlemiyor')}` : t('vizelerim.sonVizen')) : sira ? t('vizelerim.siradaki') : '';
          return (
            <View key={ad} style={styles.durak} accessibilityState={{ selected: sen }}>
              <View style={{ alignItems: 'center' }}>
                <View style={[styles.nokta, { backgroundColor: sen || gecti || sira ? renk : 'transparent', borderColor: renk }]} />
                {k < adlar.length ? <View style={[styles.cizgi, { backgroundColor: gecti ? tema.ok : tema.line }]} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: Spacing.two }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                  <ThemedText type="smallBold">{ad}</ThemedText>
                  {etiket ? (
                    <ThemedText type="tiny" style={{ color: renk }}>
                      {etiket}
                    </ThemedText>
                  ) : null}
                </View>
                <ThemedText type="tiny" themeColor="textSecondary">
                  {aciklama[i]}
                </ThemedText>
              </View>
            </View>
          );
        })}
      </Kart>
      <Kart>
        <ThemedText type="heading">{bas}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={{ marginTop: Spacing.one }}>
          {t(`vizelerim.durum.${durum}` as Anahtar)}
        </ThemedText>
        <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: Spacing.two }}>
          {t('vizelerim.kademeUyari')}
        </ThemedText>
      </Kart>
    </Bolum>
  );
}

function VizeBolumu({ vizeler, ekle, sil }: { vizeler: Vize[]; ekle: (v: Vize) => void; sil: (id: string) => void }) {
  const tema = useTheme();
  const [form, setForm] = useState(false);
  const [ulke, setUlke] = useState<string | null>(null);
  const [tip, setTip] = useState<Vize['tip']>('tek');
  const [bas, setBas] = useState<string | null>(null);
  const [bit, setBit] = useState<string | null>(null);
  const [uygun, setUygun] = useState(true);
  const [hata, setHata] = useState(false);
  const [ulkeAcik, setUlkeAcik] = useState(false);

  const sifirla = () => {
    setForm(false);
    setUlke(null);
    setTip('tek');
    setBas(null);
    setBit(null);
    setUygun(true);
    setHata(false);
  };

  return (
    <Bolum baslik={t('vizelerim.vizeler')}>
      {vizeler.length ? (
        vizeler.map((z) => (
          <Silinebilir
            key={z.id}
            baslik={`${ulkeAdi(z.ulke)} · ${z.tip === 'cok' ? t('vizelerim.cok') : t('vizelerim.tek')}`}
            alt={`${gunAd(z.bas)} – ${gunAd(z.bit)} · ${t('vizelerim.gun', { n: vizeGunu(z) })}${z.uygun ? '' : ` · ${t('vizelerim.uygunDegilEtiket')}`}`}
            onSil={() => sil(z.id)}
          />
        ))
      ) : (
        <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.two }}>
          {t('vizelerim.vizeYok')}
        </ThemedText>
      )}
      {!form ? (
        <Dugme baslik={t('vizelerim.vizeEkle')} tur="ikincil" style={{ marginTop: Spacing.two }} onPress={() => setForm(true)} />
      ) : (
        <Kart style={{ marginTop: Spacing.two }}>
          <ThemedText type="smallBold" style={{ marginBottom: 6 }}>
            {t('vizelerim.ulke')}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('vizelerim.ulke')}: ${ulke ? ulkeAdi(ulke) : t('vizelerim.ulkeSec')}`}
            onPress={() => setUlkeAcik(true)}
            style={[styles.alan, { backgroundColor: tema.background, borderColor: tema.line }]}>
            <ThemedText style={{ color: ulke ? tema.text : tema.textSecondary }}>{ulke ? ulkeAdi(ulke) : t('vizelerim.ulkeSec')}</ThemedText>
          </Pressable>
          <ThemedText type="smallBold" style={{ marginBottom: 6 }}>
            {t('vizelerim.tip')}
          </ThemedText>
          <Cipler<Vize['tip']>
            secenekler={[
              ['tek', t('vizelerim.tek')],
              ['cok', t('vizelerim.cok')],
            ]}
            deger={tip}
            onDegis={setTip}
          />
          <View style={styles.yanyana}>
            <TarihAlani etiket={t('vizelerim.bas')} deger={bas} onDegis={setBas} />
            <TarihAlani etiket={t('vizelerim.bit')} deger={bit} enAz={bas} onDegis={setBit} />
          </View>
          <Onay secili={uygun} onDegis={setUygun}>
            <ThemedText type="smallBold">{t('vizelerim.uygun')}</ThemedText>
            <ThemedText type="tiny" themeColor="textSecondary">
              {t('vizelerim.uygunAlt')}
            </ThemedText>
          </Onay>
          {hata ? <Uyari metin={t('vizelerim.vizeHata')} tur="hata" /> : null}
          <View style={styles.yanyana}>
            <Dugme baslik={t('genel.vazgec')} tur="sade" style={{ flex: 1 }} onPress={sifirla} />
            <Dugme
              baslik={t('vizelerim.vizeyiEkle')}
              style={{ flex: 1 }}
              onPress={() => {
                if (!ulke || !bas || !bit || bit < bas) return setHata(true);
                ekle({ id: `${Date.now()}`, ulke, tip, bas, bit, uygun });
                sifirla();
              }}
            />
          </View>
        </Kart>
      )}
      {ulkeAcik ? (
        <UlkeSecici
          kapat={() => setUlkeAcik(false)}
          sec={(u) => {
            setUlke(u);
            setUlkeAcik(false);
            setHata(false);
          }}
        />
      ) : null}
    </Bolum>
  );
}

function UlkeSecici({ kapat, sec }: { kapat: () => void; sec: (trAd: string) => void }) {
  const tema = useTheme();
  const ic = useSafeAreaInsets();
  const liste = useMemo(() => [...SCHENGEN].sort((a, b) => ulkeAdi(a).localeCompare(ulkeAdi(b), yerel())), []);
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={kapat}>
      <View style={{ flex: 1, backgroundColor: tema.background, paddingTop: Spacing.three }}>
        <View style={[styles.yanyana, { paddingHorizontal: Spacing.three, alignItems: 'center', marginBottom: Spacing.two }]}>
          <ThemedText type="subtitle" style={{ flex: 1 }}>
            {t('vizelerim.ulkeSec')}
          </ThemedText>
          <Pressable accessibilityRole="button" onPress={kapat} hitSlop={8}>
            <ThemedText type="link">{t('genel.vazgec')}</ThemedText>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: Spacing.three, paddingBottom: ic.bottom + Spacing.four }}>
          {liste.map((u) => (
            <Pressable key={u} accessibilityRole="button" onPress={() => sec(u)} style={({ pressed }) => [styles.ulkeSatir, { borderColor: tema.line, opacity: pressed ? 0.6 : 1 }]}>
              <ThemedText>{ulkeAdi(u)}</ThemedText>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  biletAlt: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, marginTop: Spacing.two, paddingTop: Spacing.two },
  serit: { flexDirection: 'row', gap: 2, marginTop: Spacing.three },
  kare: { flex: 1, height: 10, borderRadius: 2 },
  yanyana: { flexDirection: 'row', gap: Spacing.two },
  satirKart: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  durak: { flexDirection: 'row', gap: Spacing.two },
  nokta: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, marginTop: 3 },
  cizgi: { width: 2, flex: 1, minHeight: 16, marginVertical: 2 },
  alan: { minHeight: 50, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, justifyContent: 'center', marginBottom: Spacing.three },
  ulkeSatir: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});
