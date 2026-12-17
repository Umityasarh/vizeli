/* Radar verisi tüm sekmelerde ortak: bir kez alınır, uygulama öne gelince 10 dakikadan eskiyse yenilenir. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { onbellektenAl, radarAl, type RadarSonucu } from '@/lib/radar';

type Deger = { sonuc: RadarSonucu | null; hata: string | null; yukleniyor: boolean; yenile: () => Promise<void> };
const Baglam = createContext<Deger | null>(null);
const ESKI = 10 * 60 * 1000;

export function RadarSaglayici({ children }: { children: ReactNode }) {
  const [sonuc, setSonuc] = useState<RadarSonucu | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const son = useRef(0);

  const yenile = useCallback(async () => {
    setYukleniyor(true);
    try {
      const s = await radarAl();
      setSonuc(s);
      setHata(s.cevrimdisi ? 'İnternete bağlanılamadı; en son alınan veri gösteriliyor.' : null);
      son.current = Date.now();
    } catch (e) {
      setHata((e as Error).message || 'Radar verisi alınamadı.');
    } finally {
      setYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    /* Önce cihazdaki son veriyi göster, sonra ağdan tazele */
    onbellektenAl().then((s) => {
      if (s) setSonuc((o) => o ?? s);
    });
    yenile();
    const abone = AppState.addEventListener('change', (d) => {
      if (d === 'active' && Date.now() - son.current > ESKI) yenile();
    });
    return () => abone.remove();
  }, [yenile]);

  const deger = useMemo(() => ({ sonuc, hata, yukleniyor, yenile }), [sonuc, hata, yukleniyor, yenile]);
  return <Baglam.Provider value={deger}>{children}</Baglam.Provider>;
}

export function useRadar(): Deger {
  const d = useContext(Baglam);
  if (!d) throw new Error('RadarSaglayici eksik');
  return d;
}
