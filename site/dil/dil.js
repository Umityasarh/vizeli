/* Vizeli dil seçeneği (Türkçe / English)
   Sitedeki yazılar Türkçe yazılır. İngilizce seçilince bu dosya sayfadaki her yazıyı
   dil/en.js sözlüğünden bakıp değiştirir; yeni eklenen yazıları da (MutationObserver) anında çevirir.
   Kod, yazıları okurken (textContent, option.text, getAttribute) hep Türkçe aslını görür,
   böylece Türkçe metne bakan eski kodlar bozulmaz.
   Seçim: /en/ adresi > ?dil=en > localStorage 'vz_dil' > Türkçe. Hesaptaki tercih giriş yapınca buraya yazılır. */
(function(){
  'use strict';
  if(window.VZDIL) return;
  var KEY='vz_dil', H=document.documentElement;
  var cs=document.currentScript, BASE=cs&&cs.src?cs.src.replace(/dil\.js(\?.*)?$/,''):'/dil/';
  var Q=(cs&&cs.src||'').split('?')[1]||'';
  function ilk(){
    if(/^\/en(\/|$)/.test(location.pathname)) return 'en';
    var m=/[?&]dil=(tr|en)(&|$)/.exec(location.search); if(m){ try{ localStorage.setItem(KEY,m[1]); }catch(e){} return m[1]; }
    try{ return localStorage.getItem(KEY)==='en'?'en':'tr'; }catch(e){ return 'tr'; }
  }
  var D={dil:ilk(), aktif:false, M:Object.create(null), hazir:false};
  window.VZDIL=D;

  /* ---------- sözlük ---------- */
  var RX=null, RXK=null;
  function nrm(s){ return s.replace(/\s+/g,' ').trim(); }
  function buyukIlk(s){ return s.charAt(0).toLocaleUpperCase('tr')+s.slice(1); }
  function buyukIlkEn(s){ return s.charAt(0).toUpperCase()+s.slice(1); }
  D.ekle=function(o){ for(var k in o){ var t=o[k]; if(typeof t!=='string'||!t) continue; var n=nrm(k); D.M[n]=t;
      var b=buyukIlk(n); if(b!==n&&!(b in D.M)) D.M[b]=buyukIlkEn(t); }
    RX=null; };
  /* veri dosyalarındaki durak adları: {n:'Türkçe ad', en:'English name'} çiftleri sözlüğe eklenir (elle çevrilenler korunur) */
  D.veri=function(j){ var o={}; (function w(x,d){ if(!x||typeof x!=='object'||d>8) return;
      if(Array.isArray(x)){ for(var i=0;i<x.length;i++) w(x[i],d+1); return; }
      if(typeof x.n==='string'&&typeof x.en==='string'&&x.en!==x.n&&/[A-Za-zÇĞİÖŞÜçğıöşü]{2}/.test(x.n)&&!(nrm(x.n) in D.M)){ var e=x.en.replace(/\s*\([^)]*\)\s*$/,'').trim(); if(e) o[x.n]=e; }
      for(var k in x) if(typeof x[k]==='object') w(x[k],d+1); })(j,0);
    if(Object.keys(o).length) D.ekle(o); return j; };
  var KL=[];
  D.kalip=function(l){ l.forEach(function(x){ KL.push([new RegExp('^'+x[0]+'$'),x[1]]); }); };
  function kalip(c){ for(var i=0;i<KL.length;i++){ var m=KL[i][0].exec(c); if(m){ DER++; var r=KL[i][1].replace(/\$(\d)/g,function(_,n){ var v=m[+n]||''; if(/^[\d.,–-]+$/.test(v)) return sayiEn(v); var y=YAP, t=DER<4?cevir(v):null; YAP=y; return t===null?v:t.trim(); }); DER--; return r; } } return null; }
  var AY={'Ocak':'Jan','Şubat':'Feb','Mart':'Mar','Nisan':'Apr','Mayıs':'May','Haziran':'Jun','Temmuz':'Jul','Ağustos':'Aug','Eylül':'Sep','Ekim':'Oct','Kasım':'Nov','Aralık':'Dec',
    'Oca':'Jan','Şub':'Feb','Mar':'Mar','Nis':'Apr','May':'May','Haz':'Jun','Tem':'Jul','Ağu':'Aug','Eyl':'Sep','Eki':'Oct','Kas':'Nov','Ara':'Dec'};
  var AYU={'Ocak':'January','Şubat':'February','Mart':'March','Nisan':'April','Mayıs':'May','Haziran':'June','Temmuz':'July','Ağustos':'August','Eylül':'September','Ekim':'October','Kasım':'November','Aralık':'December'};
  var GUN={'Pazartesi':'Monday','Salı':'Tuesday','Çarşamba':'Wednesday','Perşembe':'Thursday','Cuma':'Friday','Cumartesi':'Saturday','Pazar':'Sunday',
    'Pzt':'Mon','Sal':'Tue','Çar':'Wed','Per':'Thu','Cum':'Fri','Cmt':'Sat','Paz':'Sun','Pts':'Mon','Çrş':'Wed','Prş':'Thu','Cts':'Sat'};
  var L='A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛûÄäËëÏïÖöÜüÉéÈèÁáÀàÍíÓóÚúÑñ';
  var TARIH=new RegExp('(\\d{1,2})(?:\\s|&nbsp;)(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık|Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara)\\.?(?!['+L+'])((?:\\s\\d{4})?)','g');
  var SAYI=/\d+(?:[.,:]\d+)*/g, HARF=/[A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû]/g;
  function tarihEn(g,d,a,y){ return d+' '+(a.length>3?AYU[a]:AY[a])+(y||''); }
  function esc(s){ return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); }
  function kur(){
    var ks=Object.keys(D.M).filter(function(k){ return k.indexOf('{')<0&&k.length>1&&!/\d/.test(k); });
    Object.keys(AYU).forEach(function(k){ if(!(k in D.M)) D.M[k]=AYU[k]; ks.push(k); });
    Object.keys(GUN).forEach(function(k){ if(k.length>3&&!(k in D.M)){ D.M[k]=GUN[k]; ks.push(k); } });
    ks.sort(function(a,b){ return b.length-a.length; });
    RX=new RegExp('(?<!['+L+'0-9])(?:'+ks.map(esc).join('|')+')(?!['+L+'0-9])','g');
  }
  /* bir yazıyı çevir; çeviri yoksa null */
  var YAP=false;
  function bak(k){ var t=D.M[k]; if(t===undefined) return null; if(t.charAt(0)==='~'){ YAP=true; return t.slice(1); } return t; }
  /* Türkçe sayı biçimi → İngilizce: 1.268.376 → 1,268,376 · 1,5 → 1.5 */
  function sayiEn(x){ if(/^\d{1,3}(\.\d{3})+$/.test(x)) return x.replace(/\./g,','); if(/^\d+,\d+$/.test(x)) return x.replace(',','.'); return x; }
  function doldur(t,v){ return t.replace(/\{(s?)(\d+)\}/g,function(_,s,i){ var x=v[+i]; if(x===undefined) return ''; return s?(x==='1'?'':'s'):sayiEn(x); }); }
  /* sayı + birim kalıpları (parça çeviride) */
  var BIRIM={'gün':['day','days'],'gece':['night','nights'],'kişi':['person','people'],'saat':['hour','hours'],'sa':['h','h'],'dk':['min','min'],'dakika':['minute','minutes'],'hafta':['week','weeks'],'ay':['month','months'],'yıl':['year','years'],'adres':['place','places'],'fotoğraf':['photo','photos'],'kayıt':['record','records'],'bildirim':['report','reports'],'durak':['stop','stops'],'ülke':['country','countries'],'plan':['plan','plans'],'açılış':['opening','openings'],'başvuru':['application','applications']};
  var BRX=new RegExp('(\\d+(?:[.,]\\d+)?(?:[–-]\\d+(?:[.,]\\d+)?)?)\\s(gün|gece|kişi|saat|sa|dk|dakika|hafta|ay|yıl|adres|fotoğraf|kayıt|bildirim|durak|ülke|plan|açılış|başvuru)(?!['+'A-Za-zÇĞİÖŞÜçğıöşü'+'])(?!\\sönce)','g');
  function onParca(c){ var deg=0;
    c=c.replace(/(\d+)\.\s?gün(ü|de|ünde|e)?(?![A-Za-zÇĞİÖŞÜçğıöşü])/g,function(g,n,ek){ deg+=(g.match(HARF)||[]).length; return ek==='de'||ek==='ünde'?'on day '+n:'day '+n; })
     .replace(BRX,function(g,n,b){ deg+=(g.match(HARF)||[]).length; var t=BIRIM[b]; return sayiEn(n)+' '+(n==='1'?t[0]:t[1]); })
     .replace(/%(\d+(?:,\d+)?)/g,function(g,n){ return sayiEn(n)+'%'; });
    return [c,deg]; }
  function sablon(c){
    var v=[], k=c.replace(TARIH,function(g,d,a,y){ v.push(tarihEn(g,d,a,y)); return '\u0001'; })
      .replace(SAYI,function(g){ v.push(g); return '\u0001'; });
    if(!v.length) return null;
    var i=0; k=k.replace(/\u0001/g,function(){ return '{'+(i++)+'}'; });
    var t=bak(k); return t===null?null:doldur(t,v);
  }
  function parca(c){
    if(!RX) kur();
    var harf=(c.replace(/\b[A-ZÇĞİÖŞÜ]{2,}\b/g,'').match(HARF)||[]).length;
    var op=onParca(c), deg=op[1]; c=op[0];
    var r=c.replace(TARIH,function(g,d,a,y){ deg+=g.length; return tarihEn(g,d,a,y); })
      .replace(RX,function(g){ var t=D.M[g]; if(t===undefined) return g; deg+=(g.match(HARF)||[]).length; return t.charAt(0)==='~'?'\u0002'+t.slice(1):t; });
    /* yarım yamalak karışık cümle çıkmasın: yazının en az %60'ı çevrilmiş olmalı */
    if(!deg||deg<harf*0.6) return null;
    return r.replace(/\s*\u0002/g,'');
  }
  /* birden çok cümlelik yazı: her cümleyi ayrı çevir, hepsi çevrilirse birleştir */
  var DER=0;
  function cumleler(c){
    if(DER>2) return null;
    var p=c.split(/(?<=[.!?…)])\s+(?=[A-ZÇĞİÖŞÜ0-9"“(])/); if(p.length<2) return null;
    DER++; var o=[];
    for(var i=0;i<p.length;i++){ var t=cevir(p[i]); if(t===null){ DER--; return null; } o.push(t.trim()); }
    DER--; var r=o.join(' ').replace(/ ([.,;:!?])(?= |$)/g,'$1'); if(/^[.,;:!?]/.test(r)) YAP=true; return r;
  }
  function cevir(s){
    if(s&&/^\s*%\d+(,\d+)?\s*$/.test(s)) return s.replace(/%(\d+(?:,\d+)?)/,function(g,n){ return sayiEn(n)+'%'; });
    if(!s||!/[A-Za-zÇĞİÖŞÜçğıöşü].*[A-Za-zÇĞİÖŞÜçğıöşü]/.test(s)) return null;
    var c=nrm(s); if(!c) return null;
    YAP=false; var t=bak(c);
    if(t===null){
      var m=/^([^A-Za-zÇĞİÖŞÜçğıöşü0-9]*)([\s\S]*?)([^A-Za-zÇĞİÖŞÜçğıöşü0-9%]*)$/.exec(c), on=m[1], ic=m[2], son=m[3];
      if(on||son){ t=bak(ic+son); if(t!==null) t=on+t; else { t=bak(ic); if(t!==null) t=on+t+son; } }
      if(t===null){ t=sablon(c); if(t===null&&(on||son)){ t=sablon(ic); if(t!==null) t=on+t+son; } }
      if(t===null&&/[^.]\.$/.test(c)){ var c1=c.slice(0,-1); t=bak(c1); if(t===null) t=sablon(c1); if(t!==null) t+='.'; }
      if(t===null) t=kalip(c);
      if(t===null) t=cumleler(c);
      if(t===null&&DER<3){ var e2=/^([^:]{2,40}):\s+([\s\S]+)$/.exec(c); if(e2){ DER++; var h=bak(e2[1]+':'); if(h===null&&e2[1].length<=30&&!/[çğıöşüÇĞİÖŞÜ]/.test(e2[1])){ var y0=YAP, hh=cevir(e2[1]); YAP=y0; h=(hh===null?e2[1]:hh.trim())+':'; } var g2=h!==null?cevir(e2[2]):null; DER--; if(h!==null&&g2!==null) t=h+' '+g2.trim(); } }
      if(t===null) t=parca(c);
      if(t===null) return null;
    }
    /* ~ ile başlayan çeviri önceki kelimeye yapışır (ör. "Pazartesi" + "~s" = "Mondays") */
    var bas=YAP?'':/^\s*/.exec(s)[0], bit=/\s*$/.exec(s)[0];
    if(YAP&&/^[A-Za-z]/.test(t)&&!/^s\b/.test(t)) bas=' ';
    return bas+t+bit;
  }
  D.cevir=function(s){ if(!D.aktif) return s; var t=cevir(String(s)); return t===null?s:t; };
  D.metin=function(s){ if(!D.aktif) return s; return String(s).split('\n').map(function(x){ var t=cevir(x); return t===null?x:t; }).join('\n'); };

  /* ---------- sayfaya uygula ---------- */
  var ATR=['placeholder','title','aria-label','alt','aria-roledescription','aria-valuetext'];
  var TX=new WeakMap(), AT=new WeakMap(), SAY=new WeakMap();
  var dTxt=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
  var dDat=Object.getOwnPropertyDescriptor(CharacterData.prototype,'data');
  var gAt=Element.prototype.getAttribute, sAt=Element.prototype.setAttribute;
  function atla(el){
    for(var e=el;e&&e.nodeType===1;e=e.parentElement){
      var n=e.nodeName; if(n==='SCRIPT'||n==='STYLE'||n==='NOSCRIPT'||n==='TEXTAREA'||n==='CODE') return true;
      if(e.getAttribute('translate')==='no'||e.isContentEditable) return true;
      if(e.classList&&e.classList.contains('notranslate')) return true;
    }
    return false;
  }
  function sinir(n){ var t=Date.now(), s=SAY.get(n); if(!s||t-s.t>2000){ SAY.set(n,{t:t,c:1}); return false; } return ++s.c>25; }
  function metinDugum(n){
    var v=dDat.get.call(n), r=TX.get(n);
    if(r&&v===r.t) return;
    if(!v||!(/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(v)||/%\d/.test(v))) { if(r) TX.delete(n); return; }
    var p=n.parentNode; if(!p||atla(p.nodeType===1?p:p.parentElement)) return;
    if(sinir(n)) return;
    var t=cevir(v);
    if(t===null||t===v){ if(r) TX.delete(n); return; }
    var o=p.nodeName==='OPTION'?p:null;
    if(o&&!o.hasAttribute('value')) sAt.call(o,'value',dTxt.get.call(o).trim());
    TX.set(n,{o:v,t:t}); dDat.set.call(n,t);
  }
  function oznitelik(el,a){
    var v=gAt.call(el,a); if(v==null) return;
    var m=AT.get(el), r=m&&m[a];
    if(r&&v===r.t) return;
    if(atla(el)) return;
    var t=cevir(v); if(t===null||t===v){ if(r) delete m[a]; return; }
    if(!m){ m={}; AT.set(el,m); } m[a]={o:v,t:t}; sAt.call(el,a,t);
  }
  function agac(root){
    if(root.nodeType===3){ metinDugum(root); return; }
    if(root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11) return;
    if(root.nodeType===1&&YASAK[root.nodeName]) return;
    var w=document.createTreeWalker(root,5,{acceptNode:function(x){ return x.nodeType===1&&YASAK[x.nodeName]?2:1; }}), n=root.nodeType===1?root:w.nextNode();
    for(;n;n=w.nextNode()){
      if(n.nodeType===3){ metinDugum(n); continue; }
      for(var i=0;i<ATR.length;i++) if(n.hasAttribute(ATR[i])) oznitelik(n,ATR[i]);
      if(n.nodeName==='INPUT'&&/^(button|submit|reset)$/i.test(n.type)&&n.value){ var c=cevir(n.value); if(c) n.value=c; }
    }
  }
  var YASAK={SCRIPT:1,STYLE:1,NOSCRIPT:1,TEXTAREA:1,CODE:1};
  var MO=null;
  function gozle(l){
    for(var i=0;i<l.length;i++){ var m=l[i];
      if(m.type==='childList'){ for(var j=0;j<m.addedNodes.length;j++) agac(m.addedNodes[j]); }
      else if(m.type==='characterData') metinDugum(m.target);
      else if(m.type==='attributes') oznitelik(m.target,m.attributeName);
    }
  }
  function geriAl(){
    var w=document.createTreeWalker(document.documentElement,5,null), n;
    while((n=w.nextNode())){
      if(n.nodeType===3){ var r=TX.get(n); if(r){ if(dDat.get.call(n)===r.t) dDat.set.call(n,r.o); TX.delete(n); } }
      else { var m=AT.get(n); if(m){ for(var a in m) if(gAt.call(n,a)===m[a].t) sAt.call(n,a,m[a].o); AT.delete(n); } }
    }
  }

  /* Kod Türkçe aslını okusun */
  function aslDugum(n){ var r=TX.get(n); if(r&&dDat.get.call(n)===r.t) return r.o; return null; }
  function aslMetin(el){
    var w=document.createTreeWalker(el,4,null), n, s='';
    while((n=w.nextNode())){ var o=aslDugum(n); s+=o===null?dDat.get.call(n):o; }
    return s;
  }
  Object.defineProperty(Node.prototype,'textContent',{configurable:true,enumerable:dTxt.enumerable,
    get:function(){ if(!D.aktif) return dTxt.get.call(this);
      if(this.nodeType===3){ var o=aslDugum(this); return o===null?dTxt.get.call(this):o; }
      if(this.nodeType===1||this.nodeType===11) return aslMetin(this);
      return dTxt.get.call(this); },
    set:function(v){ dTxt.set.call(this,v); }});
  var dOpt=Object.getOwnPropertyDescriptor(HTMLOptionElement.prototype,'text');
  if(dOpt) Object.defineProperty(HTMLOptionElement.prototype,'text',{configurable:true,enumerable:dOpt.enumerable,
    get:function(){ return D.aktif?aslMetin(this).replace(/\s+/g,' ').trim():dOpt.get.call(this); }, set:function(v){ dOpt.set.call(this,v); }});
  Element.prototype.getAttribute=function(a){
    var v=gAt.call(this,a); if(!D.aktif||v==null) return v;
    var m=AT.get(this), r=m&&m[String(a).toLowerCase()]; return r&&v===r.t?r.o:v; };
  ['alert','confirm','prompt'].forEach(function(f){ var o=window[f]; if(typeof o!=='function') return;
    window[f]=function(m){ var a=[].slice.call(arguments); if(D.aktif&&typeof m==='string') a[0]=D.metin(m); return o.apply(window,a); }; });
  if(navigator.share){ var sh=navigator.share.bind(navigator); navigator.share=function(o){ if(D.aktif&&o){ o=Object.assign({},o); if(o.text) o.text=D.metin(o.text); if(o.title) o.title=D.metin(o.title); } return sh(o); }; }
  if(navigator.clipboard&&navigator.clipboard.writeText){ var cw=navigator.clipboard.writeText.bind(navigator.clipboard); navigator.clipboard.writeText=function(t){ return cw(D.aktif?D.metin(t):t); }; }

  function basla(){
    if(D.aktif) return; D.aktif=true;
    H.lang='en'; H.classList.add('dil-en');
    agac(document.documentElement);
    MO=new MutationObserver(gozle);
    MO.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATR});
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){ agac(document.documentElement); dugme(); },{once:true});
    else dugme();
    kanonik();
  }
  function dur(){
    if(!D.aktif) return; if(MO){ MO.takeRecords(); MO.disconnect(); MO=null; }
    geriAl(); D.aktif=false; H.lang='tr'; H.classList.remove('dil-en'); dugme(); kanonik();
  }
  var yuk=null;
  function sozlukYukle(cb){
    if(D.hazir) return cb();
    if(yuk){ yuk.push(cb); return; } yuk=[cb];
    var s=document.createElement('script'); s.src=BASE+'en.js'+(Q?'?'+Q:''); s.onload=function(){ D.hazir=true; var l=yuk; yuk=null; l.forEach(function(f){ f(); }); };
    s.onerror=function(){ yuk=null; if(window.VZ&&VZ.tost) VZ.tost('İngilizce sözlük yüklenemedi.'); };
    document.head.appendChild(s);
  }
  /* dil seç: kaydet, uygula, hesaba haber ver */
  D.sec=function(d,sessiz){
    d=d==='en'?'en':'tr'; try{ localStorage.setItem(KEY,d); }catch(e){}
    var eski=D.dil; D.dil=d;
    if(d==='en') sozlukYukle(basla); else dur();
    if(!sessiz&&eski!==d) try{ document.dispatchEvent(new CustomEvent('vz-dil',{detail:{dil:d}})); }catch(e){}
  };

  /* sayfanın üstündeki dil düğmesi */
  var B=null;
  function dugme(){
    var top=document.querySelector('.top'); if(!top) return;
    if(!B){ B=document.createElement('button'); B.type='button'; B.className='vz-dil'; B.setAttribute('translate','no');
      B.addEventListener('click',function(){ D.sec(D.dil==='en'?'tr':'en'); }); }
    if(B.parentNode!==top) top.insertBefore(B,top.firstChild);
    var en=D.dil==='en';
    B.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg><span>'+(en?'TR':'EN')+'</span>';
    sAt.call(B,'aria-label',en?'Türkçeye geç':'Switch to English'); sAt.call(B,'title',en?'Türkçe':'English'); sAt.call(B,'lang',en?'tr':'en');
  }
  function kanonik(){
    if(!/^\/en(\/|$)/.test(location.pathname)) return;
    var l=document.querySelector('link[rel=canonical]'); if(l) sAt.call(l,'href',location.origin+'/en/');
  }
  var st=document.createElement('style');
  st.textContent='.vz-dil{display:inline-flex;align-items:center;gap:5px;margin-right:8px;padding:7px 11px;border-radius:999px;border:1px solid var(--line,#e8e3f0);background:var(--surface,#fff);color:var(--ink,#2a1850);font:700 .8rem var(--f-body,inherit);letter-spacing:.02em;cursor:pointer;box-shadow:0 8px 22px -14px rgba(42,24,80,.35)}.vz-dil:hover{border-color:var(--brand,#6a35c9)}.vz-dil svg{opacity:.75}.top{align-items:center}html.dil-en #listOk li::after,html.dil-en #dOutW::before,html.dil-en #nmOutW::before{content:"READY"!important}';
  (document.head||H).appendChild(st);

  if(D.dil==='en'){
    /* sözlük sayfa okunurken hemen gelsin ki Türkçe yazı bir an bile görünmesin */
    if(document.readyState==='loading'){ document.write('<script src="'+BASE+'en.js'+(Q?'?'+Q:'')+'"><\/script>'); D.bekle=true; }
    else sozlukYukle(basla);
  } else if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',dugme,{once:true}); else dugme();
  /* en.js yüklenince çağırır */
  D.yuklendi=function(){ D.hazir=true; if(D.bekle&&D.dil==='en'){ D.bekle=false; basla(); } };
})();
