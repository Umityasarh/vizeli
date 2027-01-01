<?php
/* Basit SMTP gönderici (SSL, 465). Bilgilendirme e-postaları: reklam ve ortaklık bağlantısı içermez. */
declare(strict_types=1);

/* $ek: ek başlıklar, ör. ['List-Unsubscribe' => '<https://...>'] (tek tıkla abonelikten çıkma) */
function eposta_gonder(string $kime, string $konu, string $metin, array $ek = []): bool {
  global $A;
  $govde = $metin . "\n\n—\nVizeli · vizeli.online\nBu e-posta, Vizeli hesabınla ilgili bir işlem için gönderildi. Reklam içermez.\n";
  if (!empty($A['eposta_test'])) { file_put_contents($A['eposta_test'], json_encode(['kime' => $kime, 'konu' => $konu, 'metin' => $govde, 'ek' => $ek], JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND); return true; }
  $m = $A['smtp'];
  $s = @stream_socket_client('ssl://' . $m['sunucu'] . ':' . $m['port'], $en, $es, 15);
  if (!$s) { error_log('vizeli smtp baglanti: ' . $es); return false; }
  stream_set_timeout($s, 15);
  $oku = function () use ($s): string { $c = ''; while (($l = fgets($s, 515)) !== false) { $c .= $l; if (strlen($l) < 4 || $l[3] === ' ') break; } return $c; };
  $yaz = function (string $k, string $bek) use ($s, $oku): bool { fwrite($s, $k . "\r\n"); $c = $oku(); if (strpos($c, $bek) !== 0) { error_log('vizeli smtp: ' . trim($c)); return false; } return true; };
  $oku();
  $b = '=?UTF-8?B?' . base64_encode($konu) . '?=';
  $ad = '=?UTF-8?B?' . base64_encode('Vizeli') . '?=';
  $ok = $yaz('EHLO vizeli.online', '250')
    && $yaz('AUTH LOGIN', '334') && $yaz(base64_encode($m['kullanici']), '334') && $yaz(base64_encode($m['sifre']), '235')
    && $yaz('MAIL FROM:<' . $m['kimden'] . '>', '250') && $yaz('RCPT TO:<' . $kime . '>', '25') && $yaz('DATA', '354');
  if ($ok) {
    $basl = "From: $ad <{$m['kimden']}>\r\nTo: <$kime>\r\nSubject: $b\r\nDate: " . date('r') . "\r\nMessage-ID: <" . bin2hex(random_bytes(12)) . "@vizeli.online>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n";
    foreach ($ek as $ba => $de) { $ba = preg_replace('/[^A-Za-z-]/', '', (string)$ba); $de = str_replace(["\r", "\n"], '', (string)$de); if ($ba !== '') $basl .= "$ba: $de\r\n"; }
    $ok = $yaz($basl . "\r\n" . chunk_split(base64_encode($govde)) . "\r\n.", '250');
  }
  fwrite($s, "QUIT\r\n"); fclose($s);
  return $ok;
}
