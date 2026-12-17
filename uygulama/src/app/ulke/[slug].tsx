import { Stack, useLocalSearchParams } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { View } from 'react-native';

import { GunGrafigi, TurRozeti, useTurRenk } from '@/components/radar-parca';
import { ThemedText } from '@/components/themed-text';
import { Bolum, Dugme, Ekran, Kart, Satir, Uyari, Yukleniyor } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useRadar } from '@/lib/radar-baglam';
import { ekipTurAd, turAd, siraliUlkeler, ulkeBildirimleri, ulkeEkip, ulkeOlaylari } from '@/lib/radar';
import { gunAd, kalanGun, ne_zaman, saatliTarih, veriGunu } from '@/lib/tarih';
import { useTakip } from '@/lib/takip';
import { RESMI_SITELER } from '@/veri/resmi-siteler';
import { t } from '@/dil';
import { ulkeAdi } from '@/veri/ulkeler';

const AY = /^\d{4}-\d{2}$/;

export default function UlkeEkrani() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { sonuc, yukleniyor, yenile } = useRadar();
  const takip = useTakip();
  const renk = useTurRenk();

  if (!sonuc) return <Yukleniyor />;
  const u = siraliUlkeler(sonuc.radar).find((x) => x.slug === slug);
  if (!u)
    return (
      <Ekran ustBosluk={false}>
        <Uyari metin={t('ulke.bulunamadi')} tur="hata" />
      </Ekran>
    );

  const olaylar = ulkeOlaylari(sonuc.radar, u.slug);
  const ekip = ulkeEkip(sonuc.radar, u.name).filter((g) => g.zaman * 1000 > Date.now() - 60 * 86400000).slice(0, 6);
  const kullanici = ulkeBildirimleri(sonuc.radar, u.name).slice(0, 6);
  const resmi = RESMI_SITELER[u.name];
  const takipte = takip.takipte(u.name);
  const ad = ulkeAdi(u.name);
  const tarihler = (L: string[]) => L.map((d) => gunAd(d, AY.test(d))).join(', ');

  return (
    <Ekran ustBosluk={false} yenileniyor={yukleniyor} onYenile={yenile}>
      <Stack.Screen options={{ title: ad }} />
      <ThemedText type="title">{ad}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.two }}>
        {t('ulke.basvuru', { kurum: u.operator })}
      </ThemedText>
      <TurRozeti tur={u.last_kind} />

      <Kart style={{ marginTop: Spacing.three }}>
        {u.last_posted_at ? (
          <>
            <Satir sol={t('ulke.sonDuyuru')} sag={`${saatliTarih(u.last_posted_at)} (${ne_zaman(u.last_posted_at)})`} />
            {u.last_cities.length ? <Satir sol={t('ulke.sehir')} sag={u.last_cities.join(', ')} /> : null}
            {u.last_dates.length ? <Satir sol={t('ulke.acikTarihler')} sag={tarihler(u.last_dates)} /> : null}
            <Satir sol={t('ulke.son30')} sag={t('zaman.gun', { n: u.last_30_days })} />
            {u.mean_gap_days ? <Satir sol={t('ulke.ortalamaAralik')} sag={t('zaman.gun', { n: u.mean_gap_days })} /> : null}
            {u.next_estimate ? <Satir sol={t('ulke.tahminiSonraki')} sag={`${gunAd(u.next_estimate)} (${kalanGun(u.next_estimate)})`} /> : null}
            {u.top_weekday ? <Satir sol={t('ulke.enSikGun')} sag={`${veriGunu(u.top_weekday)}${u.top_hour != null ? `, ${t('ulke.saatCivari', { saat: String(u.top_hour).padStart(2, '0') })}` : ''}`} /> : null}
          </>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            {t('ulke.henuzYok')}
          </ThemedText>
        )}
      </Kart>
      {u.next_estimate ? (
        <ThemedText type="tiny" themeColor="textSecondary">
          {t('ulke.tahminNotu')}
        </ThemedText>
      ) : null}

      <View style={{ gap: Spacing.two, marginTop: Spacing.three }}>
        <Dugme
          baslik={t(takipte ? 'ulke.takibiBirak' : 'ulke.haberVer')}
          tur={takipte ? 'ikincil' : 'ana'}
          yukleniyor={takip.bekleyen === u.name}
          onPress={() => takip.degistir(u.name)}
        />
        {resmi ? <Dugme baslik={t('ulke.resmiSite', { kurum: resmi.kurum })} tur="ikincil" onPress={() => openBrowserAsync(resmi.adres)} /> : null}
      </View>

      {u.by_weekday.some((x) => x > 0) ? (
        <Bolum baslik={t('ulke.hangiGunler')}>
          <Kart>
            <GunGrafigi sayilar={u.by_weekday} />
          </Kart>
        </Bolum>
      ) : null}

      {ekip.length ? (
        <Bolum baslik={t('ulke.ekip')}>
          {ekip.map((g, i) => (
            <Kart key={`${g.zaman}-${i}`}>
              <ThemedText type="smallBold">{ekipTurAd(g.tur)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {saatliTarih(g.zaman * 1000)} · {g.sehirler.join(', ')}
              </ThemedText>
              {g.aylar.length ? <ThemedText type="small">{t('ulke.acik', { tarihler: tarihler(g.aylar) })}</ThemedText> : null}
              {g.not ? <ThemedText type="small">{g.not}</ThemedText> : null}
            </Kart>
          ))}
        </Bolum>
      ) : null}

      {kullanici.length ? (
        <Bolum baslik={t('ulke.kullanici')}>
          {kullanici.map((b, i) => (
            <Kart key={`${b.zaman}-${i}`}>
              <ThemedText type="smallBold">{b.sehir}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('ulke.gordu', { zaman: saatliTarih(b.zaman * 1000) })}
              </ThemedText>
              {b.acik ? <ThemedText type="small">{t('ulke.acik', { tarihler: b.acik })}</ThemedText> : null}
              {b.not ? <ThemedText type="small">{b.not}</ThemedText> : null}
            </Kart>
          ))}
          <ThemedText type="tiny" themeColor="textSecondary">
            {t('ulke.kullaniciNotu')}
          </ThemedText>
        </Bolum>
      ) : null}

      {olaylar.length ? (
        <Bolum baslik={t('ulke.sonDuyurular')}>
          {olaylar.map((o) => (
            <View key={o.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: renk(o.kind) }} />
              <View style={{ flex: 1 }}>
                <ThemedText type="smallBold">
                  {turAd(o.kind)}
                  {o.visa_type ? ` · ${o.visa_type}` : ''}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {saatliTarih(o.posted_at)}
                  {o.cities.length ? ` · ${o.cities.join(', ')}` : ''}
                </ThemedText>
                {o.dates.length ? <ThemedText type="small">{t('ulke.acik', { tarihler: tarihler(o.dates) })}</ThemedText> : null}
              </View>
            </View>
          ))}
        </Bolum>
      ) : null}

      <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: Spacing.four }}>
        {t('genel.resmiUyari')}
      </ThemedText>
    </Ekran>
  );
}
