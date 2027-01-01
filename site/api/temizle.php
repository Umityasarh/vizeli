<?php
/* Günlük temizlik: onaylanmamış kayıtlar (48 saat), süresi dolan kod ve oturumlar.
   GitHub Actions'tan gizli anahtarla çağrılır: POST /api/temizle.php, başlık "X-Vizeli-Anahtar". */
declare(strict_types=1);
require __DIR__ . '/inc/ortak.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !hash_equals((string)$A['tetik_anahtar'], (string)($_SERVER['HTTP_X_VIZELI_ANAHTAR'] ?? ''))) hata('Yetkisiz.', 403);
$p = db(); $t = time();
$s = $p->prepare('SELECT id FROM uye WHERE onay_at IS NULL AND olusma < ?'); $s->execute([$t - 48 * 3600]);
$silinen = 0;
foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $id) { $p->prepare('DELETE FROM huyari WHERE plan_id IN (SELECT id FROM plan WHERE uye_id = ?)')->execute([$id]); foreach (['kod', 'oturum', 'ulke', 'plan', 'cihaz'] as $x) $p->prepare("DELETE FROM $x WHERE uye_id = ?")->execute([$id]); $p->prepare('DELETE FROM uye WHERE id = ?')->execute([$id]); $silinen++; }
$p->prepare('DELETE FROM kod WHERE bitis < ?')->execute([$t]);
$p->prepare('DELETE FROM gkod WHERE bitis < ?')->execute([$t]);
$p->prepare('DELETE FROM oturum WHERE bitis < ?')->execute([$t]);
$p->prepare('DELETE FROM hiz WHERE zaman < ?')->execute([$t - 86400]);
$p->prepare('DELETE FROM huyari WHERE zaman < ?')->execute([$t - 90 * 86400]);
cevap(['tamam' => true, 'silinen_onaysiz' => $silinen]);
