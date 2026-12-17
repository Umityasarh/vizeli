/* Vizelerim verisi: kalışlar, kalış kuralı ve vizeler. Yalnızca bu telefonda (AsyncStorage) saklanır, hesaba gönderilmez. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Kalis, Kural, Vize } from '@/lib/kalis';

const ANAHTAR = 'vizeli_vizelerim_v1';

export type VizelerimVeri = { kalislar: Kalis[]; kural: Kural; vizeler: Vize[] };
const BOS: VizelerimVeri = { kalislar: [], kural: { tur: 'schengen' }, vizeler: [] };

export function useVizelerim() {
  const [veri, setVeri] = useState<VizelerimVeri>(BOS);
  const [hazir, setHazir] = useState(false);
  const yuklendi = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(ANAHTAR)
      .then((s) => {
        if (!s) return;
        const o = JSON.parse(s) as Partial<VizelerimVeri>;
        setVeri({
          kalislar: Array.isArray(o.kalislar) ? o.kalislar : [],
          kural: o.kural && typeof o.kural === 'object' && 'tur' in o.kural ? o.kural : BOS.kural,
          vizeler: Array.isArray(o.vizeler) ? o.vizeler : [],
        });
      })
      .catch(() => {})
      .finally(() => {
        yuklendi.current = true;
        setHazir(true);
      });
  }, []);

  useEffect(() => {
    if (yuklendi.current) AsyncStorage.setItem(ANAHTAR, JSON.stringify(veri)).catch(() => {});
  }, [veri]);

  const kalisEkle = useCallback((k: Kalis) => setVeri((v) => ({ ...v, kalislar: [...v.kalislar, k].sort((a, b) => (a.giris < b.giris ? -1 : 1)) })), []);
  const kalisSil = useCallback((i: number) => setVeri((v) => ({ ...v, kalislar: v.kalislar.filter((_, j) => j !== i) })), []);
  const kuralDegis = useCallback((k: Kural) => setVeri((v) => ({ ...v, kural: k })), []);
  const vizeEkle = useCallback((z: Vize) => setVeri((v) => ({ ...v, vizeler: [...v.vizeler, z].sort((a, b) => (a.bas < b.bas ? -1 : 1)) })), []);
  const vizeSil = useCallback((id: string) => setVeri((v) => ({ ...v, vizeler: v.vizeler.filter((z) => z.id !== id) })), []);
  const hepsiniSil = useCallback(() => {
    setVeri(BOS);
    AsyncStorage.removeItem(ANAHTAR).catch(() => {});
  }, []);

  return { ...veri, hazir, kalisEkle, kalisSil, kuralDegis, vizeEkle, vizeSil, hepsiniSil };
}
