import { Stack, useLocalSearchParams } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { View } from 'react-native';

import { GunGrafigi, TurRozeti, useTurRenk } from '@/components/radar-parca';
import { ThemedText } from '@/components/themed-text';
import { Bolum, Dugme, Ekran, Kart, Satir, Uyari, Yukleniyor } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useRadar } from '@/lib/radar-baglam';
import { EKIP_TUR_AD, TUR_AD, siraliUlkeler, ulkeBildirimleri, ulkeEkip, ulkeOlaylari } from '@/lib/radar';
import { gunAd, kalanGun, ne_zaman, saatliTarih } from '@/lib/tarih';
import { useTakip } from '@/lib/takip';
import { RESMI_SITELER } from '@/veri/resmi-siteler';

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
        <Uyari metin="Bu ülke radarda bulunamadı." tur="hata" />
      </Ekran>
    );

  const olaylar = ulkeOlaylari(sonuc.radar, u.slug);
  const ekip = ulkeEkip(sonuc.radar, u.name).filter((g) => g.zaman * 1000 > Date.now() - 60 * 86400000).slice(0, 6);
  const kullanici = ulkeBildirimleri(sonuc.radar, u.name).slice(0, 6);
  const resmi = RESMI_SITELER[u.name];
  const takipte = takip.takipte(u.name);
  const tarihler = (L: string[]) => L.map((d) => gunAd(d, AY.test(d))).join(', ');

  return (
    <Ekran ustBosluk={false} yenileniyor={yukleniyor} onYenile={yenile}>
      <Stack.Screen options={{ title: u.name }} />
      <ThemedText type="title">{u.name}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={{ marginBottom: Spacing.two }}>
        Başvuru: {u.operator}
      </ThemedText>
      <TurRozeti tur={u.last_kind} />

      <Kart style={{ marginTop: Spacing.three }}>
        {u.last_posted_at ? (
          <>
            <Satir sol="Son duyuru" sag={`${saatliTarih(u.last_posted_at)} (${ne_zaman(u.last_posted_at)})`} />
            {u.last_cities.length ? <Satir sol="Şehir" sag={u.last_cities.join(', ')} /> : null}
            {u.last_dates.length ? <Satir sol="Açık tarihler" sag={tarihler(u.last_dates)} /> : null}
            <Satir sol="Son 30 günde açılış" sag={`${u.last_30_days} gün`} />
            {u.mean_gap_days ? <Satir sol="Ortalama aralık" sag={`${u.mean_gap_days} gün`} /> : null}
            {u.next_estimate ? <Satir sol="Tahmini sonraki açılış" sag={`${gunAd(u.next_estimate)} (${kalanGun(u.next_estimate)})`} /> : null}
            {u.top_weekday ? <Satir sol="En sık açıldığı gün ve saat" sag={`${u.top_weekday}${u.top_hour != null ? `, ${String(u.top_hour).padStart(2, '0')}:00 civarı` : ''}`} /> : null}
          </>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            Radar bu ülke için henüz açılış görmedi. Takibe alırsan ilk açılışta haber veririz.
          </ThemedText>
        )}
      </Kart>
      {u.next_estimate ? (
        <ThemedText type="tiny" themeColor="textSecondary">
          Tahmin, geçmiş açılış günleri arasındaki ortalama aralığa dayanır; garanti değildir.
        </ThemedText>
      ) : null}

      <View style={{ gap: Spacing.two, marginTop: Spacing.three }}>
        <Dugme
          baslik={takipte ? 'Takibi bırak' : 'Açılınca haber ver'}
          tur={takipte ? 'ikincil' : 'ana'}
          yukleniyor={takip.bekleyen === u.name}
          onPress={() => takip.degistir(u.name)}
        />
        {resmi ? <Dugme baslik={`Resmî siteye git (${resmi.kurum})`} tur="ikincil" onPress={() => openBrowserAsync(resmi.adres)} /> : null}
      </View>

      {u.by_weekday.some((x) => x > 0) ? (
        <Bolum baslik="Hangi günler açılıyor">
          <Kart>
            <GunGrafigi sayilar={u.by_weekday} />
          </Kart>
        </Bolum>
      ) : null}

      {ekip.length ? (
        <Bolum baslik="Vizeli ekibinin gördükleri">
          {ekip.map((g, i) => (
            <Kart key={`${g.zaman}-${i}`}>
              <ThemedText type="smallBold">{EKIP_TUR_AD[g.tur]}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {saatliTarih(g.zaman * 1000)} · {g.sehirler.join(', ')}
              </ThemedText>
              {g.aylar.length ? <ThemedText type="small">Açık: {tarihler(g.aylar)}</ThemedText> : null}
              {g.not ? <ThemedText type="small">{g.not}</ThemedText> : null}
            </Kart>
          ))}
        </Bolum>
      ) : null}

      {kullanici.length ? (
        <Bolum baslik="Kullanıcı bildirimleri">
          {kullanici.map((b, i) => (
            <Kart key={`${b.zaman}-${i}`}>
              <ThemedText type="smallBold">{b.sehir}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {saatliTarih(b.zaman * 1000)} gördü
              </ThemedText>
              {b.acik ? <ThemedText type="small">Açık: {b.acik}</ThemedText> : null}
              {b.not ? <ThemedText type="small">{b.not}</ThemedText> : null}
            </Kart>
          ))}
          <ThemedText type="tiny" themeColor="textSecondary">
            Üyelerin bildirdiği, Vizeli ekibinin onayladığı açılışlar.
          </ThemedText>
        </Bolum>
      ) : null}

      {olaylar.length ? (
        <Bolum baslik="Son duyurular">
          {olaylar.map((o) => (
            <View key={o.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 6, backgroundColor: renk(o.kind) }} />
              <View style={{ flex: 1 }}>
                <ThemedText type="smallBold">
                  {TUR_AD[o.kind]}
                  {o.visa_type ? ` · ${o.visa_type}` : ''}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {saatliTarih(o.posted_at)}
                  {o.cities.length ? ` · ${o.cities.join(', ')}` : ''}
                </ThemedText>
                {o.dates.length ? <ThemedText type="small">Açık: {tarihler(o.dates)}</ThemedText> : null}
              </View>
            </View>
          ))}
        </Bolum>
      ) : null}

      <ThemedText type="tiny" themeColor="textSecondary" style={{ marginTop: Spacing.four }}>
        Vizeli randevu satmaz. Randevuyu yalnızca resmî siteden al.
      </ThemedText>
    </Ekran>
  );
}
