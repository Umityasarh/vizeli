/* Resmî başvuru ve randevu siteleri. Sitedeki "Bağlantılar" listesinin aynısı (site/index.html).
   Vizeli randevu satmaz; randevu yalnızca bu resmî sitelerden alınır. */
const VFS = 'https://visa.vfsglobal.com/tur/en/';

export const RESMI_SITELER: Record<string, { kurum: string; adres: string }> = {
  İsviçre: { kurum: 'VFS Global', adres: `${VFS}che/` },
  Hollanda: { kurum: 'VFS Global', adres: `${VFS}nld/` },
  Avusturya: { kurum: 'VFS Global', adres: `${VFS}aut/` },
  Çekya: { kurum: 'VFS Global', adres: `${VFS}cze/` },
  Fransa: { kurum: 'VFS Global', adres: `${VFS}fra/` },
  Belçika: { kurum: 'VFS Global', adres: `${VFS}bel/` },
  Danimarka: { kurum: 'VFS Global', adres: `${VFS}dnk/` },
  Norveç: { kurum: 'VFS Global', adres: `${VFS}nor/` },
  İsveç: { kurum: 'VFS Global', adres: `${VFS}swe/` },
  Finlandiya: { kurum: 'VFS Global', adres: `${VFS}fin/` },
  Hırvatistan: { kurum: 'VFS Global', adres: `${VFS}hrv/` },
  Slovakya: { kurum: 'VFS Global', adres: `${VFS}svk/` },
  Litvanya: { kurum: 'VFS Global', adres: `${VFS}ltu/` },
  Macaristan: { kurum: 'AS Visa', adres: 'https://www.as-visa.com/' },
  Portekiz: { kurum: 'Ankara Büyükelçiliği konsolosluk bölümü', adres: 'https://ancara.embaixadaportugal.mne.gov.pt/en/consular-section/general-information' },
  Almanya: { kurum: 'iDATA', adres: 'https://www.idata.com.tr/' },
  İtalya: { kurum: 'iDATA', adres: 'https://www.idata.com.tr/' },
  İspanya: { kurum: 'BLS International', adres: 'https://turkey.blsspainglobal.com/' },
  Yunanistan: { kurum: 'Kosmos Vize', adres: 'https://www.kosmosvize.com.tr/' },
  İngiltere: { kurum: 'GOV.UK (Standard Visitor)', adres: 'https://www.gov.uk/standard-visitor' },
};
