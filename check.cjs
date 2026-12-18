const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const base=path.join(__dirname,'docs');
const read=file=>fs.readFileSync(path.join(base,file),'utf8');
const addr=require('./social.cjs')(read('index.html'),'https://example.github.io/my-course');
assert.match(addr,/https:\/\/example.github.io\/my-course\/preview.png/);
for(const f of fs.readdirSync(base,{recursive:true})){
  if(f.endsWith('.js'))new vm.Script(read(f),{filename:f});
  if(f.endsWith('.html')){
    for(const [,url] of read(f).matchAll(/(?:src|href)="([^"]+)"/g)){
      if(url==='source.zip'||url.startsWith('?'))continue;
      const file=path.resolve(base,path.dirname(f),url.split('?')[0]);
      assert.ok(file.startsWith(base+path.sep)&&fs.existsSync(file),f+' -> '+url);
    }
  }
}
const {calculate}=require('./docs/plan/engine.js');
for(let mission=0;mission<3;mission++){
  let solved=0;
  for(let model=0;model<=1;model++)
  for(let depth=0;depth<=2;depth++)
  for(let count=0;count<=3;count++)
  for(let policy=0;policy<=2;policy++){
    const r=calculate({mission,model,depth,count,policy});
    if(r.ok){solved++;assert.notEqual(policy,2)}
    assert.equal(r.rows.length,count+1);
    assert.equal(r.rows.flat().length,5);
  }
  assert.ok(solved>0);
}
for(const module of ['avi','en']){
  const solve=vm.runInNewContext(read(module+'/lab.js')+'\nsolve');
  for(let i=0;i<3;i++)for(const n of [5,10,20,40])for(let j=-1;j<3;j++){
    const r=solve(n,i,j);
    assert.equal(r.pass,j===[1,0,2][i]);
    if(r.pass)assert.ok(Math.abs(r.err-62.5/n**2)<1e-5);
  }
}
const qr=require('./docs/qr.js')(0,'M');qr.addData('https://example.github.io/my-course/');qr.make();
assert.ok(qr.getModuleCount()>20);
console.log('OK: links, scripts, preview, QR, 216 plans and 96 solver checks.');
