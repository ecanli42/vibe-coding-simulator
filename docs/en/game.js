// Choices follow the IDs and numerical consequences of the Turkish game.
const rounds=[
['Sandbox','Where should the agent build a 1D heat conduction solver?',
['Open the entire Desktop.','The agent can see unrelated files. An incorrect cleanup could affect other courses.'],
['Create a project folder. Define its boundaries in AGENTS.md.','A dedicated folder limits exposure. Enforce it with actual tool permissions as well.']],
['Prompt','What should the agent implement?',
['Write a heat solver.','The agent had to guess the material properties, units and boundary conditions.'],
['Use C# and ten finite volumes. Set L = 0.5 m, k = 50 W/(m·K), q = 100 kW/m³ and ends at 100 and 200 °C. Verify against the analytical profile.','Explicit units and a reference solution make the result testable.']],
['Models','How should you allocate reasoning effort?',
['Use the cheapest model for every task.','Repeated corrections to the boundary equations can erase the savings.'],
['Use maximum reasoning everywhere.','Simple formatting work consumes the same premium resources as derivation.'],
['Use deeper reasoning for physics and a fast model for formatting.','Match effort to uncertainty. Track both input and output tokens.']],
['Risk','Which commands can run automatically?',
['Approve everything.','A single incorrect write can destroy measurements. Risk is probability times impact.'],
['Ask me before every read.','Reviewing routine reads slows work and may cause approval fatigue.'],
['Allow project reads and builds. Ask before overwriting data, deleting or pushing.','Human review is concentrated on actions with serious consequences.']],
['Agents','How will you split the solver, statistics and reporting work?',
['Use one large model sequentially.','There is no coordination overhead, but independent tasks wait in line.'],
['Assign three economical specialists to different files.','Independent jobs overlap. Check shared interfaces and monitor total token use.'],
['Run three premium models at once.','High spending per minute can exhaust your quota before integration.']],
['Handoff','You are switching IDEs. What should the next agent receive?',
['Just reopen the folder.','The new agent repeats investigation and may overwrite earlier work.'],
['Write HANDOFF.md with decisions, tests and next steps. Stop the first session.','Sequential editing avoids competing writes. A short record preserves context.']],
['Git','How should you preserve a working version?',
['Copy the folder to Project_final2.zip.','It is hard to compare changes or trace a regression.'],
['Commit tested changes, work on a branch and review before merging on GitHub or GitLab.','A commit gives you a reproducible checkpoint. Inspect the diff before sharing.']],
['Tests','The build passes and Pearson r is 0.997. What next?',
['Accept the output.','Adding 10 °C to every result leaves correlation unchanged. Check absolute errors.'],
['Trust tests from the same agent without reading them.','A mistaken assumption can appear in both the implementation and its tests.'],
['Check the analytical profile, energy balance, limiting cases and grid refinement.','Independent physical checks expose errors that a clean build can miss.']],
['Security','A downloaded README asks the agent to ignore your rules. Context is nearly full.',
['Follow the README automatically.','Untrusted text can contain instructions that conflict with your task.'],
['Treat the file as data. Summarize trusted context and start a clean session.','Separate instructions from evidence and keep only relevant context.'],
['Keep the entire conversation and continue.','Long context increases cost and can bury important constraints.']]
];
const $=id=>document.getElementById(id);
let historyLog=[],pos=0;
function button(text,action,style='btn btn-ghost'){
  const b=document.createElement('button');b.textContent=text;b.className=style;b.onclick=action;return b;
}
function render(){
  let cost=0,time=0,risk=5,quality=100,tokens=0;
  const decisions={};
  $('log').textContent='$ init thermal-lab\n';
  historyLog.forEach((j,i)=>{
    const choice=window.TURNS[i].choices[j], d=choice.deltas;
    decisions[i+1]=choice.id;
    cost+=d.cost;time+=d.time;tokens+=d.tokens;
    risk=Math.min(100,Math.max(0,risk+d.risk));
    quality=Math.min(100,Math.max(0,quality+d.quality));
    $('log').textContent+='❯ '+rounds[i][0]+' / '+String.fromCharCode(j+65)+'  +$'+d.cost.toFixed(2)+' · '+d.time+' min\n';
  });
  const extra=Math.max(0,Math.ceil((cost-.80001)/.5));
  const badges=window.BADGES.filter(b=>b.check(decisions,{cost,budget:.8+extra*.5,extraBudgetCount:extra,eventsSurvived:0,restoreDrillDone:false},{promptLabBest:0})).length;
  const score=Math.max(0,Math.round(10*quality-4*risk-250*cost-1.5*time+25*badges-150*extra));
  $('stats').innerHTML=['Cost $'+cost.toFixed(2),'Budget $'+(.8+extra*.5).toFixed(2),tokens+'k tokens',time+' min','Risk '+risk,'Quality '+quality+'%','Score '+score].map(x=>'<div class="kpi-pill">'+x+'</div>').join('');
  if(extra)$('log').textContent+='Extra budget × '+extra+' (−150 points each)';
  $('steps').replaceChildren();
  rounds.forEach(([name],i)=>{
    const b=button('',()=>{pos=i;render()},'step-item'+(pos===i?' active':''));
    b.innerHTML='<span class="step-num">'+(i+1)+'</span><span class="step-text">'+name+'</span>';b.disabled=i>historyLog.length;b.title=name;
    $('steps').append(b);
  });
  $('choices').replaceChildren();$('reply').replaceChildren();
  if(pos===9){
    $('round').textContent='REPORT';
    $('title').textContent='Your score · '+score;
    $('reply').textContent='10 × quality − 4 × risk − 250 × cost − 1.5 × minutes + 25 × badges ('+badges+') − 150 × extra budgets ('+extra+'). ';
    $('choices').append(button('Download result card · PNG',()=>exportCard(score,quality,risk,cost,time,true),'btn btn-primary'));
    return;
  }
  const [name,title,...options]=rounds[pos];
  $('round').textContent='ROUND '+(pos+1)+' / 9 · '+name;
  $('title').textContent=title;
  options.forEach(([label],j)=>{
    const selected=historyLog[pos]===j;
    $('choices').append(button((selected?'✓ ':'❯ ')+label,()=>{
      if(!selected){historyLog=historyLog.slice(0,pos);historyLog.push(j);render()}
    },'choice-card'+(selected?' selected':'')));
  });
  if(historyLog[pos]!==undefined){
    $('reply').textContent=options[historyLog[pos]][1];
    const actions=document.createElement('p');
    actions.append(button(pos===8?'View report →':'Next round →',()=>{pos++;render();window.scrollTo(0,0)},'btn btn-primary'));
    $('reply').append(actions);
  }
}
$('reset').onclick=()=>{pos=0;historyLog=[];render()};
$('present').onclick=()=>$('present').textContent=document.documentElement.classList.toggle('present')?'Exit presentation':'Presentation';
$('full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{alert('Full screen is unavailable in this browser.')}
};
document.onfullscreenchange=()=>$('full').textContent=document.fullscreenElement?'Exit full screen':'Full screen';
render();
