/*
 * Henüz uygulamaya taşınmamış bir site bölümünü (vizeli.online/#bolum) uygulamanın içinde gösterir.
 * Sitenin kendi üst başlığı, sol menüsü, geri çubuğu ve alt menüsü gizlenir; başlığı ve geri tuşunu uygulama çizer.
 * vizeli.online dışındaki bağlantılar (bilet, otel, resmî siteler) telefonun tarayıcısında açılır.
 */
import { openBrowserAsync } from 'expo-web-browser';
import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { BaglantiYok } from '@/components/baglanti-yok';
import { useTheme } from '@/hooks/use-theme';
import { SITE } from '@/lib/ayar';
import { useSiteKopru, type SiteRef } from '@/lib/site-kopru';

/* Kenar boşlukları ve gizlenen parçalar. Site açık ya da koyu temayı telefonun ayarından alır. */
const CSS = `
html body nav.tabs, html body.vz-sf .wrap>nav.tabs.tabs.tabs.tabs, html body.mode-vizeli nav.tabs.tabs.tabs.tabs,
.vz-bb, .vzbar, .vz-scrim, .wrap>.top { display:none !important; }
html body, html body.vz-rail-open { padding-left:14px !important; padding-right:14px !important; padding-bottom:28px !important; }
`;

function hazirlik(hedef?: string) {
  return `(function(){
    function ekle(){ if(document.getElementById('vz-uyg')) return; var s=document.createElement('style'); s.id='vz-uyg'; s.textContent=${JSON.stringify(CSS)}; (document.head||document.documentElement).appendChild(s); }
    ekle(); document.addEventListener('DOMContentLoaded', ekle);
    ${hedef ? `window.addEventListener('load', function(){ setTimeout(function(){ var el=document.getElementById(${JSON.stringify(hedef)}); if(el){ if(el.tagName==='DETAILS') el.open=true; el.scrollIntoView({block:'start'}); } }, 350); });` : ''}
  })(); true;`;
}

const KOK = new URL(SITE).host;

export function SiteBolumu({ bolum, hedef, plan }: { bolum: string; hedef?: string; plan?: string }) {
  const tema = useTheme();
  const ref = useRef<SiteRef>(null);
  const [hata, setHata] = useState<null | 'ag' | 'sunucu'>(null);
  const [anahtar, setAnahtar] = useState(0);
  const kopru = useSiteKopru(ref);

  function izin(istek: WebViewNavigation) {
    let host = '';
    try {
      host = new URL(istek.url).host;
    } catch {
      return true;
    }
    if (!istek.url.startsWith('http') || host === KOK) return true;
    /* Dış bağlantı: uygulamanın içinde değil, tarayıcı penceresinde aç */
    openBrowserAsync(istek.url);
    return false;
  }

  if (hata) {
    return (
      <BaglantiYok
        sunucu={hata === 'sunucu'}
        onYeniden={() => {
          setHata(null);
          setAnahtar((k) => k + 1);
        }}
      />
    );
  }


  return (
    <WebView
      ref={ref as never}
      key={anahtar}
      /* plan: hava uyarısından gelen kayıtlı rota kimliği; site girişten sonra o rotayı açar */
      source={{ uri: plan && /^\d+$/.test(plan) ? `${SITE}/#hesap=plan&id=${plan}` : `${SITE}/#${bolum}` }}
      style={{ flex: 1, backgroundColor: tema.background }}
      containerStyle={{ backgroundColor: tema.background }}
      injectedJavaScriptBeforeContentLoaded={kopru.betik + hazirlik(hedef)}
      onMessage={kopru.mesaj}
      onShouldStartLoadWithRequest={izin}
      setSupportMultipleWindows={false}
      startInLoadingState
      renderLoading={() => (
        <View style={[StyleSheet.absoluteFill, styles.orta, { backgroundColor: tema.background }]}>
          <ActivityIndicator color={tema.brand} />
        </View>
      )}
      onError={() => setHata('ag')}
      onHttpError={(e) => {
        if (e.nativeEvent.statusCode >= 500) setHata('sunucu');
      }}
      allowsBackForwardNavigationGestures
      pullToRefreshEnabled
      sharedCookiesEnabled
      decelerationRate="normal"
    />
  );
}

const styles = StyleSheet.create({
  orta: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
