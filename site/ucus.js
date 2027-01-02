/* Vizeli "uçuş" görünümü. Var olan bölümlerin üstüne sahne kurar; hesap ve veri kodlarına dokunmaz, sonuçlarını sayfadan okur. */
(function(){
'use strict';
var $=function(i){return document.getElementById(i);},B=document.body,VZ=window.VZ||{};
var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var lerp=function(a,b,t){return a+(b-a)*t;},cl=function(x,a,b){a=a==null?0:a;b=b==null?1:b;return Math.min(b,Math.max(a,x));};
var tl=function(n){return Math.round(n).toLocaleString('tr-TR');};
var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';';});};
var el=function(h){var t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstChild;};
var AY=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
if(!$('p-home')) return;
var basla=0,ek='',S={x:innerWidth/2,y:-100,r:60,vx:0,vy:0,vr:0,mood:1,uyku:0,lx:0,ly:0,tx:0,ty:0,uc:0},son=0,ilk=1;

/* ---- dünyalar: [zemin, açık yazı mı, başlık] ---- */
var W={
 home:['linear-gradient(#62b6ff,#a5dcff 30%,#ffe1bd 54%,#ffd08a 72%)',0],
 plan:['#c9d6ff',0,'Kim açtı?'], merkez:['#a9e59a',0,'Nereye başvuruyorsun?'], atama:['#ff7d6e',0,'Ne kadar beklerim?'],
 basvuru:['#c4a8ff',0,'Dilekçeni yaz'], evrak:['#f7a3bd',0,'Evrakın tamam mı?'], sigorta:['#8fc4ff',0,'Ya bir şey olursa?'],
 butce:['#7fd6e8',0,'Tahmini toplam'], cascade:['#7fe0b4',0,'Sıradaki vizen hangisi?'], arac:['#8fe9df',0,'Kaç günün kaldı?'],
 kapida:['#ffc79c',0,'Vizesiz nereye?'], ukusa:['#ff9b85',0,'Denizi aşalım'], rehber:['#ffe2b0',0,'Aklına ne takıldı?'],
 kvp:['#c6ec6a',0,'Planın 30 saniyede'], rota:['#7cc9ff',0,'Vizeyi aldın, gezelim'], ucak:['#8fd3ff',0,'Ucuz günü yakala']};
var bg=el('<div id="us-bg" aria-hidden="true"></div>'),BG={};
Object.keys(W).forEach(function(k){var i=document.createElement('i');i.style.background=W[k][0];bg.appendChild(i);BG[k]=i;});
B.insertBefore(bg,B.firstChild);
/* Vizeli oldum sekmesinin ana sayfası: akşamüstü göğü, güneşten açılır */
var gV=document.createElement('i');gV.className='us-vg';BG.home.appendChild(gV);
var isin='';for(var q=0;q<12;q++) isin+='<rect x="47.2" y="-3" width="5.6" height="12.5" rx="2.8" fill="#ffc93c" transform="rotate('+q*30+' 50 50)"/>';
var sun=el('<svg id="us-gunes" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="usSg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffe07a"/><stop offset="1" stop-color="#ffb52e"/></linearGradient></defs><g>'+isin+'</g><circle cx="50" cy="50" r="36" fill="url(#usSg)"/><g fill="#ff8a5c" opacity=".55"><ellipse cx="29" cy="58" rx="5.5" ry="3.6"/><ellipse cx="71" cy="58" rx="5.5" ry="3.6"/></g><g fill="#2a1454"><ellipse cx="38.5" cy="45" rx="4.5" ry="5"/><ellipse cx="61.5" cy="45" rx="4.5" ry="5"/><g class="us-gz"><path d="M22 42.5h56" stroke="#1c0f38" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M28.5 39h20v5c0 5-3.6 8.5-9.6 8.5s-10.4-3.5-10.4-8.5ZM51.5 39h20v5c0 5-4.4 8.5-10.4 8.5s-9.6-3.5-9.6-8.5Z" fill="#1c0f38"/><path d="M32 42.5l5-2.2M55 42.5l5-2.2" stroke="#8f63e0" stroke-width="1.6" stroke-linecap="round"/></g></g><path fill="none" stroke="#2a1454" stroke-width="4.6" stroke-linecap="round"/></svg>');
B.insertBefore(sun,bg.nextSibling);
var gI=sun.querySelectorAll('g')[0],gG=sun.querySelectorAll('g')[2],eG=gG.children,pA=sun.lastElementChild;
B.classList.add('uc');

/* ---- sahneyi bölümün başına yerleştir ---- */
var P={},T={};Object.keys(W).forEach(function(k){var p=$('p-'+k);if(p) P[k]=p;});
var sl=function(x,y,w){return '<i class="us-sl" style="left:'+x/3.6+'%;top:'+y/2.8+'%;width:'+w/3.6+'%"></i>';};
var svg=function(s,ark){return '<svg viewBox="0 0 360 280" aria-hidden="true"'+(ark?' class="us-ark"':'')+'>'+s+'</svg>';};
function sahne(k,sanat,iki){
  var p=P[k];if(!p) return null;
  var f=p.firstElementChild;while(f&&/^(SCRIPT|STYLE)$/.test(f.tagName)) f=f.nextElementSibling;
  var h=k!=='plan'&&f&&f.tagName==='DIV'&&!f.className&&!f.id&&f.querySelector(':scope>h2'),s;
  if(h){ s=f;for(var n=h.firstChild;n;n=n.nextSibling) if(n.nodeType===3&&n.textContent.trim()){n.textContent=W[k][2];break;} }
  else { s=el('<div><h2>'+W[k][2]+'</h2></div>');p.insertBefore(s,p.firstChild); }
  s.classList.add('us-s');if(iki!==false) s.classList.add('us-iki');
  if(sanat){var a=el('<div class="us-a us-sag" aria-hidden="true">'+sanat+'</div>');s.appendChild(a);}
  T[k]=s;return s;
}
var izle=function(n,f,o){if(n) new MutationObserver(f).observe(n,o||{childList:true,subtree:true,characterData:true});};
var bayrak=function(n){return VZ.flagCss&&VZ.flagCss(n,'linear-gradient(transparent,transparent)')||'background:#8f6ee0';};
var cip=function(k,L){return '<div class="us-chips"'+(k?' id="'+k+'"':'')+'>'+L.map(function(n){return '<button type="button" data-n="'+esc(n)+'" aria-pressed="false">'+esc(n)+'</button>';}).join('')+'</div>';};
var isaret=function(k,n){[].forEach.call(k.querySelectorAll('[data-n]'),function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-n')===n));});};
function degis(s,v){s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));}
var secili=function(s){return s&&s.options[s.selectedIndex]?s.options[s.selectedIndex].text.trim():'';};
var tik={};

/* ---- ana sayfa: manzara, biniş kartı, rota ---- */
var hero=document.querySelector('.hero'),cv=el('<canvas id="us-tepe" aria-hidden="true"></canvas>'),yer=el('<div id="us-yer" aria-hidden="true"></div>'),cx=cv.getContext('2d'),HW=0,HH=0;
(function(){
  B.appendChild(yer);B.insertBefore(cv,sun.nextSibling);
  var pick=$('pick'),kart=el('<div class="us-kart"><div class="us-fl"><div id="usNer" aria-hidden="true"></div><svg viewBox="0 0 26 20" aria-hidden="true"><path d="m25 10-22-9 4.500 9L3 19z" fill="currentColor"/></svg></div><div class="us-fl" style="margin-top:8px"><div id="usKod" role="img"></div></div><hr class="us-kes"></div>');
  var h1=hero.querySelector('h1');if(h1){h1.setAttribute('role','presentation');}
  hero.insertBefore(el('<p class="us-h1" role="heading" aria-level="1">Nereye uçuyoruz?</p>'),hero.firstChild);
  hero.insertBefore(el('<i class="us-sl"></i>'),hero.firstChild);
  pick.parentNode.insertBefore(kart,pick);kart.appendChild(pick);
  var K=$('usKod'),A='ABCDEFGHIKLMNOPRSTUVYZ',L=['İtalya','Yunanistan','Japonya','Almanya','Fransa','Tayland','İspanya','Hollanda','İngiltere'],i=0,ci=0,sec='',N=$('usNer'),SH=['İstanbul','Ankara','İzmir','Antalya','Trabzon','Adana','Bodrum'],zs={};
  /* Tabelada yalnız gerçekten direkt uçuşu olan şehir > ülke çiftleri görünür.
     Kaynak: İngilizce Vikipedi'deki havalimanı sayfalarının "Airlines and destinations" tabloları
     (İstanbul ve Sabiha Gökçen, Esenboğa, Adnan Menderes, Antalya, Çukurova, Milas-Bodrum: Aralık 2026; Trabzon: Ekim 2026).
     y: en az bir hattı yıl boyu (tabloda "Seasonal" yazmıyor), s: yalnız mevsimlik. Dönen tabela yalnız y'yi kullanır.
     Adana'nın uçuşları 11 Ağustos 2024'ten beri Çukurova Havalimanı'ndan. */
  var DU={
   'İstanbul':{y:'Afganistan,Arnavutluk,Cezayir,Angola,Arjantin,Ermenistan,Avustralya,Avusturya,Azerbaycan,Bahreyn,Bangladeş,Belarus,Belçika,Benin,Bosna-Hersek,Brezilya,Bulgaristan,Burkina Faso,Kamboçya,Kamerun,Kanada,Çad,Şili,Çin,Hong Kong,Kolombiya,Fildişi Sahili,Hırvatistan,Küba,KKTC,Çekya,Kongo DC,Danimarka,Cibuti,Mısır,Eritre,Estonya,Etiyopya,Finlandiya,Fransa,Gabon,Gambiya,Gürcistan,Almanya,Gana,Yunanistan,Gine,Gine-Bissau,Macaristan,Hindistan,Endonezya (Bali),İran,Irak,İrlanda,İtalya,Japonya,Ürdün,Kazakistan,Kenya,Kosova,Kuveyt,Kırgızistan,Letonya,Lübnan,Liberya,Libya,Litvanya,Lüksemburg,Madagaskar,Malezya,Maldivler,Mali,Malta,Moritanya,Mauritius,Meksika,Moldova,Moğolistan,Karadağ,Fas,Mozambik,Nepal,Hollanda,Nijer,Nijerya,Kuzey Makedonya,Norveç,Umman,Pakistan,Panama,Filipinler,Polonya,Portekiz,Katar,Kongo,Romanya,Rusya,Ruanda,Suudi Arabistan,Senegal,Sırbistan,Seyşeller,Sierra Leone,Singapur,Slovakya,Slovenya,Somali,Güney Afrika,Güney Kore,Güney Sudan,İspanya,Sri Lanka,Sudan,İsveç,İsviçre,Suriye,Tayvan,Tacikistan,Tanzanya,Tayland,Tunus,Türkmenistan,Uganda,BAE,İngiltere,ABD,Özbekistan,Venezuela,Vietnam,Zambiya',s:'Komorlar Birliği,İzlanda'},
   'Ankara':{y:'Afganistan,Arnavutluk,Avusturya,Azerbaycan,Bosna-Hersek,Fransa,Gürcistan,Almanya,Irak,Ürdün,Kazakistan,Kırgızistan,Lübnan,Hollanda,Kuzey Makedonya,KKTC,Polonya,Katar,Romanya,Rusya,Suudi Arabistan,Sırbistan,İspanya,İsveç,Suriye,BAE,İngiltere,Özbekistan,Macaristan,Mısır',s:'Belçika,Danimarka,Portekiz,İsviçre'},
   'İzmir':{y:'Yunanistan,İrlanda,İngiltere,Almanya,Hollanda,Belçika,İsviçre,Avusturya,İspanya,İtalya,Polonya,Karadağ,Kuzey Makedonya,Azerbaycan,Özbekistan,Kazakistan,İran,Suriye,Suudi Arabistan,Mısır,BAE,KKTC',s:'Fransa,Lüksemburg,Portekiz,Danimarka,İsveç,Finlandiya,Norveç,Çekya,Macaristan,Bulgaristan,Moldova,Belarus,Litvanya,Rusya,Sırbistan,Bosna-Hersek,Kosova,Arnavutluk,Gürcistan,İsrail,Lübnan,Ürdün'},
   'Antalya':{y:'Arnavutluk,Avusturya,Azerbaycan,Belçika,Bulgaristan,Çekya,Danimarka,Fransa,Almanya,Macaristan,İrlanda,Ürdün,Kazakistan,Kuveyt,Hollanda,KKTC,Norveç,Polonya,Rusya,İsveç,İsviçre,Suriye,BAE,İngiltere,Özbekistan',s:'Belarus,Bosna-Hersek,Mısır,Estonya,Finlandiya,Gürcistan,İtalya,Kosova,Letonya,Lübnan,Litvanya,Lüksemburg,Moldova,Karadağ,Kuzey Makedonya,Romanya,Suudi Arabistan,Slovakya'},
   'Trabzon':{y:'Almanya,Azerbaycan,Özbekistan,Tacikistan,KKTC,Umman,BAE',s:'Suudi Arabistan,Bahreyn,Kuveyt,Katar,Ürdün'},
   'Adana':{y:'Almanya,Irak,Lübnan,KKTC,Rusya,Suriye,İngiltere',s:'Azerbaycan,Belçika,Hollanda,Kuzey Makedonya'},
   'Bodrum':{y:'Bahreyn,İrlanda,Rusya,İngiltere',s:'Arnavutluk,Avusturya,Azerbaycan,Belarus,Belçika,Bosna-Hersek,Bulgaristan,Çekya,Danimarka,Fransa,Almanya,Macaristan,Kazakistan,Kosova,Kuveyt,Lübnan,Litvanya,Moldova,Kuzey Makedonya,Hollanda,KKTC,Norveç,Polonya,Katar,Romanya,Suudi Arabistan,Sırbistan,İsveç,İsviçre,BAE,Özbekistan'}};
  Object.keys(DU).forEach(function(k){DU[k].y=DU[k].y.split(',');DU[k].s=DU[k].s.split(',');});
  var direkt=function(c,u,yil){var d=DU[c];return !!d&&(d.y.indexOf(u)>=0||(!yil&&d.s.indexOf(u)>=0));};VZ.direktUcus=direkt;
  /* dönen tabela: kalkış şehirleri sırayla gelir; her şehir, oradan yıl boyu direkt uçuşu olan ülkelerden en uzun süredir gösterilmeyeni alır (art arda aynı ülke yok) */
  var gos={'İtalya':0},once='İtalya';
  function sonraki(){for(var j=0;j<SH.length;j++){ci=(ci+1)%SH.length;var c=SH[ci],a=L.filter(function(u){return u!==once&&direkt(c,u,1);});if(!a.length) continue;
    a.sort(function(x,y){return (gos[x]==null?-1:gos[x])-(gos[y]==null?-1:gos[y]);});once=a[0];gos[once]=++i;return [once,c];}return ['İtalya','İstanbul'];}

  /* kalkış da varışla birlikte döner; ülke seçilince kişinin kendi kalkış şehrinde durur */
  function cevir(k,n,son){clearInterval(zs[son]);var a=0,c=function(){k.innerHTML=n.split('').map(function(h,j){return '<b>'+(a>=4+j*2||still?h:A[Math.random()*A.length|0])+'</b>';}).join('');if(a++>4+n.length*2||still) clearInterval(zs[son]);};zs[son]=setInterval(c,50);c();}
  function yaz(n,ner){var DL=window.VZDIL;if(DL&&DL.aktif){n=DL.cevir(n);ner=DL.cevir(ner);}var UL=DL&&DL.aktif?'en':'tr';n=n.toLocaleUpperCase(UL);if(n.length>10) n=n.split(/[\s,]/)[0].slice(0,10);ner=ner.toLocaleUpperCase(UL);K.setAttribute('aria-label',n);
    var w=kart.clientWidth-36,g=Math.min(40,Math.floor(w/Math.max(n.length,7))-3);K.parentNode.style.setProperty('--h',g+'px');N.parentNode.style.setProperty('--h',Math.min(28,Math.floor((w-40)/Math.max(ner.length,8))-3)+'px');
    N.parentNode.style.display=ner?'':'none';cevir(N,ner,'n');cevir(K,n,'k');}
  setTimeout(function(){yaz(L[0],'İstanbul');},50);
  setInterval(function(){if(!sec&&ek==='home'&&!document.hidden&&scrollY<innerHeight&&!still) {var q=sonraki();yaz(q[0],q[1]);}},3600);
  izle($('pickRes'),function(){var h=$('pickRes').querySelector('h3'),n=h&&h.firstChild&&h.firstChild.textContent.trim();if(n&&n!==sec){sec=n;var k=VZ.klkAd?VZ.klkAd():'İstanbul';yaz(n,direkt(k,n)?k:direkt('İstanbul',n)?'İstanbul':'');S.tx=-.4;S.ty=1;}});
})();
var bant=[['#ffc79a',.50,.040,1.3,.0007],['#ffa48f',.545,.040,1.1,-.0008],['#ff8494',.60,.040,1.25,.0009],['#ffb35c',.665,.036,1,-.0007],['#ffd27a',.73,.030,1.2,.0006],['#fff1d3',.86,.02,.9,-.0005]];
/* Vizeli oldum: aynı tepeler akşamüstü renginde; yapılar mor siluet */
var bantV=['#c98ad6','#a978dc','#8b62d6','#ff8f86','#ffb98a','#fff1d3'],yapV={k:'#5b2bb8',g:'#4a2296',e:'#4a2296',p:'#d2607e'},mv=-1;
var hx=function(c){return [parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];},karis=function(a,b,t){if(t<=0) return a;if(t>=1) return b;var x=hx(a),y=hx(b);return 'rgb('+x.map(function(v,i){return Math.round(lerp(v,y[i],t));}).join(',')+')';};
function yapi(k,x,y,s,f){var c=cx;c.save();c.translate(x,y);c.scale(s,s);c.fillStyle=f;c.beginPath();
 if(k==='g'){c.rect(-13,-74,26,90);c.rect(-17,-78,34,6);c.rect(-15,-92,30,14);c.moveTo(-18,-92);c.lineTo(0,-130);c.lineTo(18,-92);c.closePath();c.rect(-1,-142,2,14);c.fill();c.fillStyle='#ffd678';c.beginPath();[-9,-2,5].forEach(function(X){c.rect(X,-88,4,7);});c.rect(-2,-58,4,9);c.rect(-2,-36,4,9);c.fill();}
 if(k==='e'){c.moveTo(-34,16);c.quadraticCurveTo(-9,-46,-3,-150);c.lineTo(3,-150);c.quadraticCurveTo(9,-46,34,16);c.lineTo(20,16);c.quadraticCurveTo(0,-26,-20,16);c.closePath();c.rect(-20,-36,40,5);c.rect(-12,-74,24,4);c.rect(-1,-164,2,16);c.fill();}
 if(k==='k'){c.moveTo(-52,16);c.lineTo(-50,-40);c.lineTo(8,-40);c.lineTo(14,-30);c.lineTo(28,-26);c.lineTo(34,-14);c.lineTo(50,-12);c.lineTo(52,16);c.closePath();c.fill();c.fillStyle='#ffbe82';c.beginPath();for(var r=0;r<2;r++) for(var i=0;i<(r?7:4);i++) c.rect(-44+i*13,-32+r*21,7,12);c.fill();}
 if(k==='p'){c.moveTo(-50,-34);c.lineTo(0,-58);c.lineTo(50,-34);c.closePath();c.rect(-48,-32,96,7);for(var j=0;j<7;j++) c.rect(-45+j*14.2,-24,6,34);c.rect(-54,8,108,10);c.fill();}
 c.restore();}
function tepe(t){var w=document.documentElement.clientWidth,h=Math.max(620,innerHeight),d=Math.min(2,window.devicePixelRatio||1);
  if(w!==HW||Math.abs(h-HH)>120){HW=w;HH=h;cv.width=w*d;cv.height=h*d;cv.style.width=w+'px';cv.style.height=h+'px';}yer.style.top=HH-2+'px';
  var hv=B.classList.contains('mode-vizeli')?1:0;mv=mv<0||still?hv:Math.abs(mv-hv)<.01?hv:lerp(mv,hv,.08);
  if(scrollY>HH) return;h=HH;cx.setTransform(d,0,0,d,0,0);cx.clearRect(0,0,w,h);if(still) t=0;var u=cl(h/820,.7,1.4),L=w>900?1.5:1;
  bant.forEach(function(b,n){var y=b[1],a=b[2],k=b[3],v=b[4];if(n===2) yapi('k',w*.42,h*.60,u*.8,karis('#ee5f7b',yapV.k,mv));if(n===3){yapi('g',w*.13,h*.645,u,karis('#e8604f',yapV.g,mv));yapi('e',w*.88,h*.65,u*1.05,karis('#e8604f',yapV.e,mv));}if(n===4) yapi('p',w*(L>1?.62:.6),h*.70,u*.7,karis('#ef9a3c',yapV.p,mv));
    cx.fillStyle=karis(b[0],bantV[n],mv);cx.beginPath();cx.moveTo(0,h);for(var x=0;x<=w+12;x+=12) cx.lineTo(x,h*(y+a*Math.sin(x/w*6.283*k*L+t*v+n*1.9)+a*.4*Math.sin(x/w*13.2*k-t*v*.7+n)));cx.lineTo(w,h);cx.fill();});}
/* rota: durakların içinden geçen yol ve kâğıt uçak */
var YOL=[].map.call(document.querySelectorAll('.vzt-ol'),function(o,i){
  var s=el('<svg aria-hidden="true"><path fill="none" stroke="#e3b27c" stroke-width="4" stroke-dasharray="1 13" stroke-linecap="round"/><path fill="none" stroke="#ff6a55" stroke-width="5" stroke-linecap="round"/><g class="us-uc"><path d="M22 0-18-19-8-3z" fill="#fff"/><path d="M22 0-18 19-8 3z" fill="#d3bdf8"/><path d="M22 0-8-3-14 0-8 3z" fill="#8f63e0"/></g></svg>');
  o.insertBefore(s,o.querySelector('.vzt-st'));
  /* li sırası korunur: svg eklendiği için tek/çift kaymasın diye doldurma çizgisi sona alınır */
  var f=o.querySelector('.vzt-fill');if(f) o.appendChild(f);
  var dm=null;if(o.parentNode.classList.contains('vzt-vize')){dm=el('<svg id="us-damga" viewBox="-70 -70 140 140" role="img" aria-label="Vizeli oldun damgası"><defs><path id="usAr" d="M-46 0A46 46 0 0 1 46 0"/></defs><g fill="none" stroke="#d2305c"><circle r="64" stroke-width="4"/><circle r="58" stroke-width="1.5"/><circle r="38" stroke-width="1.5" stroke-dasharray="3 4"/><circle r="21" stroke-width="4"/><path d="M-9 5q9 9 18 0" stroke-width="4" stroke-linecap="round"/></g><text fill="#d2305c" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="14" letter-spacing="2" text-anchor="middle"><textPath href="#usAr" startOffset="50%">VİZELİ OLDUN</textPath></text><circle cx="-7" cy="-4" r="3" fill="#d2305c"/><circle cx="7" cy="-4" r="3" fill="#d2305c"/></svg>');var db=el('<button type="button" class="us-dmb" aria-label="Vizeli oldun, Vizeli bölümüne geç"></button>');db.appendChild(dm);db.appendChild(el('<span>Dokun, Vizeli\'ye uç</span>'));db.addEventListener('click',function(){vizeliUc(dm);});o.parentNode.appendChild(db);}
  /* Vizeli yolunun sonu: mor valize asılı "Uçuşa hazır" etiketi; uçak son adıma varınca belirir */
  var et=null;if(o.parentNode.classList.contains('vzt-vizeli')){et=el('<svg id="us-etiket" class="notranslate" viewBox="0 0 190 170" role="img" aria-label="Uçuşa hazır: mor valiz ve etiketi"><rect x="30" y="62" width="84" height="88" rx="14" fill="#6a35c9" stroke="#2a1454" stroke-width="3"/><path d="M56 62V48a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v14" fill="none" stroke="#2a1454" stroke-width="3"/><path d="M52 74v64M92 74v64" stroke="#c8b3ef" stroke-width="4" stroke-linecap="round" opacity=".8"/><circle cx="46" cy="156" r="6" fill="#2a1454"/><circle cx="98" cy="156" r="6" fill="#2a1454"/><g class="us-et-s"><path d="M88 48c14 0 22 10 30 22" fill="none" stroke="#2a1454" stroke-width="2"/><g transform="rotate(14 140 96)"><path d="M118 72h44a6 6 0 0 1 6 6v50a6 6 0 0 1-6 6h-44l-10-10V82z" fill="#ffc93c" stroke="#2a1454" stroke-width="3"/><circle cx="118" cy="82" r="4" fill="#fff3d6" stroke="#2a1454" stroke-width="2"/><text x="140" y="100" fill="#2a1454" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="12" text-anchor="middle" class="us-et1">UÇUŞA</text><text x="140" y="115" fill="#2a1454" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="12" text-anchor="middle" class="us-et2">HAZIR</text><text x="140" y="128" fill="#0fa971" font-weight="800" font-size="12" text-anchor="middle">✓</text></g></g></svg>');o.parentNode.appendChild(et);
    /* dil: etiket çeviri sözlüğüne bırakılmaz (HAZIR tek başına READY olur), burada iki dilde yazılır */
    var etDil=function(){var en=window.VZDIL&&VZDIL.dil==='en';et.querySelector('.us-et1').textContent=en?'READY':'UÇUŞA';et.querySelector('.us-et2').textContent=en?'TO FLY':'HAZIR';et.setAttribute('aria-label',en?'Ready to fly: purple suitcase with its tag':'Uçuşa hazır: mor valiz ve etiketi');};
    etDil();document.addEventListener('vz-dil',etDil);}
  var Y={o:o,a:s.children[0],b:s.children[1],u:s.children[2],dm:dm,et:et,ds:[],up:0,L:0};
  Y.ciz=function(){var r=o.getBoundingClientRect();if(!r.width) return;var p=[].map.call(o.querySelectorAll('.vzt-dot'),function(d){var q=d.getBoundingClientRect();return [q.left+q.width/2-r.left,q.top+q.height/2-r.top];});if(Y.dm) p.push([r.width/2,r.height+30]); /* yol yalnız damgaya uzar; Vizeli bölümünde son adımda biter */
    var d='M'+p[0].join(' ')+p.slice(1).map(function(k,i){var a=p[i],m=Math.max(a[1]+10,k[1]-62);return 'L'+a[0]+' '+m+'C'+a[0]+' '+(k[1]-12)+' '+k[0]+' '+(k[1]-54)+' '+k.join(' ');}).join('');
    Y.a.setAttribute('d',d);Y.b.setAttribute('d',d);Y.ds=p;Y.L=Y.b.getTotalLength();};
  if(window.ResizeObserver) new ResizeObserver(Y.ciz).observe(o);
  Y.uc=function(){if(!Y.L) return;var r=o.getBoundingClientRect();if(!r.width||r.top>innerHeight*1.3||r.bottom<-300) return;
    var H=r.height+30,hy=cl(innerHeight*.55-r.top,Y.ds[0][1],H),a=0,b=Y.L;if(!Y.dm&&innerHeight+scrollY>=document.documentElement.scrollHeight-8) hy=H; /* sayfa sonunda uçak son adıma varsın */for(var i=0;i<14;i++){var m=(a+b)/2;if(Y.b.getPointAtLength(m).y<hy) a=m;else b=m;}
    Y.up=still?a:lerp(Y.up,a,.14);Y.b.style.strokeDasharray=Y.up+' '+Y.L;var p=Y.b.getPointAtLength(Y.up),n=Y.b.getPointAtLength(Math.min(Y.L,Y.up+3)),g=Y.b.getPointAtLength(Math.max(0,Y.up-3)),son=Y.dm&&Y.up>Y.L-26;
    Y.u.setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+Math.atan2(n.y-g.y,n.x-g.x)*57.3+') scale(1.25)');Y.u.style.opacity=son?0:1;
    [].forEach.call(o.querySelectorAll('.vzt-st'),function(s,i){s.classList.toggle('us-in',p.y>=Y.ds[i][1]-4);});if(Y.dm) Y.dm.classList.toggle('in',!!son);if(Y.et) Y.et.classList.toggle('in',Y.up>Y.L-26);};
  return Y;});
tik.home=function(t){tepe(t);YOL.forEach(function(y){y.uc();});};

/* ---- radar ---- */
(function(){
  var s=sahne('plan');if(!s||!VZ.RADAR) return;
  var R=el('<div class="us-sag"><div class="us-rad"></div><div class="us-lj"><span style="--c:#0fa971">Randevu açıldı</span><span style="--c:#2f7be8">Açık görüldü</span><span style="--c:#ee7a12">Bekleme listesi</span></div></div>'),K=el('<div class="us-rk" aria-live="polite"></div>'),rad=R.firstChild;
  s.appendChild(el('<p class="lead">Güneşe yakın ülkede yakın zamanda hareket oldu. Bayrağa dokun.</p>'));s.appendChild(R);s.appendChild(K);
  var TR={3:['Randevu açıldı','#0fa971'],1:['Açık görüldü','#2f7be8'],2:['Bekleme listesi','#ee7a12']},L=[],bug=new Date();bug.setHours(0,0,0,0);
  var gf=function(d){return Math.max(0,Math.round((bug-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5));},uz=function(g){return g<=30?.12+.22*(g/30):g<=90?.34+.07*(g-30)/60:.455;};
  function kur(){L=VZ.RADAR.c.filter(function(c){return c.A&&c.A.length;}).map(function(c){return {n:c.n,A:c.A,g:gf(c.last.t),k:c.last.r};}).sort(function(a,b){return a.g-b.g;});var N=L.length;if(!N) return;
    rad.innerHTML=[[30,'30 gün'],[90,'90 gün'],[999,'daha eski']].map(function(h){var r=(h[0]>90?.5:uz(h[0])+.03)*100;return '<div class="h" style="inset:'+(50-r)+'%"><span>'+h[1]+'</span></div>';}).join('')+'<i class="us-sl"></i><div class="us-sw"></div>'+
     L.map(function(r,i){var a=((i*11%N)+.5)/N*5.8+1.571+.241,q=uz(r.g);r.a=(a*57.3+90)%360;r.x=Math.cos(a);r.y=Math.sin(a);return '<button type="button" class="us-bl" data-n="'+esc(r.n)+'" aria-label="'+esc(r.n)+', '+(r.g?r.g+' gün önce':'bugün')+'" style="left:'+(50+r.x*q*100)+'%;top:'+(50+r.y*q*100)+'%;--c:'+TR[r.k][1]+'"><i style="'+bayrak(r.n)+'"></i></button>';}).join('');
    L.forEach(function(r){r.b=rad.querySelector('[data-n="'+r.n+'"]');});goster(secili($('rdU'))||L[0].n);}
  function goster(n){var r=L.filter(function(x){return x.n===n;})[0];if(!r) return;isaret(rad,n);S.tx=r.x;S.ty=r.y;
    var s0=new Date(VZ.RADAR.start+'-01T00:00:00'),d1=bug-s0,yz=function(d){return cl((d-s0)/d1)*100;},m=[],d=new Date(s0);while(d<bug){m.push(new Date(d));d.setMonth(d.getMonth()+3);}
    K.innerHTML='<small>'+TR[r.k][0]+'</small><b>'+esc(n)+', '+(r.g?r.g+' gün önce':'bugün')+'</b><div class="us-ser" role="img" aria-label="'+r.A.length+' kayıt">'+r.A.map(function(q){return '<u style="left:'+yz(q.t)+'%;--c:'+TR[q.r][1]+'"></u>';}).join('')+m.map(function(x){return '<em style="left:'+Math.max(4,yz(x))+'%">'+AY[x.getMonth()].slice(0,3)+'</em>';}).join('')+'</div>';}
  rad.addEventListener('click',function(e){var b=e.target.closest('.us-bl');if(!b) return;var n=b.getAttribute('data-n'),u=$('rdU');goster(n);[].some.call(u.options,function(o){if(o.text.trim()===n){degis(u,o.value);return true;}});});
  $('rdU').addEventListener('change',function(){goster(secili(this));});
  var eski=VZ.radarRun;if(eski) VZ.radarRun=function(D){eski(D);kur();};
  kur();var sa=0;tik.plan=function(){if(still) return;var w=rad.querySelector('.us-sw'),an=w&&w.getAnimations&&w.getAnimations()[0],a=an?(an.currentTime%7000)/7000*360:0;
    L.forEach(function(r){if((r.a-sa+360)%360<(a-sa+360)%360&&r.b){r.b.classList.remove('vur');void r.b.offsetWidth;r.b.classList.add('vur');}});sa=a;};
})();

/* ---- bekleme: sayılar sonuç kartından okunur ---- */
(function(){
  var s=sahne('atama',null,false),R=$('sonuc'),U=$('bkUlke');if(!s||!R||!U) return;
  var D=[].map.call(U.options,function(o){return o.value;}),tur='r';
  s.insertBefore(el('<i class="us-sl"></i>'),s.firstChild);
  var g=el('<div style="display:grid"><div class="us-sg"><button type="button" data-t="r">Randevu</button><button type="button" data-t="p">Pasaport</button></div>'+cip('',D)+'<p class="us-dev"><span></span><small>gün</small></p><p class="us-ac"></p><div class="us-nk" role="img"></div><div class="us-et"></div></div>');s.appendChild(g);
  var sg=g.querySelector('.us-sg'),ch=g.querySelector('.us-chips'),dv=g.querySelector('.us-dev'),ac=g.querySelector('.us-ac'),nk=g.querySelector('.us-nk'),et=g.querySelector('.us-et'),son='',ra=0;
  function oku(){var o={};[].forEach.call(R.querySelectorAll('h3'),function(h){var k=/^Randevu/.test(h.textContent)?'r':/pasaport/i.test(h.textContent)?'p':'';if(!k) return;var v={};
    var st=[].map.call(h.parentNode.querySelectorAll('.stat b'),function(b){return parseInt(b.textContent,10);});
    [].forEach.call(h.parentNode.querySelectorAll('.rows>div'),function(r){var a=r.firstElementChild,b=r.lastElementChild,t=a?a.textContent:'',n=parseInt(b?b.textContent:'',10);if(!isFinite(n)||!/ortalama/i.test(t)) return;
      var sm=b.querySelector('small'),kn=b.textContent.replace(sm?sm.textContent:'','').trim();
      if(/gelenler/i.test(t)) v.d=[n,st[1],sm?sm.textContent.trim():''];else if(/bekleyen/i.test(t)) v.w=[n,st[2],sm?sm.textContent.trim():''];});
    if(v.d||v.w) o[k]=v;});return o;}
  function ciz(){var o=oku(),u=U.value;if(!o[tur]) tur=o.r?'r':o.p?'p':tur;isaret(ch,u);[].forEach.call(sg.children,function(b){var t=b.getAttribute('data-t');b.disabled=!o[t];b.setAttribute('aria-pressed',String(t===tur));});
    var v=o[tur],x=v&&(v.d||v.w),k=JSON.stringify([u,tur,x]);if(k===son) return;son=k;cancelAnimationFrame(ra);dv.classList.toggle('yazi',!x);
    if(!x){dv.firstChild.textContent='Veri az';dv.lastChild.textContent='';ac.textContent=u+' için bu seçimde yeterli bildirim yok.';nk.innerHTML=et.innerHTML='';return;}
    dv.lastChild.textContent='gün';var G=x[0],bit=!!v.d,t0=performance.now(),say=function(t){var p=still?1:cl((t-t0)/900);dv.firstChild.textContent=Math.round(G*(1-Math.pow(1-p,3)));if(p<1) ra=requestAnimationFrame(say);};say(t0);
    ac.innerHTML=esc(tur==='r'?(bit?u+' için bekleyip daveti gelenler ortalama bu kadar bekledi.':u+' için davet bekleyenler ortalama bu kadar gündür bekliyor.'):(bit?u+' başvurusunda pasaport ortalama bu sürede döndü.':u+' başvurusunda sonuç bekleyenler ortalama bu kadar gündür bekliyor.'))+(x[2]?' '+esc(x[2])+'.':'')+(x[1]?' <span class="us-az">'+x[1]+' bildirim'+(x[1]<10?', veri az':'')+'</span>':'');
    var h='';for(var i=0;i<Math.min(G,600);i++) h+='<i class="'+(!bit?'k':tur==='p'?(i<15?'b':i<45?'':'f'):'')+'" style="animation-delay:'+Math.round(i*Math.min(8,900/G))+'ms"></i>';nk.innerHTML=h;nk.setAttribute('aria-label',G+' gün, her nokta bir gün');
    et.innerHTML=!bit?'<span style="--g:inset 0 0 0 2px #2a1454">Her halka bekleyerek geçen bir gün</span>':tur==='p'?'<span style="--c:#fff">Resmî normal süre, 15 gün</span>'+(G>15?'<span style="--c:#2a1454">Sonrası</span>':''):'<span style="--c:#2a1454">Her nokta bir gün, her sıra bir ay</span>';}
  sg.addEventListener('click',function(e){var b=e.target.closest('button');if(b&&!b.disabled){tur=b.getAttribute('data-t');ciz();}});
  ch.addEventListener('click',function(e){var b=e.target.closest('button');if(b) degis(U,b.getAttribute('data-n'));});
  izle(R,ciz);ciz();
})();

/* ---- bütçe: bloklar hesaplayıcının alanlarından okunur ---- */
(function(){
  var s=sahne('butce');if(!s||!$('tmU')) return;
  var PO=['İtalya','Yunanistan','Almanya','Fransa','Hollanda','İspanya','Avusturya','Çekya'],ch=el(cip('',PO)),top=el('<p class="us-top" aria-live="polite"></p>'),nt=el('<p class="us-ac" style="margin-top:12px"></p>'),bv=el('<div class="us-sag"><div class="us-bv"><i class="us-sl"></i><div class="us-sap"></div><div class="us-gv"></div></div></div>'),gv=bv.querySelector('.us-gv');
  s.appendChild(top);s.appendChild(nt);s.appendChild(ch);s.appendChild(bv);
  var AD=[['Uçak, tahmini','#ff8f7e'],['Vize ücreti','#ffd166'],['Merkez hizmeti','#cbb8ff'],['Konaklama','#ffa8cf'],['Sigorta','#8fe3cf']];
  gv.innerHTML=AD.map(function(a){return '<div hidden style="--c:'+a[1]+'"><span>'+a[0]+'</span><b></b></div>';}).join('')+'<p hidden>Ülkeni seç, ücretler bavula girsin.</p>';
  var say=function(i){var v=parseFloat(String(($(i)||{}).value||'').replace(',','.'));return isFinite(v)&&v>0?v:0;},son='',tp=0,ra=0;
  ch.addEventListener('click',function(e){var b=e.target.closest('button');if(b) degis($('tmU'),b.getAttribute('data-n'));});
  /* Kalemler ve toplam, Bütçe kartıyla aynı kaynaktan (VZ.butceHesap): bavuldaki toplam kart toplamıyla birebir aynı */
  var eus=function(n){return (Math.round(n*100)/100).toLocaleString('tr-TR');};
  function sigdir(el,yazi){el.style.fontSize='';el.textContent=yazi;var w=el.clientWidth,sw=el.scrollWidth;if(w>0&&sw>w){var fs=parseFloat(getComputedStyle(el).fontSize)||48;el.style.fontSize=Math.max(22,Math.floor(fs*w/sw*0.96))+'px';}}
  addEventListener('resize',function(){son='';});
  function hes(){var H=window.VZ&&VZ.butceHesap?VZ.butceHesap():null;if(!H) return;var n=$('tmU').value,k=H.k,ge=H.ge,key=JSON.stringify([n,H.K.map(function(x){return [x.val,x.tl];}),H.kur,innerWidth]);if(key===son) return;son=key;isaret(ch,n);
    var M={b:0,v:1,s:2,ko:3,si:4},X=[null,null,null,null,null];H.K.forEach(function(x){X[M[x.k]]=x;});
    var W2=X.map(function(x){return !x||!x.val?0:(x.tl==null?x.val*50:x.tl);}),sum=W2.reduce(function(a,b){return a+b;},0)||1,ek2=[],NM=['uçak','vize ücreti','merkez hizmeti','konaklama','sigorta'];
    X.forEach(function(x,i){var c=gv.children[i],v=x&&x.val;c.hidden=false;c.classList.toggle('bos',!v);if(!v) ek2.push(NM[i]);c.style.setProperty('--f',v?1+W2[i]/sum*3:1);c.lastChild.textContent=!v?'—':x.tl==null?eus(x.val)+' €':tl(x.tl)+' TL';});
    gv.lastChild.hidden=true;cancelAnimationFrame(ra);
    var t=H.tl,e=H.eur,yaz=function(v){return e&&t?tl(v)+' TL + '+eus(e)+' €':e?eus(e)+' €':tl(v)+' TL';};
    sigdir(top,yaz(t));var a=tp,t0=performance.now();clearTimeout(hes.z);
    /* ilk açılışta 0'dan saymaz, toplam hemen görünür; sonraki değişikliklerde kısa sayma. Kare gelmezse (arka plan sekmesi) 0,8 sn sonra son tutar yazılır. */
    if(!a||still){tp=t;}else{var f=function(z){var p=cl((z-t0)/650);tp=p>=1?t:lerp(a,t,1-Math.pow(1-p,3));top.textContent=yaz(tp);if(p<1) ra=requestAnimationFrame(f);};ra=requestAnimationFrame(f);hes.z=setTimeout(function(){cancelAnimationFrame(ra);tp=t;top.textContent=yaz(t);},800);}
    var var2=NM.filter(function(m){return ek2.indexOf(m)<0;}),bir=function(L){return L.length>1?L.slice(0,-1).join(', ')+' ve '+L[L.length-1]:L.join('');};
    nt.textContent=(n?n+', '+k+' kişi'+(ge>0?', '+ge+' gece':'')+'. ':'')+(!var2.length?'Ülkeni seç, ücretler eklensin.':ek2.length?'Şimdilik '+bir(var2)+' dahil; '+bir(ek2)+' eklenince toplam güncellenir.':'Tüm kalemler dahil.')+(H.yuv?' Kalemler tam liraya yuvarlandı; toplam kalemlerin toplamıdır.':'');
    gv.classList.remove('sal');void gv.offsetWidth;gv.classList.add('sal');}
  /* bilet verisi ülke listesinden önce gelirse alan boş kalıyor; ekran ilk açıldığında bir kez yeniden sordur */
  var z=0,bk=0;tik.butce=function(t){if(!bk) bk=t;if(bk>0&&t-bk>900){bk=-1;if(!$('tmB').value&&$('tmC')) $('tmC').dispatchEvent(new Event('change'));}if(t-z>350){z=t;hes();}};hes();
})();

/* ---- merkez: haritaya batan iğne ---- */
(function(){
  var s=sahne('merkez',svg('<path d="M10 176 100 146 190 176 280 146 350 172V262L280 240 190 268 100 240 10 268Z" fill="#fff"/><path d="M100 146 190 176V268L100 240Z" fill="#dff6d8"/><path d="M280 146 350 172V262L280 240Z" fill="#dff6d8"/><path d="M34 222C70 190 96 236 128 214S160 232 180 240" fill="none" stroke="#5b2bb8" stroke-width="5" stroke-dasharray="1 12" stroke-linecap="round"/><path d="M226 210q20-24 44-8M296 206q18-10 30 6" fill="none" stroke="#7bcf69" stroke-width="7" stroke-linecap="round"/>',1)+svg('<g id="usIgne"><ellipse cx="180" cy="242" rx="22" ry="7" fill="#2a1454" opacity=".25"/><path fill-rule="evenodd" fill="#e8344e" d="M180 238C150 190 112 160 112 104a68 68 0 0 1 136 0c0 56-38 86-68 134ZM180 58a46 46 0 1 0 0 92 46 46 0 0 0 0-92Z"/></g>')+sl(180,104,112)),U=$('mSelU');
  if(!s||!U) return;
  var ch=el(cip('',['İtalya','Yunanistan','Almanya','Fransa','Hollanda','İspanya','Avusturya']));s.insertBefore(ch,s.querySelector('.us-a'));
  ch.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||!VZ.showMerkez) return;VZ.showMerkez(b.getAttribute('data-n'));});
  izle($('mSelB'),function(){isaret(ch,U.value);var i=$('usIgne');i.classList.remove('us-hop');void i.getBoundingClientRect();i.classList.add('us-hop');S.vy-=still?0:9;});
})();

/* ---- dilekçe: kâğıdın arkasından bakan güneş, ad yazıldıkça imza ---- */
(function(){
  var L='';[[104,190],[104,236],[104,222],[104,240],[104,170]].forEach(function(a,i){L+='<path class="us-ciz" pathLength="1" style="animation-delay:'+(.4+i*.22)+'s" d="M'+a[0]+' '+(142+i*20)+'H'+a[1]+'" stroke="#c4a8ff" stroke-width="7" stroke-linecap="round" fill="none"/>';});
  var s=sahne('basvuru',svg('<g transform="rotate(-4 180 180)"><path d="M78 108H254L282 136V300H78Z" fill="#fff"/><path d="M254 108 282 136H254Z" fill="#dccbff"/>'+L+'<text id="usImza" x="104" y="272" fill="#5b2bb8" font-family="Bricolage Grotesque,sans-serif" font-style="italic" font-weight="600" font-size="24">imzan</text></g><g transform="translate(262 214) rotate(28)"><path d="M0 40 8 18V-64H26V18L17 40Z" fill="#2a1454"/><path d="M8-46H26V-64a9 9 0 0 0-18 0Z" fill="#ffc93c"/></g>')+sl(168,70,142));
  var a=$('dAd');if(s&&a) a.addEventListener('input',function(){$('usImza').textContent=a.value.trim().slice(0,17)||'imzan';});
})();

/* ---- evrak: işaretledikçe dosyadan çıkan belgeler ---- */
(function(){
  var s=sahne('evrak',svg('<clipPath id="usKc"><path d="M-40-100H400V210H-40Z"/></clipPath><g clip-path="url(#usKc)"><g id="usKag"></g></g><path d="M44 172H140l16-20H316a12 12 0 0 1 12 12V262a18 18 0 0 1-18 18H50a18 18 0 0 1-18-18V184a12 12 0 0 1 12-12Z" fill="#5b2bb8"/><path d="M32 200H328V262a18 18 0 0 1-18 18H50a18 18 0 0 1-18-18Z" fill="#4a2299"/><text id="usEv" x="180" y="248" text-anchor="middle" fill="#fff" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="30"></text>')+sl(180,62,124)),p=$('progTxt');if(!s||!p) return;
  function ciz(){var m=/(\d+)\s*\/\s*(\d+)/.exec(p.textContent);if(!m) return;var a=+m[1],n=+m[2]||1,g=$('usKag');if(g.childNodes.length!==n){g.innerHTML='';for(var i=0;i<n;i++){var x=62+i*(182/Math.max(1,n-1));g.insertAdjacentHTML('beforeend','<g class="us-kag"><g transform="rotate('+((i-(n-1)/2)*1.6)+' 180 420)"><rect x="'+x+'" y="118" width="54" height="120" rx="8" fill="'+(i%2?'#fff':'#fff3c9')+'"/><path d="m'+(x+15)+' 138 8 8 15-16" fill="none" stroke="#13794b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g></g>');}}
    [].forEach.call(g.children,function(c,i){c.style.transform='translateY('+(i<a?0:110)+'px)';});$('usEv').textContent=a>=n?'Dosya tamam!':a+' / '+n+' hazır';S.mood=lerp(.2,1.6,a/n);}
  izle(p,ciz);ciz();
})();

/* ---- sigorta: şemsiyenin altındaki güneş ---- */
(function(){
  var y='';for(var i=0;i<26;i++){var x=(i*37%100),ust=x>17&&x<83;y+='<i style="left:'+(x*1.3-15)+'%;top:'+(ust&&x*1.3-15>12&&x*1.3-15<88?-4:4)+'%;--y:'+(ust&&x*1.3-15>12&&x*1.3-15<88?70:290)+'px;animation-duration:'+(ust?.7:1.3+i%4*.12)+'s;animation-delay:-'+(i*.31)+'s"></i>';}
  sahne('sigorta','<div class="us-yag">'+y+'</div>'+svg('<path d="M262 118V232a20 20 0 0 0 40 0" fill="none" stroke="#2a1454" stroke-width="9" stroke-linecap="round"/><path d="M40 130a140 118 0 0 1 280 0q-23-20-47 0-23-20-46 0-24-20-47 0-23-20-47 0-23-20-46 0-24-20-47 0Z" fill="#ff7d6e"/><path d="M133 130q0-86 47-118 47 32 47 118-24-20-47 0-23-20-47 0Z" fill="#ffc93c"/><path d="M180 12V0" stroke="#2a1454" stroke-width="8" stroke-linecap="round"/><ellipse cx="176" cy="272" rx="150" ry="12" fill="#5f9be6"/>')+sl(168,196,122));
})();

/* ---- cascade: basamakları çıkan güneş ---- */
(function(){
  var A=['İlk','2.','1 yıl','3 yıl','5 yıl'],h='';A.forEach(function(a,i){var x=8+i*69,y=206-i*30;h+='<path d="M'+x+' '+(y+10)+'a10 10 0 0 1 10-10H'+(x+69)+'V300H'+x+'Z" fill="'+['#2a1454','#3d1d7a','#5228a3','#6a35c9','#8450e6'][i]+'"/><text x="'+(x+34)+'" y="'+(y+32)+'" text-anchor="middle" fill="#fff" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="19">'+a+'</text>';});
  var s=sahne('cascade',svg(h)+sl(42,166,82)),L=$('lad');if(!s||!L) return;var g=s.querySelector('.us-a .us-sl');
  function ciz(){var K=[].slice.call(L.children),i=-1;K.forEach(function(c,j){if(/(^|\s)(nx|next|sel|cur|on|now)(\s|$)/.test(c.className)) i=j;});if(i<0) i=0;i=cl(i,0,4);
    g.style.left=(42+i*69)/3.6+'%';g.style.top=(166-i*30)/2.8+'%';S.uc=performance.now()+900;}
  izle(L,ciz);ciz();
})();

/* ---- vize karnem: 90 çubuklu halka ---- */
(function(){
  var h='';for(var i=0;i<90;i++) h+='<path d="M180 '+(i%10?22:16)+'V36" transform="rotate('+i*4+' 180 140)" stroke-width="5" stroke-linecap="round"/>';
  var s=sahne('arac',svg('<g id="usHal">'+h+'</g>')+sl(180,140,132)),O=$('sOutBox');if(!s||!O) return;
  var d=el('<p class="us-dev" style="font-size:clamp(4.6rem,25vw,9rem)"><span>90</span><small>gün</small></p>');s.insertBefore(d,s.querySelector('.us-a'));
  function ciz(){var r=document.querySelector('input[name=kKural]:checked'),k=r?r.value:'s',L=k==='s'?90:+($(k==='v'?'kVg':'kOn').value)||0,b=O.querySelector('.big'),kal=b?parseInt(b.textContent,10):k==='v'?null:L;
    if(!isFinite(kal)||kal==null||!L){d.classList.add('yazi');d.firstChild.textContent='?';d.lastChild.textContent='vizeni gir';kal=0;L=L||90;}else{d.firstChild.textContent=kal;d.lastChild.textContent='gün hakkın var';}
    [].forEach.call($('usHal').children,function(p,i){p.setAttribute('stroke',i<Math.round(kal/L*90)?'#ff6a55':'rgba(42,20,84,.16)');});S.mood=lerp(-.6,1.3,cl(kal/L));}
  izle(O,ciz);P.arac.addEventListener('change',function(){setTimeout(ciz,30);});P.arac.addEventListener('input',function(){setTimeout(ciz,30);});ciz();
})();

/* ---- kapıda vize: açılan kapı ---- */
sahne('kapida',svg('<path d="M122 24H250V262H122Z" fill="#ffe9a8"/><path d="M122 262H250L330 296H60Z" fill="#ffe9a8" opacity=".35"/><path d="M122 208q30-24 62-8t66-14V262H122Z" fill="#7fe0b4"/>',1)+svg('<path d="M112 266V14H260V266H246V28H126V266Z" fill="#fff"/><g class="us-kpi"><path d="M122 26 52 50V290L122 264Z" fill="#ff7d6e"/><path d="M108 58 68 70V136L108 126ZM108 160 68 172V244L108 230Z" fill="#e25c4e"/><circle cx="66" cy="160" r="6" fill="#ffc93c"/></g>')+sl(187,140,108));

var dalga=function(y){var d='M-1804 '+y+'q22-16 44 0';for(var i=0;i<90;i++) d+='t44 0';return d+'V282H-1804Z';},dz=0;
tik.ukusa=function(t){if(t-dz<200) return;dz=t;var r=$('usDip').getBoundingClientRect();yer.style.top=Math.round(r.bottom+scrollY-B.getBoundingClientRect().top-scrollY-14)+'px';};
/* ---- İngiltere, ABD, Kanada: denizin öte yanında batan güneş ---- */
sahne('ukusa',svg('<g fill="#2a1454"><path d="M34 222V92H30V84H36L52 44 68 84H74V92H70V222Z"/><path d="M262 222V150H270V118H278V84H284V52H288V84H294V118H302V150H310V222Z"/><path d="M338 222 343 112H336a13 7 0 0 1 24 0H353L358 222Z"/><path d="M346 104V50H350V104Z"/></g><circle cx="52" cy="104" r="11" fill="#ffe2b0"/><path d="M52 97V104H57" stroke="#2a1454" stroke-width="2.500" fill="none"/>')+svg('<g class="us-dal"><path d="'+dalga(206)+'" fill="#4fa9ee"/></g><g class="us-dal d2"><path id="usDip" d="'+dalga(236)+'" fill="#a9dcff"/></g>')+sl(166,164,170));

/* ---- rehber: soru balonları ---- */
(function(){
  var s=sahne('rehber',sl(180,190,190));if(!s) return;var a=s.querySelector('.us-a'),D=[].slice.call(P.rehber.querySelectorAll(':scope>details'));a.removeAttribute('aria-hidden');
  [[/aracı/i,'Aracıya güvenilir mi?','left:-1%;top:3%;max-width:43%'],[/90\/180/,'90/180 ne demek?','right:0;top:0;max-width:40%'],[/Ne zaman/i,'Ne zaman başvurayım?','left:0;top:36%;max-width:39%'],[/sigorta/i,'Sigorta şart mı?','right:-1%;top:31%;max-width:34%']].forEach(function(b,i){var d=D.filter(function(x){return b[0].test(x.querySelector('summary').textContent);})[0];if(!d) return;
    var e=el('<button type="button" class="us-blt" style="'+b[2]+';animation-delay:'+(.3+i*.14)+'s">'+b[1]+'</button>');a.appendChild(e);e.addEventListener('click',function(){d.open=true;d.scrollIntoView({behavior:still?'auto':'smooth',block:'center'});});});
})();

/* ---- kişisel plan: kronometre ---- */
(function(){var h='';for(var i=0;i<30;i++) h+='<path d="M180 '+(i%5?66:62)+'V76" transform="rotate('+i*12+' 180 150)" stroke="#2a1454" stroke-width="'+(i%5?3:6)+'" stroke-linecap="round"/>';
  sahne('kvp',svg('<circle cx="180" cy="150" r="106" fill="#fff"/>',1)+svg('<path d="M164 14H196V34H164ZM174 32H186V46H174Z" fill="#2a1454"/><path d="m262 52 16 16" stroke="#2a1454" stroke-width="14" stroke-linecap="round"/><circle cx="180" cy="150" r="106" fill="none" stroke="#2a1454" stroke-width="14"/>'+h+'<g class="us-ibre"><path d="M180 150V84" stroke="none"/><circle cx="180" cy="72" r="9" fill="#e8344e"/></g>')+sl(180,150,122));})();

/* ---- rota: balon ---- */
(function(){var s=sahne('rota',svg('<g fill="#fff" opacity=".9"><path d="M8 92a18 18 0 0 1 30-14 24 24 0 0 1 44 8 16 16 0 0 1-2 32H20A14 14 0 0 1 8 92ZM270 176a16 16 0 0 1 28-12 22 22 0 0 1 40 8 14 14 0 0 1-2 28H282a13 13 0 0 1-12-24Z"/></g>',1)+'<div class="us-ucar" style="position:absolute;inset:0">'+svg('<path d="M130 176 158 232M230 176 202 232" stroke="#2a1454" stroke-width="4"/><path d="M152 230H208L202 268a8 8 0 0 1-8 6H166a8 8 0 0 1-8-6Z" fill="#a8562a"/><path d="M150 226H210V238H150Z" fill="#7a3a18"/><path fill-rule="evenodd" fill="#ff7d6e" d="M180 4a94 94 0 0 1 94 94c0 36-24 62-50 84H136c-26-22-50-48-50-84A94 94 0 0 1 180 4Zm0 40a56 56 0 1 0 0 112 56 56 0 0 0 0-112Z"/><path fill="#ffe2b0" d="M180 4c-30 0-50 14-62 32l18 20a60 60 0 0 1 88 0l18-20C230 18 210 4 180 4Z"/>')+sl(180,100,138)+'</div>');
  if(s&&!s.querySelector('.lead')) s.insertBefore(el('<p class="lead">Şehrini ve günlerini seç, rotan gün gün çıksın.</p>'),s.querySelector('.us-a'));})();
(function(){if(P.ucak) sahne('ucak',svg('<g fill="#fff" opacity=".9"><path d="M8 92a18 18 0 0 1 30-14 24 24 0 0 1 44 8 16 16 0 0 1-2 32H20A14 14 0 0 1 8 92ZM250 206a16 16 0 0 1 28-12 22 22 0 0 1 40 8 14 14 0 0 1-2 28H262a13 13 0 0 1-12-24Z"/></g>',1)+svg('<g class="us-ucar"><path d="M340 40 30 170 128 188Z" fill="#fff"/><path d="M340 40 128 188 150 254Z" fill="#d3bdf8"/><path d="M340 40 150 254 178 206 232 226Z" fill="#fff"/><path d="M178 206 150 254 160 196Z" fill="#8f63e0"/></g>')+sl(120,110,110));})();

/* "Vizeli oldun" damgası: kâğıt uçak havalanır, sarı perde açılır, altından Vizeli bölümü çıkar */
function vizeliUc(d){
  var bas=document.querySelector('.vzm-b[data-mode="vizeli"]'),z=document.querySelector('.vzm');if(!bas||$('us-gecis')) return;
  var gec=function(){B.classList.add('us-hizli');bas.click();},in2=function(){var h=z||bas;scrollTo({top:Math.max(0,h.getBoundingClientRect().top+scrollY-16),behavior:'instant'});};
  if(still||!B.animate){gec();setTimeout(in2,320);return;}
  var r=d.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,R=Math.hypot(innerWidth,innerHeight)*1.1,at=' at '+x+'px '+y+'px)';
  var p=el('<div id="us-gecis" aria-hidden="true"></div>'),u=el('<svg id="us-ucak" viewBox="0 0 120 120" aria-hidden="true"><path d="M112 12 8 58l34 10z" fill="#fff"/><path d="M112 12 42 68l8 34z" fill="#d3bdf8"/><path d="M112 12 50 102l12-28 26 12z" fill="#fff"/><path d="M62 74 50 102l-3-26z" fill="#8f63e0"/></svg>');
  B.appendChild(p);B.appendChild(u);
  p.animate([{clipPath:'circle(0px'+at},{clipPath:'circle('+R+'px'+at}],{duration:650,easing:'cubic-bezier(.6,0,.3,1)',fill:'forwards'});
  u.animate([{transform:'translate('+x+'px,'+y+'px) scale(.3) rotate(30deg)'},{transform:'translate('+innerWidth*.3+'px,'+innerHeight*.62+'px) scale(1) rotate(24deg)',offset:.35},{transform:'translate('+innerWidth*.55+'px,'+innerHeight*.45+'px) scale(1.700) rotate(0deg)',offset:.6},{transform:'translate('+(innerWidth+160)+'px,-160px) scale(2.200) rotate(-12deg)'}],{duration:1500,easing:'cubic-bezier(.45,.05,.55,.95)',fill:'forwards'});
  setTimeout(function(){gec();},600);setTimeout(in2,930);
  setTimeout(function(){p.animate([{clipPath:'inset(0 0 0 0)'},{clipPath:'inset(0 0 100% 0)'}],{duration:520,easing:'cubic-bezier(.6,0,.2,1)',fill:'forwards'});},1050);
  setTimeout(function(){p.remove();u.remove();},1650);
}

/* ---- rota ekranı: gökyüzünden yere iniş, renkli duraklar ---- */
(function(){
  var p=P.rota,o=$('rtOut'),g=$('rtGo');if(!p||!o||!g) return;
  var agac=function(x,y,s){return '<g transform="translate('+x+' '+y+') scale('+s+')"><path d="M-3 0V-20H3V0Z" fill="#6b3f1f"/><circle cy="-34" r="20" fill="#1f8a5b"/><circle cx="-8" cy="-26" r="13" fill="#2aa06c"/></g>';};
  var yerK=el('<div class="us-gok"><svg viewBox="0 0 900 520" preserveAspectRatio="xMidYMax slice"><path d="M0 170q120-90 240-20t230-30 220 10 210-40V520H0Z" fill="#a7e8c4"/><g fill="#5b2bb8" opacity=".55"><path d="M600 130h26V60l-13-24-13 24Z"/><path d="M250 142q0-34 22-40t22 40Z"/><path d="M300 142V84h10v58Z"/></g><path d="M0 250q160-80 330-10t300-20 270 0V520H0Z" fill="#79d69a"/><path d="M0 306H900V318H0Z" fill="#2a1454"/><g class="us-tren"><path d="M0 264h70v40H0ZM76 264h70v40H76Z" fill="#ff7d6e"/><path d="M152 264h52q26 6 30 40h-82Z" fill="#ffc93c"/><path d="M8 272h16v14H8Zm22 0h16v14H30Zm54 0h16v14H84Zm22 0h16v14h-16Zm62 0h34l8 14h-42Z" fill="#fff"/><g fill="#2a1454"><circle cx="16" cy="305" r="7"/><circle cx="54" cy="305" r="7"/><circle cx="92" cy="305" r="7"/><circle cx="130" cy="305" r="7"/><circle cx="170" cy="305" r="7"/><circle cx="212" cy="305" r="7"/></g></g><path d="M0 330q200-34 450 0t450-10V520H0Z" fill="#52bf80"/>'+agac(110,350,1.1)+agac(330,344,.8)+agac(560,352,1.2)+agac(790,344,.9)+agac(480,346,.7)+'</svg></div>');
  BG.rota.appendChild(yerK);
  var bl='M8 40a18 18 0 0 1 30-14 24 24 0 0 1 44 8 16 16 0 0 1-2 32H20A14 14 0 0 1 8 40Z',bu=el('<div class="us-bulut" aria-hidden="true"></div>');
  [[-6,560,120],[70,900,150],[-9,1330,170],[66,1720,120],[8,2200,150],[72,2700,170]].forEach(function(b,i){bu.appendChild(el('<svg class="us-dal'+(i%2?' d2':'')+'" viewBox="0 0 100 72" style="left:'+b[0]+'%;top:'+b[1]+'px;--w:'+b[2]+'px"><path d="'+bl+'"/></svg>'));});
  p.insertBefore(bu,p.firstChild);p.style.position='relative';
  g.insertAdjacentHTML('beforeend','<svg viewBox="0 0 120 100" aria-hidden="true"><path d="M112 2 8 48l34 10z" fill="#fff"/><path d="M112 2 42 58l8 34z" fill="#d3bdf8"/><path d="M112 2 50 92l12-28 26 12z" fill="#ffc93c"/></svg>');
  g.addEventListener('click',function(){g.classList.remove('ucuyor');void g.offsetWidth;g.classList.add('ucuyor');});
  var ys=1;tik.rota=function(){var h=document.documentElement.scrollHeight-innerHeight,q=h>0?cl(scrollY/h):0,e=1-cl((q-.12)/.8);ys=still?e:lerp(ys,e,.12);yerK.style.transform='translateY('+(ys*100).toFixed(2)+'%)';};
  function boya(){[].forEach.call(o.querySelectorAll('.vzr-d'),function(d,i){
    if(!d.classList.contains('us-r')){d.classList.add('us-r');if(i%4) d.classList.add('us-r'+i%4);if(i%2) d.classList.add('us-t');}
    var h=d.querySelector('h3');if(h&&!h.querySelector('.us-gun')){var m=/^(\d+)\. gün · /.exec(h.textContent);if(m&&h.children.length===0){var y=h.textContent.slice(m[0].length);h.textContent='';h.setAttribute('aria-label',m[0]+y);h.appendChild(el('<span class="us-gun" aria-hidden="true">'+m[1]+'</span>'));h.appendChild(el('<span>'+esc(y)+'</span>'));}}
    kon(d);});var oz=o.querySelector('.vzr-ozet b'),on=oz&&oz.nextSibling;if(on&&on.nodeType===3&&/^\s*·\s*/.test(on.textContent)) on.textContent=on.textContent.replace(/^\s*·\s*/,'');[].forEach.call(o.querySelectorAll('.vzr-yk'),kon);}
  izle(o,boya,{childList:true,subtree:true});boya();
})();

/* ---- kartlar ekrana girince yaylanarak konar ---- */
var io=!still&&window.IntersectionObserver?new IntersectionObserver(function(L){L.forEach(function(e){if(!e.isIntersecting) return;io.unobserve(e.target);e.target.classList.remove('us-bek');e.target.classList.add('us-kon');e.target.addEventListener('animationend',function f(v){if(v.target===e.target){e.target.classList.remove('us-kon');e.target.removeEventListener('animationend',f);}});});},{rootMargin:'0px 0px -6% 0px'}):null;
function kon(n){if(!io||n.usK) return;n.usK=1;n.classList.add('us-bek');io.observe(n);}
Object.keys(P).forEach(function(k){if(k!=='home') [].forEach.call(P[k].querySelectorAll(':scope>.card:not(.vzr),:scope>div>.card,:scope>details,:scope>.kzb'),kon);});

/* ---- menü simgeleri ---- */
(function(){var I={vize:'<rect x="5" y="2.500" width="14" height="19" rx="2.200"/><circle cx="12" cy="10" r="3.400"/><path d="M8.600 10h6.800M12 6.600c-1.200 1-1.200 5.800 0 6.800M12 6.600c1.200 1 1.200 5.800 0 6.800M9 17h6"/>',vizeli:'<rect x="3.500" y="8" width="17" height="12" rx="3"/><path d="M8.500 8V5.500a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2V8M9 12v4M15 12v4"/>'};
  Object.keys(I).forEach(function(k){var s='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+I[k]+'</svg>';
    [].forEach.call(document.querySelectorAll('.vz-bb [data-a="md:'+k+'"] .bi,.vz-md[data-md="'+k+'"] .ic,.vzm-b[data-mode="'+k+'"] .vzm-i'),function(e){e.innerHTML=s;});});
  /* Vize al: bordo pasaport, altın çizgili (renkli, her yerde aynı) */
  var pp='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.500" width="14" height="19" rx="2.200" fill="#8a1c2c"/><g fill="none" stroke="#f2c14e" stroke-width="1.500" stroke-linecap="round"><circle cx="12" cy="10" r="3.400"/><path d="M8.600 10h6.800M12 6.600c-1.200 1-1.200 5.800 0 6.800M12 6.600c1.200 1 1.200 5.800 0 6.800M9 17h6"/></g></svg>';
  [].forEach.call(document.querySelectorAll('.vz-bb [data-a="md:vize"] .bi,.vz-md[data-md="vize"] .ic,.vzm-b[data-mode="vize"] .vzm-i'),function(e){e.innerHTML=pp;});
  /* Renkli alt menü takımı (2 Oca, Ümit): Vizeli valiz, Bilet biniş kartı, Radar koyu radar, Tümü dört kare */
  var RK={vizeli:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5v4M9.5 1.5h5" stroke="#2a1454" stroke-width="1.8" stroke-linecap="round"/><rect x="5.5" y="5.5" width="13" height="14" rx="3" fill="#ff9d8f"/><path d="M9 8.5v8M15 8.5v8" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/><circle cx="8" cy="21.2" r="1.4" fill="#2a1454"/><circle cx="16" cy="21.2" r="1.4" fill="#2a1454"/><circle cx="15.5" cy="15" r="2" fill="#ffc93c"/></svg>',
    ucak:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z" fill="#2563eb"/><path d="M15 7.5v10" stroke="#fff" stroke-width="1.3" stroke-dasharray="1.6 1.6"/><path d="M6.2 13.6l5.6-1.9M9.6 10.4l1.2 2.6" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><circle cx="18" cy="12.5" r="1.1" fill="#ffc93c"/></svg>',
    plan:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.500" fill="#2a1454" stroke="#fff" stroke-width="1"/><circle cx="12" cy="12" r="6" fill="none" stroke="#6a35c9" stroke-width="1.300"/><path d="M12 12 12 2.500A9.500 9.500 0 0 1 20.200 7.200z" fill="#ffc93c" opacity=".9"/><circle cx="12" cy="12" r="1.600" fill="#ffc93c"/><circle cx="8" cy="15.500" r="1.300" fill="#0fa971"/><circle cx="16" cy="16" r="1.100" fill="#ee7a12"/></svg>',
    all:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2.200" fill="#ffc93c"/><rect x="13" y="3" width="8" height="8" rx="2.200" fill="#ff9d8f"/><rect x="3" y="13" width="8" height="8" rx="2.200" fill="#7fd6e8"/><rect x="13" y="13" width="8" height="8" rx="2.200" fill="#6a35c9"/></svg>'};
  [].forEach.call(document.querySelectorAll('.vz-bb [data-a="md:vizeli"] .bi,.vz-md[data-md="vizeli"] .ic,.vzm-b[data-mode="vizeli"] .vzm-i'),function(e){e.innerHTML=RK.vizeli;});
  [['tab:ucak','ucak'],['tab:plan','plan'],['all','all']].forEach(function(k){var e=document.querySelector('.vz-bb [data-a="'+k[0]+'"] .bi');if(e) e.innerHTML=RK[k[1]];});
  /* Profil: yuvarlak içinde kişi; alt menüde ve Tümü'deki Hesabım satırında aynı simge */
  var PRF='#a9e59a',pr='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="'+PRF+'"/><circle cx="12" cy="9.800" r="3.300" fill="#2a1454"/><path d="M6 18.600a6.800 6.800 0 0 1 12 0A9.900 9.900 0 0 1 12 22a9.900 9.900 0 0 1-6-3.400z" fill="#2a1454"/></svg>';
  [].forEach.call(document.querySelectorAll('.vz-bb [data-a="prof"] .bi,nav.tabs .vz-acc .ic'),function(e){e.innerHTML=pr;});})();

/* ---- sol menü: duraklardan geçen yol, uçak seçili durağa yoldan uçar ---- */
(function(){
  var nav=document.querySelector('nav.tabs');if(!nav||!nav.querySelector('.vz-md')) return;
  var yol=el('<svg id="us-yol" aria-hidden="true"><path class="n"/><path class="g"/></svg>'),pil=el('<span id="us-pil" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M22 3 2 11l6.500 2.500z" fill="#fff"/><path d="M22 3 8.500 13.500 11 21z" fill="#ffc93c"/></svg></span>');
  var gun=nav.querySelector('.vz-tog svg');gun=el('<span id="us-gun" aria-hidden="true">'+(gun?gun.outerHTML:'')+'</span>');
  nav.insertBefore(gun,nav.firstChild);nav.insertBefore(yol,nav.firstChild);nav.appendChild(pil);
  var D=[],YL=null,n=yol.firstChild,g=yol.lastChild,son=-1,z=0,ilkY=1,imza='';
  [].forEach.call(nav.querySelectorAll('.tab'),function(t){var k=t.getAttribute('data-tab'),r=k&&W[k]?W[k][0]:t.getAttribute('data-md')?'#ffc93c':'#fff';t.style.setProperty('--d',r);var l=t.querySelector('.lb');if(l) t.setAttribute('title',l.textContent);});
  function ciz(){D=[].filter.call(nav.querySelectorAll('.tab'),function(t){return !t.hidden&&t.offsetHeight;});if(!D.length) return;if(innerWidth<641) return tel();
    var P2=D.map(function(t,i){var md=t.classList.contains('vz-md'),x=md?0:(i%2?7:-7);t.style.setProperty('--x',x+'px');return [33+x,t.offsetTop+t.offsetHeight/2];});
    cek(P2,function(a,p){var m=(a[1]+p[1])/2;return 'C'+a[0]+' '+m+' '+p[0]+' '+m+' '+p.join(' ');});}
  /* telefon: 4'lü sıralar, yol yılan gibi kıvrılır; yarım kalan sıranın boş köşesinden güneşin yanından geçer */
  function tel(){var G=[],yon=1,ara={},bos=null;[].forEach.call(nav.children,function(c){if(c.classList.contains('vz-md')||c.classList.contains('vz-gh')) G.push({b:c,t:[]});else if(G.length&&D.indexOf(c)>=0) G[G.length-1].t.push(c);});
    var sr=1;G.forEach(function(q){q.b.style.gridRow=String(++sr);q.t.forEach(function(t,i){var k=i%4;if(!k) sr++;t.style.gridRow=String(sr);t.style.gridColumn=String(yon>0?k+1:4-k);if(k===3||i===q.t.length-1){if(k<3){ara[D.indexOf(t)]=yon;if(!bos) bos=[t,yon];}yon=-yon;}});});
    var w=nav.clientWidth-28,x=function(k){return 14+w*(k+.5)/4;},P2=D.map(function(t){var c=t.querySelector('.ic');return [t.offsetLeft+c.offsetLeft+c.offsetWidth/2,t.offsetTop+c.offsetTop+c.offsetHeight/2];});
    if(bos){var by=P2[D.indexOf(bos[0])][1];gun.style.transform='translate('+(x(bos[1]>0?3:0)-27)+'px,'+(by-27)+'px)';}gun.style.display=bos?'':'none';
    cek(P2,function(a,p,i){if(ara[i]){var e=x(ara[i]>0?3:0);return 'L'+e+' '+a[1]+(p[1]-a[1]>8?'C'+e+' '+(a[1]+40)+' '+p[0]+' '+(p[1]-40)+' '+p.join(' '):'');}
      if(Math.abs(a[1]-p[1])<8) return 'Q'+(a[0]+p[0])/2+' '+(a[1]-12)+' '+p.join(' ');
      if(Math.abs(a[0]-p[0])<30){var s=(a[0]>innerWidth/2?1:-1)*(D[i].classList.contains('vz-md')||D[i+1].classList.contains('vz-md')?0:52);return 'C'+(a[0]+s)+' '+(a[1]+22)+' '+(p[0]+s)+' '+(p[1]-22)+' '+p.join(' ');}
      var m=(a[1]+p[1])/2;return 'C'+a[0]+' '+m+' '+p[0]+' '+m+' '+p.join(' ');});}
  function cek(P2,egri){var im=innerWidth+'|'+P2.join('|');if(im===imza) return;imza=im;
    var par=['M'+P2[0].join(' ')];P2.slice(1).forEach(function(p,i){par.push(egri(P2[i],p,i));});
    var d=par.join('');yol.setAttribute('height',P2[P2.length-1][1]+20);n.setAttribute('d',d);
    var L=[0];for(var i=1;i<par.length;i++){g.setAttribute('d','M'+P2[i-1].join(' ')+par[i]);L.push(L[i-1]+g.getTotalLength());}
    g.setAttribute('d',d);YL=L;pil.style.offsetPath='path("'+d+'")';son=-1;ilkY=1;git2();}
  function git2(){if(!YL) return;var t=nav.querySelector('.tab[aria-selected="true"]')||nav.querySelector('.vz-md.sel'),i=D.indexOf(t);pil.style.visibility=i<0?'hidden':'';if(i<0){g.style.strokeDasharray='0 9999';son=-1;ilkY=1;return;}
    if(i===son) return;var T=YL[YL.length-1];
    if(ilkY){pil.style.transition=g.style.transition='none';}
    else if(!still){pil.className=innerWidth<641?'':i>son?'asagi':'yukari';clearTimeout(z);z=setTimeout(function(){pil.classList.remove('asagi','yukari');},760);}
    pil.classList.toggle('kk',t.classList.contains('vz-md'));pil.style.offsetDistance=YL[i]+'px';g.style.strokeDasharray=T+' '+T;g.style.strokeDashoffset=T-YL[i];
    if(ilkY){void pil.offsetWidth;pil.style.transition=g.style.transition='';ilkY=0;}son=i;
    var y=t.offsetTop;if(nav.scrollHeight>nav.clientHeight+4&&(y<nav.scrollTop||y>nav.scrollTop+nav.clientHeight-50)) nav.scrollTo({top:y-nav.clientHeight/2,behavior:still?'auto':'smooth'});}
  new MutationObserver(function(){requestAnimationFrame(function(){ciz();git2();});}).observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-selected','class','hidden']});
  if(window.ResizeObserver) new ResizeObserver(ciz).observe(nav);addEventListener('resize',ciz);setTimeout(ciz,120);
})();

/* ---- güneş: her ekranda kendi yuvasına yaylanarak uçar ---- */
function kare(t){var dt=Math.min(2,(t-son)/16.7||1);son=t;requestAnimationFrame(kare);if(document.hidden) return;
  var y=(ek==='home'?hero:P[ek]).querySelector('.us-sl');if(!y) return;var b=y.getBoundingClientRect(),H={x:b.left+b.width/2,y:b.top+b.height/2,r:b.width};if(!b.width) return;
  if(ilk||still){S.x=H.x;S.y=H.y;S.r=H.r;ilk=0;}
  ['x','y','r'].forEach(function(k){var d=H[k]-S[k],v='v'+k;if(S.uc>t){S[v]=(S[v]+d*.03*dt)*Math.pow(.8,dt);S[k]+=S[v]*dt;}else{S[k]=Math.abs(S[v])>.4?S[k]+(S[v]=(S[v]+d*.05*dt)*Math.pow(.8,dt))*dt:lerp(S[k],H[k],Math.min(1,.6*dt));if(Math.abs(d)>160&&k!=='r') S[k]=H[k];}});
  if(tik[ek]) tik[ek](t);
  if(S.y<-S.r||S.y>innerHeight+S.r){sun.style.visibility='hidden';return;}sun.style.visibility='';
  S.lx=lerp(S.lx,S.tx,.1);S.ly=lerp(S.ly,S.ty,.1);S.uyku=lerp(S.uyku,ek==='atama'?1:0,.07);S.m=lerp(S.m==null?1:S.m,S.mood,.08);
  sun.style.transform='translate('+S.x+'px,'+(S.y+(still?0:Math.sin(t*.0013)*S.r*.02))+'px) scale('+S.r/100+')';
  gI.setAttribute('transform','rotate('+(still?0:t*.012%360)+' 50 50)');gG.setAttribute('transform','translate('+S.lx*6+' '+S.ly*5+')');
  var g=(t%4200<130&&!still)?.5:lerp(5,.9,S.uyku);eG[0].setAttribute('ry',g);eG[1].setAttribute('ry',g);
  var m=lerp(66+S.m*4,63,S.uyku),w=lerp(13,6,S.uyku);pA.setAttribute('d','M'+(50-w+S.lx*4)+' '+(57+S.ly*3)+'Q'+(50+S.lx*4)+' '+(m+6+S.ly*3)+' '+(50+w+S.lx*4)+' '+(57+S.ly*3));}
addEventListener('pointermove',function(e){var x=e.clientX-S.x,y=e.clientY-S.y,d=Math.max(140,Math.hypot(x,y));S.tx=x/d;S.ty=y/d;},{passive:true});
/* geri düğmesi aşağı kaydırırken çekilir, yukarı kaydırınca döner */
var sy=0;addEventListener('scroll',function(){var y=scrollY;if(Math.abs(y-sy)<6) return;B.classList.toggle('us-asagi',y>sy&&y>160);sy=y;},{passive:true});
/* yeni dünya güneşten açılır */
function git(i){if(i===ek||!BG[i]) return;var b=BG[i];Object.keys(BG).forEach(function(k){BG[k].style.zIndex=k===i?1:0;BG[k].style.visibility=k===i||k===ek?'visible':'hidden';});
  if(ek&&!still&&b.animate){var x=cl(S.x,0,innerWidth),y=cl(S.y,0,innerHeight);b.animate([{clipPath:'circle(0px at '+x+'px '+y+'px)'},{clipPath:'circle('+Math.hypot(innerWidth,innerHeight)*1.15+'px at '+x+'px '+y+'px)'}],{duration:850,easing:'cubic-bezier(.6,0,.2,1)'});}
  ek=i;S.uc=performance.now()+1100;S.tx=S.ty=0;B.setAttribute('data-ekran',i);if(W[i][1]) B.setAttribute('data-koyu','');else B.removeAttribute('data-koyu');
  cv.style.display=i==='home'?'':'none';yer.style.display=i==='home'||i==='ukusa'?'':'none';yer.style.background=i==='home'?'#fff1d3':'#a9dcff';if(!basla&&P[i]&&i!=='home') requestAnimationFrame(function(){scrollTo(0,0);});basla=0;if(i!=='evrak'&&i!=='arac') S.mood=1;}
function bak(){var k='home';Object.keys(P).forEach(function(q){if(q!=='home'&&!P[q].hidden) k=q;});git(k);}
Object.keys(P).forEach(function(k){new MutationObserver(bak).observe(P[k],{attributes:true,attributeFilter:['hidden']});});
/* Vize yolculuğu ↔ Vizeli oldum: ana sayfanın göğü güneşten açılır, geri dönünce güneşe kapanır */
(function(){var v=B.classList.contains('mode-vizeli'),an=null;gV.style.opacity=v?1:0;
  new MutationObserver(function(){var y=B.classList.contains('mode-vizeli');if(y===v) return;v=y;if(an){an.cancel();an=null;}
    if(still||!gV.animate||ek!=='home'){gV.style.opacity=y?1:0;return;}
    var x=cl(S.x,0,innerWidth),q=cl(S.y,0,innerHeight),R=Math.hypot(innerWidth,innerHeight)*1.15,k0='circle(0px at '+x+'px '+q+'px)',k1='circle('+R+'px at '+x+'px '+q+'px)';
    gV.style.opacity=1;an=gV.animate([{clipPath:y?k0:k1},{clipPath:y?k1:k0}],{duration:900,easing:'cubic-bezier(.6,0,.2,1)'});
    an.onfinish=function(){an=null;gV.style.opacity=v?1:0;};S.uc=performance.now()+1100;}).observe(B,{attributes:true,attributeFilter:['class']});})();
bak();requestAnimationFrame(kare);if(ek!=='home'){var bas0=function(){setTimeout(function(){scrollTo(0,0);},80);};if(document.readyState==='complete') bas0();else addEventListener('load',bas0);}if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){YOL.forEach(function(y){y.ciz();});});
})();

/* Radar: arama takvimi (ay tablosu) ayrı bölüm değil, "Ne zaman başvurmalıyım?" kartının parçası */
(function(){
  var tkv=document.getElementById('tkv'),pn=document.getElementById('pnot');if(!tkv||!pn) return;
  var kart=pn.closest('.card');if(!kart||kart.contains(tkv)) return;
  var ac=tkv.nextElementSibling&&tkv.nextElementSibling.classList.contains('ozet-ac')?tkv.nextElementSibling:null;
  tkv.classList.add('tkv-ic');kart.appendChild(tkv);if(ac) kart.appendChild(ac);
  var k=tkv.querySelector('.tkh .kick2');if(k) k.remove();
  var h=document.getElementById('tkvH');if(h) h.textContent='Aylara göre arama takvimi';
  var c=tkv.querySelector('.tkcta');if(c) c.remove();
})();
