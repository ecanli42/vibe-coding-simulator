const el = id => document.getElementById(id);
const fmt = (x, digits=0) => x.toLocaleString('en-US', {maximumFractionDigits:digits});
const label = id => el(id).selectedOptions[0].textContent;
let depth = 1, count = 1, pinned, current;
const names = ['Time', 'Cost', 'Risk', 'Checks'];
const hints = [
  'Time exceeded. Split tasks or reduce reasoning effort.',
  'Over budget. Try the economy model or fewer workers.',
  'High risk. Require human approval for experimental data changes.',
  'Too few checks. Increase reasoning effort or model capacity.'
];
function draw(r) {
  const unit = Math.ceil(r.minutes / 4);
  const scale = x => 100 * x / (unit * 4) + '%';
  const ticks = [0,1,2,3,4].map(i=>'<span>'+fmt(i*unit)+'</span>').join('');
  let chart = '<div class="row">Minutes<div class="axis">'+ticks+'</div></div>';
  r.rows.forEach((jobs,i)=>{
    let bars = '';
    for (const [name,start,duration,type] of jobs) {
      const info = name+' · '+fmt(start,2)+' – '+fmt(start+duration,2)+' min';
      bars += '<span class="bar t'+type+'" style="left:'+scale(start)+';width:'+scale(duration)+'" title="'+info+'" aria-label="'+info+'">'+name+'</span>';
    }
    chart += '<div class="row">'+(i?'Worker '+i:'Lead')+'<div class="track">'+bars+'</div></div>';
  });
  el('chart').innerHTML = chart;
}
function render(){
  const mission = el('mission').selectedIndex;
  const r = calculate({mission, count, depth, model:el('model').selectedIndex, policy:el('policy').selectedIndex});
  for (const b of document.querySelectorAll('.group button')) {
    b.setAttribute('aria-pressed', b.dataset.count !== undefined ? +b.dataset.count===count : +b.dataset.depth===depth);
  }
  const desc = [label('model'), ['Fast','Balanced','Deep'][depth], count+(count===1?' worker':' workers'), label('policy')].join(' · ');
  const values = [fmt(r.minutes,2)+' min', fmt(r.cost,3)+' $', r.risk, r.checks];
  const goals = limits[mission].map((x,i)=>(i===3?'≥ ':'≤ ')+fmt(x,3));
  const summary = names.map((n,i)=>n+' '+values[i]+' (target '+goals[i]+')').join(', ');
  current = {r,desc,summary};
  el('stats').innerHTML = names.map((n,i)=>'<div class="'+(r.passed[i]?'good':'bad')+'">'+n+'<strong>'+values[i]+'</strong>'+(r.passed[i]?'✓ ':'✕ ')+goals[i]+'</div>').join('');
  el('status').textContent = r.ok?'✓ All targets met':r.passed.filter(Boolean).length+' / 4 targets';
  el('status').className = r.ok?'good':'bad';
  el('risk').textContent = 'Data loss risk · '+r.risk+'% × 100 = '+r.risk+' points';
  el('rate').textContent = fmt(r.tokens)+' token · Avg. '+fmt(r.tokens/r.minutes)+' tokens/min';
  el('tip').textContent = r.ok?'All targets met. Could you use fewer tokens?':hints.filter((_,i)=>!r.passed[i]).join(' ');
  draw(r);
  if (!pinned) {
    el('comparison').textContent = 'Pin the current plan, then change one setting to see the difference.';
  } else {
    const delta = (key,d=0) => {
      const diff = r[key]-pinned.r[key];
      return (diff>0?'+':'')+fmt(diff,d);
    };
    el('comparison').innerHTML = '<b>Pinned plan · '+pinned.desc+'</b><br>'+pinned.summary+' · '+fmt(pinned.r.tokens)+' token<p>Change &nbsp; '+delta('minutes',2)+' min &nbsp; / &nbsp; '+delta('cost',3)+' $ &nbsp; / &nbsp; '+delta('tokens')+' token &nbsp; / &nbsp; Risk '+delta('risk')+' &nbsp; / &nbsp; Checks '+delta('checks')+'</p>';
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
  }catch{alert('Try F11 for full screen.')}
};
document.onfullscreenchange=()=>el('screen').textContent=document.fullscreenElement?'Exit full screen':'Full screen';
el('save').onclick=()=>{
  const lines=['# V5 · '+label('mission'), 'Class simulation. No code was executed.'];
  function add(title,plan){
    lines.push('', '## '+title,plan.desc,plan.summary,fmt(plan.r.tokens)+' token',plan.r.ok?'All targets met.':'Missed targets — '+names.filter((_,i)=>!plan.r.passed[i]).join(', '));
    plan.r.rows.forEach((jobs,i)=>lines.push('- '+(i?'Worker '+i:'Lead')+' — '+jobs.map(([name,t,d])=>name+' ('+fmt(t,2)+'–'+fmt(t+d,2)+' min)').join(', ')));
  }
  if(pinned) add('Pinned plan',pinned);
  add('Current plan',current);
  lines.push('', '## Next step', el('tip').textContent, 'Extract the source archive. Preserve the data folder. dotnet run --project src/csharp-fvm-uygulamasi -- --test — verify and record the result.');
  const a=document.createElement('a');
  a.download='V5-PLAN.md';
  a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/markdown;charset=utf-8'}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
render();
