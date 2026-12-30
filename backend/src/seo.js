import express from 'express';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {edition,slug} from './edition.js';

const origin='https://agrolegales.online';
const publisher={'@type':'NewsMediaOrganization',name:'AgroLegales',url:origin+'/',
  logo:{'@type':'ImageObject',url:origin+'/brand.png',width:512,height:512}};
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const section=name=>name==='Noticias relevantes'?'/':'/categoria/'+slug(name);
const brief=text=>Array.from((text||'').replace(/\s+/g,' ').trim()).slice(0,165).join('');
const description='Noticias del campo argentino, mercados agropecuarios, ganadería, minería, energía y actualidad. Cotizaciones y clima para el productor.';

function head({path,title,summary,post,items,category,tree}){
  const url=origin+path;
  const image=origin+(post?.cover||'/portada.jpg');
  const alt=post?.cover?(post.alt||post.title):'AgroLegales · Prensa agropecuaria argentina';
  const site={'@type':'WebSite',name:'AgroLegales',url:origin+'/',publisher,inLanguage:'es-AR'};
  const graph=post?[{'@type':'NewsArticle',headline:post.title,description:summary,
    mainEntityOfPage:url,url,inLanguage:'es-AR',articleSection:post.categories,datePublished:post.publishedAt,
    author:post.author&&!/^redacción/i.test(post.author)?{'@type':'Person',name:post.author}:publisher,
    publisher,image:post.cover?[image]:undefined}]:
    [site,{'@type':'CollectionPage',name:title,url,description:summary,inLanguage:'es-AR',
      mainEntity:{'@type':'ItemList',itemListElement:items.map((p,i)=>({'@type':'ListItem',position:i+1,url:origin+p.path,name:p.title}))}}];
  if(category||post){
    const crumbs=[['AgroLegales','/']];
    const name=category||post.category;
    for(const part of tree.find(c=>c.name===name)?.path||[name]){
      if(section(part)!=='/')crumbs.push([part,section(part)]);
    }
    if(post)crumbs.push([post.title,path]);
    graph.push({'@type':'BreadcrumbList',itemListElement:crumbs.map(([name,href],i)=>({'@type':'ListItem',position:i+1,name,item:origin+href}))});
  }
  const tags={'og:site_name':'AgroLegales','og:locale':'es_AR','og:type':post?'article':'website','og:url':url,
    'og:title':title,'og:description':summary,'og:image':image,'og:image:alt':alt,
    'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':summary,'twitter:image':image,'twitter:image:alt':alt};
  if(post)tags['article:published_time']=post.publishedAt;
  const lead=post||items[0];
  return [
    '<title>'+esc(title)+'</title>',
    '<meta name="description" content="'+esc(summary)+'">',
    '<meta name="robots" content="index,follow,max-image-preview:large">',
    '<link rel="canonical" href="'+esc(url)+'">',
    lead?.cover?'<link rel="preload" as="image" href="'+esc(lead.cover)+'">':'',
    ...Object.entries(tags).map(([key,v])=>'<meta '+(key.startsWith('twitter:')?'name':'property')+'="'+key+'" content="'+esc(v)+'">'),
    '<script type="application/ld+json">'+json({'@context':'https://schema.org','@graph':graph})+'</script>'
  ].join('\n');
}

export function publicPages(dist){
  const router=express.Router();
  router.get('/index.html',(_,res)=>res.redirect(301,'/'));
  router.get('/sitemap.xml',async(_,res)=>{
    const {posts,categories}=await edition();
    const paths=new Set(['/',...categories.map(section),...posts.map(p=>p.path)]);
    res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
      [...paths].map(path=>'<url><loc>'+esc(origin+path)+'</loc></url>').join('')+'</urlset>');
  });
  router.get(['/','/privacidad','/categoria/:category','/noticia/:id','/noticia/:id/:title'],async(req,res)=>{
    const {posts,categories,tree}=await edition();
    const post=posts.find(p=>p.id===req.params.id);
    const category=categories.find(c=>slug(c)===req.params.category);
    if((req.params.id&&!post)||(req.params.category&&!category))return res.status(404).send('Página no encontrada. <a href="/">Volver a AgroLegales</a>');
    const privacy=req.path.startsWith('/privacidad');
    const path=post?.path||(category?section(category):privacy?'/privacidad':'/');
    if(req.path!==path)return res.redirect(301,path);
    const title=post?post.title+' | AgroLegales':category?'Noticias de '+category+' | AgroLegales':
      privacy?'Política de privacidad | AgroLegales':'AgroLegales | Noticias del agro, economía y negocios';
    const summary=post?brief(post.summary||post.paragraphs[0]||post.title):category?
      'Últimas noticias de '+category+' en AgroLegales. Información y actualidad para el sector productivo argentino.':
      privacy?'Política de privacidad y uso de datos de AgroLegales.':description;
    const branch=new Set(tree.filter(c=>c.path.includes(category||'Noticias relevantes')).map(c=>c.name));
    const items=post||privacy?[]:posts.filter(p=>p.categories.some(c=>branch.has(c)));
    const nav=categories.map(c=>'<a href="'+section(c)+'">'+esc(c)+'</a>').join(' · ');
    const content=post?'<article><h1>'+esc(post.title)+'</h1><time datetime="'+post.publishedAt+'">'+esc(post.date)+'</time> '+esc(post.author)+
      '<p>'+esc(post.summary)+'</p>'+(post.cover?'<img width="640" style="max-width:100%" src="'+esc(post.cover)+'" alt="'+esc(post.alt||post.title)+'">':'')+
      post.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')+'</article>':
      '<h1>'+esc(title)+'</h1>'+items.map(p=>'<article><h2><a href="'+esc(p.path)+'">'+esc(p.title)+'</a></h2><p>'+esc(p.summary)+'</p></article>').join('');
    const cards=posts.map(p=>p===post?p:{id:p.id,path:p.path,category:p.category,categories:p.categories,tag:p.tag,title:p.title,
      summary:p.summary||brief(p.paragraphs[0]),date:p.date,author:p.author,cover:p.cover,alt:p.alt});
    const body='<div id="root"><nav>'+nav+'</nav><main>'+content+'</main></div>'+
      '<script type="application/json" id="edition-data">'+json({categories,tree,posts:cards})+'</script>';
    const html=await readFile(join(dist,'index.html'),'utf8');
    res.set('Cache-Control','no-cache').type('html').send(html.replaceAll('="./','="/')
      .replace(/<title>.*?<link rel="canonical"[^>]*>/s,()=>head({title,summary,path,post,category,items,tree}))
      .replace('<div id="root"></div>',()=>body));
  });
  return router;
}
