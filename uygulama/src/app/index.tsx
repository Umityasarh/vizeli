/*
 * Uygulamanın ana ekranı: vizeli.online'ın telefondaki hali, birebir.
 * Sitenin kendi alt menüsü (Vize, Vizeli, Bilet, Radar, Bütçe, Tümü) ve Tümü'deki yan menüsü aynen çalışır;
 * site her güncellendiğinde uygulama da güncel olur. Ümit 1 Ocak 2027'de bunu istedi
 * (iPhone'un kendi alt menüsü en fazla 5 sekme gösterip altıncısını "More"a saklıyordu).
 *
 * Uygulamaya özel olanlar (site-kopru.ts):
 *  - Giriş uygulamanın: sitenin Giriş / Hesabım düğmeleri uygulamanın ekranını açar, oturum siteye de geçer.
 *  - Tümü menüsüne "Takibim" ve "Vizelerim" eklenir; ikisi uygulamanın kendi ekranlarıdır.
 *  - Radar'da "Haber ver" telefonun bildirim iznini ister.
 *  - İnternet yoksa sade bir "bağlantı yok" ekranı çıkar.
 * vizeli.online dışındaki bağlantılar (bilet, otel, resmî siteler) telefonun tarayıcısında açılır.
 */
import { StatusBar } from 'expo-status-bar';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, StyleSheet, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { BaglantiYok } from '@/components/baglanti-yok';
import { SITE } from '@/lib/ayar';
import { useSiteKopru, type SiteRef } from '@/lib/site-kopru';
import { t } from '@/dil';

const KOK = new URL(SITE).host;
/* Site açık renkte açılır; yüklenirken de aynı zemin görünsün */
const ZEMIN = '#f7f5fb';

/* Tümü menüsüne (nav.tabs) uygulamanın kendi ekranlarını ekler: Hesabım'ın hemen önüne */
function menuBetigi(takip: string, vizelerim: string) {
  return `(function(){
    var yolla=function(o){ try{ window.ReactNativeWebView.postMessage(JSON.stringify(o)); }catch(e){} };
    function ekle(){
      var nav=document.querySelector('nav.tabs'); if(!nav||nav.querySelector('.vz-uyg-tab')) return;
      var acc=nav.querySelector('.vz-acc');
      [['takip','🔔',${JSON.stringify(takip)},'#6a35c9'],['vizelerim','🎫',${JSON.stringify(vizelerim)},'#f59e0b']].forEach(function(x){
        var b=document.createElement('button'); b.type='button'; b.className='tab vz-uyg-tab';
        b.innerHTML='<span class="ic" aria-hidden="true">'+x[1]+'</span><span class="lb">'+x[2]+'</span>';
        b.style.setProperty('--c',x[3]);
        b.addEventListener('click',function(ev){ ev.preventDefault(); ev.stopPropagation(); if(window.VZrail) VZrail.set(false); yolla({git:x[0]}); });
        if(acc) nav.insertBefore(b,acc); else nav.appendChild(b);
      });
    }
    window.addEventListener('load',function(){ setTimeout(ekle,80); });
  })();`;
}

export default function AnaEkran() {
  const ref = useRef<SiteRef>(null);
  const geriVar = useRef(false);
  const [hata, setHata] = useState<null | 'ag' | 'sunucu'>(null);
  const [anahtar, setAnahtar] = useState(0);
  const kopru = useSiteKopru(ref);

  /* Android geri tuşu: önce sitede geri git */
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const a = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!geriVar.current) return false;
      (ref.current as unknown as { goBack?: () => void } | null)?.goBack?.();
      return true;
    });
    return () => a.remove();
  }, []);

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
      <>
        <StatusBar style="auto" />
        <BaglantiYok
          sunucu={hata === 'sunucu'}
          onYeniden={() => {
            setHata(null);
            setAnahtar((k) => k + 1);
          }}
        />
      </>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: ZEMIN }}>
      <StatusBar style="dark" />
      {kopru.hazir ? (
        <WebView
          ref={ref as never}
          key={anahtar}
          source={{ uri: `${SITE}/` }}
          style={{ flex: 1, backgroundColor: ZEMIN }}
          containerStyle={{ backgroundColor: ZEMIN }}
          injectedJavaScriptBeforeContentLoaded={kopru.betik + menuBetigi(t('sekme.takip'), t('sekme.vizelerim')) + 'true;'}
          onMessage={kopru.mesaj}
          onNavigationStateChange={(d) => {
            geriVar.current = d.canGoBack;
          }}
          onShouldStartLoadWithRequest={izin}
          setSupportMultipleWindows={false}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          startInLoadingState
          renderLoading={() => (
            <View style={[StyleSheet.absoluteFill, styles.orta, { backgroundColor: ZEMIN }]}>
              <ActivityIndicator color="#6a35c9" />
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
        <View style={[styles.orta, { backgroundColor: ZEMIN }]}>
          <ActivityIndicator color="#6a35c9" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  orta: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

