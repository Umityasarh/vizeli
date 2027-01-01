/*
 * Uygulama ile içinde açılan site sayfası (vizeli.online) arasındaki köprü.
 *
 * Tek giriş: uygulamanın oturum anahtarı, sitenin kullandığı "vz_oturum" çerezi olarak sayfaya verilir
 * (sunucu ikisini aynı kabul ediyor, site/api/inc/ortak.php). Böylece site sekmelerinde de aynı hesap açık olur.
 * Sitenin kendi "Giriş" düğmesi ve giriş pencereleri uygulamanın giriş ekranına yönlendirilir.
 *
 * Bildirim: sitede bir ülke için "Haber ver"e basılınca uygulama telefonun bildirim iznini ister.
 */
import { router } from 'expo-router';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { WebViewMessageEvent } from 'react-native-webview';

import { oturumAnahtari } from '@/lib/api';
import { pushKaydet } from '@/lib/bildirim';
import { useGorunum } from '@/lib/gorunum';
import { useOturum } from '@/lib/oturum';

/* WebView'in yalnızca kullandığımız yüzü (sınıf bileşeninin ref tipi React 19 tipleriyle uyuşmuyor) */
export type SiteRef = { injectJavaScript: (betik: string) => void };

export type SiteMesaji = { git?: 'giris'; haber?: string; renk?: string; ev?: boolean; vizeli?: boolean };

/* Sayfa yüklenmeden çalışır. anahtar: uygulamadaki oturum anahtarı, yoksa boş. */
export function kopruBetigi(anahtar: string, sema: 'light' | 'dark') {
  return `(function(){
    /* Site, uygulamadaki açık/koyu seçimine uysun. Site kendi gece modunu kapatıp açık renge zorluyor;
       o satır sayfa okunurken çalıştığı için seçimi sayfa yüklendikten sonra yeniden yazarız. */
    var sema=${JSON.stringify(sema)};
    function tema(){ try{ document.documentElement.setAttribute('data-theme', sema); }catch(e){} }
    tema(); document.addEventListener('DOMContentLoaded', tema); window.addEventListener('load', tema);
    var yolla=function(o){ try{ window.ReactNativeWebView.postMessage(JSON.stringify(o)); }catch(e){} };
    function cerez(k){ try{ document.cookie = k ? 'vz_oturum='+k+'; path=/; max-age=2592000; secure; samesite=Lax' : 'vz_oturum=; path=/; max-age=0; secure; samesite=Lax'; }catch(e){} }
    cerez(${JSON.stringify(anahtar)});
    window.vzUygulama={ oturum:function(k){ cerez(k); location.reload(); }, sema:function(m){ sema=m; tema(); } };
    function uyeMi(){ try{ return !!(window.VZ&&VZ.uyelik&&VZ.uyelik.ben&&VZ.uyelik.ben()); }catch(e){ return false; } }
    /* Sitenin Giriş / Hesabım düğmesi uygulamanın ekranını açsın */
    document.addEventListener('click',function(ev){
      var t=ev.target&&ev.target.closest?ev.target:null; if(!t) return;
      if(t.closest('#vzGiris')){ ev.preventDefault(); ev.stopImmediatePropagation(); yolla({git:'giris'}); return; }
      var h=t.closest('#rdHaber'); if(h){ var u=document.getElementById('rdU'); yolla({haber:u&&u.selectedIndex>=0?u.options[u.selectedIndex].text.trim():''}); }
    },true);
    /* Site kendi giriş penceresini açarsa kapat, uygulamanın girişine yönlendir */
    function bak(){
      var ds=document.querySelectorAll('dialog[open]');
      for(var i=0;i<ds.length;i++){ var d=ds[i];
        var giris=(d.id==='vzHesap'&&!uyeMi())||d.getAttribute('aria-label')==='Giriş yap';
        if(giris){ try{ d.close(); }catch(e){} if(d.id!=='vzHesap'&&d.parentNode) d.parentNode.removeChild(d); yolla({git:'giris'}); }
      }
    }
    document.addEventListener('DOMContentLoaded',function(){ new MutationObserver(bak).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']}); });
  })();`;
}

/* Bir site sayfasının köprüsü: oturum anahtarını hazırlar, siteden gelen iletileri işler,
   uygulamada giriş ya da çıkış olunca sayfayı yeni oturumla yeniler. */
export function useSiteKopru(ref: RefObject<SiteRef | null>, ekMesaj?: (m: SiteMesaji) => void) {
  const { uye, yenile } = useOturum();
  const { sema } = useGorunum();
  const ilkSema = useRef(sema);

  useEffect(() => {
    if (ilkSema.current === sema) return;
    ilkSema.current = sema;
    ref.current?.injectJavaScript(`window.vzUygulama&&vzUygulama.sema(${JSON.stringify(sema)}); true;`);
  }, [sema, ref]);
  const [anahtar, setAnahtar] = useState<string | null>(null);
  const ilk = useRef<string | null>(null);

  useEffect(() => {
    let iptal = false;
    oturumAnahtari().then((k) => {
      if (iptal) return;
      const yeni = k ?? '';
      setAnahtar(yeni);
      if (ilk.current === null) ilk.current = yeni;
      else if (ilk.current !== yeni) {
        ilk.current = yeni;
        ref.current?.injectJavaScript(`window.vzUygulama&&vzUygulama.oturum(${JSON.stringify(yeni)}); true;`);
      }
    });
    return () => {
      iptal = true;
    };
  }, [uye?.eposta, ref]);

  function mesaj(e: WebViewMessageEvent) {
    let m: SiteMesaji;
    try {
      m = JSON.parse(e.nativeEvent.data) as SiteMesaji;
    } catch {
      return;
    }
    if (m.git === 'giris') {
      router.push(uye ? '/hesap' : '/giris');
      return;
    }
    if (typeof m.haber === 'string') {
      if (!uye) return; // site giriş penceresi açmak isteyecek; köprü onu uygulamanın girişine çevirir
      pushKaydet()
        .catch(() => 'desteklenmiyor')
        .finally(() => {
          setTimeout(() => yenile().catch(() => {}), 1500);
        });
      return;
    }
    ekMesaj?.(m);
  }

  return { hazir: anahtar !== null, betik: kopruBetigi(anahtar ?? '', ilkSema.current), mesaj };
}
