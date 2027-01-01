/*
 * Alt menüdeki bir sekmeyi sitenin kendi sayfasıyla gösterir (vizeli.online, telefon görünüşü).
 * Böylece site her güncellendiğinde uygulama da aynı anda güncel olur; ayrıca kod yazmak gerekmez.
 * Sitenin kendi alt menüsü ve sol menüsü gizlenir, onların yerini uygulamanın alt menüsü alır.
 * Sitenin üst başlığı ve bölümlerdeki "geri" çubuğu kalır; sayfa içinde dolaşmak sitedeki gibi çalışır.
 * Giriş uygulamanınkidir (site-kopru.ts). Site açık ya da koyu temayı telefonun ayarından alır.
 * vizeli.online dışındaki bağlantılar (bilet, otel, resmî siteler) telefonun tarayıcısında açılır.
 */
import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { openBrowserAsync } from 'expo-web-browser';
import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { BaglantiYok } from '@/components/baglanti-yok';
import { useTheme } from '@/hooks/use-theme';
import { SITE } from '@/lib/ayar';
import { useSiteKopru, type SiteMesaji, type SiteRef } from '@/lib/site-kopru';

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
  const tema = useTheme();
  const ic = useSafeAreaInsets();
  const odakta = useIsFocused();
  const ref = useRef<SiteRef>(null);
  const [hata, setHata] = useState<null | 'ag' | 'sunucu'>(null);
  const [anahtar, setAnahtar] = useState(0);
  const [ust, setUst] = useState<string>(acilis === 'vize' ? GOK : acilis === 'vizeli' ? GECE : tema.background);

  const kopru = useSiteKopru(ref, (m: SiteMesaji) => {
    if (m.ev) setUst(m.vizeli ? GECE : GOK);
    else if (m.renk && m.renk !== 'rgba(0, 0, 0, 0)') setUst(m.renk);
  });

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

  if (hata) {
    return (
      <View style={{ flex: 1, paddingBottom: ic.bottom + 50 }}>
        {odakta ? <StatusBar style="auto" /> : null}
        <BaglantiYok
          sunucu={hata === 'sunucu'}
          ustBosluk={ic.top}
          onYeniden={() => {
            setHata(null);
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
      <View style={{ flex: 1, paddingBottom: ic.bottom + 50, backgroundColor: tema.background }}>
        {kopru.hazir ? (
          <WebView
            ref={ref as never}
            key={anahtar}
            source={{ uri: adres }}
            style={{ flex: 1, backgroundColor: tema.background }}
            containerStyle={{ backgroundColor: tema.background }}
            injectedJavaScriptBeforeContentLoaded={kopru.betik + hazirlik(acilis)}
            onMessage={kopru.mesaj}
            onShouldStartLoadWithRequest={izin}
            setSupportMultipleWindows={false}
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustContentInsets={false}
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
        ) : (
          <View style={[styles.orta, { backgroundColor: tema.background }]}>
            <ActivityIndicator color={tema.brand} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  orta: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
