/*
 * Alt menüdeki bir sekmeyi sitenin kendi sayfasıyla gösterir (vizeli.online, telefon görünüşü).
 * Böylece site her güncellendiğinde uygulama da aynı anda güncel olur; ayrıca kod yazmak gerekmez.
 * Sitenin kendi alt menüsü ve sol menüsü gizlenir, onların yerini uygulamanın alt menüsü alır.
 * Sitenin üst başlığı ve bölümlerdeki "geri" çubuğu kalır; sayfa içinde dolaşmak sitedeki gibi çalışır.
 * vizeli.online dışındaki bağlantılar (bilet, otel, resmî siteler) telefonun tarayıcısında açılır.
 */
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';

import { ThemedText } from '@/components/themed-text';
import { Dugme } from '@/components/ui';
import { SITE } from '@/lib/ayar';
import { t } from '@/dil';

/* vize ve vizeli: ana sayfa, ilgili mod seçili. Diğerleri: sitedeki bölüm kimliği. */
export type SekmeAcilis = 'vize' | 'vizeli' | 'ucak' | 'plan' | 'butce';

const CSS = `
.vz-bb, .vz-scrim { display:none !important; }
html body nav.tabs, html body.vz-sf .wrap>nav.tabs.tabs.tabs.tabs, html body.mode-vizeli nav.tabs.tabs.tabs.tabs { display:none !important; }
html body { padding-bottom:24px !important; }
`;

function hazirlik(acilis: SekmeAcilis) {
  const mod = acilis === 'vizeli' ? 'mVizeli' : acilis === 'vize' ? 'mVize' : '';
  return `(function(){
    window.VZ_UYGULAMA = true;
    function ekle(){ if(document.getElementById('vz-uyg')) return; var s=document.createElement('style'); s.id='vz-uyg'; s.textContent=${JSON.stringify(CSS)}; (document.head||document.documentElement).appendChild(s); }
    ekle(); document.addEventListener('DOMContentLoaded', ekle);
    function ust(){ var el=document.elementFromPoint(innerWidth-4,2); while(el){ var c=getComputedStyle(el).backgroundColor; if(c&&c!=='rgba(0, 0, 0, 0)'&&c!=='transparent') return c; el=el.parentElement; } return getComputedStyle(document.body).backgroundColor; }
    function renk(){ try{ var b=ust(); window.ReactNativeWebView.postMessage(JSON.stringify({renk:b, ev:!document.body.classList.contains('vz-sf'), vizeli:document.body.classList.contains('mode-vizeli')})); }catch(e){} }
    window.addEventListener('load', function(){
      ${mod ? `setTimeout(function(){ var m=document.getElementById(${JSON.stringify(mod)}); if(m && m.getAttribute('aria-selected')!=='true') m.click(); window.scrollTo(0,0); }, 60);` : ''}
      setTimeout(renk, 120);
      new MutationObserver(function(){ setTimeout(renk,80); }).observe(document.body,{attributes:true,attributeFilter:['class']}); window.addEventListener('hashchange',function(){ setTimeout(renk,120); });
    });
  })(); true;`;
}

const KOK = new URL(SITE).host;
const ACIK = '#f6f4fb';
/* Ana sayfanın tepesi gökyüzü renginde (Vize'de gündüz mavisi, Vizeli'de gece moru); durum çubuğunun arkası da öyle olsun */
const GOK = '#63b7ff';
const GECE = '#3d1f8f';

/* Renk koyu mu? Durum çubuğu yazısı koyu zeminde beyaz olsun. */
function koyu(renk: string) {
  const r = renk.match(/\d+/g);
  let [k, y, m] = [255, 255, 255];
  if (renk.startsWith('#') && renk.length === 7) [k, y, m] = [1, 3, 5].map((i) => parseInt(renk.slice(i, i + 2), 16));
  else if (r && r.length >= 3) [k, y, m] = r.slice(0, 3).map(Number);
  return 0.299 * k + 0.587 * y + 0.114 * m < 140;
}

export function SiteSekme({ acilis }: { acilis: SekmeAcilis }) {
  const ic = useSafeAreaInsets();
  const odakta = useIsFocused();
  const [hata, setHata] = useState(false);
  const [anahtar, setAnahtar] = useState(0);
  const [ust, setUst] = useState(acilis === 'vize' ? GOK : acilis === 'vizeli' ? GECE : ACIK);

  const adres = acilis === 'vize' || acilis === 'vizeli' ? `${SITE}/` : `${SITE}/#${acilis}`;

  function izin(istek: WebViewNavigation) {
    let host = '';
    try {
      host = new URL(istek.url).host;
    } catch {
      return true;
    }
    if (!istek.url.startsWith('http') || host === KOK) return true;
    openBrowserAsync(istek.url);
    return false;
  }

  function mesaj(e: WebViewMessageEvent) {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { renk?: string; ev?: boolean; vizeli?: boolean };
      if (m.ev) setUst(m.vizeli ? GECE : GOK);
      else if (m.renk && m.renk !== 'rgba(0, 0, 0, 0)') setUst(m.renk);
    } catch {
      /* siteden beklenmeyen ileti: yok say */
    }
  }

  if (hata) {
    return (
      <View style={[styles.orta, { padding: 24, gap: 14, paddingTop: ic.top + 24 }]}>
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
    <View style={{ flex: 1, backgroundColor: ust }}>
      {odakta ? <StatusBar style={koyu(ust) ? 'light' : 'dark'} /> : null}
      <View style={{ height: ic.top, backgroundColor: ust }} />
      <View style={{ flex: 1, paddingBottom: ic.bottom + 50, backgroundColor: ACIK }}>
        <WebView
          key={anahtar}
          source={{ uri: adres }}
          style={{ flex: 1, backgroundColor: ACIK }}
          containerStyle={{ backgroundColor: ACIK }}
          injectedJavaScriptBeforeContentLoaded={hazirlik(acilis)}
          onMessage={mesaj}
          onShouldStartLoadWithRequest={izin}
          setSupportMultipleWindows={false}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          startInLoadingState
          renderLoading={() => (
            <View style={[StyleSheet.absoluteFill, styles.orta, { backgroundColor: ACIK }]}>
              <ActivityIndicator color="#6a35c9" />
            </View>
          )}
          onError={() => setHata(true)}
          allowsBackForwardNavigationGestures
          pullToRefreshEnabled
          sharedCookiesEnabled
          decelerationRate="normal"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  orta: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
