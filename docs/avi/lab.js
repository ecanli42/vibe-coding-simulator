const cases=[
["Sınır koşulu","İlk hücrenin merkezi duvardan ne kadar uzakta?","double duvarMesafesi = dx;",["dx * 2","dx / 2","dx / 3"],[2,.5,1/3],1,"Merkez ile duvar arasındaki mesafe Δx/2 olduğundan duvar iletkenliği 2k/Δx olur."],
["Kaynak terimi","Birim kesit alanı başına bir hücrede ne kadar ısı üretilir?","double kaynak = q * L;",["q * dx","q * dx / 2","q * L / (N + 1)"],[1,.5,0],0,"Hacimsel üretimi hücre kalınlığıyla çarparız. N hücrenin toplamı q‴L olmalıdır."],
["Korelasyon","r neredeyse 1 iken sıcaklıklar neden hatalı?","double rapor = T[i] + 10;",["T[i] - 10","T[i] * 1.05","T[i]"],[-10,1.05,0],2,"Sabit bir kayma veya pozitif ölçekleme Pearson r değerini değiştirmez. Ham sıcaklığı raporlayıp mutlak hatayı da denetleyin."]];

function solve(n,c,j){
 const dx=.5/n,g=50/dx,a=cases[c][4][j];
 const wall=g/(c===0?(j<0?1:a):.5);
 const source=1e5*(c!==1?dx:j<0?.5:j===2?.5/(n+1):dx*a);
 const t=Array(n).fill(150), exact=x=>100+200*x+1000*x*(.5-x);
 let iter=0,change=Infinity;
 while(change>=1e-9 && iter<50000){
   change=0;
   for(let i=0;i<n;i++){
     const w=i===0?wall:g,e=i===n-1?wall:g;
     const value=(w*(i===0?100:t[i-1])+e*(i===n-1?200:t[i+1])+source)/(w+e);
     change=Math.max(change,Math.abs(value-t[i]));
     t[i]=value;
   }
   iter++;
 }
 const y=t.map(v=>c!==2?v:j<0?v+10:j===1?v*a:v+a);
 const ref=y.map((_,i)=>exact((i+.5)*dx));
 const err=Math.max(...y.map((v,i)=>Math.abs(v-ref[i])));
 function center(values){const mean=values.reduce((s,v)=>s+v,0)/n;return values.map(v=>v-mean)}
 const dot=(u,v)=>u.reduce((s,x,i)=>s+x*v[i],0),u=center(y),v=center(ref);
 return {y,exact,err,iter,r:dot(u,v)/Math.sqrt(dot(u,u)*dot(v,v)),pass:change<1e-9&&err<=65/n**2+.0001};
}
if(typeof document!=='undefined'){
const $=id=>document.getElementById(id),fmt=(v,d=3)=>v.toFixed(d).replace('.',',');
const state=cases.map(()=>({votes:[0,0,0],pick:-1,j:-1,log:[],ok:false}));
let c=0;
function graph(){
 const n=+$('mesh').value,s=solve(n,c,state[c].j);
 const top=Math.ceil(Math.max(225,...s.y)/50)*50,base=Math.floor(Math.min(90,...s.y)/50)*50;
 const X=x=>54+940*x,Y=t=>246-202*(t-base)/(top-base);
 let svg='<svg viewBox="0 0 550 290" role="img" aria-label="Analitik ve hesaplanan sıcaklıkların konuma göre değişimi"><g font-family="Segoe UI" font-size="15" fill="#385267"><text x="5" y="21">°C</text><text x="115" y="21" fill="#006b61">━ Analitik</text><text x="290" y="21" fill="#b84b16">● Hesaplanan</text>';
 for(let i=0;i<=4;i++){
 const v=base+i*(top-base)/4,y=Y(v);
 svg+='<path stroke="#dae3e7" d="M54 '+y+'H524"/><text text-anchor="end" x="49" y="'+(y+5)+'">'+Number(v.toFixed(1)).toLocaleString('tr')+'</text>';
 }
 for(let i=0;i<=5;i++)svg+='<text text-anchor="middle" x="'+X(i/10)+'" y="269">'+fmt(i/10,1)+'</text>';
 svg+='<text x="270" y="288">x (m)</text></g><polyline stroke="#006b61" stroke-width="3" fill="none" points="'+Array.from({length:101},(_,i)=>X(i/200)+','+Y(s.exact(i/200))).join(' ')+'"/>';
 s.y.forEach((t,i)=>svg+='<circle cx="'+X((i+.5)*.5/n)+'" cy="'+Y(t)+'" r="4.5" fill="#d46222" stroke="white"><title>Hücre '+(i+1)+' · '+fmt(t)+' °C</title></circle>');
 $('plot').innerHTML=svg+'</svg>';
 $('stats').innerHTML=' <div>Maks. hata<b>'+fmt(s.err)+' °C</b></div><div>Pearson r<b>'+fmt(s.r,5)+'</b></div><div>İterasyon<b>'+s.iter+'</b></div>';
}
function render(){
 const [title,q,line,options,values,key,why]=cases[c],s=state[c];
 $('progress').textContent=state.filter(v=>v.ok).length+' / 3 vaka çözüldü';
 $('cases').replaceChildren();
 cases.forEach((v,i)=>{let b=document.createElement('button');b.textContent='0'+(i+1)+'　'+v[0]+(state[i].ok?' ✓':'');b.className=i===c?'active':'';b.onclick=()=>{c=i;render()};$('cases').append(b)});
 $('label').textContent=s.j<0?'AJANIN İLK KODU':'DENENEN SATIR · '+'ABC'[s.j];
 $('question').textContent=q;
 $('snippet').textContent=s.j<0?line:line.split('=')[0]+'= '+options[s.j]+';';
 $('options').replaceChildren();
 function count(){$('count').textContent=s.votes.reduce((a,b)=>a+b,0)+' oy'}
 options.forEach((v,i)=>{
 const row=document.createElement('div'),b=document.createElement('button'),input=document.createElement('input');
 row.className='choice';b.textContent='ABC'[i]+'   '+v;b.setAttribute('aria-pressed',i===s.pick);
 b.onclick=()=>{s.pick=i;render()};
 input.type='number';input.min=0;input.max=999;input.value=s.votes[i];input.setAttribute('aria-label','ABC'[i]+' oy sayısı');
 input.oninput=()=>{s.votes[i]=Math.min(999,Math.max(0,Math.floor(+input.value)));count()};input.onchange=()=>input.value=s.votes[i];
 row.append(b,input);$('options').append(row)
 });count();
 $('test').disabled=s.pick<0;
 $('feedback').className=s.ok?'ok':'';
 $('feedback').textContent=s.j<0?'Önce grafiği inceleyin. Bir satır seçip testi çalıştırın.':s.log.at(-1).result+' '+(s.ok?why:'Hata sınırı aşıldı. Birimleri ve hücre geometrisini kontrol edin.');
 $('next').textContent=c===2?'İlk vakaya dön':'Sonraki vaka →';graph()
}
$('test').onclick=()=>{
 const s=state[c];s.j=s.pick;
 const runs=[5,10,20,40].map(n=>solve(n,c,s.j));
 s.ok=runs.every(v=>v.pass);
 const result=runs.filter(v=>v.pass).length+'/4 geçti. N = 5, 10, 20, 40 için maksimum hatalar (°C) '+runs.map(v=>fmt(v.err,4)).join(' · ')+'.';
 s.log.push({result,j:s.j,votes:s.votes.join('/')});render()
};
$('mesh').onchange=graph;
$('reset').onclick=()=>{Object.assign(state[c],{j:-1,pick:-1,ok:false,votes:[0,0,0]});render()};
$('next').onclick=()=>{c=(c+1)%3;render()};
$('print').onclick=()=>window.print();
$('screen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{alert('Tam ekran için F11 tuşunu kullanın.')}};
document.onfullscreenchange=()=>$('screen').textContent=document.fullscreenElement?'Tam ekrandan çık':'Tam ekran';
$('save').onclick=()=>{
 let lines=['# V5 | Hata avı',new Date().toLocaleString('tr-TR'),'Tarayıcı deneyi. C# dosyaları değiştirilmedi. Oy sırası A/B/C.'];
 state.forEach((s,i)=>{lines.push('','## '+cases[i][0],cases[i][2],...s.log.map(l=>'- '+ 'ABC'[l.j]+' ('+cases[i][3][l.j]+'), oylar '+l.votes+' — '+l.result),s.ok?cases[i][6]:'Sıradaki görev — '+cases[i][1])});
 const a=document.createElement('a');a.download='V5-HATA-AVI.md';a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/markdown;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
};render()
}

