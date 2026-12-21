<?php
/* Vizeli: onaylı "Randevu gördüm" kullanıcı bildirimleri (son 60 gün, kim bildirdiği dönmez)
   ve Vizeli ekibinin (yönetici) resmî sitede kendi gördüğü açılışlar (son 400 gün). */
declare(strict_types=1);
require __DIR__ . '/inc/ortak.php';
if ($_SERVER['REQUEST_METHOD'] !== 'GET') hata('Yalnızca GET.', 405);
$on = __DIR__ . '/inc/bildirimler.json';
if (is_file($on) && time() - filemtime($on) < 120) $v = json_decode((string)file_get_contents($on), true);
else {
  $s = db()->prepare("SELECT ulke, sehir, gorulme, notu, tarihler FROM rbildir WHERE durum = 'onay' AND gorulme > ? ORDER BY gorulme DESC LIMIT 300");
  $s->execute([time() - 60 * 86400]);
  $v = ['bildirimler' => array_map(fn($r) => ['ulke' => $r['ulke'], 'sehir' => $r['sehir'], 'zaman' => (int)$r['gorulme'], 'not' => $r['notu'], 'acik' => tarih_metin($r['tarihler'])], $s->fetchAll())];
  // Yöneticinin (Vizeli ekibi) resmî sitede kendi gördüğü açılışlar: radar takvimine işlenir
  $g = db()->prepare('SELECT ulke, sehirler, aylar, gunler, tur, kat, gorulme, notu FROM vgiris WHERE gorulme > ? ORDER BY gorulme LIMIT 1000');
  $g->execute([time() - 400 * 86400]);
  $v['merkezler'] = [];
  foreach (db()->query('SELECT ulke, sehirler, guncel FROM merkez')->fetchAll() as $r) $v['merkezler'][$r['ulke']] = ['sehirler' => explode('|', $r['sehirler']), 'guncel' => (int)$r['guncel']];
  $v['vizeli'] = array_map(fn($r) => ['ulke' => $r['ulke'], 'sehirler' => explode('|', $r['sehirler']), 'aylar' => vg_tarihler($r), 'tur' => $r['tur'], 'kat' => $r['kat'] ?: 'tur', 'zaman' => (int)$r['gorulme'], 'not' => $r['notu']], $g->fetchAll());
  @file_put_contents($on, json_encode($v, JSON_UNESCAPED_UNICODE));
}
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=60');
echo json_encode($v ?: ['bildirimler' => [], 'vizeli' => []], JSON_UNESCAPED_UNICODE);
