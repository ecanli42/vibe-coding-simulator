const el = id => document.getElementById(id);
const fmt = (x, digits=0) => x.toLocaleString('tr-TR', {maximumFractionDigits:digits});
const label = id => el(id).selectedOptions[0].textContent;
let depth = 1, count = 1, pinned, current;
const names = ['Süre', 'Maliyet', 'Risk', 'Kontrol'];
const hints = [
  'Süre aşıldı. İşleri paralel dağıtın veya ana ajanın düşünme süresini azaltın.',
  'Bütçe aşıldı. Ekonomik modeli veya daha az görev aktarımını deneyin.',
  'Risk yüksek. Deney verileri üzerinde işlem yapmadan önce insan onayı isteyin.',
  'Kontrol puanı düşük. Düşünme düzeyini veya model kapasitesini artırın.'
];
function draw(r) {
  const unit = Math.ceil(r.minutes / 4);
  const scale = x => 100 * x / (unit * 4) + '%';
  const ticks = [0,1,2,3,4].map(i=>'<span>'+fmt(i*unit)+'</span>').join('');
  let chart = '<div class="row">Dakika<div class="axis">'+ticks+'</div></div>';
  r.rows.forEach((jobs,i)=>{
    let bars = '';
    for (const [name,start,duration,type] of jobs) {
      const info = name+' · '+fmt(start,2)+' – '+fmt(start+duration,2)+' dk';
      bars += '<span class="bar t'+type+'" style="left:'+scale(start)+';width:'+scale(duration)+'" title="'+info+'" aria-label="'+info+'">'+name+'</span>';
    }
    chart += '<div class="row">'+(i?'Alt ajan '+i:'Ana ajan')+'<div class="track">'+bars+'</div></div>';
  });
  el('chart').innerHTML = chart;
}
function render(){
  const mission = el('mission').selectedIndex;
  const r = calculate({mission, count, depth, model:el('model').selectedIndex, policy:el('policy').selectedIndex});
  for (const b of document.querySelectorAll('.group button')) {
    b.setAttribute('aria-pressed', b.dataset.count !== undefined ? +b.dataset.count===count : +b.dataset.depth===depth);
  }
  const desc = [label('model'), ['Hızlı','Dengeli','Derin'][depth], count+' alt ajan', label('policy')].join(' · ');
  const values = [fmt(r.minutes,2)+' dk', fmt(r.cost,3)+' $', r.risk, r.checks];
  const goals = limits[mission].map((x,i)=>(i===3?'≥ ':'≤ ')+fmt(x,3));
  const summary = names.map((n,i)=>n+' '+values[i]+' (hedef '+goals[i]+')').join(', ');
  current = {r,desc,summary};
  el('stats').innerHTML = names.map((n,i)=>'<div class="'+(r.passed[i]?'good':'bad')+'">'+n+'<strong>'+values[i]+'</strong>'+(r.passed[i]?'✓ ':'✕ ')+goals[i]+'</div>').join('');
  el('status').textContent = r.ok?'✓ Hedeflere ulaştınız':r.passed.filter(Boolean).length+' / 4 hedef';
  el('status').className = r.ok?'good':'bad';
  el('risk').textContent = 'Veri kaybı riski · %'+r.risk+' × 100 = '+r.risk+' puan';
  el('rate').textContent = fmt(r.tokens)+' token · Ort. '+fmt(r.tokens/r.minutes)+' token/dk';
  el('tip').textContent = r.ok?'Tüm sınırlar sağlandı. Aynı görevi daha az token ile tamamlayabilir misiniz?':hints.filter((_,i)=>!r.passed[i]).join(' ');
  draw(r);
  if (!pinned) {
    el('comparison').textContent = 'Mevcut planı sabitleyin. Ardından bir ayarı değiştirip farkı gözlemleyin.';
  } else {
    const delta = (key,d=0) => {
      const diff = r[key]-pinned.r[key];
      return (diff>0?'+':'')+fmt(diff,d);
    };
    el('comparison').innerHTML = '<b>Sabit plan · '+pinned.desc+'</b><br>'+pinned.summary+' · '+fmt(pinned.r.tokens)+' token<p>Yeni planın farkı &nbsp; '+delta('minutes',2)+' dk &nbsp; / &nbsp; '+delta('cost',3)+' $ &nbsp; / &nbsp; '+delta('tokens')+' token &nbsp; / &nbsp; Risk '+delta('risk')+' &nbsp; / &nbsp; Kontrol '+delta('checks')+'</p>';
  }
}
for(const b of document.querySelectorAll('.group button')) b.onclick=()=>{
  if(b.dataset.count!==undefined) count=+b.dataset.count;
  else depth=+b.dataset.depth;
  render();
};
for(const s of document.querySelectorAll('select')) s.onchange=()=>{
  if(s.id==='mission') pinned=null;
  render();
};
el('pin').onclick=()=>{pinned=current;render()};
el('print').onclick=()=>window.print();
el('screen').onclick=async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{alert('Tam ekran için F11 tuşunu kullanın.')}
};
document.onfullscreenchange=()=>el('screen').textContent=document.fullscreenElement?'Tam ekrandan çık':'Tam ekran';
el('save').onclick=()=>{
  const lines=['# V5 · '+label('mission'), 'Temsilî sınıf simülasyonu. Kod çalıştırılmadı.'];
  function add(title,plan){
    lines.push('', '## '+title,plan.desc,plan.summary,fmt(plan.r.tokens)+' token',plan.r.ok?'Tüm hedefler sağlandı.':'Eksikler — '+names.filter((_,i)=>!plan.r.passed[i]).join(', '));
    plan.r.rows.forEach((jobs,i)=>lines.push('- '+(i?'Alt ajan '+i:'Ana ajan')+' — '+jobs.map(([name,t,d])=>name+' ('+fmt(t,2)+'–'+fmt(t+d,2)+' dk)').join(', ')));
  }
  if(pinned) add('Sabit plan',pinned);
  add('Güncel plan',current);
  lines.push('', '## Sıradaki adım', el('tip').textContent, 'Kaynak arşivini aç. Veri klasörünü değiştirme. dotnet run --project src/csharp-fvm-uygulamasi -- --test ile doğrula ve sonucu kaydet.');
  const a=document.createElement('a');
  a.download='V5-PLAN.md';
  a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/markdown;charset=utf-8'}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
render();
