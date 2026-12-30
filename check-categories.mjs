// Test only. Uses an in-memory SQLite edition or a disposable, empty MySQL test instance.
import assert from 'node:assert/strict';
import {randomBytes,scryptSync} from 'node:crypto';
import sharp from 'sharp';
if(process.env.DB_USER){
  assert.equal(process.env.DB_HOST,'127.0.0.1');
  assert.equal(process.env.DB_NAME,'agrolegales_test_only');
  assert.equal(process.env.DB_USER,'test_categories');
}else process.env.EDITION_DB=':memory:';
const password=randomBytes(24).toString('hex'),salt=randomBytes(16).toString('hex');
process.env.ADMIN_HASH=salt+':'+scryptSync(password,salt,64,{N:131072,r:8,p:1,maxmem:268435456}).toString('hex');
process.env.ADMIN_USER='test';
process.env.ADMIN_HTTPS='false';
process.env.SESSION_SECRET=randomBytes(48).toString('hex');
const {default:app}=await import('./backend/src/app.js');
const server=app.listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let cookie='',state;
async function call(method,path,body,status=200){
  const r=await fetch(origin+'/api/edition/'+path,{method,body:JSON.stringify(body),headers:{origin,cookie,'Content-Type':'application/json'}});
  assert.equal(r.status,status,method+' '+path+' '+r.status);
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
  if(r.ok&&status!==204)state=await r.json();
}
const add=(name,parent='',status=201)=>call('POST','categories',{name,parent},status);
const rename=(previous,name,status=200)=>call('PUT','categories',{name,previous},status);
const del=(data,status)=>call('DELETE','categories',data,status);
const photo=await sharp({create:{width:12,height:12,channels:3,background:'orange'}}).jpeg().toBuffer();
const post=(title,...categories)=>call('POST','articles',{title,body:'Texto',categories,cover:'data:image/jpeg;base64,'+photo.toString('base64')},201);
function confirmation(name){
  const branches=state.tree.filter(c=>c.path.includes(name)).map(c=>c.name);
  const versions=state.posts.filter(p=>p.categories.some(c=>branches.includes(c))).map(({id,version})=>({id,version}));
  return {name,force:true,branches,versions};
}
try{
  await call('GET','');
  assert.equal(state.posts.length,0);
  assert.equal(state.categories.length,5);
  await del({name:'Energía'},401);
  await call('POST','login',{username:'test',password},204);
  await add('Prueba','Energía');
  await add('Prueba secundaria','Prueba');
  await add('Prueba','Mundo',409);
  await add('Falta','Inexistente',409);
  await rename('Prueba','Mundo',409);
  await rename('Energía','ENERGÍA');
  await rename('Prueba','Subsección');
  assert.deepEqual(state.tree.find(c=>c.name==='Prueba secundaria').path,['ENERGÍA','Subsección','Prueba secundaria']);
  assert.equal(state.categories.filter(n=>!state.tree.find(c=>c.name===n).parent)[3],'ENERGÍA');
  await post('Exclusiva','Prueba secundaria','Subsección');
  await post('Compartida','Prueba secundaria','Mundo','Noticias relevantes');
  await post('Principal intacta','Mundo','Subsección');
  await post('Otra','Minería');
  await rename('Prueba secundaria','Ensayo');
  const parent=await (await fetch(origin+'/categoria/energia')).text();
  assert(parent.includes('<h2><a href="/noticia/'));
  const before=confirmation('ENERGÍA');
  await del({name:'ENERGÍA'},409);
  await post('Agregada','ENERGÍA');
  await del(before,409);
  await del(confirmation('Noticias relevantes'),400);
  await call('GET','');
  assert.equal(state.posts.length,5);
  await del(confirmation('ENERGÍA'));
  assert.equal(state.categories.length,4);
  assert.equal(state.posts.length,3);
  const shared=state.posts.find(p=>p.title==='Compartida');
  assert.deepEqual([...shared.categories].sort(),['Mundo','Noticias relevantes']);
  assert.deepEqual(state.posts.find(p=>p.title==='Principal intacta').categories,['Mundo']);
  assert.equal((await fetch(origin+shared.cover)).status,200);
  assert.equal((await fetch(origin+'/categoria/ensayo')).status,404);
  await add('Temporal');
  await del({name:'Temporal'});
  console.log('OK categorías, jerarquía, renombres, conflictos, borrado, noticias compartidas y fotos');
}catch(error){process.exitCode=1;throw error}finally{
  server.close();
  if(process.env.DB_USER)server.on('close',()=>process.exit(process.exitCode||0));
}
