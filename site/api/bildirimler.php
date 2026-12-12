<?php
/* Vizeli: onaylı "Randevu gördüm" kullanıcı bildirimleri (son 60 gün). Kim bildirdiği dönmez. */
declare(strict_types=1);
require __DIR__ . '/inc/ortak.php';
if ($_SERVER['REQUEST_METHOD'] !== 'GET') hata('Yalnızca GET.', 405);
$on = __DIR__ . '/inc/bildirimler.json';
if (is_file($on) && time() - filemtime($on) < 120) $v = json_decode((string)file_get_contents($on), true);
else {
  $s = db()->prepare("SELECT ulke, sehir, gorulme, notu FROM rbildir WHERE durum = 'onay' AND gorulme > ? ORDER BY gorulme DESC LIMIT 300");
  $s->execute([time() - 60 * 86400]);
  $v = ['bildirimler' => array_map(fn($r) => ['ulke' => $r['ulke'], 'sehir' => $r['sehir'], 'zaman' => (int)$r['gorulme'], 'not' => $r['notu']], $s->fetchAll())];
  @file_put_contents($on, json_encode($v, JSON_UNESCAPED_UNICODE));
}
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=60');
echo json_encode($v ?: ['bildirimler' => []], JSON_UNESCAPED_UNICODE);
