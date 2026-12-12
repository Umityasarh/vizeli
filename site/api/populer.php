<?php
/* Vizeli: üyelerin en çok takip ettiği ülkeler (yalnızca toplam sayılar; kimin seçtiği dönmez).
   Yeterli veri yoksa boş liste döner ve site sabit listeyi kullanır. */
declare(strict_types=1);
require __DIR__ . '/inc/ortak.php';
if ($_SERVER['REQUEST_METHOD'] !== 'GET') hata('Yalnızca GET.', 405);
const ASGARI_UYE = 20;   // bu kadar üye ülke seçmeden liste değişmez
const ASGARI_ULKE = 3;   // bir ülke en az bu kadar üyede olmalı
$onbellek = __DIR__ . '/inc/populer.json';
if (is_file($onbellek) && time() - filemtime($onbellek) < 3600) { $v = json_decode((string)file_get_contents($onbellek), true); }
else {
  $p = db();
  $top = (int)$p->query('SELECT COUNT(DISTINCT u.id) FROM ulke k JOIN uye u ON u.id = k.uye_id WHERE u.onay_at IS NOT NULL')->fetchColumn();
  $l = [];
  if ($top >= ASGARI_UYE) {
    $q = $p->prepare('SELECT k.ulke, COUNT(*) n FROM ulke k JOIN uye u ON u.id = k.uye_id WHERE u.onay_at IS NOT NULL GROUP BY k.ulke HAVING COUNT(*) >= ' . ASGARI_ULKE . ' ORDER BY n DESC, k.ulke LIMIT 13');
    $q->execute();
    $l = array_column($q->fetchAll(), 'ulke');
  }
  $v = ['ulkeler' => $l, 'guncelleme' => date('c')];
  @file_put_contents($onbellek, json_encode($v, JSON_UNESCAPED_UNICODE));
}
http_response_code(200);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=3600');
echo json_encode($v ?: ['ulkeler' => []], JSON_UNESCAPED_UNICODE);
