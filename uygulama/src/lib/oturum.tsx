/* Üyelik durumu: uygulamanın her yerinden "useOturum()" ile okunur. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { ApiHatasi, HesapApi, oturumAnahtari, oturumKaydet, type Uye } from '@/lib/api';
import { pushKaydiniSil } from '@/lib/bildirim';

const SON_UYE = 'vizeli_son_uye';

type Deger = {
  uye: Uye | null;
  hazir: boolean;
  cevrimdisi: boolean;
  yenile: () => Promise<void>;
  giris: (eposta: string, sifre: string) => Promise<void>;
  cikis: () => Promise<void>;
  takipKaydet: (ulkeler: string[]) => Promise<void>;
  hesabiSil: (onay: string) => Promise<void>;
  guncelle: (o: { ad?: string; bulten?: boolean }) => Promise<void>;
};

const Baglam = createContext<Deger | null>(null);

export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [uye, setUye] = useState<Uye | null>(null);
  const [hazir, setHazir] = useState(false);
  const [cevrimdisi, setCevrimdisi] = useState(false);

  const uyeYaz = useCallback((u: Uye | null) => {
    setUye(u);
    if (u) AsyncStorage.setItem(SON_UYE, JSON.stringify(u)).catch(() => {});
    else AsyncStorage.removeItem(SON_UYE).catch(() => {});
  }, []);

  const yenile = useCallback(async () => {
    const k = await oturumAnahtari();
    if (!k) {
      uyeYaz(null);
      return;
    }
    try {
      const u = await HesapApi.ben();
      setCevrimdisi(false);
      if (!u) await oturumKaydet(null); // oturumun süresi dolmuş ya da başka yerden kapatılmış
      uyeYaz(u);
    } catch (e) {
      /* İnternet yoksa son bilinen üye bilgisiyle devam ederiz */
      if (e instanceof ApiHatasi && e.kod === 0) {
        setCevrimdisi(true);
        const s = await AsyncStorage.getItem(SON_UYE).catch(() => null);
        if (s) setUye(JSON.parse(s) as Uye);
      } else throw e;
    }
  }, [uyeYaz]);

  useEffect(() => {
    yenile()
      .catch(() => {})
      .finally(() => setHazir(true));
  }, [yenile]);

  const deger = useMemo<Deger>(
    () => ({
      uye,
      hazir,
      cevrimdisi,
      yenile,
      async giris(eposta, sifre) {
        await HesapApi.giris(eposta.trim(), sifre);
        await yenile();
      },
      async cikis() {
        await pushKaydiniSil().catch(() => {});
        await HesapApi.cikis().catch(() => {});
        uyeYaz(null);
      },
      async takipKaydet(ulkeler) {
        await HesapApi.tercih({ ulkeler });
        if (uye) uyeYaz({ ...uye, ulkeler: [...ulkeler].sort((a, b) => a.localeCompare(b, 'tr')) });
        yenile().catch(() => {});
      },
      async guncelle(o) {
        await HesapApi.tercih(o);
        await yenile();
      },
      async hesabiSil(onay) {
        await pushKaydiniSil().catch(() => {});
        await HesapApi.sil(onay);
        uyeYaz(null);
      },
    }),
    [uye, hazir, cevrimdisi, yenile, uyeYaz],
  );

  return <Baglam.Provider value={deger}>{children}</Baglam.Provider>;
}

export function useOturum(): Deger {
  const d = useContext(Baglam);
  if (!d) throw new Error('OturumSaglayici eksik');
  return d;
}
