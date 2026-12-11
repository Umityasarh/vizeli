const $=s=>document.querySelector(s);
const MON=["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const DAYS=["Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi","Pazar"];
const KIND={open:"Randevu açıldı",waitlist:"Bekleme listesi",seen:"Açık görüldü"};
let S=null,E=[];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const todayIso=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Istanbul"});
function fmtD(iso){const b=iso.split("-");return b.length===2?`${MON[+b[1]-1]} ${b[0]}`:`${+b[2]} ${MON[+b[1]-1].slice(0,3)}`}
function fmtDates(a){if(!a||!a.length)return'<span class="muted">belirtilmedi</span>';return a.slice(0,6).map(fmtD).join(", ")+(a.length>6?` +${a.length-6}`:"")}
function daysAgo(iso){const d=Math.round((new Date(todayIso())-new Date(iso.slice(0,10)))/864e5);return d<=0?"bugün":d===1?"dün":`${d} gün önce`}
function fmtWhen(iso){const t=new Date(iso);return t.toLocaleString("tr-TR",{timeZone:"Europe/Istanbul",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})}
function gapTxt(c){return c.mean_gap_days?`ortalama ${Math.round(c.mean_gap_days)} günde bir`:"—"}

async function init(){
  const bust=`?t=${Date.now()}`;
  [S,E]=await Promise.all([fetch("data/summary.json"+bust).then(r=>r.json()),fetch("data/events.json"+bust).then(r=>r.json())]);
  const cfg=await fetch("config.json").then(r=>r.json()).catch(()=>({}));
  if(cfg.telegram_channel){const a=$("#tg");a.hidden=false;a.href=`https://t.me/${cfg.telegram_channel.replace("@","")}`}
  $("#updated").textContent=`Son güncelleme: ${fmtWhen(S.generated_at)}`;
  const sel=$("#country");
  sel.innerHTML='<option value="">Tüm ülkeler</option>'+S.countries.map(c=>`<option value="${c.slug}">${esc(c.name)} · ${esc(c.operator)}</option>`).join("");
  sel.onchange=()=>{location.hash=sel.value};
  window.onhashchange=route; renderTable(); route();
}

function renderTable(){
  if(!S.countries.length){$("#rows").innerHTML='<tr><td colspan="6" class="muted">Henüz veri yok.</td></tr>';return}
  $("#rows").innerHTML=S.countries.map(c=>{
    const d=daysAgo(c.last_posted_at);
    return `<tr class="clk" data-s="${c.slug}">
      <td><b>${esc(c.name)}</b><div class="small muted">${esc(c.operator)}</div></td>
      <td><span class="${d==="bugün"?"fresh":""}">${d}</span><div class="small"><span class="pill p-${c.last_kind}">${KIND[c.last_kind]}</span></div></td>
      <td>${esc(c.last_cities.join(", "))||'<span class="muted">—</span>'}</td>
      <td>${fmtDates(c.last_dates)}</td>
      <td>${gapTxt(c)}<div class="small muted">${c.open_count} açılış günü</div></td>
      <td>${c.next_estimate?fmtD(c.next_estimate):'<span class="muted small">yeterli veri yok</span>'}</td></tr>`}).join("");
  document.querySelectorAll("tr.clk").forEach(tr=>tr.onclick=()=>{location.hash=tr.dataset.s});
}

function route(){
  const slug=location.hash.slice(1); $("#country").value=slug;
  const c=S.countries.find(x=>x.slug===slug);
  $("#detail").hidden=!c; if(!c)return;
  $("#dTitle").textContent=`${c.name} (${c.operator})`;
  $("#sLast").textContent=daysAgo(c.last_posted_at);
  $("#sLastSub").textContent=fmtWhen(c.last_posted_at);
  $("#sGap").textContent=gapTxt(c);
  $("#sGapSub").textContent=c.mean_gap_days?`Ortalama ${c.mean_gap_days} gün · son 30 günde ${c.last_30_days} kez`:"Tahmin için en az 3 açılış günü gerekiyor";
  $("#sNext").textContent=c.next_estimate?fmtD(c.next_estimate):"—";
  $("#sWhen").textContent=c.top_weekday||"—";
  $("#sWhenSub").textContent=c.top_hour!=null?`En sık saat ${String(c.top_hour).padStart(2,"0")}:00 civarı`:"";
  const evs=E.filter(e=>e.country===slug);
  renderCalendar(evs,c.next_estimate);
  const mx=Math.max(1,...c.by_weekday);
  $("#wdBars").innerHTML=c.by_weekday.map((n,i)=>`<div><span>${DAYS[i]}</span><i style="width:${n/mx*100}%"></i><span>${n}</span></div>`).join("");
  const mh=Math.max(1,...c.by_hour);
  $("#hrBars").innerHTML=c.by_hour.map((n,h)=>`<div title="${h}:00 · ${n}"><i style="height:${n/mh*100}%"></i>${h%3===0?h:""}</div>`).join("");
  $("#events").innerHTML=evs.slice().reverse().slice(0,30).map(e=>`<li><span class="pill p-${e.kind}">${KIND[e.kind]}</span> ${fmtWhen(e.posted_at)}${e.cities.length?" · "+esc(e.cities.join(", ")):""} · ${fmtDates(e.dates)}</li>`).join("");
  $("#detail").scrollIntoView({behavior:"smooth"});
}

function renderCalendar(evs,next){
  const rank={seen:1,waitlist:2,open:3}, mark={};
  evs.forEach(e=>{const d=e.posted_at.slice(0,10);if(!mark[d]||rank[e.kind]>rank[mark[d]])mark[d]=e.kind});
  const t=todayIso(); const [ty,tm]=t.split("-").map(Number);
  let ahead=1;
  if(next){const [ny,nm]=next.split("-").map(Number);ahead=Math.min(6,Math.max(1,(ny-ty)*12+nm-tm))}
  let html="";
  for(let k=4;k>=-ahead;k--){
    let y=ty,m=tm-k; while(m<1){m+=12;y--} while(m>12){m-=12;y++}
    const first=new Date(Date.UTC(y,m-1,1)), n=new Date(Date.UTC(y,m,0)).getUTCDate();
    const pad=(first.getUTCDay()+6)%7;
    let cells=["Pt","Sa","Ça","Pe","Cu","Ct","Pz"].map(d=>`<span class="h">${d}</span>`).join("")+"<span class='e'></span>".repeat(pad);
    for(let d=1;d<=n;d++){const iso=`${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
      const tip=[iso,mark[iso]?KIND[mark[iso]]:"",iso===next?"Tahmini sonraki açılış":""].filter(Boolean).join(" · ");
      cells+=`<span class="${mark[iso]||""} ${iso===next?"next":""} ${iso===t?"today":""}" title="${tip}">${d}</span>`}
    html+=`<div class="month"><h4>${MON[m-1]} ${y}</h4><div class="days">${cells}</div></div>`;
  }
  $("#calendar").innerHTML=html;
}
init();
