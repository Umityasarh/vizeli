/*
 * Uygulama ile içinde açılan site sayfası (vizeli.online) arasındaki köprü.
 *
 * Giriş ve hesap tamamen sitenin: e-postaya gelen kodla giriş, Hesabım, hesap silme sitedeki gibi çalışır
 * (Ümit 1 Ocak 2027: "giriş de sitedeki gibi olsun").
 * Uygulamanın eklediği tek şey bildirim: sitede bir ülke için "Haber ver"e basılınca telefonun bildirim izni istenir
 * ve bu telefonun bildirim adresi, sitenin oturumuyla hesaba kaydedilir (sunucuda "cihaz_kaydet").
 */
import { useRef, type RefObject } from 'react';
import type { WebViewMessageEvent } from 'react-native-webview';

import { pushAdresiAl } from '@/lib/bildirim';

/* WebView'in yalnızca kullandığımız yüzü (sınıf bileşeninin ref tipi React 19 tipleriyle uyuşmuyor) */
export type SiteRef = { injectJavaScript: (betik: string) => void };

export type SiteMesaji = { haber?: string; uye?: boolean };

/* Sayfa yüklenmeden çalışır */
export function kopruBetigi() {
  return `(function(){
    var yolla=function(o){ try{ window.ReactNativeWebView.postMessage(JSON.stringify(o)); }catch(e){} };
    function uyeMi(){ try{ return !!(window.VZ&&VZ.uyelik&&VZ.uyelik.ben&&VZ.uyelik.ben()); }catch(e){ return false; } }
    document.addEventListener('click',function(ev){
      var t=ev.target&&ev.target.closest?ev.target:null; if(!t) return;
      /* Rota kaydı ya da Hesabım'da hava uyarısını açmak: gezi öncesi hava bildirimi için telefonu hesaba bağla */
      if(t.closest('#rtKaydet')||(t.matches&&t.matches('input[name=hava]')&&t.checked)){ yolla({haber:'hava', uye:uyeMi()}); return; }
      if(t.closest('#rdHaber')){ var u=document.getElementById('rdU'); yolla({haber:u&&u.selectedIndex>=0?u.options[u.selectedIndex].text.trim():'', uye:uyeMi()}); }
    },true);
    /* Uygulama bildirim adresini verince sitenin oturumuyla hesaba kaydet */
    window.vzUygulama={ cihaz:function(token,platform){
      try{ fetch('/api/hesap.php',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({is:'cihaz_kaydet',token:token,platform:platform})}).catch(function(){}); }catch(e){}
    } };
  })();`;
}

export function useSiteKopru(ref: RefObject<SiteRef | null>) {
  const soruldu = useRef(false);

  function mesaj(e: WebViewMessageEvent) {
    let m: SiteMesaji;
    try {
      m = JSON.parse(e.nativeEvent.data) as SiteMesaji;
    } catch {
      return;
    }
    if (typeof m.haber !== 'string' || !m.uye || soruldu.current) return;
    soruldu.current = true;
    pushAdresiAl()
      .then((a) => {
        if (a) ref.current?.injectJavaScript(`window.vzUygulama&&vzUygulama.cihaz(${JSON.stringify(a.token)},${JSON.stringify(a.platform)}); true;`);
        else soruldu.current = false;
      })
      .catch(() => {
        soruldu.current = false;
      });
  }

  return { betik: kopruBetigi(), mesaj };
}
