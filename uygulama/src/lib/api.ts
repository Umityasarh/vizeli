/*
 * vizeli.online üyelik API'si (site/api/hesap.php) ile konuşur. Site de aynı uç noktayı kullanır.
 * Giriş: {"is":"giris","uygulama":true} cevabındaki "oturum" anahtarı cihazın güvenli deposunda tutulur
 * ve her istekte "Authorization: Bearer" başlığıyla gider. Sunucu bunu zaten destekliyor (inc/ortak.php oturum_kodu).
 */
import * as SecureStore from 'expo-secure-store';

import { HESAP_API } from '@/lib/ayar';
import { gecerliDil, t } from '@/dil';

const ANAHTAR = 'vizeli_oturum';
let bellek: string | null | undefined;

export async function oturumAnahtari(): Promise<string | null> {
  if (bellek !== undefined) return bellek;
  try {
    bellek = await SecureStore.getItemAsync(ANAHTAR);
  } catch {
    bellek = null;
  }
  return bellek;
}

export async function oturumKaydet(k: string | null): Promise<void> {
  bellek = k;
  try {
    if (k) await SecureStore.setItemAsync(ANAHTAR, k);
    else await SecureStore.deleteItemAsync(ANAHTAR);
  } catch {
    /* depo yoksa bu oturumla sınırlı kalır */
  }
}

export class ApiHatasi extends Error {
  constructor(
    message: string,
    public kod: number,
  ) {
    super(message);
  }
}

export async function zamanAsimli(adres: string, secenek: RequestInit = {}, ms = 15000): Promise<Response> {
  const iptal = new AbortController();
  const sayac = setTimeout(() => iptal.abort(), ms);
  try {
    return await fetch(adres, { ...secenek, signal: iptal.signal });
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw new ApiHatasi(t('hata.zamanAsimi'), 0);
    throw new ApiHatasi(t('hata.baglanti'), 0);
  } finally {
    clearTimeout(sayac);
  }
}

/* Hesap API'sine POST isteği. Sunucunun "hata" metnini olduğu gibi gösteririz; site de böyle yapıyor. */
export async function hesap<T = Record<string, unknown>>(govde: Record<string, unknown>): Promise<T> {
  const k = await oturumAnahtari();
  const yanit = await zamanAsimli(HESAP_API, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'Accept-Language': gecerliDil(), // sunucu ileride hata mesajlarını bu dilde verebilsin
      Accept: 'application/json',
      ...(k ? { Authorization: `Bearer ${k}`, 'X-Vizeli-Oturum': k } : {}),
    },
    body: JSON.stringify(govde),
  });
  let j: Record<string, unknown>;
  try {
    j = (await yanit.json()) as Record<string, unknown>;
  } catch {
    throw new ApiHatasi(yanit.status >= 500 ? t('hata.sunucu') : t('hata.beklenmeyen'), yanit.status);
  }
  if (!yanit.ok || typeof j.hata === 'string') {
    throw new ApiHatasi(typeof j.hata === 'string' ? j.hata : t('hata.genel'), yanit.status);
  }
  return j as T;
}

export type Plan = { id: number; tur: string; baslik: string; veri: unknown; tarih: number };
export type Uye = {
  eposta: string;
  ad: string | null;
  bulten: boolean;
  yonetici: boolean;
  ulkeler: string[];
  planlar: Plan[];
};

export const HesapApi = {
  /* Hesaptaki bütün kişisel veriler (KVKK / GDPR erişim ve taşınabilirlik hakkı); site ile aynı "indir" işlemi */
  verilerim(): Promise<Record<string, unknown>> {
    return hesap({ is: 'indir' });
  },
  async ben(): Promise<Uye | null> {
    const j = await hesap<{ uye: Uye | null }>({ is: 'ben' });
    return j.uye;
  },
  async giris(eposta: string, sifre: string): Promise<void> {
    const j = await hesap<{ oturum?: string }>({ is: 'giris', eposta, sifre, hatirla: true, uygulama: true });
    if (!j.oturum) throw new ApiHatasi(t('hata.oturumYok'), 200);
    await oturumKaydet(j.oturum);
  },
  async cikis(): Promise<void> {
    try {
      await hesap({ is: 'cikis' });
    } finally {
      await oturumKaydet(null);
    }
  },
  kayit(o: { eposta: string; sifre: string; ad: string; bulten: boolean }) {
    return hesap({ is: 'kayit', ...o, aydinlatma: true });
  },
  sifreUnuttum(eposta: string) {
    return hesap({ is: 'sifre_unuttum', eposta });
  },
  sifreDegistir(eski: string, sifre: string) {
    return hesap({ is: 'sifre_degistir', eski, sifre });
  },
  tercih(o: { ad?: string; bulten?: boolean; ulkeler?: string[] }) {
    return hesap({ is: 'tercih', ...o });
  },
  /* Rota ya da plan kaydı; site ile aynı "plan_kaydet" işlemi (hesapta en fazla 30) */
  planKaydet(tur: 'plan' | 'rota', baslik: string, veri: unknown) {
    return hesap<{ id: number }>({ is: 'plan_kaydet', tur, baslik, veri });
  },
  async sil(onay: string): Promise<void> {
    await hesap({ is: 'sil', onay });
    await oturumKaydet(null);
  },
};
