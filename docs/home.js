const $ = id => document.getElementById(id);
const english = new URLSearchParams(location.search).get('lang')==='en';
if(english){
  document.documentElement.lang='en';
  document.title='Vibe Coding Simulator · Selçuk University';
  document.querySelectorAll('[data-en]').forEach(node=>node.textContent=node.dataset.en);
  $('lang').textContent='TR';
  $('lang').href='index.html';
  document.querySelectorAll('[data-path]').forEach(a=>a.href='en/'+a.dataset.path+'.html');
}

// Analytical profile for L=0.5 m, k=50 W/(m K), q=100000 W/m³.
function draw(){
  const temperature=x=>100+200*x+1000*x*(.5-x);
  const y=t=>180-(t-100)*1.12;
  let svg='<g fill="#aac1c3" font-size="14">';
  for(let t=100;t<=220;t+=40){
    svg+='<text x="2" y="'+(y(t)+5)+'">'+t+'°</text><path stroke="#24383b" d="M52 '+y(t)+'h440"/>';
  }
  let path='';
  for(let i=0;i<=100;i++) path+=(i?'L':'M')+(52+4.4*i)+' '+y(temperature(i/200));
  svg+='<path d="'+path+'" stroke="#68edb4" stroke-width="3" fill="none"/>';
  for(let i=0;i<10;i++){
    const t=temperature((i+.5)/20)+.625;
    const x=52+44*i;
    const color='hsl('+(195-(t-100)*1.48)+' 85% 66%)';
    svg+='<circle cx="'+(x+22)+'" cy="'+y(t)+'" r="5" fill="'+color+'" stroke="#081417" stroke-width="2"/>';
    svg+='<rect x="'+x+'" y="201" width="42" height="23" rx="3" fill="'+color+'"/>';
  }
  $('plot').innerHTML=svg+'<text x="52" y="247">0 m</text><text x="490" text-anchor="end" y="247">'+(english?'0.5':'0,5')+' m</text></g>';
}
draw();
$('about').onclick=()=>$('info').showModal();
$('qr').onclick=()=>{
  const online=/^https?:$/.test(location.protocol);
  $('download').hidden=!online;
  $('address').textContent=online?location.href:(english?'Open the published page to get its QR code.':'QR kodu için yayındaki sayfayı açın. Yerel dosya yolu paylaşılmaz.');
  if(online){
    const qr=qrcode(0,'M');
    qr.addData(new URL(english?'./?lang=en':'./',location.href).href);
    qr.make();
    const n=qr.getModuleCount(), canvas=document.createElement('canvas');
    canvas.width=canvas.height=(n+8)*10;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='black';
    for(let i=0;i<n;i++) for(let j=0;j<n;j++) if(qr.isDark(i,j)) ctx.fillRect((j+4)*10,(i+4)*10,10,10);
    const img=new Image();
    img.alt='QR';img.src=canvas.toDataURL();
    $('code').replaceChildren(img);
    $('download').href=img.src;
  }
  $('share').showModal();
};
let timer, remaining, deadline, paused;
const guide=$('guide');
function launch(){
  clearInterval(timer);
  guide.close();
  location.href=english?'en/index.html':'sim/index.html';
}
function tick(){
  if(paused)return;
  remaining=Math.max(0,deadline-performance.now());
  $('timer').textContent=Math.ceil(remaining/1000);
  guide.querySelector('progress').value=remaining/1000;
  if(remaining===0)launch();
}
function setPaused(value){
  paused=value;
  $('pause').textContent=paused?(english?'Resume':'Sürdür'):(english?'Pause':'Duraklat');
  deadline=performance.now()+remaining;
}
$('play').onclick=()=>{
  remaining=10000;
  setPaused(false);
  guide.showModal();
  tick();
  timer=setInterval(tick,80);
};
guide.onclose=()=>clearInterval(timer);
$('pause').onclick=()=>setPaused(!paused);
$('skip').onclick=launch;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&guide.open)setPaused(true)});
