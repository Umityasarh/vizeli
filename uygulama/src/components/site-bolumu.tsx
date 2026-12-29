/*
 * Henüz uygulamaya taşınmamış bir site bölümünü (vizeli.online/#bolum) uygulamanın içinde gösterir.
 * Sitenin kendi üst başlığı, sol menüsü, geri çubuğu ve alt menüsü gizlenir; başlığı ve geri tuşunu uygulama çizer.
 * vizeli.online dışındaki bağlantılar (bilet, otel, resmî siteler) telefonun tarayıcısında açılır.
 */
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { ThemedText } from '@/components/themed-text';
import { Dugme } from '@/components/ui';
import { SITE } from '@/lib/ayar';
import { t } from '@/dil';

/* Site hep gündüz renginde; kenar boşlukları ve gizlenen parçalar */
const CSS = `
html body nav.tabs, html body.vz-sf .wrap>nav.tabs.tabs.tabs.tabs, html body.mode-vizeli nav.tabs.tabs.tabs.tabs,
.vz-bb, .vzbar, .vz-scrim, .wrap>.top { display:none !important; }
html body, html body.vz-rail-open { padding-left:14px !important; padding-right:14px !important; padding-bottom:28px !important; }
`;

function hazirlik(hedef?: string, plan?: unknown) {
  return `(function(){
    ${plan ? `window.VZ_PLAN_YUKLE=${JSON.stringify(plan)};` : ''}
    function ekle(){ if(document.getElementById('vz-uyg')) return; var s=document.createElement('style'); s.id='vz-uyg'; s.textContent=${JSON.stringify(CSS)}; (document.head||document.documentElement).appendChild(s); }
    ekle(); document.addEventListener('DOMContentLoaded', ekle);
    ${hedef ? `window.addEventListener('load', function(){ setTimeout(function(){ var el=document.getElementById(${JSON.stringify(hedef)}); if(el){ if(el.tagName==='DETAILS') el.open=true; el.scrollIntoView({block:'start'}); } }, 350); });` : ''}
  })(); true;`;
}

const KOK = new URL(SITE).host;

/* plan: Hesabım'da dokunulan kayıtlı plan; site onu Rotamı çıkar (ya da Kişisel plan) ekranına yükler */
export function SiteBolumu({ bolum, hedef, plan }: { bolum: string; hedef?: string; plan?: unknown }) {
  const [hata, setHata] = useState(false);
  const [anahtar, setAnahtar] = useState(0);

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
      <View style={[styles.orta, { padding: 24, gap: 14 }]}>
        <ThemedText style={{ textAlign: 'center' }}>{t('site.hata')}</ThemedText>
        <Dugme
          baslik={t('site.yeniden')}
          onPress={() => {
            setHata(false);
            setAnahtar((k) => k + 1);
          }}
        />
      </View>
    );
  }

  return (
    <WebView
      key={anahtar}
      source={{ uri: `${SITE}/#${bolum}` }}
      style={{ flex: 1, backgroundColor: '#f6f4fb' }}
      containerStyle={{ backgroundColor: '#f6f4fb' }}
      injectedJavaScriptBeforeContentLoaded={hazirlik(hedef, plan)}
      onShouldStartLoadWithRequest={izin}
      setSupportMultipleWindows={false}
      startInLoadingState
      renderLoading={() => (
        <View style={[StyleSheet.absoluteFill, styles.orta, { backgroundColor: '#f6f4fb' }]}>
          <ActivityIndicator color="#6a35c9" />
        </View>
      )}
      onError={() => setHata(true)}
      allowsBackForwardNavigationGestures
      pullToRefreshEnabled
      decelerationRate="normal"
    />
  );
}

const styles = StyleSheet.create({
  orta: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
