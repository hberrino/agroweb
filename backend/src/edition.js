import auth from './auth.js';
import express from 'express';
import { query, transaction } from './config/edition-store.js';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
export const slug = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const insert = name => query('INSERT IGNORE INTO categories(name,slug) VALUES (?,?)',name,slug(name));
const home='Noticias relevantes';
if(!(await query('SELECT 1 FROM categories LIMIT 1')).length){
  for(const name of [home,'Provincias','Minería','Energía','Mundo'])await insert(name);
}

export async function edition() {
  const categories = (await query('SELECT name FROM categories ORDER BY sequence_id')).map(c=>c.name);
  const extra=new Map();
  for(const {article_id,category} of await query('SELECT article_id,category FROM article_extra_categories ORDER BY category')){
    if(!extra.has(article_id))extra.set(article_id,[]);
    extra.get(article_id).push(category);
  }
  const posts = (await query('SELECT id, category, content, published, version, photo IS NOT NULL AS hasPhoto FROM articles ORDER BY published DESC,id DESC')).map(row=>{
    const data = JSON.parse(row.content);
    const assigned=[row.category,...(extra.get(row.id)||[])];
    return {...data,categories:assigned,kicker:data.kicker||row.category,id:row.id,version:row.version,category:row.category,tag:assigned.join(' · '),
      path:'/noticia/'+row.id+'/'+(slug(data.title).slice(0,90).replace(/-$/,'')||'nota'),
      publishedAt:new Date(Number(row.published)).toISOString(),
      date:new Date(Number(row.published)).toLocaleDateString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',day:'numeric',month:'short',year:'numeric'}),
      paragraphs:[data.lead,...data.body.split(/\n+/),data.closing].map(x=>x.trim()).filter(Boolean),
      cover:row.hasPhoto ? '/api/edition/photo/'+row.id+'?v='+row.version : ''};
  });
  return {categories,posts};
}

const router = express.Router();
router.get('/',async (req,res)=>res.set('Cache-Control','no-store').json(await edition()));
router.get('/photo/:id',async (req,res)=>{
  const photo=(await query('SELECT photo FROM articles WHERE id=?',req.params.id))[0]?.photo;
  if (!photo) return res.sendStatus(404);
  res.type('webp').send(Buffer.from(photo));
});

router.use(auth,express.json({limit:'12mb'}));

router.post('/categories',async (req,res)=>{
  const name=typeof req.body?.name==='string'?req.body.name.trim():'';
  if (!slug(name)||name.length>40||slug(name)==='categorias') return res.sendStatus(400);
  if (!(await insert(name)).affectedRows) return res.sendStatus(409);
  res.status(201).json(await edition());
});

router.delete('/articles/:id',async(req,res)=>{
  const version=req.body?.version;
  if(!Number.isInteger(version))return res.sendStatus(400);
  const result=await query('DELETE FROM articles WHERE id=? AND version=?',req.params.id,version);
  if(!result.affectedRows)return res.sendStatus(409);
  res.json(await edition());
});

router.delete('/categories',async(req,res)=>{
  const name=req.body?.name;
  if(typeof name!=='string'||slug(name)===slug(home))return res.sendStatus(400);
  try{
    const result=await query('DELETE FROM categories WHERE name=? AND NOT EXISTS (SELECT 1 FROM articles WHERE category=?) AND NOT EXISTS (SELECT 1 FROM article_extra_categories WHERE category=?)',name,name,name);
    if(!result.affectedRows)return res.sendStatus(409);
  }catch(error){
    if(error.code==='ER_ROW_IS_REFERENCED_2')return res.sendStatus(409);
    throw error;
  }
  res.json(await edition());
});

router.put('/categories',async(req,res)=>{
  const {name,previous}=req.body??{};
  if(typeof previous!=='string'||slug(previous)===slug(home)||typeof name!=='string'||
    !slug(name)||name!==name.trim()||name.length>40||slug(name)==='categorias')return res.sendStatus(400);
  try{
    await transaction(async run=>{
      // Liberar el slug anterior permite corregir solo mayúsculas o tildes.
      const current=await run('UPDATE categories SET slug=? WHERE name=?',randomUUID(),previous);
      if(!current.affectedRows)throw Error('stale');
      await run('INSERT INTO categories(name,slug) VALUES(?,?)',name,slug(name));
      await run('UPDATE articles SET category=?, version=version+1 WHERE category=?',name,previous);
      await run('UPDATE articles SET version=version+1 WHERE id IN (SELECT article_id FROM article_extra_categories WHERE category=?)',previous);
      await run('UPDATE article_extra_categories SET category=? WHERE category=?',name,previous);
      await run('DELETE FROM categories WHERE name=?',previous);
    });
  }catch(error){
    if(error.message==='stale'||error.code==='ER_DUP_ENTRY'||error.message.includes('UNIQUE constraint'))return res.sendStatus(409);
    throw error;
  }
  res.json(await edition());
});
async function save(req,res) {
  const id=req.params.id || randomUUID();
  const input=req.body;
  const data={};
  for(const key of ['title','body','summary','author','kicker','alt','caption','source','url','lead','closing']){
    if(typeof (input?.[key] ?? '')!=='string') return res.sendStatus(400);
    data[key]=(input?.[key] || '').trim();
  }
  const links=input?.references??[];
  if(!Array.isArray(links)||links.length>20)return res.sendStatus(400);
  data.references=[];
  for(const entry of links){
    if(!entry||typeof entry.label!=='string'||!entry.label.trim()||
       typeof entry.url!=='string'||!/^https?:\/\//i.test(entry.url)||!URL.canParse(entry.url))
      return res.sendStatus(400);
    data.references.push({label:entry.label.trim(),url:entry.url});
  }
  if(!data.title || !data.body || JSON.stringify(data).length>200000 ||
    (data.url && !/^https?:\/\//i.test(data.url))) return res.sendStatus(400);
  const assigned=input.categories===undefined?[input.category]:input.categories;
  const valid=new Set((await query('SELECT name FROM categories')).map(row=>row.name));
  if(!Array.isArray(assigned)||!assigned.length||assigned.length>valid.size||
    assigned.some(c=>!valid.has(c))||new Set(assigned).size!==assigned.length)return res.sendStatus(400);
  const [primary,...others]=assigned;
  if(data.kicker===primary)data.kicker='';
  let photo=null;
  if(input.cover && input.cover!==('/api/edition/photo/'+id+'?v='+input.version)){
    if(typeof input.cover!=='string'||!input.cover.startsWith('data:image/jpeg;base64,')) return res.sendStatus(400);
    try {
      const image=sharp(Buffer.from(input.cover.slice(23),'base64'),{limitInputPixels:20000000});
      if ((await image.metadata()).format!=='jpeg') return res.sendStatus(400);
      photo=await image.rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();
    } catch {return res.sendStatus(422)}
  }
  if(req.params.id&&!Number.isInteger(input.version))return res.sendStatus(400);
  try{
    await transaction(async run=>{
      if(req.params.id){
        const result=await run('UPDATE articles SET content=?, category=?, photo=COALESCE(?,photo), version=version+1 WHERE id=? AND version=?',JSON.stringify(data),primary,photo,id,input.version);
        if(!result.affectedRows)throw Error('stale');
        await run('DELETE FROM article_extra_categories WHERE article_id=?',id);
      }else{
        await run('INSERT INTO articles(id,category,content,photo,published) VALUES(?,?,?,?,?)',id,primary,JSON.stringify(data),photo,Date.now());
      }
      for(const category of others)await run('INSERT INTO article_extra_categories(article_id,category) VALUES(?,?)',id,category);
    });
  }catch(error){
    if(error.message==='stale'||error.code==='ER_NO_REFERENCED_ROW_2'||error.message.includes('FOREIGN KEY constraint'))return res.sendStatus(409);
    throw error;
  }
  res.status(req.params.id?200:201).json(await edition());
}
router.post('/articles',save);
router.put('/articles/:id',save);
export default router;
