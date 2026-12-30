import {randomUUID} from 'node:crypto';
import {query,transaction} from './config/edition-store.js';

export const home='Noticias relevantes';
export const slug = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const lock=process.env.DB_USER?' FOR UPDATE':'';
const sequence=process.env.DB_USER?'sequence_id':'rowid';

export async function hierarchy(run=query,locking=false){
  const suffix=locking?lock:'';
  const names=await run('SELECT name FROM categories ORDER BY sequence_id'+suffix);
  const links=await run('SELECT child,parent FROM category_parents'+suffix);
  const parents=new Map(links.map(r=>[r.child,r.parent]));
  const groups=new Map();
  for(const {name} of names){
    const parent=parents.get(name)||'';
    if(!groups.has(parent))groups.set(parent,[]);
    groups.get(parent).push(name);
  }
  const tree=[];
  function visit(parent,path){
    for(const name of groups.get(parent)||[]){
      const entry={name,parent,path:[...path,name]};
      tree.push(entry);
      visit(name,entry.path);
    }
  }
  visit('',[]);
  if(tree.length!==names.length)throw Error('Invalid category hierarchy');
  return tree;
}

function conflict(error){
  return ['stale','ER_DUP_ENTRY','ER_NO_REFERENCED_ROW_2','ER_ROW_IS_REFERENCED_2','ER_LOCK_DEADLOCK'].includes(error.code||error.message)||
    /UNIQUE constraint|FOREIGN KEY constraint/.test(error.message);
}
function stale(){throw Error('stale')}
function valid(name){
  return typeof name==='string'&&name.length<=40&&name===name.trim()&&slug(name)&&
    !['categorias',slug(home)].includes(slug(name));
}

async function remove(run,{name,force,branches,versions}){
  const tree=await hierarchy(run,true);
  const names=tree.filter(c=>c.path.includes(name)).map(c=>c.name);
  if(!names.length||names.includes(home))stale();
  const inside=new Set(names);
  const marks=names.map(()=>'?').join(',');
  const articles=await run('SELECT id,category,version FROM articles WHERE category IN ('+marks+
    ') OR id IN (SELECT article_id FROM article_extra_categories WHERE category IN ('+marks+'))'+lock,...names,...names);
  // Never delete new content that wasn't included in the confirmation.
  if(articles.length||names.length>1||force){
    if(force!==true||!Array.isArray(branches)||!Array.isArray(versions)||
      branches.length!==names.length||branches.some((v,i)=>v!==names[i])||
      versions.length!==articles.length)stale();
    const reviewed=new Map(versions.map(v=>[v?.id,v?.version]));
    if(articles.some(a=>reviewed.get(a.id)!==a.version))stale();
  }
  for(const article of articles){
    const extras=await run('SELECT category FROM article_extra_categories WHERE article_id=? ORDER BY category'+lock,article.id);
    const keep=[article.category,...extras.map(e=>e.category)].filter(c=>!inside.has(c));
    if(!keep.length){
      await run('DELETE FROM articles WHERE id=?',article.id);
    }else{
      const [primary,...others]=keep;
      await run('DELETE FROM article_extra_categories WHERE article_id=?',article.id);
      await run('UPDATE articles SET category=?,version=version+1 WHERE id=?',primary,article.id);
      for(const other of others)await run('INSERT INTO article_extra_categories(article_id,category) VALUES(?,?)',article.id,other);
    }
  }
  await run('DELETE FROM category_parents WHERE child IN ('+marks+')',...names);
  await run('DELETE FROM categories WHERE name IN ('+marks+')',...names);
}

export function categoryRoutes(router,edition){
  const handle=(action,status=200)=>async(req,res)=>{
    const body=req.body||{};
    if(!valid(body.name))return res.sendStatus(400);
    try{
      await transaction(run=>action(run,body));
    }catch(error){
      if(conflict(error))return res.sendStatus(409);
      throw error;
    }
    res.status(status).json(await edition());
  };
  router.post('/categories',handle(async(run,{name,parent=''})=>{
    const tree=await hierarchy(run,true);
    if(parent!==''&&!tree.some(c=>c.name===parent))stale();
    await run('INSERT INTO categories(name,slug) VALUES(?,?)',name,slug(name));
    if(parent)await run('INSERT INTO category_parents(child,parent) VALUES(?,?)',name,parent);
  },201));

  router.put('/categories',handle(async(run,{previous,name})=>{
    if(!valid(previous)||previous===name)stale();
    const [current]=await run('SELECT '+sequence+' AS position_id FROM categories WHERE name=?'+lock,previous);
    if(!current)stale();
    // Release the old slug for accent-only edits while keeping foreign keys valid.
    await run("UPDATE categories SET slug=? WHERE name=?",randomUUID(),previous);
    await run('INSERT INTO categories(name,slug) VALUES(?,?)',name,slug(name));
    await run('UPDATE articles SET category=?, version=version+1 WHERE category=?',name,previous);
    await run('UPDATE articles SET version=version+1 WHERE id IN (SELECT article_id FROM article_extra_categories WHERE category=?)',previous);
    await run('UPDATE article_extra_categories SET category=? WHERE category=?',name,previous);
    await run('UPDATE category_parents SET parent=? WHERE parent=?',name,previous);
    await run('UPDATE category_parents SET child=? WHERE child=?',name,previous);
    await run('DELETE FROM categories WHERE name=?',previous);
    await run('UPDATE categories SET '+sequence+'=? WHERE name=?',current.position_id,name);
  }));

  router.delete('/categories',handle(remove));
}
