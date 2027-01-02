<?php
/* Kayıtlı rotalara hava uyarısı.
   Hava uyarısını Hesabım'da açan üyelerin kayıtlı rotalarına gidiş tarihine 15, 7 ve 3 gün kala bir uyarı gider:
   - 15 gün kala: hatırlatma (bu kadar önceden tahmin güvenilir değil, rakam verilmez)
   - 7 ve 3 gün kala: gezinin günlerine düşen güncel tahmin; yağmurlu günler ve yakındaki kapalı mekânlar
   Uygulamada bildirimi açık telefonu olan üyeye uygulama bildirimi gider; olmayana (ya da bildirim gitmezse) e-posta.
   Hava verisi MET Norway'den (api.met.no, anahtarsız, ticari kullanım serbest, kaynak belirtilir). Şehir başına tek sorgu.

   POST /api/hava.php                 GitHub Actions her sabah çağırır (başlık "X-Vizeli-Anahtar"). Gövde {"kuru":true} ise
                                      hiçbir şey göndermez, yalnızca kaç uyarı gideceğini sayar.
   GET  /api/hava.php?kapat=KOD       e-postadaki "kapat" bağlantısı: onay düğmesi olan sayfa
   POST /api/hava.php?kapat=KOD       uyarıyı kapatır (sayfadaki düğme ya da e-posta programının tek tıkla çıkma isteği) */
declare(strict_types=1);
require __DIR__ . '/inc/ortak.php';
require __DIR__ . '/inc/eposta.php';

const HAVA_ESIK = [15 => [12, 15], 7 => [5, 7], 3 => [1, 3]]; // eşik => kalan gün aralığı (gece işi bir gün çalışmazsa ertesi gün yetişir)
const HAVA_SINIR = 300;   // bir çalışmada en fazla bu kadar uyarı; kalanlar ertesi sabah (pencere birkaç gün sürer)
const YAGIS_MM = 1.0;     // günlük toplam yağış bu kadar ya da fazlaysa "yağışlı gün"
$AYLAR = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
$GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

function kapat_kodu(int $id): string { return $id . '.' . substr(ozet('hava-kapat|' . $id), 0, 24); }
function kapat_coz(string $k): ?int {
  if (!preg_match('/^(\d{1,10})\.[a-f0-9]{24}$/', $k, $m)) return null;
  return hash_equals(kapat_kodu((int)$m[1]), $k) ? (int)$m[1] : null;
}
function sayfa(string $baslik, string $icerik): never {
  header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: no-store'); header('X-Robots-Tag: noindex');
  echo '<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' . htmlspecialchars($baslik) . ' · Vizeli</title>'
    . '<body style="font:16px/1.5 system-ui,sans-serif;max-width:480px;margin:12vh auto;padding:0 20px;color:#2b1d4a"><h1 style="font-size:1.4rem">' . htmlspecialchars($baslik) . '</h1>' . $icerik
    . '<p style="margin-top:28px"><a href="' . htmlspecialchars(site_adresi()) . '/" style="color:#6d28d9">vizeli.online</a></p></body></html>';
  exit;
}

/* ---- Kapatma bağlantısı ---- */
if (isset($_GET['kapat']) || isset($_POST['kapat'])) {
  $k = (string)($_POST['kapat'] ?? $_GET['kapat']); $id = kapat_coz($k);
  if ($id === null) sayfa('Bağlantı geçersiz', '<p>Bu bağlantı çalışmadı. Hava uyarısını sitede Hesabım bölümünden kapatabilirsin.</p>');
  if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    db()->prepare('UPDATE uye SET hava = 0 WHERE id = ?')->execute([$id]);
    sayfa('Hava uyarısı kapandı', '<p>Kayıtlı rotaların için artık hava uyarısı göndermeyeceğiz. İstersen Hesabım bölümünden yeniden açabilirsin.</p>');
  }
  sayfa('Hava uyarısını kapat', '<p>Kayıtlı rotaların için gezi öncesi gönderdiğimiz hava uyarılarını kapatmak istiyor musun?</p>'
    . '<form method="post"><input type="hidden" name="kapat" value="' . htmlspecialchars($k) . '"><button style="font:inherit;padding:10px 18px;border:0;border-radius:10px;background:#6d28d9;color:#fff;cursor:pointer">Evet, kapat</button></form>');
}

/* ---- Günlük kontrol ---- */
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !hash_equals((string)$A['tetik_anahtar'], (string)($_SERVER['HTTP_X_VIZELI_ANAHTAR'] ?? ''))) hata('Yetkisiz.', 403);
$G = json_decode(file_get_contents('php://input') ?: '', true); $G = is_array($G) ? $G : [];
$kuru = !empty($G['kuru']);
@set_time_limit(600); ignore_user_abort(true);

/* Şehrin ülkesi ve koordinatı: önce şehir listesi, yoksa (ada ve bölgeler) durak listesindeki yerlerin ortası */
function duraklar(string $iso): array {
  static $D = [];
  if (!preg_match('/^[A-Z]{2}$/', $iso)) return [];
  return $D[$iso] ??= (json_decode((string)@file_get_contents(__DIR__ . "/../veri/duraklar/$iso.json"), true) ?: []);
}
function yer_bul(array $v): ?array {
  static $S = null, $B = [];
  $ad = trim((string)($v['sehir'] ?? '')); if ($ad === '') return null;
  if (array_key_exists($ad, $B)) return $B[$ad];
  $S ??= json_decode((string)@file_get_contents(__DIR__ . '/../veri/sehirler.json'), true) ?: [];
  foreach ($S as $iso => $L) foreach ((array)$L as $x) if (($x[0] ?? null) === $ad && isset($x[2], $x[3])) return $B[$ad] = ['iso' => $iso, 'ad' => $ad, 'la' => (float)$x[2], 'lo' => (float)$x[3]];
  foreach (glob(__DIR__ . '/../veri/duraklar/*.json') ?: [] as $f) {
    $iso = basename($f, '.json'); $c = duraklar($iso)[$ad] ?? null; if (!$c) continue;
    $P = array_values(array_filter((array)($c['s'] ?? []), fn($x) => isset($x['la'], $x['lo']))); if (!$P) break;
    return $B[$ad] = ['iso' => $iso, 'ad' => $ad, 'la' => array_sum(array_column($P, 'la')) / count($P), 'lo' => array_sum(array_column($P, 'lo')) / count($P)];
  }
  return $B[$ad] = null;
}
/* Ülkenin saat dilimlerinden boylama en uygun olanı (ör. İspanya'da Kanarya değil Madrid) */
function saat_dilimi(string $iso, float $lo): DateTimeZone {
  $L = preg_match('/^[A-Z]{2}$/', $iso) ? (DateTimeZone::listIdentifiers(DateTimeZone::PER_COUNTRY, $iso) ?: []) : [];
  $en = null; $fark = 99; $simdi = new DateTimeImmutable('now');
  foreach ($L as $z) { $t = new DateTimeZone($z); $f = abs($t->getOffset($simdi) / 3600 - $lo / 15); if ($f < $fark) { $fark = $f; $en = $t; } }
  return $en ?? new DateTimeZone('UTC');
}
/* MET Norway tahmini, yerel güne göre: [YYYY-AA-GG => ['min','max','mm','sem'=>[...],'adim']] (yaklaşık 9-10 gün ileri) */
function tahmin(array $y): ?array {
  $u = sprintf(($GLOBALS['A']['met_adres'] ?? 'https://api.met.no/weatherapi/locationforecast/2.0/compact') . '?lat=%.4f&lon=%.4f', $y['la'], $y['lo']); // met_adres: yalnızca yerel denemede
  $c = stream_context_create(['http' => ['header' => "User-Agent: Vizeli/1.0 (+https://vizeli.online)\r\nAccept: application/json\r\n", 'timeout' => 15, 'ignore_errors' => true]]);
  $j = json_decode((string)@file_get_contents($u, false, $c), true);
  $T = $j['properties']['timeseries'] ?? null; if (!is_array($T) || !$T) return null;
  $tz = saat_dilimi($y['iso'], $y['lo']); $G = [];
  foreach ($T as $t) {
    try { $z = (new DateTimeImmutable((string)$t['time']))->setTimezone($tz); } catch (Throwable $e) { continue; }
    $g = $z->format('Y-m-d'); $h = (int)$z->format('G'); $d = (array)($t['data'] ?? []);
    $G[$g] ??= ['min' => null, 'max' => null, 'mm' => 0.0, 'sem' => [], 'adim' => 0];
    $tp = $d['instant']['details']['air_temperature'] ?? null;
    if (is_numeric($tp)) { $G[$g]['min'] = min($G[$g]['min'] ?? $tp, $tp); $G[$g]['max'] = max($G[$g]['max'] ?? $tp, $tp); $G[$g]['adim']++; }
    $sonra = $d['next_1_hours'] ?? $d['next_6_hours'] ?? null; // saatlik adımlarda 1 saatlik, sonrasında 6 saatlik yağış (ikisi birden sayılmaz)
    if (!$sonra) continue;
    $G[$g]['mm'] += (float)($sonra['details']['precipitation_amount'] ?? 0);
    $sb = preg_replace('/_(day|night|polartwilight)$/', '', (string)($sonra['summary']['symbol_code'] ?? ''));
    if ($sb !== '' && $h >= 6 && $h <= 20) $G[$g]['sem'][] = $sb;
  }
  return $G;
}
function gun_durum(array $g): array {
  $S = $g['sem']; $has = fn(string $k) => (bool)array_filter($S, fn($x) => str_contains($x, $k));
  $mm = round($g['mm'], 1); $yag = $mm >= YAGIS_MM;
  if ($yag) $m = $has('snow') ? 'kar' : ($has('sleet') ? 'karla karışık yağmur' : ($has('thunder') ? 'gök gürültülü sağanak' : 'yağmur'));
  else {
    $say = array_count_values($S); arsort($say); $en = (string)(array_key_first($say) ?? '');
    $m = ['clearsky' => 'güneşli', 'fair' => 'az bulutlu', 'partlycloudy' => 'parçalı bulutlu', 'cloudy' => 'bulutlu', 'fog' => 'sisli'][$en] ?? ($mm > 0 ? 'bulutlu, yer yer çiseleme' : 'bulutlu');
  }
  return ['yagis' => $yag, 'metin' => $m, 'mm' => $mm, 'min' => (int)round((float)$g['min']), 'max' => (int)round((float)$g['max'])];
}
/* Yağmurda yakındaki kapalı mekânlar (müze, alışveriş): şehir merkezine 12 km içinde, yağmurlu günlerin en az birinde açık, en bilinen 3 yer */
function kapali_yerler(array $y, array $gunler): array {
  $L = (array)(duraklar($y['iso'])[$y['ad']]['s'] ?? []); if (!$L) return [];
  $hg = array_map(fn($g) => (int)(new DateTimeImmutable($g))->format('w'), $gunler);
  $km = function ($a, $b, $c, $d) { $r = M_PI / 180; $x = sin(($c - $a) * $r / 2) ** 2 + cos($a * $r) * cos($c * $r) * sin(($d - $b) * $r / 2) ** 2; return 12742 * asin(min(1, sqrt($x))); };
  $A = array_filter($L, fn($x) => isset($x['n'], $x['la'], $x['lo']) && array_intersect(['muze', 'alis'], (array)($x['k'] ?? []))
    && array_diff($hg, (array)($x['kg'] ?? [])) && $km($y['la'], $y['lo'], $x['la'], $x['lo']) <= 12);
  usort($A, fn($p, $q) => ($q['w'] ?? 0) <=> ($p['w'] ?? 0));
  return array_slice(array_column($A, 'n'), 0, 3);
}
function gun_adi(string $g): string { global $AYLAR, $GUNLER; $d = new DateTimeImmutable($g); return (int)$d->format('j') . ' ' . $AYLAR[(int)$d->format('n')] . ' ' . $GUNLER[(int)$d->format('w')]; }
function kisa_gun(string $g): string { global $AYLAR; $d = new DateTimeImmutable($g); return (int)$d->format('j') . ' ' . $AYLAR[(int)$d->format('n')]; }

/* Tek bir uyarının metinleri: ['konu','eposta','bildirim'] ya da tahmin yoksa null (ertesi gün yeniden denenir).
   Ton (Ümit, 2 Oca 2027): sıcak ve yanında; hava programı bozacaksa "sorun değil, şöyle değiştirelim" diye somut gün önerisi. */
function uyari_metni(array $r, array $y, int $esik, int $kalan, ?array $T): ?array {
  $v = json_decode((string)$r['veri'], true) ?: []; $sehir = $y['ad'];
  $gun = max(1, min(30, (int)($v['gun'] ?? 1))); $d0 = new DateTimeImmutable($r['gidis']);
  $gunler = []; for ($i = 0; $i < $gun; $i++) $gunler[] = $d0->modify("+$i day")->format('Y-m-d');
  $ara = kisa_gun($gunler[0]) . ($gun > 1 ? ' – ' . kisa_gun(end($gunler)) : '');
  $rota = site_adresi() . '/#hesap=plan&id=' . (int)$r['id'];
  $imza = "\n\nDilersen rotanı güncel hava durumuyla birlikte yeniden gözden geçirelim: $rota\n\nHer zaman yanındayız ☀️\nVizeli";
  if ($esik === 15) {
    $konu = "$sehir gezine $kalan gün kaldı ✈️";
    $m = "$sehir gezine $kalan gün kaldı ($ara), heyecan başlıyor!\n\nBu kadar önceden hava tahmini çok değişiyor, o yüzden şimdilik rakam vermiyoruz. Gezine 7 gün kala tahmine birlikte bakacağız. Yağmur ya da kar görünürse hiç dert etme; programını havaya göre nasıl düzenleyebileceğimizi biz söyleyeceğiz.\n\nRotanı açmak istersen: $rota\n\nHer zaman yanındayız ☀️\nVizeli";
    return ['konu' => $konu, 'baslik' => "✈️ $sehir gezine $kalan gün kaldı", 'eposta' => $m, 'bildirim' => 'Heyecan başlıyor! Gezine 7 gün kala hava tahminine birlikte bakacağız.'];
  }
  if (!$T) return null;
  $S = []; foreach ($gunler as $i => $g) if (isset($T[$g]) && $T[$g]['adim'] >= 3 && $T[$g]['min'] !== null) $S[$g] = gun_durum($T[$g]) + ['no' => $i + 1];
  if (!$S) return null;
  $Y = array_filter($S, fn($x) => $x['yagis']); $KAR = array_filter($Y, fn($x) => $x['metin'] === 'kar');
  $KURU = array_filter($S, fn($x) => !$x['yagis']);
  $gad = fn(string $g) => $S[$g]['no'] . '. gün (' . gun_adi($g) . ')';
  $satir = array_map(fn($g, $x) => '• ' . $x['no'] . '. gün, ' . gun_adi($g) . ': ' . ($x['min'] === $x['max'] ? $x['min'] : $x['min'] . '–' . $x['max']) . '°C, ' . $x['metin'] . ($x['yagis'] ? ' (' . str_replace('.', ',', (string)$x['mm']) . ' mm)' : ''), array_keys($S), $S);
  $m = "$sehir gezine $kalan gün kaldı ($ara). Güncel tahmine birlikte baktık:\n\n" . implode("\n", $satir);
  if (count($S) < $gun) $m .= "\n\nSonraki günlerin tahmini henüz çıkmadı, onlara da " . ($esik === 7 ? '3 gün kala' : 'yakında') . " bakacağız.";
  $oneri = []; $b = ''; $bas = '';
  if (!$Y) {
    $konu = "$sehir gezinde hava güzel görünüyor ☀️";
    $bas = "☀️ $sehir: hava güzel görünüyor";
    $oneri[] = 'Güzel haber: gezin boyunca yağış beklenmiyor. Programın olduğu gibi kalabilir, sen sadece tadını çıkar!';
    $b = 'Gezin boyunca yağış beklenmiyor. Programın olduğu gibi kalabilir.';
  } else {
    $ilk = array_key_first($Y);
    $ik = $KAR ? '❄️' : '☂️';
    $konu = "$sehir gezin için küçük bir plan önerimiz var $ik";
    $bas = "$ik $sehir: " . (count($Y) === 1 ? $S[$ilk]['no'] . '. gün ' . ($S[$ilk]['metin'] === 'kar' ? 'kar' : 'yağmur') . ' bekleniyor' : count($Y) . ' gün yağış bekleniyor');
    $oneri[] = 'Hava programına biraz karışabilir ama hiç sorun değil, birlikte hallederiz 🙂';
    $kullanildi = [];
    foreach ($Y as $g => $x) {
      // En kuru, henüz önerilmemiş günü bul (yakın gün öncelikli)
      $aday = array_filter($KURU, fn($k) => !isset($kullanildi[$k]), ARRAY_FILTER_USE_KEY);
      uasort($aday, fn($p, $q) => [$p['mm'], abs($p['no'] - $x['no'])] <=> [$q['mm'], abs($q['no'] - $x['no'])]);
      $k = array_key_first($aday);
      $tur = $x['metin'] === 'kar' ? 'kar yağışı' : ($x['metin'] === 'gök gürültülü sağanak' ? 'sağanak yağış' : $x['metin']);
      if ($k !== null) {
        $kullanildi[$k] = 1;
        $hv = $S[$k]['metin'] === 'güneşli' ? 'hava daha güneşli görünüyor' : 'yağış beklenmiyor';
        $oneri[] = '• ' . $gad($g) . " $tur bekleniyor. " . $gad($k) . " $hv. Açık havadaki durakları " . $S[$k]['no'] . '. güne, müze gibi kapalı yerleri ' . $x['no'] . '. güne alalım mı?';
        if ($b === '') $b = 'Dert etme, programı ' . $S[$k]['no'] . '. günle yer değiştirebiliriz. Önerimize bakmak için dokun 🙂';
      } else {
        $oneri[] = '• ' . $gad($g) . " $tur bekleniyor. O gün kapalı yerleri gezmek iyi olur" . ($x['metin'] === 'kar' ? '; karlı sokaklar da çok güzeldir ama sıkı giyin.' : '; şemsiyeni de unutma.');
        if ($b === '') $b = 'Dert etme, o gün için kapalı yer önerilerimiz hazır. Bakmak için dokun 🙂';
      }
    }
    $K = kapali_yerler($y, array_keys($Y));
    if ($K) $oneri[] = 'Yakındaki kapalı yerlerden bazıları: ' . implode(', ', $K) . '.';
    $oneri[] = 'Rotanı açınca her yağışlı gün için “Hava bozarsa” önerilerini de görürsün.';
  }
  $m .= "\n\n" . implode("\n", $oneri);
  $m .= $esik === 7 ? "\n\nTahminler değişebilir; gezine 3 gün kala son duruma yeniden bakıp sana yazacağız." : "\n\nİyi yolculuklar!";
  $m .= $imza . "\n\nHava verisi: MET Norway (api.met.no), CC BY 4.0";
  return ['konu' => $konu, 'baslik' => $bas, 'eposta' => $m, 'bildirim' => $b];
}

$p = db(); $tz = new DateTimeZone('Europe/Istanbul'); $bugun = new DateTimeImmutable('today', $tz);

// Sütun eklenmeden önce kaydedilmiş rotaların gidiş tarihini bir kez doldur (tarihsiz olanlara boş yazılır)
$w = $p->prepare('UPDATE plan SET gidis = ? WHERE id = ?');
foreach ($p->query("SELECT id, veri FROM plan WHERE tur = 'rota' AND gidis IS NULL LIMIT 5000")->fetchAll() as $r) $w->execute([gidis_tarihi(json_decode((string)$r['veri'], true)), $r['id']]);

// Gidişine 1-15 gün kalan, izinli üyelerin rotaları (yakın tarih önce). Tarih sütunu indeksli: üye sayısı artsa da yalnızca bu pencere okunur.
$s = $p->prepare("SELECT pl.id, pl.uye_id, pl.veri, pl.gidis, u.eposta, u.ad FROM plan pl JOIN uye u ON u.id = pl.uye_id
  WHERE pl.tur = 'rota' AND pl.gidis >= ? AND pl.gidis <= ? AND u.hava = 1 AND u.onay_at IS NOT NULL ORDER BY pl.gidis, pl.id");
$s->execute([$bugun->modify('+1 day')->format('Y-m-d'), $bugun->modify('+15 day')->format('Y-m-d')]);
$gitti = $p->prepare('SELECT 1 FROM huyari WHERE plan_id = ? AND esik = ?');
$isle = $p->prepare('INSERT INTO huyari (plan_id, esik, zaman) VALUES (?, ?, ?)');

$TAH = []; $say = ['aday' => 0, 'eposta' => 0, 'bildirim' => 0, 'tahmin_yok' => 0, 'yer_yok' => 0, 'sehir_sorgu' => 0, 'hata' => 0]; $ornek = [];
foreach ($s->fetchAll() as $r) {
  if ($say['eposta'] + $say['bildirim'] >= HAVA_SINIR) break;
  $kalan = (int)$bugun->diff(new DateTimeImmutable($r['gidis'], $tz))->format('%r%a');
  $esik = null; foreach (HAVA_ESIK as $e => [$a, $b]) if ($kalan >= $a && $kalan <= $b) $esik = $e;
  if ($esik === null) continue;
  $gitti->execute([$r['id'], $esik]); if ($gitti->fetchColumn()) continue;
  $say['aday']++;
  $y = yer_bul(json_decode((string)$r['veri'], true) ?: []); if (!$y) { $say['yer_yok']++; continue; }
  $T = null;
  if ($esik !== 15) { $k = round($y['la'], 2) . ',' . round($y['lo'], 2); if (!array_key_exists($k, $TAH)) { $TAH[$k] = tahmin($y); $say['sehir_sorgu']++; } $T = $TAH[$k]; }
  $M = uyari_metni($r, $y, $esik, $kalan, $T); if (!$M) { $say['tahmin_yok']++; continue; }
  if (count($ornek) < 5) $ornek[] = ['esik' => $esik, 'konu' => $M['konu'], 'baslik' => $M['baslik'], 'bildirim' => $M['bildirim']];
  if ($kuru) continue;
  $ok = push_gonder($p, [(int)$r['uye_id']], $M['baslik'], $M['bildirim'], ['sayfa' => 'rota', 'plan' => (int)$r['id']]);
  if ($ok) $say['bildirim']++;
  else {
    $kap = site_adresi() . '/api/hava.php?kapat=' . kapat_kodu((int)$r['uye_id']);
    $govde = 'Merhaba' . ($r['ad'] ? ' ' . $r['ad'] : '') . ",\n\n" . $M['eposta'] . "\n\nBu e-postayı Hesabım'da kayıtlı rotaların için hava uyarısını açtığın için aldın. Kapatmak için: $kap";
    $ok = eposta_gonder($r['eposta'], 'Vizeli: ' . $M['konu'], $govde, ['List-Unsubscribe' => "<$kap>", 'List-Unsubscribe-Post' => 'List-Unsubscribe=One-Click']);
    if ($ok) $say['eposta']++; else $say['hata']++;
  }
  if ($ok) $isle->execute([$r['id'], $esik, time()]);
}
cevap(['tamam' => true, 'kuru' => $kuru, 'tarih' => $bugun->format('Y-m-d')] + $say + ['ornek' => $ornek]);
