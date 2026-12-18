const fs=require('node:fs');
function withAddress(html,address){
  const base=new URL(address.replace(/\/+$/,'')+'/');
  if(base.protocol!=='https:')throw Error('HTTPS Pages URL required');
  const preview=new URL('preview.png',base).href;
  return html.replace('<meta property="og:image" content="preview.png">',[
    '<meta property="og:image" content="'+preview+'">',
    '<meta name="twitter:image" content="'+preview+'">',
    '<meta property="og:url" content="'+base.href+'">',
    '<link rel="canonical" href="'+base.href+'">'
  ].join('\n'));
}
module.exports=withAddress;
if(require.main===module){
  const file=__dirname+'/docs/index.html';
  fs.writeFileSync(file,withAddress(fs.readFileSync(file,'utf8'),process.env.PAGES_URL));
}
