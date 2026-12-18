const assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,process.env.CODEX_MCP_NODE_PATH].filter(Boolean)}));
const fs=require('node:fs');
const root=__dirname+'/docs/';
const prefix='https://example.github.io/thermal/';
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const p=await browser.newPage({reducedMotion:'reduce',viewport:{width:1200,height:630}});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(4000);
 await p.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(!url.href.startsWith(prefix))return route.abort();
   const file=root+url.pathname.slice('/thermal/'.length);
   return route.fulfill({path:file.endsWith('/')?file+'index.html':file});
 });
 await p.goto(prefix);
 if(process.argv.includes('--preview')){
   await p.addStyleTag({content:'nav,footer,small{display:none!important}main{padding:18px 0}header{padding:14px 0}.go{font-size:20px}body{min-height:630px}h1{font-size:76px}'});
   await p.evaluate(()=>document.querySelector('.go').textContent='9 tur   /   1 mühendislik projesi');
   await p.screenshot({path:root+'preview.png'});
   await p.reload();
 }
 await p.click('#qr');
 assert.ok((await p.getAttribute('#download','href')).startsWith('data:image/png'));
 await p.keyboard.press('Escape');
 for(const file of ['','?lang=en','sim/index.html','plan/index.html','avi/index.html','en/index.html','en/plan.html','en/avi.html']){
   await p.goto(prefix+file);
   for(const width of [320,390,768,1150,1440]){
     await p.setViewportSize({width,height:850});
     await p.waitForTimeout(75);
     const actual=await p.evaluate(()=>document.documentElement.scrollWidth);
     if(actual>width+1)errors.push(file+' '+width+' overflow '+actual);
   }
   if(file.includes('plan')){
     await p.click('#pin'); await p.click('[data-count="2"]');
     assert.match(await p.innerText('#status'),/✓/);
   }
   if(file.includes('avi')){
     for(const index of [1,0,2]){
       await p.locator('.choice button').nth(index).click();await p.click('#test');
       assert.match(await p.innerText('#feedback'),/4\/4/);await p.click('#next');
     }
   }
 }
 for(const en of [false,true]){
   await p.goto(prefix+(en?'?lang=en':''));
   await p.click('#play');
   await p.click('#pause');
   await p.click('#pause');
   if(en)await p.click('#skip');
   else await p.waitForURL('**/sim/index.html',{timeout:12500});
   await p.waitForSelector('.choice-card');
   assert.equal(await p.getAttribute('html','data-ide'),'ide3');
   assert.match(await p.getAttribute('html','class'),/present/);
   for(const index of [1,1,2,2,1,1,1,2,1]){
     await p.locator('.choice-card').nth(index).click();
     await p.click(en?'#reply button':'#btnNextTurn');
   }
   const download=p.waitForEvent('download');
   await p.click(en?'#choices button':'#card');
   const file=await download;
   assert.match(file.suggestedFilename(),/\.png$/);
   assert.ok(fs.statSync(await file.path()).size>5000);
   console.log(en?'EN':'TR',file.suggestedFilename());
 }
 assert.deepEqual(errors,[]);
 console.log('Guide, nine rounds, cards, QR, labs and viewport tests passed');
 }finally{await browser.close()}
})()
