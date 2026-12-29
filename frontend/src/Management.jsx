import {useState} from 'react';
import {PenLine,Trash2} from 'lucide-react';

export default function Management({edition,onEdit,onChange}) {
  const {categories,posts,change}=edition;
  const [filter,setFilter]=useState('');
  const [name,setName]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const category=categories.includes(filter)?filter:'';
  const rows=posts.filter(p=>!category||p.categories.includes(category));
  function reset(){
    setName(null);setError('');setMessage('');
  }
  async function run(action){
    setBusy(true);setError('');setMessage('');
    try{await action()}
    catch(e){
      setError(e.message==='409'?'El nombre ya existe o los datos cambiaron. Volvé a revisar la lista.':
        'No se pudo guardar el cambio. Revisá los datos y la conexión.');
    }finally{setBusy(false)}
  }
  function remove(post){
    if(!window.confirm(post?'¿Eliminar «'+post.title+'» y su foto de todas las categorías de forma definitiva?':'¿Eliminar la categoría vacía «'+category+'»?'))return;
    run(async()=>{
      if(post){
        await change('articles/'+post.id,{version:post.version},'DELETE');
        onChange({deleted:post.id});
        setMessage('Noticia eliminada.');
      }else{
        await change('categories',{name:category},'DELETE');
        onChange({previous:category});
        setFilter('');reset();setMessage('Categoría eliminada.');
      }
    });
  }
  function rename(e){
    e.preventDefault();
    const next=name.trim().replace(/\s+/g,' ');
    if(next===category)return reset();
    if(!next)return setError('Ingresá un nombre.');
    run(async()=>{
      await change('categories',{previous:category,name:next},'PUT');
      onChange({previous:category,next});
      setFilter(next);reset();setMessage('Categoría actualizada.');
    });
  }
  return <section className="management">
    <h1>Gestionar publicaciones</h1>
    <fieldset disabled={busy}>
      <div className="manage-tools">
        <label>Filtrar por categoría
          <select value={category} onChange={e=>{setFilter(e.target.value);reset()}}>
            <option value="">Todas las categorías ({posts.length})</option>
            {categories.map(c=><option key={c} value={c}>{c} ({posts.filter(p=>p.categories.includes(c)).length})</option>)}
          </select>
        </label>
        {category&&category!==categories[0]&&name===null&&<>
          <button onClick={()=>setName(category)}><PenLine/>Renombrar categoría</button>
          {!rows.length&&<button className="danger" onClick={()=>remove()}><Trash2/>Eliminar categoría</button>}
        </>}
      </div>
      {name!==null&&<form className="manage-tools" onSubmit={rename}>
        <label>Nuevo nombre<input autoFocus maxLength={40} required value={name} onChange={e=>setName(e.target.value)}/></label>
        <button className="button primary">Guardar nombre</button>
        <button type="button" onClick={reset}>Cancelar</button>
      </form>}
      {message&&<p role="status">{message}</p>}
      {error&&<p role="alert">{error}</p>}
      {category===categories[0]&&<p>Esta sección es la portada y se mantiene fija.</p>}
      {category&&category!==categories[0]&&rows.length>0&&<p>Para eliminar la categoría, desmarcala en todas sus noticias.</p>}
      {!rows.length&&<p>No hay noticias publicadas en esta selección.</p>}
      {rows.map(post=><div className="manage-row" key={post.id}>
        <div><small>{post.categories.join(' · ')} · {post.date}</small><h3>{post.title}</h3></div>
        <button onClick={()=>onEdit(post)}><PenLine/>Editar</button>
        <button className="danger" onClick={()=>remove(post)}><Trash2/>Eliminar</button>
      </div>)}
      <small>Solo se muestran publicaciones guardadas en la base. Las notas de ejemplo no se incluyen.</small>
    </fieldset>
  </section>;
}
