<?php
/* Vizeli: toplayıcının (GitHub Actions) bulduğu yeni açılışları "Açılınca haber ver" diyen üyelere e-postayla iletir.
   POST /api/haber.php, başlık X-Vizeli-Anahtar (DB şifresinden türetilen tetik anahtarı)
   {"olaylar":[{"ulke":"Hollanda","tur":"o","sehirler":["İstanbul"],"tarihler":["2027-01"]}]} */
declare(strict_types=1);
require __DIR__ . '/inc/ortak.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !hash_equals((string)$A['tetik_anahtar'], (string)($_SERVER['HTTP_X_VIZELI_ANAHTAR'] ?? ''))) hata('Yetkisiz.', 403);
$G = girdi(); $p = db(); $n = 0;
foreach (array_slice((array)($G['olaylar'] ?? []), 0, 30) as $o) {
  if (!is_array($o)) continue;
  $ulke = trim(mb_substr((string)($o['ulke'] ?? ''), 0, 40)); $tur = in_array($o['tur'] ?? '', ['o', 'w'], true) ? $o['tur'] : '';
  if ($ulke === '' || $tur === '') continue;
  $sh = array_slice(array_map(fn($x) => mb_substr(strip_tags((string)$x), 0, 30), (array)($o['sehirler'] ?? [])), 0, 12);
  $tr = array_slice(array_values(array_filter((array)($o['tarihler'] ?? []), fn($x) => is_string($x) && preg_match('/^20\d\d-\d\d(-\d\d)?$/', $x))), 0, 31);
  $n += uyelere_haber($p, $ulke, ['tur' => $tur, 'sehirler' => $sh, 'tarihler' => $tr, 'kaynak' => 'Herkese açık Telegram duyuruları']);
}
cevap(['tamam' => true, 'gonderilen' => $n]);
