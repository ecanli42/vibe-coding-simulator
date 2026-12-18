// Render locally. No player identity or leaderboard data goes into the PNG.
function exportCard(score,quality,risk,cost,time,en=false){
  const canvas=document.createElement('canvas');
  canvas.width=1200; canvas.height=630;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#081417'; ctx.fillRect(0,0,1200,630);
  const mint='#68edb4', white='#eefaf7';
  function line(text,x,y,size,color=white){
    ctx.fillStyle=color;
    ctx.font='bold '+size+'px "Segoe UI",sans-serif';
    ctx.fillText(text,x,y,1060);
  }
  line('❯_  VIBE CODING   /   09',65,86,32,mint);
  line(en?'My simulation score':'Simülasyon puanım',65,178,48);
  line(score,60,334,146,mint);
  const labels=en?['Quality','Risk','Cost','Time']:['Kalite','Risk','Maliyet','Süre'];
  const values=[quality+'%',risk+'/100','$'+cost.toFixed(2),time+(en?' min':' dk')];
  labels.forEach((s,i)=>{
    line(s,65+i*270,420,28,'#b5c9cc');
    line(values[i],65+i*270,480,42);
  });
  const base=new URL('../',location.href);
  line(base.protocol.startsWith('http')?base.href:'Selçuk Üniversitesi · Vibe Coding',65,578,26,mint);
  const link=document.createElement('a');
  link.download='vibe-coding-'+score+'.png';link.href=canvas.toDataURL();link.click();
}
