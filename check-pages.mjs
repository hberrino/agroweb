import assert from 'node:assert/strict';
const base=process.argv[2]||'http://127.0.0.1:3017';
async function read(path,status=200){
  const r=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(10000)});
  assert.equal(r.status,status,path);
  return r.text();
}
const xml=await read('/sitemap.xml');
const paths=[...xml.matchAll(/<loc>https:\/\/agrolegales\.online([^<]+)<\/loc>/g)].map(m=>m[1]);
assert(paths.includes('/'));
const articles=paths.filter(path=>path.startsWith('/noticia/'));
for(const path of [...paths.filter(p=>!articles.includes(p)),...articles.slice(0,8)]){
 const html=await read(path);
 assert(html.includes('<link rel="canonical" href="https://agrolegales.online'+path+'">'),path);
 for (const token of ['og:image','twitter:card','id="edition-data"','<h1>','name="description"'])assert(html.includes(token),token);
 const data=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]);
 const post=data['@graph'][0];
 if(articles.includes(path)){
   assert.equal(post['@type'],'NewsArticle');
   assert(Number.isFinite(Date.parse(post.datePublished)));
   assert(html.includes('<article>'));
   if(post.image){
     const image=new URL(post.image[0]);
     const r=await fetch(base+image.pathname+image.search,{method:'HEAD'});
     assert.equal(r.status,200);
     assert(r.headers.get('content-type').startsWith('image/'));
   }
 }
}
assert((await read('/robots.txt')).includes('sitemap.xml'));
await read('/noticia/no-existe',404);
await read('/categoria/no-existe-xyz',404);
await read('/entrada.js');
await read('/favicon.png');
await read('/portada.jpg');
await read('/redactor');
console.log('OK',paths.length,'URLs en sitemap,',articles.length,'noticias, iconos, robots, errores y redactor');
