import Constants from 'expo-constants';

/* Adresler app.config.ts içindeki "extra" alanından gelir; tek yerde değişir. */
const ek = (Constants.expoConfig?.extra ?? {}) as { siteKok?: string; veriKok?: string };

export const SITE = (ek.siteKok ?? 'https://vizeli.online').replace(/\/$/, '');
export const HESAP_API = `${SITE}/api/hesap.php`;
export const BILDIRIM_API = `${SITE}/api/bildirimler.php`;
export const VERI_KOK = ek.veriKok ?? 'https://umityasarh.github.io/vizeli/data/';
export const GIZLILIK = `${SITE}/gizlilik.html`;

/* Sunucudaki sınır: bir üye en fazla bu kadar ülke için "açılınca haber ver" seçebilir (ortak.php ULKE_SINIR). */
export const ULKE_SINIR = 5;
