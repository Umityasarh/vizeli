/* Vizeli ölçüm: çerezsiz.
   1) Cloudflare Web Analytics: CF_TOKEN doluysa yüklenir. Jeton Cloudflare panelinden alınır
      (Analytics & Logs > Web Analytics > Add a site > vizeli.online; DNS değişikliği gerekmez).
   2) Ortak kartı tıklama sayacı: ortaklık bağlantısına (rel="sponsored") ya da data-tk taşıyan
      bağlantıya tıklanınca kendi sunucumuzda günlük toplam sayılır: gün, hangi ortak, sitenin hangi bölümü.
      Çerez, IP adresi ya da kişiye bağlanan bir kimlik saklanmaz (api/sayac.php). */
(function(){
  var CF_TOKEN='1c3252c18aa1486c993ea3aad257c35f';
  try{
    if(CF_TOKEN&&/(^|\.)vizeli\.online$/.test(location.hostname)){
      var s=document.createElement('script'); s.defer=true; s.src='https://static.cloudflareinsights.com/beacon.min.js';
      s.setAttribute('data-cf-beacon',JSON.stringify({token:CF_TOKEN,spa:false})); document.head.appendChild(s);
    }
  }catch(e){}
  function hedef(a){
    if(a.getAttribute('data-tk')) return a.getAttribute('data-tk');
    try{
      var u=new URL(a.href,location.href), h=u.hostname;
      if(/(^|\.)tp\.media$/.test(h)&&u.searchParams.get('u')) h=new URL(u.searchParams.get('u')).hostname;
      h=h.replace(/^www\./,'').replace(/\.tpk\.lu$/,'');
      var p=h.split('.'); if(p.length>2) h=p.slice(-2).join('.');
      return h;
    }catch(e){ return ''; }
  }
  function yer(a){
    var p=a.closest&&a.closest('[data-tky],section.panel,section[id]');
    if(!p) return location.pathname.replace(/\//g,'')||'ana';
    return (p.getAttribute('data-tky')||p.id||'').replace(/^p-/,'');
  }
  var son=0;
  document.addEventListener('click',function(ev){
    var a=ev.target&&ev.target.closest&&ev.target.closest('a[href]'); if(!a) return;
    var rel=(a.getAttribute('rel')||'').toLowerCase();
    if(!a.getAttribute('data-tk')&&rel.indexOf('sponsored')<0) return;
    var t=Date.now(); if(t-son<400) return; son=t;
    var k=hedef(a), y=yer(a); if(!k) return;
    try{ fetch('/api/sayac.php?t='+encodeURIComponent(k.toLowerCase().slice(0,40))+'&y='+encodeURIComponent(y.toLowerCase().slice(0,20)),{keepalive:true,credentials:'omit'}).catch(function(){}); }catch(e){}
  },true);
})();
