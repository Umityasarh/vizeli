<?php
/* Vizeli üyelik API'si. Site ve ileride mobil uygulamalar aynı uç noktayı kullanır.
   POST /api/hesap.php  {"is":"kayit"|"giris"|"cikis"|"ben"|"sifre_unuttum"|"sifre_yenile"|"tercih"|"plan_kaydet"|"plan_sil"|"sifre_degistir"|"sil"|"cihaz_kaydet"|"cihaz_sil", ...}
   GET  /api/hesap.php?is=onay&k=...   (e-postadaki onay bağlantısı)
   GET  /api/hesap.php?is=indir         (verilerimi indir) */
declare(strict_types=1);
require __DIR__ . '/inc/ortak.php';
require __DIR__ . '/inc/eposta.php';
koken_kontrol();
$G = girdi();
$is = (string)($G['is'] ?? '');
if ($_SERVER['REQUEST_METHOD'] !== 'POST' && !in_array($is, ['onay', 'indir'], true)) hata('Geçersiz istek.', 405);
$p = db();

switch ($is) {

case 'kayit': {
  hiz_sinir('kayit', 5, 3600);
  $e = eposta_temiz((string)($G['eposta'] ?? ''));
  $sf = (string)($G['sifre'] ?? '');
  $ad = trim(mb_substr(strip_tags((string)($G['ad'] ?? '')), 0, 60));
  if (mb_strlen($sf) < 8 || strlen($sf) > 200) hata('Şifre en az 8 karakter olmalı.');
  if (empty($G['aydinlatma'])) hata('Devam etmek için aydınlatma metnini okuduğunu işaretle.');
  $bulten = !empty($G['bulten']) ? 1 : 0;
  $s = $p->prepare('SELECT id, onay_at FROM uye WHERE eposta = ?'); $s->execute([$e]); $v = $s->fetch();
  if ($v && $v['onay_at']) {
    /* Hesabın var olup olmadığını açık etmemek için aynı cevabı veririz; sahibine bilgi gider. */
    eposta_gonder($e, 'Vizeli: bu adresle zaten bir hesabın var', "Merhaba,\n\nBu e-posta adresiyle yeniden üye olunmak istendi. Hesabın zaten var; giriş yapabilirsin. Şifreni hatırlamıyorsan giriş ekranında \"Şifremi unuttum\"u kullan.\n\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.");
    cevap(['tamam' => true]);
  }
  $h = password_hash($sf, PASSWORD_DEFAULT);
  if ($v) { $p->prepare('UPDATE uye SET sifre_hash = ?, ad = ?, bulten = ?, bulten_at = ?, metin_surum = ?, olusma = ? WHERE id = ?')->execute([$h, $ad ?: null, $bulten, $bulten ? time() : null, METIN_SURUM, time(), $v['id']]); $id = (int)$v['id']; }
  else { $p->prepare('INSERT INTO uye (eposta, ad, sifre_hash, olusma, bulten, bulten_at, metin_surum) VALUES (?, ?, ?, ?, ?, ?, ?)')->execute([$e, $ad ?: null, $h, time(), $bulten, $bulten ? time() : null, METIN_SURUM]); $id = (int)$p->lastInsertId(); }
  $k = kod_uret($id, 'onay', 48 * 3600);
  /* Kaydı yapan tarayıcıyı işaretle: onay bağlantısı başka bir tarayıcıda açılırsa şifre, e-postanın sahibine yeniden belirletilir. */
  $tk = kod_uret($id, 'tarayici', 48 * 3600);
  setcookie('vz_kayit', $tk, ['expires' => time() + 48 * 3600, 'path' => '/api/', 'secure' => !empty($_SERVER['HTTPS']), 'httponly' => true, 'samesite' => 'Lax']);
  eposta_gonder($e, 'Vizeli üyeliğini onayla', "Merhaba" . ($ad ? " $ad" : '') . ",\n\nVizeli üyeliğini etkinleştirmek için bu bağlantıya tıkla (48 saat geçerli):\n" . site_adresi() . "/api/hesap.php?is=onay&k=$k\n\nÜye olmak istemediysen bu e-postayı yok say; kayıt 48 saat sonra kendiliğinden silinir.");
  cevap(['tamam' => true]);
}

case 'onay': {
  $id = kod_kullan((string)($G['k'] ?? ''), 'onay');
  if (!$id) { header('Location: ' . site_adresi() . '/#hesap=gecersiz', true, 302); exit; }
  $ayni = ($tk = (string)($_COOKIE['vz_kayit'] ?? '')) !== '' && kod_kullan($tk, 'tarayici') === $id;
  setcookie('vz_kayit', '', ['expires' => 1, 'path' => '/api/', 'secure' => !empty($_SERVER['HTTPS']), 'httponly' => true, 'samesite' => 'Lax']);
  $p->prepare('UPDATE uye SET onay_at = ? WHERE id = ? AND onay_at IS NULL')->execute([time(), $id]);
  if ($ayni) { oturum_ac($id, true); header('Location: ' . site_adresi() . '/#hesap=onaylandi', true, 302); exit; }
  /* Bağlantı, kaydı yapan tarayıcıdan farklı bir yerde açıldı: kayıtta girilen şifreye güvenmeyiz.
     E-postanın sahibi yeni şifresini kendisi belirler; o zamana kadar hesaba şifreyle girilemez. */
  $p->prepare('DELETE FROM kod WHERE uye_id = ? AND tur = ?')->execute([$id, 'tarayici']);
  $p->prepare('UPDATE uye SET sifre_hash = NULL WHERE id = ?')->execute([$id]);
  $p->prepare('DELETE FROM oturum WHERE uye_id = ?')->execute([$id]);
  $sk = kod_uret($id, 'sifre', 3600);
  header('Location: ' . site_adresi() . '/#hesap=sifre&ilk=1&k=' . $sk, true, 302); exit;
}

case 'giris': {
  hiz_sinir('giris', 10, 900);
  $e = eposta_temiz((string)($G['eposta'] ?? ''));
  $s = $p->prepare('SELECT id, sifre_hash, onay_at FROM uye WHERE eposta = ?'); $s->execute([$e]); $v = $s->fetch();
  if (!$v || !$v['sifre_hash'] || !password_verify((string)($G['sifre'] ?? ''), $v['sifre_hash'])) hata('E-posta ya da şifre hatalı.', 401);
  if (!$v['onay_at']) hata('Önce e-postandaki onay bağlantısına tıkla.', 403);
  if (password_needs_rehash($v['sifre_hash'], PASSWORD_DEFAULT)) $p->prepare('UPDATE uye SET sifre_hash = ? WHERE id = ?')->execute([password_hash((string)$G['sifre'], PASSWORD_DEFAULT), $v['id']]);
  $k = oturum_ac((int)$v['id'], !empty($G['hatirla']));
  cevap(['tamam' => true] + (!empty($G['uygulama']) ? ['oturum' => $k] : []));
}

case 'cikis': {
  $k = oturum_kodu(); if ($k !== '') $p->prepare('DELETE FROM oturum WHERE kod_hash = ?')->execute([karma($k)]);
  setcookie('vz_oturum', '', ['expires' => 1, 'path' => '/', 'secure' => !empty($_SERVER['HTTPS']), 'httponly' => true, 'samesite' => 'Lax']);
  cevap(['tamam' => true]);
}

case 'ben': {
  $u = uye(); if (!$u) cevap(['uye' => null]);
  $s = $p->prepare('SELECT ulke FROM ulke WHERE uye_id = ? ORDER BY ulke'); $s->execute([$u['id']]);
  $pl = $p->prepare('SELECT id, tur, baslik, veri, olusma FROM plan WHERE uye_id = ? ORDER BY olusma DESC'); $pl->execute([$u['id']]);
  cevap(['uye' => ['eposta' => $u['eposta'], 'ad' => $u['ad'], 'bulten' => (bool)$u['bulten'], 'yonetici' => yonetici($u), 'ulkeler' => array_column($s->fetchAll(), 'ulke'),
    'planlar' => array_map(fn($r) => ['id' => (int)$r['id'], 'tur' => $r['tur'], 'baslik' => $r['baslik'], 'veri' => json_decode($r['veri'], true), 'tarih' => (int)$r['olusma']], $pl->fetchAll())]]);
}

case 'sifre_unuttum': {
  hiz_sinir('unuttum', 5, 3600);
  $e = eposta_temiz((string)($G['eposta'] ?? ''));
  $s = $p->prepare('SELECT id FROM uye WHERE eposta = ? AND onay_at IS NOT NULL'); $s->execute([$e]); $id = $s->fetchColumn();
  if ($id) { $k = kod_uret((int)$id, 'sifre', 3600); eposta_gonder($e, 'Vizeli şifre yenileme', "Merhaba,\n\nŞifreni yenilemek için bu bağlantıya tıkla (1 saat geçerli):\n" . site_adresi() . "/#hesap=sifre&k=$k\n\nBu isteği sen yapmadıysan bu e-postayı yok say; şifren değişmez."); }
  cevap(['tamam' => true]);
}

case 'sifre_yenile': {
  hiz_sinir('yenile', 10, 3600);
  $sf = (string)($G['sifre'] ?? ''); if (mb_strlen($sf) < 8 || strlen($sf) > 200) hata('Şifre en az 8 karakter olmalı.');
  $id = kod_kullan((string)($G['k'] ?? ''), 'sifre'); if (!$id) hata('Bağlantının süresi dolmuş. Yeniden "Şifremi unuttum" de.');
  $p->prepare('UPDATE uye SET sifre_hash = ? WHERE id = ?')->execute([password_hash($sf, PASSWORD_DEFAULT), $id]);
  $p->prepare('DELETE FROM oturum WHERE uye_id = ?')->execute([$id]);
  oturum_ac($id, false);
  cevap(['tamam' => true]);
}

case 'sifre_degistir': {
  $u = uye_sart();
  if (!$u['sifre_hash'] || !password_verify((string)($G['eski'] ?? ''), $u['sifre_hash'])) hata('Mevcut şifre hatalı.', 401);
  $sf = (string)($G['sifre'] ?? ''); if (mb_strlen($sf) < 8 || strlen($sf) > 200) hata('Yeni şifre en az 8 karakter olmalı.');
  $p->prepare('UPDATE uye SET sifre_hash = ? WHERE id = ?')->execute([password_hash($sf, PASSWORD_DEFAULT), $u['id']]);
  $p->prepare('DELETE FROM oturum WHERE uye_id = ? AND kod_hash <> ?')->execute([$u['id'], karma(oturum_kodu())]);
  cevap(['tamam' => true]);
}

case 'tercih': {
  $u = uye_sart();
  if (isset($G['ad'])) $p->prepare('UPDATE uye SET ad = ? WHERE id = ?')->execute([trim(mb_substr(strip_tags((string)$G['ad']), 0, 60)) ?: null, $u['id']]);
  if (isset($G['bulten'])) { $b = !empty($G['bulten']) ? 1 : 0; $p->prepare('UPDATE uye SET bulten = ?, bulten_at = ? WHERE id = ?')->execute([$b, $b ? time() : null, $u['id']]); }
  if (isset($G['ulkeler']) && is_array($G['ulkeler'])) {
    $l = array_values(array_unique(array_filter(array_map(fn($x) => trim(mb_substr((string)$x, 0, 40)), $G['ulkeler']))));
    if (count($l) > ULKE_SINIR) hata('En fazla ' . ULKE_SINIR . ' ülke seçebilirsin.');
    $p->prepare('DELETE FROM ulke WHERE uye_id = ?')->execute([$u['id']]);
    $i = $p->prepare('INSERT INTO ulke (uye_id, ulke) VALUES (?, ?)'); foreach ($l as $x) $i->execute([$u['id'], $x]);
  }
  cevap(['tamam' => true]);
}

case 'plan_kaydet': {
  $u = uye_sart();
  $tur = in_array($G['tur'] ?? '', ['plan', 'rota'], true) ? $G['tur'] : hata('Geçersiz plan türü.');
  $baslik = trim(mb_substr(strip_tags((string)($G['baslik'] ?? '')), 0, 120)) ?: 'Planım';
  $veri = json_encode($G['veri'] ?? null, JSON_UNESCAPED_UNICODE);
  if ($veri === false || strlen($veri) > 20000) hata('Plan çok büyük.');
  $s = $p->prepare('SELECT COUNT(*) FROM plan WHERE uye_id = ?'); $s->execute([$u['id']]); if ((int)$s->fetchColumn() >= 30) hata('En fazla 30 plan kaydedebilirsin.');
  $p->prepare('INSERT INTO plan (uye_id, tur, baslik, veri, olusma) VALUES (?, ?, ?, ?, ?)')->execute([$u['id'], $tur, $baslik, $veri, time()]);
  cevap(['tamam' => true, 'id' => (int)$p->lastInsertId()]);
}

case 'plan_sil': {
  $u = uye_sart();
  $p->prepare('DELETE FROM plan WHERE id = ? AND uye_id = ?')->execute([(int)($G['id'] ?? 0), $u['id']]);
  cevap(['tamam' => true]);
}

case 'indir': {
  $u = uye_sart(); $o = ['uye' => array_diff_key($u, ['sifre_hash' => 1, 'id' => 1])];
  foreach (['ulke' => 'ulke', 'cihaz' => 'platform, olusma', 'plan' => 'id, tur, baslik, veri, olusma', 'rbildir' => 'ulke, sehir, gorulme, notu, tarihler, durum, olusma'] as $t => $c) { $s = $p->prepare("SELECT $c FROM $t WHERE uye_id = ?"); $s->execute([$u['id']]); $o[$t] = $s->fetchAll(); }
  header('Content-Disposition: attachment; filename="vizeli-verilerim.json"');
  cevap($o);
}

case 'sil': {
  $u = uye_sart();
  if (mb_strtolower(trim((string)($G['onay'] ?? ''))) !== mb_strtolower($u['eposta'])) hata('Silmek için e-posta adresini aynen yaz.');
  foreach (['oturum', 'kod', 'ulke', 'plan', 'cihaz'] as $t) $p->prepare("DELETE FROM $t WHERE uye_id = ?")->execute([$u['id']]);
  $p->prepare("DELETE FROM rbildir WHERE uye_id = ? AND durum <> 'onay'")->execute([$u['id']]);
  $p->prepare('UPDATE rbildir SET uye_id = NULL WHERE uye_id = ?')->execute([$u['id']]);
  $p->prepare('DELETE FROM uye WHERE id = ?')->execute([$u['id']]);
  setcookie('vz_oturum', '', ['expires' => 1, 'path' => '/', 'secure' => !empty($_SERVER['HTTPS']), 'httponly' => true, 'samesite' => 'Lax']);
  cevap(['tamam' => true]);
}

/* "Randevu gördüm" bildirimi: üye gönderir, yönetici onaylayınca radarda "kullanıcı bildirimi" olarak görünür */
case 'randevu_bildir': {
  // Üyelik gerekmez: misafir bildirimleri daha sıkı sınırlanır ve her zaman yönetici onayına düşer
  $u = uye();
  if (!empty($G['web'])) cevap(['tamam' => true, 'onay' => false]); // bot tuzağı
  if ($u) hiz_sinir('rbildir', 10, 86400); else hiz_sinir('rbildir_m', 4, 86400);
  $temiz = fn($x, $n) => trim(mb_substr(strip_tags((string)$x), 0, $n));
  $ulke = $temiz($G['ulke'] ?? '', 40); $sehir = $temiz($G['sehir'] ?? '', 40); $not = $temiz($G['notu'] ?? '', 200);
  $tarih = tarih_temizle($G['tarihler'] ?? []); $acik = tarih_metin($tarih);
  $t = (int)($G['gorulme'] ?? 0);
  if ($ulke === '' || $sehir === '') hata('Ülke ve şehri seç.');
  if ($t < time() - 3 * 86400 || $t > time() + 600) hata('Görme zamanı son 3 gün içinde olmalı.');
  $oto = $u ? yonetici($u) : false; $kim = $u ? 'üye' : 'misafir';
  // Aynı gönderen: üyede hesap, misafirde IP'nin tuzlu özeti (geri çevrilemez)
  $gon = hash('sha256', $GLOBALS['A']['tuz'] . '|gonderen|' . ($u ? 'u' . $u['id'] : ($_SERVER['REMOTE_ADDR'] ?? '')));
  $q = $p->prepare('SELECT COUNT(*) AS n, SUM(CASE WHEN ulke = ? AND sehir = ? AND olusma > ? THEN 1 ELSE 0 END) AS ayni FROM rbildir WHERE gonderen = ? AND olusma > ?');
  $q->execute([$ulke, $sehir, time() - 86400, $gon, time() - 7 * 86400]); $r = $q->fetch();
  $uyari = ''; if ((int)$r['ayni'] > 0) $uyari = '⚠️ Aynı kişi son 24 saatte ' . $ulke . ' · ' . $sehir . ' için ' . (int)$r['ayni'] . ' bildirim daha gönderdi.'; elseif ((int)$r['n'] >= 2) $uyari = '⚠️ Aynı kişiden son 7 günde ' . (int)$r['n'] . ' bildirim daha var.';
  $p->prepare('INSERT INTO rbildir (uye_id, ulke, sehir, gorulme, notu, durum, olusma, gonderen, tarihler) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')->execute([$u ? $u['id'] : null, $ulke, $sehir, $t, $not ?: null, $oto ? 'onay' : 'bekliyor', time(), $gon, $tarih ?: null]);
  if (!$oto) foreach ($GLOBALS['A']['yoneticiler'] ?? [] as $y) eposta_gonder($y, "Vizeli: yeni randevu bildirimi ($ulke, $sehir)", "Onay bekleyen yeni bir randevu bildirimi var ($kim)." . ($uyari ? "\n$uyari" : '') . "

$ulke · $sehir · " . date('d.m.Y H:i', $t) . ($acik ? "
Açık tarihler: $acik" : '') . ($not ? "
Not: $not" : '') . "

Onaylamak için sitede Hesabım > Bekleyen bildirimler.
" . site_adresi());
  if (!$oto) telefon_bildir(($uyari ? '⚠️ ' : '') . "Yeni randevu bildirimi ($kim): $ulke", "$sehir · " . date('d.m.Y H:i', $t) . ($acik ? "\nAçık tarihler: $acik" : '') . ($not ? "\nNot: $not" : '') . ($uyari ? "\n$uyari" : '') . "\nOnay bekliyor: Hesabım > Bekleyen bildirimler", site_adresi());
  cevap(['tamam' => true, 'onay' => $oto]);
}

case 'yonetim_liste': {
  $u = uye_sart(); if (!yonetici($u)) hata('Yetkin yok.', 403);
  $s = $p->query("SELECT id, ulke, sehir, gorulme, notu, durum, olusma, gonderen, tarihler FROM rbildir ORDER BY (durum = 'bekliyor') DESC, olusma DESC LIMIT 60");
  $L = $s->fetchAll(); $say = [];
  foreach ($L as $r) if ($r['gonderen']) $say[$r['gonderen']][] = $r;
  cevap(['liste' => array_map(function ($r) use ($say) {
    $ayni = 0; $top = 0;
    foreach ($say[$r['gonderen']] ?? [] as $o) { if ($o['id'] == $r['id'] || abs($o['olusma'] - $r['olusma']) > 7 * 86400) continue; $top++; if ($o['ulke'] === $r['ulke'] && $o['sehir'] === $r['sehir'] && abs($o['olusma'] - $r['olusma']) <= 86400) $ayni++; }
    return ['id' => (int)$r['id'], 'ulke' => $r['ulke'], 'sehir' => $r['sehir'], 'gorulme' => (int)$r['gorulme'], 'notu' => $r['notu'], 'acik' => tarih_metin($r['tarihler']), 'durum' => $r['durum'], 'ayni' => $ayni, 'top' => $top];
  }, $L)]);
}

case 'yonetim_karar': {
  $u = uye_sart(); if (!yonetici($u)) hata('Yetkin yok.', 403);
  $k = in_array($G['karar'] ?? '', ['onay', 'red'], true) ? $G['karar'] : hata('Geçersiz karar.');
  $s = $p->prepare('SELECT ulke, sehir, gorulme, durum FROM rbildir WHERE id = ?'); $s->execute([(int)($G['id'] ?? 0)]); $r = $s->fetch();
  $p->prepare('UPDATE rbildir SET durum = ? WHERE id = ?')->execute([$k, (int)($G['id'] ?? 0)]);
  @unlink(__DIR__ . '/inc/bildirimler.json');
  // Onaylanan ve son 24 saatte görülen kullanıcı bildirimi, o ülkeyi takip eden üyelere de gider
  $n = ($r && $k === 'onay' && $r['durum'] !== 'onay' && (int)$r['gorulme'] > time() - 86400) ? uyelere_haber($p, $r['ulke'], ['tur' => 's', 'sehirler' => [$r['sehir']], 'kaynak' => 'Vizeli üyesinin bildirimi (kullanıcı bildirimi), Vizeli ekibi onayladı']) : 0;
  cevap(['tamam' => true, 'gonderilen' => $n]);
}

/* Yönetici girişi: resmî randevu sitesinde kendi gördüğü açılışı radara doğrudan işler.
   Birden çok şehir ve açık ay seçilebilir. Radarda takvimi ve ay grafiğini renklendirir; "kullanıcı bildirimi" kutusunda görünmez. */
case 'vizeli_ekle': {
  $u = uye_sart(); if (!yonetici($u)) hata('Yetkin yok.', 403);
  $temiz = fn($x, $n) => trim(mb_substr(strip_tags((string)$x), 0, $n));
  $ulke = $temiz($G['ulke'] ?? '', 40); if ($ulke === '') hata('Ülkeyi seç.');
  $sh = array_values(array_unique(array_filter(array_map(fn($x) => $temiz($x, 30), (array)($G['sehirler'] ?? [])), fn($x) => $x !== '' && !str_contains($x, '|'))));
  if (!$sh) hata('En az bir şehir seç.'); if (count($sh) > 12) hata('En fazla 12 şehir.');
  $ay = array_values(array_unique(array_filter((array)($G['aylar'] ?? []), fn($x) => is_string($x) && preg_match('/^20\d\d-(0[1-9]|1[0-2])$/', $x)))); sort($ay);
  if (count($ay) > 12) hata('En fazla 12 ay.');
  $gn = array_values(array_unique(array_filter((array)($G['gunler'] ?? []), fn($x) => is_string($x) && preg_match('/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/', $x) && checkdate((int)substr($x, 5, 2), (int)substr($x, 8, 2), (int)substr($x, 0, 4))))); sort($gn);
  if (count($gn) > 93) hata('En fazla 93 gün.');
  if ($tur === 't' && !$gn) hata('Tahmini açılış için en az bir gün seç.');
  // t: tahmini açılış (Vizeli tahmini). Takvimde tahmin olarak görünür, açılış sayılmaz, e-posta gitmez.
  $tur = in_array($G['tur'] ?? '', ['o', 'w', 's', 't'], true) ? $G['tur'] : 'o';
  $t = (int)($G['gorulme'] ?? 0); if ($t < time() - 30 * 86400 || $t > time() + 600) hata('Görme zamanı son 30 gün içinde olmalı.');
  $not = $temiz($G['notu'] ?? '', 200);
  $p->prepare('INSERT INTO vgiris (ulke, sehirler, aylar, gunler, tur, gorulme, notu, olusma) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')->execute([$ulke, implode('|', $sh), implode('|', $ay), $gn ? implode('|', $gn) : null, $tur, $t, $not ?: null, time()]);
  @unlink(__DIR__ . '/inc/bildirimler.json');
  // Gün seçilen aylar tek tek günlerle, gün seçilmeyenler ay olarak yazılır
  $tar = vg_tarihler(['aylar' => implode('|', $ay), 'gunler' => implode('|', $gn)]);
  $n = ($tur !== 't' && $t > time() - 86400) ? uyelere_haber($p, $ulke, ['tur' => $tur, 'sehirler' => $sh, 'tarihler' => $tar, 'kaynak' => 'Vizeli ekibi resmî randevu sitesinde gördü']) : 0;
  cevap(['tamam' => true, 'gonderilen' => $n]);
}

/* Ülkenin merkez şehirleri: yönetici resmî randevu sitesinde gördüğü listeyi girer; işaret formunda yalnızca bunlar çıkar */
case 'merkez_kaydet': {
  $u = uye_sart(); if (!yonetici($u)) hata('Yetkin yok.', 403);
  $ulke = trim(mb_substr(strip_tags((string)($G['ulke'] ?? '')), 0, 40)); if ($ulke === '') hata('Ülkeyi seç.');
  $sh = array_values(array_unique(array_filter(array_map(fn($x) => trim(mb_substr(strip_tags((string)$x), 0, 30)), (array)($G['sehirler'] ?? [])), fn($x) => $x !== '' && !str_contains($x, '|'))));
  if (count($sh) > 20) hata('En fazla 20 şehir.');
  if (!$sh) $p->prepare('DELETE FROM merkez WHERE ulke = ?')->execute([$ulke]);
  else { $p->prepare('DELETE FROM merkez WHERE ulke = ?')->execute([$ulke]); $p->prepare('INSERT INTO merkez (ulke, sehirler, guncel) VALUES (?, ?, ?)')->execute([$ulke, implode('|', $sh), time()]); }
  @unlink(__DIR__ . '/inc/bildirimler.json');
  cevap(['tamam' => true]);
}

case 'vizeli_liste': {
  $u = uye_sart(); if (!yonetici($u)) hata('Yetkin yok.', 403);
  $s = $p->query('SELECT id, ulke, sehirler, aylar, gunler, tur, gorulme, notu FROM vgiris ORDER BY gorulme DESC LIMIT 40');
  cevap(['liste' => array_map(fn($r) => ['id' => (int)$r['id'], 'ulke' => $r['ulke'], 'sehirler' => explode('|', $r['sehirler']), 'aylar' => vg_tarihler($r), 'tur' => $r['tur'], 'zaman' => (int)$r['gorulme'], 'not' => $r['notu']], $s->fetchAll())]);
}

case 'vizeli_sil': {
  $u = uye_sart(); if (!yonetici($u)) hata('Yetkin yok.', 403);
  $p->prepare('DELETE FROM vgiris WHERE id = ?')->execute([(int)($G['id'] ?? 0)]);
  @unlink(__DIR__ . '/inc/bildirimler.json');
  cevap(['tamam' => true]);
}

/* Mobil uygulama: bu telefonun bildirim adresini üyeye bağlar ya da kaldırır */
case 'cihaz_kaydet': {
  $u = uye_sart(); hiz_sinir('cihaz', 20, 3600);
  $tk = trim((string)($G['token'] ?? ''));
  if (!preg_match('/^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,180}\]$/', $tk)) hata('Geçersiz bildirim adresi.');
  $pf = in_array($G['platform'] ?? '', ['android', 'ios'], true) ? $G['platform'] : 'android';
  $p->prepare('DELETE FROM cihaz WHERE token = ?')->execute([$tk]);
  $p->prepare('INSERT INTO cihaz (uye_id, token, platform, olusma) VALUES (?, ?, ?, ?)')->execute([$u['id'], $tk, $pf, time()]);
  // Bir üyede en fazla 5 telefon: eskiler silinir
  $s = $p->prepare('SELECT id FROM cihaz WHERE uye_id = ? ORDER BY olusma DESC, id DESC'); $s->execute([$u['id']]);
  foreach (array_slice(array_column($s->fetchAll(), 'id'), 5) as $eski) $p->prepare('DELETE FROM cihaz WHERE id = ?')->execute([$eski]);
  cevap(['tamam' => true]);
}

case 'cihaz_sil': {
  $u = uye_sart();
  $p->prepare('DELETE FROM cihaz WHERE uye_id = ? AND token = ?')->execute([$u['id'], trim((string)($G['token'] ?? ''))]);
  cevap(['tamam' => true]);
}

default: hata('Bilinmeyen işlem.', 404);
}
