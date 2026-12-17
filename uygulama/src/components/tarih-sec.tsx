/* Tarih alanı: dokununca ay takvimi açılır. Ek paket gerektirmez; ay ve gün adları seçili dilde. */
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Dugme } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t, tl, yerel } from '@/dil';
import { bugunIso, gunAd } from '@/lib/tarih';

const iki = (n: number) => String(n).padStart(2, '0');

export function TarihAlani({ etiket, deger, onDegis, enAz }: { etiket: string; deger: string | null; onDegis: (iso: string) => void; enAz?: string | null }) {
  const tema = useTheme();
  const [acik, setAcik] = useState(false);
  return (
    <View style={{ marginBottom: Spacing.three, flex: 1 }}>
      <ThemedText type="smallBold" style={{ marginBottom: 6 }}>
        {etiket}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiket}: ${deger ? gunAd(deger) : t('tarih.sec')}`}
        onPress={() => setAcik(true)}
        style={[styles.alan, { backgroundColor: tema.backgroundElement, borderColor: tema.line }]}>
        <ThemedText style={{ color: deger ? tema.text : tema.textSecondary }}>{deger ? gunAd(deger) : t('tarih.sec')}</ThemedText>
      </Pressable>
      {acik ? (
        <Takvim
          baslik={etiket}
          deger={deger}
          enAz={enAz ?? null}
          kapat={() => setAcik(false)}
          sec={(d) => {
            setAcik(false);
            onDegis(d);
          }}
        />
      ) : null}
    </View>
  );
}

function Takvim({ baslik, deger, enAz, kapat, sec }: { baslik: string; deger: string | null; enAz: string | null; kapat: () => void; sec: (iso: string) => void }) {
  const tema = useTheme();
  const bas = deger ?? enAz ?? bugunIso();
  const [yil, setYil] = useState(Number(bas.slice(0, 4)));
  const [ay, setAy] = useState(Number(bas.slice(5, 7)) - 1);
  const bugun = bugunIso();
  const ayAdi = new Intl.DateTimeFormat(yerel(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(yil, ay, 15)));
  const ilkGun = (new Date(Date.UTC(yil, ay, 1)).getUTCDay() + 6) % 7; // 0 = Pazartesi
  const gunSayisi = new Date(Date.UTC(yil, ay + 1, 0)).getUTCDate();
  const hucreler: (number | null)[] = [...Array(ilkGun).fill(null), ...Array.from({ length: gunSayisi }, (_, i) => i + 1)];
  while (hucreler.length % 7) hucreler.push(null);
  const kaydir = (n: number) => {
    const d = new Date(Date.UTC(yil, ay + n, 1));
    setYil(d.getUTCFullYear());
    setAy(d.getUTCMonth());
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={kapat}>
      <Pressable style={styles.perde} onPress={kapat} accessibilityLabel={t('genel.vazgec')}>
        <Pressable style={[styles.kutu, { backgroundColor: tema.backgroundElement, borderColor: tema.line }]} onPress={() => {}}>
          <ThemedText type="heading" style={{ marginBottom: Spacing.two }}>
            {baslik}
          </ThemedText>
          <View style={styles.ust}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('tarih.yilOnce')} onPress={() => kaydir(-12)} hitSlop={8} style={styles.ok}>
              <ThemedText type="heading" themeColor="brand">«</ThemedText>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('tarih.oncekiAy')} onPress={() => kaydir(-1)} hitSlop={8} style={styles.ok}>
              <ThemedText type="heading" themeColor="brand">‹</ThemedText>
            </Pressable>
            <ThemedText type="smallBold" style={{ flex: 1, textAlign: 'center' }} accessibilityRole="header">
              {ayAdi}
            </ThemedText>
            <Pressable accessibilityRole="button" accessibilityLabel={t('tarih.sonrakiAy')} onPress={() => kaydir(1)} hitSlop={8} style={styles.ok}>
              <ThemedText type="heading" themeColor="brand">›</ThemedText>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('tarih.yilSonra')} onPress={() => kaydir(12)} hitSlop={8} style={styles.ok}>
              <ThemedText type="heading" themeColor="brand">»</ThemedText>
            </Pressable>
          </View>
          <View style={styles.satir}>
            {tl('zaman.haftaKisa').map((g) => (
              <ThemedText key={g} type="tiny" themeColor="textSecondary" style={styles.hucre}>
                {g}
              </ThemedText>
            ))}
          </View>
          {Array.from({ length: hucreler.length / 7 }, (_, r) => (
            <View key={r} style={styles.satir}>
              {hucreler.slice(r * 7, r * 7 + 7).map((g, i) => {
                if (!g) return <View key={i} style={styles.hucre} />;
                const iso = `${yil}-${iki(ay + 1)}-${iki(g)}`;
                const secili = iso === deger;
                const kapali = !!enAz && iso < enAz;
                return (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    accessibilityLabel={gunAd(iso)}
                    accessibilityState={{ selected: secili, disabled: kapali }}
                    disabled={kapali}
                    onPress={() => sec(iso)}
                    style={[styles.hucre, styles.gun, secili && { backgroundColor: tema.brand }, iso === bugun && !secili && { borderWidth: 1, borderColor: tema.brand }]}>
                    <ThemedText type="small" style={{ color: secili ? tema.brandText : kapali ? tema.line : tema.text, textAlign: 'center' }}>
                      {g}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.three }}>
            <Dugme baslik={t('tarih.bugun')} tur="ikincil" style={{ flex: 1 }} devreDisi={!!enAz && bugun < enAz} onPress={() => sec(bugun)} />
            <Dugme baslik={t('genel.vazgec')} tur="sade" style={{ flex: 1 }} onPress={kapat} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  alan: { minHeight: 50, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, justifyContent: 'center' },
  perde: { flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: Spacing.three },
  kutu: { borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.three, width: '100%', maxWidth: 400, alignSelf: 'center' },
  ust: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.two },
  ok: { paddingHorizontal: 10, paddingVertical: 4 },
  satir: { flexDirection: 'row' },
  hucre: { flex: 1, textAlign: 'center', paddingVertical: 4 },
  gun: { aspectRatio: 1, borderRadius: 999, justifyContent: 'center', margin: 1 },
});
