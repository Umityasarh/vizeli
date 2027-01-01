/* Görünüm: açık, koyu (sitenin koyu moru) ya da telefona göre. Seçim bu telefonda saklanır, Hesabım'dan değişir.
   Varsayılan: telefona göre (Ümit 1 Ocak 2027'de koyu moru denemeyi seçti). Hep açık renk istenirse VARSAYILAN = 'acik' yapılır. */
/* Site sayfaları sitenin kendi rengiyle (açık) açılır; bu seçim uygulamanın kendi ekranları içindir. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

export type Gorunum = 'acik' | 'koyu' | 'sistem';
const ANAHTAR = 'vizeli_gorunum';
export const VARSAYILAN: Gorunum = 'sistem';

type Baglam = { secim: Gorunum; sema: 'light' | 'dark'; degistir: (g: Gorunum) => void };
const GorunumBaglami = createContext<Baglam>({ secim: VARSAYILAN, sema: 'light', degistir: () => {} });

export function GorunumSaglayici({ children }: { children: ReactNode }) {
  const telefon = useColorScheme();
  const [secim, setSecim] = useState<Gorunum>(VARSAYILAN);
  useEffect(() => {
    AsyncStorage.getItem(ANAHTAR)
      .then((v) => {
        if (v === 'acik' || v === 'koyu' || v === 'sistem') setSecim(v);
      })
      .catch(() => {});
  }, []);
  const degistir = (g: Gorunum) => {
    setSecim(g);
    AsyncStorage.setItem(ANAHTAR, g).catch(() => {});
  };
  const sema = secim === 'koyu' || (secim === 'sistem' && telefon === 'dark') ? 'dark' : 'light';
  return <GorunumBaglami.Provider value={{ secim, sema, degistir }}>{children}</GorunumBaglami.Provider>;
}

export const useGorunum = () => useContext(GorunumBaglami);
