<?php
/* Vizeli üyelik: ortak yardımcılar. Ayarlar inc/ayar.php'den gelir (yükleme sırasında GitHub Secrets'tan üretilir, repoda yoktur). */
declare(strict_types=1);
$AYAR_DOSYA = __DIR__ . '/ayar.php';
if (!is_file($AYAR_DOSYA)) { http_response_code(503); header('Content-Type: application/json; charset=utf-8'); echo '{"hata":"Üyelik henüz açık değil."}'; exit; }
$A = require $AYAR_DOSYA;
date_default_timezone_set('Europe/Istanbul');
const METIN_SURUM = '1.4';
const KOD_SURE = 600;   // giriş kodu 10 dakika geçerli
const KOD_DENEME = 5;   // bir kod için en fazla deneme
const ULKE_SINIR = 5;
// Randevu türü (yöneticinin radar işaretleri). Türü olmayan eski işaretler 'tur' sayılır.
const RANDEVU_TURLERI = ['tur' => 'Turistik / iş (kısa süreli)', 'ogr' => 'Öğrenci', 'cal' => 'Çalışma', 'aile' => 'Aile birleşimi', 'vip' => 'Premium / VIP', 'dig' => 'Diğer'];

function cevap(array $v, int $kod = 200): never {
  http_response_code($kod);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store');
  echo json_encode($v, JSON_UNESCAPED_UNICODE);
  exit;
}
function hata(string $m, int $kod = 400): never { cevap(['hata' => $m], $kod); }

function db(): PDO {
  static $p = null; global $A;
  if ($p) return $p;
  $p = new PDO($A['dsn'], $A['db_kullanici'] ?? null, $A['db_sifre'] ?? null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
  sema($p);
  return $p;
}

function sema(PDO $p): void {
  $my = $p->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
  $id = $my ? 'INT UNSIGNED AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  $son = $my ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
  $t = [
    "uye (id $id, eposta VARCHAR(254) NOT NULL UNIQUE, ad VARCHAR(60) NULL, sifre_hash VARCHAR(255) NULL, google_id VARCHAR(64) NULL, onay_at INT NULL, olusma INT NOT NULL, son_giris INT NULL, bulten TINYINT NOT NULL DEFAULT 0, bulten_at INT NULL, metin_surum VARCHAR(10) NOT NULL)",
    "kod (id $id, uye_id INT NOT NULL, tur VARCHAR(10) NOT NULL, kod_hash CHAR(64) NOT NULL, bitis INT NOT NULL)",
    "oturum (id $id, uye_id INT NOT NULL, kod_hash CHAR(64) NOT NULL UNIQUE, bitis INT NOT NULL, olusma INT NOT NULL)",
    "ulke (uye_id INT NOT NULL, ulke VARCHAR(40) NOT NULL, PRIMARY KEY (uye_id, ulke))",
    "plan (id $id, uye_id INT NOT NULL, tur VARCHAR(10) NOT NULL, baslik VARCHAR(120) NOT NULL, veri TEXT NOT NULL, olusma INT NOT NULL)",
    "hiz (anahtar CHAR(64) NOT NULL, zaman INT NOT NULL)",
    "rbildir (id $id, uye_id INT NULL, ulke VARCHAR(40) NOT NULL, sehir VARCHAR(40) NOT NULL, gorulme INT NOT NULL, notu VARCHAR(200) NULL, durum VARCHAR(10) NOT NULL DEFAULT 'bekliyor', olusma INT NOT NULL, gonderen CHAR(64) NULL, tarihler VARCHAR(400) NULL)",
    // Yöneticinin resmî randevu sitesinde kendi gördüğü açılışlar (radarda "Vizeli ekibi" olarak, kullanıcı bildirimi değil)
    "vgiris (id $id, ulke VARCHAR(40) NOT NULL, sehirler VARCHAR(255) NOT NULL, aylar VARCHAR(120) NOT NULL, tur CHAR(1) NOT NULL, gorulme INT NOT NULL, notu VARCHAR(200) NULL, olusma INT NOT NULL)",
  ];
  foreach ($t as $s) $p->exec("CREATE TABLE IF NOT EXISTS $s$son");
  // Yöneticinin resmî sitelerden girdiği merkez şehirleri (ülke başına)
  $p->exec("CREATE TABLE IF NOT EXISTS merkez (ulke VARCHAR(40) NOT NULL PRIMARY KEY, sehirler VARCHAR(600) NOT NULL, guncel INT NOT NULL)$son");
  // E-postayla gelen 6 haneli giriş kodu. Adres ve kod yalnızca gizli tuzla karılmış özet olarak durur; bilet: kodu doğru giren yeni üyenin kayıt izni.
  $p->exec("CREATE TABLE IF NOT EXISTS gkod (eposta_ozet CHAR(64) NOT NULL PRIMARY KEY, kod_ozet CHAR(64) NOT NULL, bilet_hash CHAR(64) NULL, bitis INT NOT NULL, deneme INT NOT NULL DEFAULT 0)$son");
  $p->exec("CREATE TABLE IF NOT EXISTS hgonder (uye_id INT NOT NULL, ulke VARCHAR(40) NOT NULL, zaman INT NOT NULL)$son");
  // Mobil uygulamanın bildirim adresleri (Expo push token). Bir üyenin birden çok telefonu olabilir.
  $p->exec("CREATE TABLE IF NOT EXISTS cihaz (id $id, uye_id INT NOT NULL, token VARCHAR(200) NOT NULL UNIQUE, platform VARCHAR(10) NOT NULL, olusma INT NOT NULL)$son");
  // Kayıtlı rotalara hava uyarısı: hangi plana hangi eşikte (15/7/3 gün kala) uyarı gitti. Aynı uyarı iki kez gitmez.
  $p->exec("CREATE TABLE IF NOT EXISTS huyari (plan_id INT NOT NULL, esik INT NOT NULL, zaman INT NOT NULL, PRIMARY KEY (plan_id, esik))$son");
  // Eski kurulumlara sonradan eklenen sütunlar
  try { $p->query('SELECT gunler FROM vgiris LIMIT 0'); } catch (Throwable $e) { $p->exec('ALTER TABLE vgiris ADD COLUMN gunler TEXT NULL'); }
  try { $p->query('SELECT kat FROM vgiris LIMIT 0'); } catch (Throwable $e) { $p->exec('ALTER TABLE vgiris ADD COLUMN kat VARCHAR(8) NULL'); }
  try { $p->query('SELECT gonderen FROM rbildir LIMIT 0'); } catch (Throwable $e) { $p->exec('ALTER TABLE rbildir ADD COLUMN gonderen CHAR(64) NULL'); }
  try { $p->query('SELECT tarihler FROM rbildir LIMIT 0'); } catch (Throwable $e) { $p->exec('ALTER TABLE rbildir ADD COLUMN tarihler VARCHAR(400) NULL'); }
  // Hava uyarısı izni (üye kendisi açar) ve rotanın gidiş tarihi (YYYY-AA-GG; tarihsiz rota için boş). Günlük kontrol yalnızca bu sütuna bakar.
  try { $p->query('SELECT hava FROM uye LIMIT 0'); } catch (Throwable $e) { $p->exec('ALTER TABLE uye ADD COLUMN hava TINYINT NOT NULL DEFAULT 0'); }
  // Sitenin dili (tr/en); üye Hesabım'dan seçer, boşsa tarayıcıdaki seçim geçerli.
  try { $p->query('SELECT dil FROM uye LIMIT 0'); } catch (Throwable $e) { $p->exec('ALTER TABLE uye ADD COLUMN dil VARCHAR(5) NULL'); }
  try { $p->query('SELECT gidis FROM plan LIMIT 0'); } catch (Throwable $e) { $p->exec('ALTER TABLE plan ADD COLUMN gidis VARCHAR(10) NULL'); try { $p->exec('CREATE INDEX plan_gidis ON plan (gidis)'); } catch (Throwable $e2) {} }
}

/* Randevu bildirimindeki açık tarihler: "2027-01" (ay) ya da "2027-01-14" (gün), virgülle ayrılmış */
function tarih_temizle($L): string {
  $o = []; $alt = date('Y-m', time() - 31 * 86400);
  foreach (is_array($L) ? $L : [] as $x) {
    $x = (string)$x;
    if (!preg_match('/^(\d{4})-(0[1-9]|1[0-2])(?:-(\d{2}))?$/', $x, $m)) continue;
    if (isset($m[3]) && !checkdate((int)$m[2], (int)$m[3], (int)$m[1])) continue;
    if (substr($x, 0, 7) < $alt) continue;
    $o[$x] = 1; if (count($o) >= 36) break;
  }
  ksort($o); return implode(',', array_keys($o));
}
function tarih_metin(?string $s): string {
  if (!$s) return '';
  $AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  $g = [];
  foreach (explode(',', $s) as $x) { $k = substr($x, 0, 7); $g[$k] = $g[$k] ?? []; if (strlen($x) === 10) $g[$k][] = (int)substr($x, 8); }
  $o = [];
  foreach ($g as $k => $gun) { $ad = $AY[(int)substr($k, 5, 2) - 1] . ' ' . substr($k, 0, 4); $o[] = $gun ? implode(', ', $gun) . ' ' . $ad : $ad; }
  return implode(' · ', $o);
}

function girdi(): array {
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') return $_GET;
  $j = json_decode(file_get_contents('php://input') ?: '', true);
  return is_array($j) ? $j : [];
}

/* Başka sitelerden gelen isteklere kapalı */
function koken_kontrol(): void {
  global $A;
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') return;
  $o = $_SERVER['HTTP_ORIGIN'] ?? '';
  if ($o !== '' && !in_array($o, $A['kokenler'], true)) hata('İzin verilmeyen kaynak.', 403);
  if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) hata('Geçersiz istek.', 415);
}

/* Hız sınırı: IP yalnızca karma halinde ve 24 saat tutulur */
function hiz_sinir(string $is, int $adet, int $saniye, ?string $kim = null): void {
  global $A;
  $ip = $kim ?? ($_SERVER['REMOTE_ADDR'] ?? '');
  $k = hash('sha256', $A['tuz'] . '|' . $is . '|' . $ip);
  $p = db(); $simdi = time();
  $p->prepare('DELETE FROM hiz WHERE zaman < ?')->execute([$simdi - 86400]);
  $s = $p->prepare('SELECT COUNT(*) FROM hiz WHERE anahtar = ? AND zaman > ?'); $s->execute([$k, $simdi - $saniye]);
  if ((int)$s->fetchColumn() >= $adet) hata('Çok fazla deneme. Biraz sonra tekrar dene.', 429);
  $p->prepare('INSERT INTO hiz (anahtar, zaman) VALUES (?, ?)')->execute([$k, $simdi]);
}

function ozet(string $s): string { global $A; return hash_hmac('sha256', $s, $A['tuz']); }
function rastgele(): string { return rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '='); }
function karma(string $s): string { return hash('sha256', $s); }

function eposta_temiz(string $e): string {
  $e = mb_strtolower(trim($e));
  if (strlen($e) > 254 || !filter_var($e, FILTER_VALIDATE_EMAIL)) hata('Geçerli bir e-posta adresi yaz.');
  return $e;
}

function kod_uret(int $uye, string $tur, int $sure): string {
  $k = rastgele(); $p = db();
  $p->prepare('DELETE FROM kod WHERE uye_id = ? AND tur = ?')->execute([$uye, $tur]);
  $p->prepare('INSERT INTO kod (uye_id, tur, kod_hash, bitis) VALUES (?, ?, ?, ?)')->execute([$uye, $tur, karma($k), time() + $sure]);
  return $k;
}
function kod_kullan(string $k, string $tur): ?int {
  $p = db();
  $s = $p->prepare('SELECT id, uye_id FROM kod WHERE kod_hash = ? AND tur = ? AND bitis > ?'); $s->execute([karma($k), $tur, time()]);
  $r = $s->fetch(); if (!$r) return null;
  $p->prepare('DELETE FROM kod WHERE id = ?')->execute([$r['id']]);
  return (int)$r['uye_id'];
}

/* Oturum: tarayıcıda HttpOnly çerez, uygulamada "Authorization: Bearer" */
function oturum_ac(int $uye, bool $hatirla): string {
  $k = rastgele(); $sure = $hatirla ? 90 * 86400 : 86400; $p = db();
  $p->prepare('INSERT INTO oturum (uye_id, kod_hash, bitis, olusma) VALUES (?, ?, ?, ?)')->execute([$uye, karma($k), time() + $sure, time()]);
  $p->prepare('UPDATE uye SET son_giris = ? WHERE id = ?')->execute([time(), $uye]);
  setcookie('vz_oturum', $k, ['expires' => $hatirla ? time() + $sure : 0, 'path' => '/', 'secure' => !empty($_SERVER['HTTPS']), 'httponly' => true, 'samesite' => 'Lax']);
  return $k;
}
function oturum_kodu(): string {
  $h = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
  if (stripos($h, 'Bearer ') === 0) return trim(substr($h, 7));
  return (string)($_COOKIE['vz_oturum'] ?? '');
}
function uye(): ?array {
  $k = oturum_kodu(); if ($k === '') return null;
  $s = db()->prepare('SELECT u.* FROM oturum o JOIN uye u ON u.id = o.uye_id WHERE o.kod_hash = ? AND o.bitis > ? AND u.onay_at IS NOT NULL');
  $s->execute([karma($k), time()]);
  return $s->fetch() ?: null;
}
/* Yönetici: e-postası ayar dosyasındaki listede olan üye (GitHub Secret YONETICI_EPOSTA) */
function yonetici(?array $u): bool { global $A; return $u && in_array(mb_strtolower($u['eposta']), array_map('mb_strtolower', $A['yoneticiler'] ?? []), true); }
function uye_sart(): array { $u = uye(); if (!$u) hata('Giriş yapman gerekiyor.', 401); return $u; }

function site_adresi(): string { global $A; return rtrim($A['site'], '/'); }

// Yönetici girişinin açık tarihleri: gün seçilen aylar günlerle, gün seçilmeyen aylar "YYYY-AA" olarak
function vg_tarihler(array $r): array {
  $ay = (string)$r['aylar'] === '' ? [] : explode('|', (string)$r['aylar']); $gn = (string)($r['gunler'] ?? '') === '' ? [] : explode('|', (string)$r['gunler']);
  $t = array_merge(array_values(array_filter($ay, fn($a) => !array_filter($gn, fn($g) => str_starts_with($g, $a)))), $gn); sort($t);
  return $t;
}

/* "Açılınca haber ver" diyen üyelere e-posta. Aynı üyeye aynı ülke için 3 saatte en fazla bir e-posta gider.
   $olay: ['tur' => 'o'|'w'|'s', 'sehirler' => [...], 'tarihler' => ['2027-01', '2027-01-05', ...], 'kaynak' => metin]. Gönderilen e-posta sayısını döner. */
function uyelere_haber(PDO $p, string $ulke, array $olay): int {
  require_once __DIR__ . '/eposta.php';
  $AYA = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  $s = $p->prepare('SELECT u.id, u.eposta, u.ad FROM ulke k JOIN uye u ON u.id = k.uye_id WHERE k.ulke = ? AND u.onay_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM hgonder h WHERE h.uye_id = u.id AND h.ulke = k.ulke AND h.zaman > ?)');
  $s->execute([$ulke, time() - 3 * 3600]); $L = $s->fetchAll(); if (!$L) return 0;
  $tur = ['o' => 'randevu açıldı', 'w' => 'bekleme listesi açıldı', 's' => 'boş randevu görüldü'][$olay['tur'] ?? 'o'] ?? 'randevu açıldı';
  $sh = implode(', ', array_filter((array)($olay['sehirler'] ?? [])));
  $tr = array_map(function ($t) use ($AYA) { $b = explode('-', (string)$t); return count($b) === 3 ? (int)$b[2] . ' ' . $AYA[(int)$b[1]] : ($AYA[(int)($b[1] ?? 0)] ?? '') . ' ' . $b[0]; }, (array)($olay['tarihler'] ?? []));
  $metin = "$ulke için $tur." . ($sh ? "\nŞehir: $sh" : '') . ($tr ? "\nAçık tarihler: " . implode(', ', $tr) : '')
    . "\nKaynak: " . ($olay['kaynak'] ?? 'Vizeli radarı') . ', ' . date('d.m.Y H:i')
    . "\n\nRandevu kısa sürede dolabilir. Randevuyu yalnızca resmî siteden al; Vizeli randevu satmaz.\nRadar: " . site_adresi() . "/"
    . "\n\nBu e-postayı $ulke için “Açılınca haber ver” dediğin için aldın. Kapatmak için sitede Hesabım > ülke seçimlerinden $ulke işaretini kaldır.";
  $n = 0; $k = $p->prepare('INSERT INTO hgonder (uye_id, ulke, zaman) VALUES (?, ?, ?)');
  foreach ($L as $u) { if (eposta_gonder($u['eposta'], "Vizeli: $ulke $tur", 'Merhaba' . ($u['ad'] ? ' ' . $u['ad'] : '') . ",\n\n" . $metin)) { $k->execute([$u['id'], $ulke, time()]); $n++; } }
  $p->prepare('DELETE FROM hgonder WHERE zaman < ?')->execute([time() - 2 * 86400]);
  return $n;
}

/* Rotanın gidiş tarihi: kayıtlı verideki "tarih" geçerli bir gün ise onu, değilse boş döner */
function gidis_tarihi($veri): string {
  $t = is_array($veri) ? (string)($veri['tarih'] ?? '') : '';
  return preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $t, $m) && checkdate((int)$m[2], (int)$m[3], (int)$m[1]) ? $t : '';
}

/* Expo'nun bildirim servisiyle uygulamaya anlık bildirim. Bildirimin gittiği üye kimliklerini döner ([id => true]).
   Telefon uygulamayı silmişse (DeviceNotRegistered) adres silinir. Servis yanıt vermezse sessizce geçer. */
function push_gonder(PDO $p, array $uyeler, string $baslik, string $metin, array $veri = [], string $kanal = 'randevu'): array {
  $uyeler = array_values(array_unique(array_map('intval', $uyeler))); if (!$uyeler) return [];
  $s = $p->prepare('SELECT uye_id, token FROM cihaz WHERE uye_id IN (' . implode(',', array_fill(0, count($uyeler), '?')) . ')');
  $s->execute($uyeler); $C = $s->fetchAll(); if (!$C) return [];
  $gitti = []; $sil = $p->prepare('DELETE FROM cihaz WHERE token = ?');
  foreach (array_chunk($C, 100) as $parca) {
    $m = array_map(fn($c) => ['to' => $c['token'], 'title' => $baslik, 'body' => $metin, 'data' => $veri, 'sound' => 'default', 'channelId' => $kanal, 'priority' => 'high'], $parca);
    $x = stream_context_create(['http' => ['method' => 'POST', 'header' => "Content-Type: application/json\r\nAccept: application/json\r\n", 'content' => json_encode($m, JSON_UNESCAPED_UNICODE), 'timeout' => 8, 'ignore_errors' => true]]);
    $y = json_decode((string)@file_get_contents('https://exp.host/--/api/v2/push/send', false, $x), true);
    foreach ((array)($y['data'] ?? []) as $i => $r) {
      if (!isset($parca[$i]) || !is_array($r)) continue;
      if (($r['status'] ?? '') === 'ok') $gitti[(int)$parca[$i]['uye_id']] = true;
      elseif (($r['details']['error'] ?? '') === 'DeviceNotRegistered') $sil->execute([$parca[$i]['token']]);
    }
  }
  return $gitti;
}

// Yöneticinin telefonuna (ntfy uygulaması) kısa bildirim. Konu yoksa ya da servis yanıt vermezse sessizce geçer.
function telefon_bildir(string $baslik, string $metin, string $tik = ''): void {
  $k = (string)($GLOBALS['A']['ntfy'] ?? ''); if ($k === '') return;
  $g = ['topic' => $k, 'title' => $baslik, 'message' => $metin, 'priority' => 4, 'tags' => ['eyes']];
  if ($tik !== '') $g['click'] = $tik;
  $c = stream_context_create(['http' => ['method' => 'POST', 'header' => "Content-Type: application/json\r\n", 'content' => json_encode($g, JSON_UNESCAPED_UNICODE), 'timeout' => 4, 'ignore_errors' => true]]);
  @file_get_contents('https://ntfy.sh/', false, $c);
}
