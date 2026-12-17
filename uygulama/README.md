# Vizeli uygulaması (Expo)

Vizeli'nin Android ve iOS uygulaması. Sitedeki API'yi (`site/api/`) ve radar verisini (`docs/data/`) kullanır, siteye dokunmaz: `yayinla.yml` yalnızca `site/**` değişince yayın yapar.

- **Ad:** Vizeli
- **Paket kimliği:** `online.vizeli.app` (iOS ve Android)
- **Expo SDK:** 58

## Telefonda denemek (Expo Go)

1. Telefona **Expo Go** uygulamasını kur (iPhone'da App Store'dan, Android'de Play Store'dan).
2. Bilgisayarda Node.js 20 veya üstü kurulu olsun.
3. Bu klasörde:

```bash
cd uygulama
npm install
npx expo start
```

4. Ekranda çıkan QR kodu iPhone'da kamerayla, Android'de Expo Go ile okut. Telefon ile bilgisayar aynı Wi-Fi'da olmalı; olmuyorsa `npx expo start --tunnel` dene.

Expo Go'da anlık bildirim (push) çalışmaz. Bildirimi denemek için test derlemesi (EAS) gerekir.

## Test derlemesi (EAS, daha sonra)

iPhone'a test sürümü (TestFlight) kurmak için ücretli Apple Developer hesabı da gerekir. Android APK için gerekmez.

Ücretsiz bir Expo hesabı gerekir.

```bash
npm install -g eas-cli
eas login
eas init            # proje kimliğini verir
eas build -p android --profile preview
```

`eas init`'in verdiği proje kimliği `app.config.ts` içindeki `EAS_PROJE_KIMLIGI` satırına yazılır. `preview` derlemesi telefona doğrudan kurulabilen bir APK verir.

## Diller

Ekranlara metin yazılmaz; bütün metinler `src/dil/` altındaki sözlüklerdedir: `tr.ts` (ana dil) ve `en.ts`. Yeni dil için `en.ts` gibi bir dosya açılır, `src/dil/index.tsx` içindeki `DILLER` listesine eklenir; eksik kalan metin Türkçeye düşer. Uygulama telefonun dilini kullanır, telefonun dili desteklenmiyorsa İngilizce açılır; Hesabım > Dil'den değiştirilebilir. Tarih, saat ve para biçimi telefonun bölgesine ve saat dilimine göredir; para birimi sabit yazılmaz, veriyle birlikte gelir (`para(tutar, birim)`). Ülke adları `src/veri/ulkeler.ts` içinde (sunucu ülkeyi Türkçe adıyla tanır, ekranda seçili dilde görünür).

## Klasörler

- `src/app/` ekranlar (expo-router). `(sekmeler)/` alt sekmeler: Radar, Takibim, Vizeli oldum, Hesabım.
- `src/lib/` API, oturum, radar verisi, bildirim, tarih yardımcıları.
- `src/components/` ortak parçalar.
- `src/dil/` metinler ve dil seçimi.
- `src/veri/` sabit veriler (ülke adları, resmî başvuru siteleri).

## Kontrol

```bash
npx tsc --noEmit
npx expo export --platform android
```
