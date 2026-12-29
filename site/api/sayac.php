<?php
/* Vizeli: çerezsiz ziyaret sayacı.
   Yalnızca günlük toplam tutulur: gün, sayfa ve gelinen sitenin alan adı (ör. google.com).
   Kendi Instagram bağlantılarımız ?k=ig-dm (ManyChat mesajı), ?k=ig-bio (profil), ?k=ig-hikaye ile gelir;
   bu etiketler gelinen site yerine yazılır, herkes için aynıdır.
   Çerez, IP adresi, tarayıcı bilgisi ya da kişiye bağlanan bir kimlik saklanmaz.
   GET /api/sayac.php?s=/almanya-vizesi/&k=www.google.com  → sayar (204)
   GET /api/sayac.php?t=klook.com&y=rota                   → ortak kartı tıklamasını sayar (204): gün, ortak, bölüm
   GET /api/sayac.php?ozet=1                               → son 30 gün, yalnızca yönetici */
declare(strict_types=1);
require __DIR__ . '/inc/ortak.php';
if ($_SERVER['REQUEST_METHOD'] !== 'GET') hata('Yalnızca GET.', 405);

// Sayılan sayfalar; listede olmayan adres sayılmaz
const SAYFALAR = ['/', '/yunanistan-vizesi/', '/almanya-vizesi/', '/fransa-vizesi/', '/hollanda-vizesi/'];

function sayac_tablo(PDO $p): void {
  $my = $p->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
  $son = $my ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
  $p->exec("CREATE TABLE IF NOT EXISTS sayac (gun CHAR(10) NOT NULL, sayfa VARCHAR(40) NOT NULL, kaynak VARCHAR(60) NOT NULL, adet INT NOT NULL DEFAULT 0, PRIMARY KEY (gun, sayfa, kaynak))$son");
  // Ortak kartı tıklamaları: günlük toplam (gün, ortak alan adı ya da kart adı, sitenin bölümü)
  $p->exec("CREATE TABLE IF NOT EXISTS tik (gun CHAR(10) NOT NULL, kart VARCHAR(40) NOT NULL, yer VARCHAR(20) NOT NULL, adet INT NOT NULL DEFAULT 0, PRIMARY KEY (gun, kart, yer))$son");
}

$p = db();
sayac_tablo($p);

if (isset($_GET['ozet'])) {
  if (!yonetici(uye())) hata('Yetkisiz.', 403);
  $bas = date('Y-m-d', time() - 30 * 86400);
  $s = $p->prepare('SELECT sayfa, SUM(adet) n FROM sayac WHERE gun >= ? GROUP BY sayfa ORDER BY n DESC'); $s->execute([$bas]);
  $sayfa = $s->fetchAll();
  $s = $p->prepare('SELECT kaynak, SUM(adet) n FROM sayac WHERE gun >= ? GROUP BY kaynak ORDER BY n DESC LIMIT 20'); $s->execute([$bas]);
  $kaynak = $s->fetchAll();
  $s = $p->prepare('SELECT gun, SUM(adet) n FROM sayac WHERE gun >= ? GROUP BY gun ORDER BY gun'); $s->execute([$bas]);
  $gunler = $s->fetchAll();
  $s = $p->prepare('SELECT kart, yer, SUM(adet) n FROM tik WHERE gun >= ? GROUP BY kart, yer ORDER BY n DESC LIMIT 100'); $s->execute([$bas]);
  cevap(['baslangic' => $bas, 'sayfalar' => $sayfa, 'kaynaklar' => $kaynak, 'gunler' => $gunler, 'tiklamalar' => $s->fetchAll()]);
}

$bitti = function (): never { http_response_code(204); header('Cache-Control: no-store'); exit; };

// Arama motoru botları ve önizleme istekleri sayılmaz (tarayıcı bilgisi yalnızca bu kontrol için okunur, saklanmaz)
$ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
if ($ua === '' || preg_match('/bot|crawl|spider|slurp|preview|headless|lighthouse/i', $ua)) $bitti();

// Ortak kartı tıklaması: yalnızca küçük harf, rakam, nokta ve tire; kişisel bilgi taşımaz
if (isset($_GET['t'])) {
  $kart = mb_strtolower(trim((string)$_GET['t']));
  $yer = mb_strtolower(trim((string)($_GET['y'] ?? '')));
  if (!preg_match('/^[a-z0-9.-]{2,40}$/', $kart)) $bitti();
  if (!preg_match('/^[a-z0-9-]{1,20}$/', $yer)) $yer = 'diger';
  $gun = date('Y-m-d');
  if ($p->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') {
    $p->prepare('INSERT INTO tik (gun, kart, yer, adet) VALUES (?, ?, ?, 1) ON DUPLICATE KEY UPDATE adet = adet + 1')->execute([$gun, $kart, $yer]);
  } else {
    $p->prepare('INSERT INTO tik (gun, kart, yer, adet) VALUES (?, ?, ?, 1) ON CONFLICT (gun, kart, yer) DO UPDATE SET adet = adet + 1')->execute([$gun, $kart, $yer]);
  }
  $bitti();
}

$sayfa = (string)($_GET['s'] ?? '');
if (!in_array($sayfa, SAYFALAR, true)) $bitti();

// Gelinen site: yalnızca alan adı, "www." atılır; Vizeli'nin kendisi ve boş değer "dogrudan" olur
$k = mb_strtolower(trim((string)($_GET['k'] ?? '')));
$k = preg_replace('/^www\./', '', $k);
if ($k === '' || !preg_match('/^[a-z0-9.-]{3,60}$/', $k) || str_ends_with($k, 'vizeli.online')) $k = 'dogrudan';

$gun = date('Y-m-d');
if ($p->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') {
  $p->prepare('INSERT INTO sayac (gun, sayfa, kaynak, adet) VALUES (?, ?, ?, 1) ON DUPLICATE KEY UPDATE adet = adet + 1')->execute([$gun, $sayfa, $k]);
} else {
  $p->prepare('INSERT INTO sayac (gun, sayfa, kaynak, adet) VALUES (?, ?, ?, 1) ON CONFLICT (gun, sayfa, kaynak) DO UPDATE SET adet = adet + 1')->execute([$gun, $sayfa, $k]);
}
$bitti();
