# Vizeli (ücretsiz sürüm)

Herkese açık Telegram kanallarındaki vize randevu duyurularını toplar ve her ülke için
**en son ne zaman açıldığını, takvimini, ne sıklıkla açıldığını ve tahmini sonraki açılışı** gösterir.

Tamamen ücretsizdir: veri toplama **GitHub Actions**, site **GitHub Pages** üzerinde çalışır.

## Nasıl çalışır
1. Her ~10 dakikada bir `channels.txt` içindeki kanalların herkese açık web önizlemesi (`t.me/s/kanal`) okunur. Giriş yapılmaz.
2. İlk çalıştırmada kanalın geçmiş mesajları taranır (başlangıç verisi).
3. Mesajlardan ülke, şehir, açılan tarihler ve tür (randevu / bekleme listesi / özet) çıkarılır. Satış/reklam mesajları ve "destek için @..." satırları atılır. Ham mesaj metni saklanmaz.
4. `docs/data/events.json` ve `docs/data/summary.json` güncellenir, site bu dosyaları okur.
5. (İsteğe bağlı) yeni açılışlar bir Telegram kanalına bildirilir.

## Yeni kanal eklemek
`channels.txt` dosyasını GitHub'da açıp ✏️ ile düzenle, her satıra bir kanal yaz (`https://t.me/kanaladi` de olur) ve kaydet.
Kaydettiğin an toplayıcı yeniden başlar; zaten çalışıyorsa en geç 10 dakika içinde yeni kanalı da okur ve geçmişini tarar.

## Kurulum
1. Bu depoyu GitHub'da **herkese açık** (public) olarak oluştur. (Ücretsiz Actions dakikası ve ücretsiz Pages için gerekli.)
2. Settings → Pages → Source: *Deploy from a branch*, Branch: `main`, klasör: `/docs`.
3. Settings → Actions → General → Workflow permissions: *Read and write*.
4. Actions sekmesinden "Kanalları oku ve sayfayı güncelle" iş akışını bir kez elle çalıştır.

### Telefona bildirim (ntfy, ücretsiz, en kolay yol)
1. Telefona **ntfy** uygulamasını kur (App Store / Google Play, üyelik gerekmez).
2. Uygulamada **+** → tahmin edilmesi zor bir konu adı yaz (ör. rastgele harf ve rakamlardan oluşan uzun bir ad) → abone ol. Bu ad bir şifre gibidir, kimseyle paylaşma.
3. GitHub'da Settings → Secrets and variables → Actions → *New repository secret*: ad `NTFY_TOPIC`, değer aynı konu adı.
4. Actions → "Telefona deneme bildirimi gönder" → *Run workflow*. Telefona deneme bildirimi gelirse kurulum tamamdır.
Yeni açılışta bildirimde ülke, durum (randevu / bekleme listesi), kanal duyuru saati ve Vizeli'nin tespit saati yer alır.

### Telegram bildirimi (isteğe bağlı, ücretsiz)
1. @BotFather → `/newbot` → token al.
2. Bir kanal aç (ör. @vizeli_bildirim), botu yönetici yap.
3. Settings → Secrets and variables → Actions:
   - Secret `TELEGRAM_BOT_TOKEN` = bot token
   - Secret `TELEGRAM_CHAT_ID` = `@vizeli_bildirim`
   - Variable `SITE_URL` = site adresi (ör. `https://kullanici.github.io/vizeli/`)
4. `docs/config.json` içinde `telegram_channel` alanına kanal adını yaz (sitede "Telegram'dan bildirim al" düğmesi çıkar).

## Sınırlar
- Toplayıcı kendi kendini sürdürür: her çalışma yaklaşık 5,5 saat boyunca 10 dakikada bir toplar ve bitince bir sonrakini başlatır. Zincir koparsa iki saatte bir çalışan zamanlanmış tetik yeniden başlatır. Bildirimler anlık değildir (~10-15 dk).
- Herkese açık depoda zamanlanmış işler 60 gün hiç commit olmazsa durur; veri commit'leri bunu engeller.
- Tahmin, geçmiş açılış günleri arasındaki ortalama aralığa dayanır; garanti değildir.

## Yerelde
```bash
pip install -r requirements.txt pytest
python -m pytest
python -m scripts.collect      # t.me erişimi gerekir
python -m http.server -d docs  # http://localhost:8000
```
