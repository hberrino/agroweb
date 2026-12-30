import Management,{Categories} from './Management.jsx';
import { useState, useEffect } from 'react';
import { get } from 'idb-keyval';
import * as Menu from '@radix-ui/react-dropdown-menu';
import {parseNews} from './importNews.js';
import template from './plantilla-noticia.json';
import { Copy, Paperclip, Plus, Eye, ImagePlus, ArrowLeft, ArrowUpRight, Check, ChevronDown } from 'lucide-react';

const key = 'diario-rural-v1';
const base = ['Noticias relevantes','Provincias','Minería','Energía','Mundo'];
function normalize(data) {
  if (!data || data.categories[0] === base[0]) return data;
  const rename = value => value === 'Últimas relevantes' ? base[0] : value;
  return {
    categories: [...new Set(data.categories.map(rename))],
    posts: data.posts.map(p=>({...p,category:rename(p.category),tag:rename(p.tag),kicker:rename(p.kicker)}))
  };
}
const initial = {categories:base, posts:[]};
const slug = name => name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const pages=location.hostname.endsWith('.github.io');
export const link = name => name === base[0] ? (pages?'#inicio':'/') : (pages?'#categoria/':'/categoria/') + slug(name);
const embedded=document.getElementById('edition-data');
const bootstrap=embedded?JSON.parse(embedded.textContent):null;
const currentRoute=()=>location.hash || location.pathname;

export function useEdition() {
  const [route, setRoute] = useState(currentRoute);
  const [edition, setEdition] = useState(bootstrap||initial);
  const [error, setError] = useState('');
  useEffect(() => {
    let controller;
    async function read() {
      controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      try {
        const response=await fetch('/api/edition',{signal});
        if(!response.ok)throw Error();
        const data=await response.json();
        if(!signal.aborted){setEdition(data);setError('')}
      } catch {
        if(signal.aborted)return;
        setError('Sin conexión a la base de datos. La publicación requiere el servidor local.');
        const local=await get(key).catch(()=>null);
        if(local&&!signal.aborted)setEdition(old=>old===initial?normalize(local):old);
      }
    }
    const navigate = () => {
      setRoute(currentRoute());
      window.scrollTo({top:0,behavior:'instant'});
    };
    if(!bootstrap) read();
    window.addEventListener('hashchange',navigate);
    window.addEventListener('focus',read);
    return () => {
      controller?.abort();
      window.removeEventListener('hashchange',navigate);
      window.removeEventListener('focus',read);
    };
  },[]);
  async function change(path,body,method='POST') {
    const response=await fetch('/api/edition/'+path,{
      method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    if(response.status===401)window.dispatchEvent(new Event('admin-expired'));
    if(!response.ok) throw Error(String(response.status));
    const updated=await response.json();
    setEdition(updated);
    setError('');
    return updated;
  }
  const posts=edition.posts.map(p=>p.categories?p:{...p,categories:[p.category]});
  const category = edition.categories.slice(1).find(name => link(name) === route || '#categoria/'+slug(name)===route);
  const tree=edition.tree||edition.categories.map(name=>({name,parent:'',path:[name]}));
  const label=name=>tree.find(c=>c.name===name)?.path.join(' › ')||name;
  const branch=name=>tree.filter(c=>c.path.includes(name)).map(c=>c.name);
  return {...edition, tree, label, branch, ready:edition!==initial||!!error, posts, category, route, change, error};
}

function Wordmark() {
  return <span className="wordmark"><span>A<svg aria-hidden="true" className="trend" viewBox="0 0 40 24">
    <path d="M2 22 14 11 21 16 33 5" fill="none" stroke="currentColor" strokeWidth="3.6"/>
    <path fill="currentColor" d="M25 4 39 0 35 14Z"/>
  </svg></span>gro<span>L<svg aria-hidden="true" className="grain" viewBox="0 0 32 52" fill="currentColor">
    <path d="M16 0Q4 13 16 22Q28 13 16 0M1 13Q15 18 15 33Q0 28 1 13M31 13Q17 18 17 33Q32 28 31 13M0 30Q15 34 15 50Q0 45 0 30M32 30Q17 34 17 50Q32 45 32 30"/>
  </svg></span>egales</span>;
}

function MarketLine({data}){
  if(!data?.groups)return null;
  const items=data.groups.flat().map(({n,v,u,var:delta,porcentaje})=>
    [n,v,u,delta==null?'':(delta>0?'▲ ':delta<0?'▼ ':'= ')+Math.abs(delta).toLocaleString('es-AR')+(porcentaje?'%':'')].filter(Boolean).join(' '));
  if(data.snapshot)items.unshift('Cotizaciones guardadas · '+data.date);
  return <div className="ticker" aria-label={'Cotizaciones del '+data.date} role="group">
    <div className="ticker-window" tabIndex={0}>
      <div className="ticker-track" style={{'--speed':items.length*4+'s'}}>
        {[0,1].map(i=><div key={i} aria-hidden={i===1}>{items.map((text,j)=><div key={j}>{text}</div>)}</div>)}
      </div>
    </div>
  </div>
}

function CategoryMenu({tree}){
  const [level,setLevel]=useState('');
  const [compact,setCompact]=useState(()=>matchMedia('(max-width: 760px)').matches);
  useEffect(()=>{
    const mq=matchMedia('(max-width: 760px)');
    const resize=()=>{setCompact(mq.matches);setLevel('')};
    mq.addEventListener('change',resize);
    return ()=>mq.removeEventListener('change',resize);
  },[]);
  const groups=new Map();
  for(const c of tree){
    if(!groups.has(c.parent))groups.set(c.parent,[]);
    groups.get(c.parent).push(c);
  }
  const current=tree.find(c=>c.name===level);
  function entries(parent){
    return (groups.get(parent)||[]).map(({name})=>{
      if(!groups.has(name))return <Menu.Item key={name} asChild>
        <a href={link(name)}>{name}<ArrowUpRight size={15}/></a>
      </Menu.Item>;
      const title=<>{name}<ChevronDown className="next-level" size={16}/></>;
      if(compact)return <Menu.Item key={name} className="sub-trigger" onSelect={e=>{
        e.preventDefault();setLevel(name);
      }}>{title}</Menu.Item>;
      return <Menu.Sub key={name}>
        <Menu.SubTrigger className="sub-trigger">{title}</Menu.SubTrigger>
        <Menu.Portal>
          <Menu.SubContent className="topics" sideOffset={4} collisionPadding={10}>
            <Menu.Item asChild><a className="show-section" href={link(name)}>Ver todo en {name}</a></Menu.Item>
            {entries(name)}
          </Menu.SubContent>
        </Menu.Portal>
      </Menu.Sub>;
    });
  }
  return <Menu.Root modal={false} onOpenChange={()=>setLevel('')}>
    <Menu.Trigger>Categorías <ChevronDown size={15}/></Menu.Trigger>
    <Menu.Portal>
      <Menu.Content className="topics" sideOffset={6} collisionPadding={12} aria-label="Categorías">
        {compact&&current&&<>
          <Menu.Item className="sub-trigger" onSelect={e=>{e.preventDefault();setLevel(current.parent)}}>
            <ArrowLeft size={15}/> Volver a {current.parent||'Categorías'}
          </Menu.Item>
          <Menu.Item asChild><a className="show-section" href={link(level)}>Ver todo en {level}</a></Menu.Item>
        </>}
        {entries(compact&&current?level:'')}
      </Menu.Content>
    </Menu.Portal>
  </Menu.Root>;
}

export function Masthead({edition,markets}) {
  const {category,tree}=edition;
  const current=tree.find(c=>c.name===(category||base[0]));
  const children=tree.filter(c=>c.parent===current?.name);

  const date = new Date().toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'America/Argentina/Buenos_Aires'});
  return <header className="paper-head shell">
    <div className="utility dateline"><time>{date}</time><MarketLine data={markets}/></div>
    <a className="brand" href={link(base[0])}><Wordmark/></a>
    <nav aria-label="Secciones">      <a href={link(base[0])} aria-current={!category&&['/','#inicio',''].includes(edition.route)?'page':undefined}>{base[0]}</a>
      <CategoryMenu tree={tree}/>
      {tree.filter(c=>!c.parent).slice(1,5).map(({name})=><a key={name} href={link(name)} aria-current={category===name?'page':undefined} className={current?.path.includes(name)?'active-section':''}>{name}</a>)}
    </nav>
    {(category||['/','#inicio',''].includes(edition.route))&&(current?.parent||children.length>0)&&
      <div className="subsections" aria-label="Subcategorías" role="navigation">
        {current.path.slice(0,-1).map(name=><a key={name} href={link(name)}>← {name}</a>)}
        {children.map(({name})=><a key={name} href={link(name)}>{name}</a>)}
      </div>}
  </header>;
}

const blank = {title:'',categories:[],body:'',summary:'',author:'',kicker:'',alt:'',caption:'',cover:'',source:'',url:'',lead:'',closing:''};
function article(form) {
  const paragraphs = [form.lead,...form.body.split(/\n+/),form.closing].map(p=>p.trim()).filter(Boolean);
  return {...form, title:form.title.trim(), paragraphs, category:form.categories[0],tag:form.categories.join(' · '),
    kicker:form.kicker.trim() || form.categories[0], author:form.author.trim() || 'Redacción AgroLegales',
    date:new Date().toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'}),
    summary:form.summary.trim(), alt:form.alt.trim() || form.title};
}

const requestText=[
  'A partir del enlace que te comparto, redactá una noticia original para AgroLegales en español argentino. Si no podés acceder al enlace, pedime el texto. No inventes datos, citas ni fuentes.',
  'Entregá un archivo noticia.json válido en UTF-8. Si no podés adjuntar archivos, respondé solo con el JSON, sin Markdown ni comentarios.',
  'Obligatorios · Completá titular y cuerpo. Usá una lista con un elemento por párrafo y al menos un párrafo.',
  'Opcionales · Completá volanta, bajada, lead (entrada), cierre y autor si tenés los datos. En fuente.nombre indicá el medio y en fuente.url el enlace HTTP o HTTPS. Dejá los datos desconocidos como texto vacío.',
  'Imagen · En alt describí la foto y en epigrafe escribí su pie si están disponibles. No incluyas el archivo. La persona que publique podrá adjuntar una foto JPG, PNG o WebP de hasta 10 MB.',
  'Límites · Una noticia por archivo JSON de hasta 1 MB. El servidor admite hasta 200.000 caracteres entre todos los campos de texto, incluida la estructura JSON que guarda. El titular no tiene un límite propio.',
  'Respetá las claves y los tipos de datos de esta plantilla.',
  JSON.stringify(template,null,2)
].join('\n\n');

function FormatBox() {
  const [status,setStatus]=useState('');
  async function copy(e) {
    const box=e.currentTarget.closest('details').querySelector('pre');
    try{
      await navigator.clipboard.writeText(requestText);
      setStatus('Instrucciones y JSON copiados.');
    }catch{
      window.getSelection().selectAllChildren(box);
      setStatus('Texto seleccionado. Copialo con Ctrl+C o Cmd+C.');
    }
  }
  return <details className="format-box">
    <summary>Formato JSON</summary>
    <pre>{requestText}</pre>
    <button type="button" className="button primary" onClick={copy}><Copy size={16}/> Copiar instrucciones y JSON</button>
    <span aria-live="polite">{status}</span>
  </details>;
}
export function Desk({edition,preview,logout}) {
  const {categories,posts,change} = edition;
  const [tab,setTab]=useState('write');
  const [filter,setFilter]=useState('');
  function edit(post){
    if((form.title||form.body||form.cover||form.id)&&!window.confirm('¿Reemplazar el contenido del editor?'))return;
    setForm({...post,kicker:post.kicker===post.category?'':post.kicker});
    setNotice('');setSaved(null);setError('');setTab('write');
    window.scrollTo(0,0);
  }
  function sync({previous,next,deleted,updated}){
    setSaved(null);
    if(updated&&!updated.categories.includes(filter))setFilter(filter===previous?next:'');
    if(deleted&&form.id===deleted)return setForm(blank);
    if(!updated)return;
    setForm(old=>{
      const current=updated.posts.find(p=>p.id===old.id);
      if(old.id&&!current)return blank;
      const before=posts.find(p=>p.id===old.id);
      const categories=old.categories.map(c=>c===previous?next:c).filter(c=>updated.categories.includes(c));
      const changed=before?.categories.some(c=>!updated.categories.includes(c));
      if(!current||!changed||old.version!==before.version||current.version!==old.version+1)return {...old,categories};
      return {...old,categories,version:current.version,cover:old.cover===before.cover?current.cover:old.cover};
    });
  }
  const [form,setForm] = useState(blank);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [saved,setSaved] = useState(null);
  const field = k => ({value:form[k],onChange:e=>patch({[k]:e.target.value})});
  function patch(values) {
    setSaved(null);
    setForm(old=>({...old,...values}));
  }
  const [notice,setNotice]=useState('');
  async function importFile(e) {
    const file=e.target.files?.[0];
    e.target.value='';
    if(!file)return;
    setBusy(true);
    try {
      if(file.size>1000000)throw Error('El archivo JSON admite hasta 1 MB.');
      const {extraSources,...values}=parseNews(await file.text());
      if(Object.keys(values).some(key=>key!=='references'&&form[key])&&!window.confirm('¿Reemplazar el texto del borrador con el JSON? Se conservará la foto adjunta.'))return;
      patch(values);
      setError('');
      setNotice(['Borrador cargado. Elegí las categorías, revisá la información y adjuntá la foto por separado.',
        extraSources?'Se importó solo la primera fuente. Revisá las demás antes de publicar.':''].join(' '));
    } catch(err){setNotice('');setError(err.message)}
    finally{setBusy(false)}
  }
  async function upload(e) {
    const file = e.target.files[0];
    e.target.value='';
    if(!file)return;
    setBusy(true);
    try {
      if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10000000) throw Error();
      const image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const scale = Math.min(1,1800/Math.max(image.width,image.height));
      canvas.width = image.width*scale;
      canvas.height = image.height*scale;
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      image.close();
      patch({cover:canvas.toDataURL('image/jpeg',0.88)});
      setError('');
    } catch {setError('Elegí un archivo JPG, PNG o WebP válido de hasta 10 MB.')}
    finally {setBusy(false)}
  }
  async function submit(e) {
    e.preventDefault();
    if(!form.categories.length)return setError('Seleccioná al menos una categoría.');
    const item = article(form);
    if(!item.title || !item.body.trim())return setError('Completá el titular y el texto.');
    if(item.url && !/^https?:\/\//i.test(item.url))return setError('Usá un enlace http o https.');
    setError('');
    if(busy)return;
    if(e.nativeEvent.submitter?.value==='preview')return preview(item);
    setBusy(true);
    try {
      await change(form.id?'articles/'+form.id:'articles',item,form.id?'PUT':'POST');
      setNotice(''); setSaved(item); setForm(blank); window.scrollTo(0,0);
    } catch(err) {setError(err.message==='409'?'La nota cambió en otra sesión. Copiá tus cambios y recargá antes de editar.':'No se pudo guardar. Revisá la conexión al servidor y el archivo de portada.')}
    finally {setBusy(false)}
  }
  return <main className="desk shell">
    <div className="utility"><a href="/"><ArrowLeft size={16}/> Volver al diario</a><b className="desk-brand"><Wordmark/></b><button type="button" onClick={logout}>Cerrar sesión</button></div>
    <div className="desk-tabs">
      <button disabled={busy} aria-pressed={tab==='write'} onClick={()=>setTab('write')}>{form.id?'Editar noticia':'Nueva noticia'}</button>
      <button disabled={busy} aria-pressed={tab==='manage'} onClick={()=>setTab('manage')}>Gestionar ({posts.length})</button>
      <button disabled={busy} aria-pressed={tab==='categories'} onClick={()=>setTab('categories')}>Categorías</button>
    </div>
    {tab==='categories'?<Categories edition={edition} onChange={sync} onBrowse={name=>{setFilter(name);setTab('manage');window.scrollTo(0,0)}}/>:
     tab==='manage'?<Management edition={edition} filter={filter} setFilter={setFilter} onEdit={edit} onChange={sync}/>:<>
    {saved && <div role="status"><Check size={18}/> Guardada en la base de datos <a href={link(saved.category)}>Ver en {saved.category} ↗</a></div>}
    <h1>{form.id?'Editar noticia':'Nueva noticia'}</h1>
    {!form.id&&<div className="import-news">
      <label className="button outline"><Paperclip size={17}/>Adjuntar JSON
        <input disabled={busy} type="file" accept=".json,application/json" onChange={importFile}/>
      </label>
      <FormatBox/>
      {notice&&<p>{notice}</p>}
      {error&&<p role="alert">{error}</p>}
    </div>}
    <form className="workspace" onSubmit={submit}>
      <div className="manuscript">
        <label>Volanta<input placeholder="Tema o lugar" {...field('kicker')}/></label>
        <label>Titular *<textarea className="headline" rows={2} required placeholder="Escribí el título de la noticia" {...field('title')}/></label>
        <label>Bajada<textarea rows={2} placeholder="Ampliá el título y contá por qué importa." {...field('summary')}/></label>
        <label>Entrada<textarea rows={2} placeholder="Qué pasó, a quién, cuándo y dónde." {...field('lead')}/></label>
        <label>Texto *<textarea required rows={8} placeholder="Desarrollá la noticia. Usá Enter para separar párrafos." {...field('body')}/></label>
        <label>Cierre<textarea rows={2} placeholder="Próximo hito confirmado o dato de contexto." {...field('closing')}/></label>
        <small>{[form.lead,form.body,form.closing].join(' ').match(/\S+/g)?.length || 0} palabras · Extensión orientativa de 300 a 550 palabras</small>
        <label>Firma<input placeholder="Redacción AgroLegales" {...field('author')}/></label>
        <label>Fuente<input placeholder="Nombre de la fuente" {...field('source')}/></label>
        <label>Enlace de la fuente<input type="url" placeholder="https://" {...field('url')}/></label>
        {form.references?.map((ref,i)=><div className="article-links" key={i}>
          <a href={ref.url} target="_blank" rel="noreferrer">{ref.label}</a>
          <button type="button" onClick={()=>patch({references:form.references.filter((_,j)=>j!==i)})}>Quitar enlace</button>
        </div>)}
      </div>
      <aside>
        <fieldset className="category-options">
          <legend>Categorías *</legend>
          <small>Elegí una o más. Marcá Noticias relevantes para aparecer en portada.</small>
          {categories.map(c=><label key={c}>
            <input type="checkbox" checked={form.categories.includes(c)}
              onChange={e=>{patch({categories:e.target.checked?[...form.categories,c]:form.categories.filter(v=>v!==c)});setError('')}}/>
            {edition.label(c)}
          </label>)}
        </fieldset>
        <button type="button" className="new-topic" onClick={()=>{setTab('categories');window.scrollTo(0,0)}}><Plus size={16}/>Administrar categorías</button>
        <label className="upload">{form.cover?<img src={form.cover} alt="Portada"/>:<ImagePlus/>}
          {form.cover?'Cambiar foto':'Subir foto de portada'}
          <input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={upload}/>
        </label>
        {form.cover && <><label>Descripción de imagen<input {...field('alt')}/></label><label>Epígrafe y crédito<input {...field('caption')}/></label></>}
        {error && <p role="alert">{error}</p>}
        <button className="button outline" disabled={busy} value="preview"><Eye size={17}/>Vista previa</button>
        <button className="button primary" disabled={busy} value="publish">{form.id?'Guardar cambios':'Publicar'}<ArrowUpRight size={17}/></button>
        <small>Publicación local · La foto se optimiza en formato WebP.</small>
      </aside>
    </form>
    {form.id&&<button className="button outline" onClick={()=>{setForm(blank);setError('');setTab('manage')}}>Cancelar edición</button>}
    </>}
  </main>;
}
