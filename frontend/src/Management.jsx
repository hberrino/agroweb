import {useState} from 'react';
import {PenLine,Trash2,Plus,CornerDownRight} from 'lucide-react';

function useOperation(){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  function clear(){setError('');setMessage('')}
  async function run(action){
    setBusy(true);clear();
    try{setMessage(await action())}
    catch(e){
      setError(e.message==='409'?'El nombre ya existe o los datos cambiaron. Revisá las categorías y las noticias antes de continuar.':
        e.message==='400'?'Revisá el nombre. Usá hasta 40 caracteres y evitá nombres reservados.':
        'No se pudo guardar el cambio. Revisá la conexión.');
    }finally{setBusy(false)}
  }
  const status=<>{message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}</>;
  return {busy,run,clear,status};
}

function counts(edition){
  const paths=new Map(edition.tree.map(c=>[c.name,c.path]));
  const groups=new Map(edition.categories.map(name=>[name,[]]));
  for(const post of edition.posts){
    const branches=new Set(post.categories.flatMap(c=>paths.get(c)||[]));
    for(const c of branches)groups.get(c).push(post);
  }
  return groups;
}
const total=n=>n===1?'1 noticia':n+' noticias';

export function Categories({edition,onChange,onBrowse}){
  const {tree,change,label}=edition;
  const {busy,run,clear,status}=useOperation();
  const [draft,setDraft]=useState(null);
  const groups=counts(edition);
  function start(previous='',parent=''){
    clear();
    setDraft({previous,parent,name:previous});
  }
  function submit(e){
    e.preventDefault();
    const {previous,parent}=draft;
    const name=draft.name.trim().replace(/\s+/g,' ');
    if(!name)return;
    if(name===previous){setDraft(null);return}
    run(async()=>{
      if(previous){
        const updated=await change('categories',{name,previous},'PUT');
        onChange({previous,next:name,updated});
      }else await change('categories',{name,parent});
      setDraft(null);
      return '«'+name+'» '+(previous?'actualizada.':'creada.');
    });
  }
  function remove(name){
    const branches=edition.branch(name);
    const rows=groups.get(name);
    const lost=rows.filter(p=>p.categories.every(c=>branches.includes(c))).length;
    const kept=rows.length-lost;
    const warning=[
      '¿Eliminar «'+label(name)+'» de forma definitiva?',
      branches.length>1?'También se eliminarán estas subcategorías: '+branches.slice(1).join(', ')+'.':'',
      lost?'Se perderán las noticias exclusivas de esta selección y sus fotos ('+lost+').':'No se perderán noticias.',
      kept?'Las noticias compartidas ('+kept+') se conservarán en sus otras categorías con sus fotos.':'',
      'Esta acción no se puede deshacer.'
    ].filter(Boolean).join('\n\n');
    if(!window.confirm(warning))return;
    run(async()=>{
      const updated=await change('categories',{name,force:true,branches,
        versions:rows.map(({id,version})=>({id,version}))},'DELETE');
      onChange({updated});
      setDraft(null);
      return 'Se eliminó «'+name+'». Noticias eliminadas: '+lost+'. Conservadas: '+kept+'.';
    });
  }
  return <section className="management taxonomy">
    <h1>Categorías</h1>
    <fieldset disabled={busy}>
      <div className="taxonomy-summary">
        <div><strong>{tree.length} categorías · {total(edition.posts.length)}</strong>
          <small>Cada total incluye las subcategorías y cuenta una sola vez cada noticia. Seleccioná el total para verlas.</small></div>
        <button className="button primary" onClick={()=>start()}><Plus/>Nueva categoría</button>
      </div>
      {draft&&<form className="manage-tools" onSubmit={submit} key={JSON.stringify([draft.previous,draft.parent])}>
        <label>{draft.previous?'Renombrar «'+label(draft.previous)+'»':'Nombre'}
          <input autoFocus maxLength={40} required pattern=".*\S.*" value={draft.name} placeholder="Ej. Luz"
            onChange={e=>setDraft({...draft,name:e.target.value})}/>
        </label>
        {!draft.previous&&<label>Ubicación
          <select value={draft.parent} onChange={e=>setDraft({...draft,parent:e.target.value})}>
            <option value="">Categoría principal</option>
            {tree.map(c=><option key={c.name} value={c.name}>Dentro de {label(c.name)}</option>)}
          </select>
        </label>}
        <button className="button primary">{draft.previous?'Guardar nombre':'Crear'}</button>
        <button type="button" onClick={()=>{setDraft(null);clear()}}>Cancelar</button>
      </form>}
      {status}
      {tree.map(({name,path,parent})=>{
        const fixed=name==='Noticias relevantes';
        const rows=groups.get(name);
        return <div className="category-row" key={name} style={{'--depth':Math.min(path.length-1,5)}}>
          <div className="category-name">{parent&&<CornerDownRight aria-hidden="true"/>}
            <div>{parent&&<small>{path.slice(0,-1).join(' › ')}</small>}<h3>{name}</h3>
              {fixed&&<small>Portada fija</small>}</div>
          </div>
          <button className="category-count" onClick={()=>onBrowse(name)} aria-label={'Ver noticias de '+label(name)+' ('+rows.length+')'}>{total(rows.length)}</button>
          <div className="category-actions">
            <button onClick={()=>start('',name)}><Plus/>Subcategoría</button>
            {!fixed&&<>
              <button onClick={()=>start(name)}><PenLine/>Renombrar</button>
              <button className="danger" onClick={()=>remove(name)}><Trash2/>Eliminar</button>
            </>}
          </div>
        </div>
      })}
    </fieldset>
  </section>;
}

export default function Management({edition,onEdit,onChange,filter,setFilter}) {
  const {categories,posts,change}=edition;
  const {busy,run,clear,status}=useOperation();
  const groups=counts(edition);
  const category=groups.has(filter)?filter:'';
  const rows=groups.get(category)||posts;
  function remove(post){
    if(!window.confirm('¿Eliminar «'+post.title+'» y su foto de todas las categorías de forma definitiva?'))return;
    run(async()=>{
      await change('articles/'+post.id,{version:post.version},'DELETE');
      onChange({deleted:post.id});
      return 'Noticia eliminada.';
    });
  }
  return <section className="management">
    <h1>Gestionar publicaciones</h1>
    <fieldset disabled={busy}>
      <div className="manage-tools">
        <label>Filtrar por categoría
          <select value={category} onChange={e=>{setFilter(e.target.value);clear()}}>
            <option value="">Todas las categorías ({posts.length})</option>
            {categories.map(c=><option key={c} value={c}>{edition.label(c)} ({groups.get(c).length})</option>)}
          </select>
        </label>
      </div>
      {status}
      {!rows.length&&<p>No hay noticias publicadas en esta selección.</p>}
      {rows.map(post=><div className="manage-row" key={post.id}>
        <div><small>{post.categories.map(edition.label).join(' · ')} · {post.date}</small><h3>{post.title}</h3></div>
        <button onClick={()=>onEdit(post)}><PenLine/>Editar</button>
        <button className="danger" onClick={()=>remove(post)}><Trash2/>Eliminar</button>
      </div>)}
      <small>Solo se muestran publicaciones guardadas en la base. Las notas de ejemplo no se incluyen.</small>
    </fieldset>
  </section>;
}
