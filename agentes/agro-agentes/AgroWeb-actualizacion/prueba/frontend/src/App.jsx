import { useEffect, useRef, useState } from 'react';
import { ARTICLES, ULTIMAS_REEL, CITY_DATA } from './data/noticias.js';

const navigation = [
 {id:'noticias-relevantes',label:'Noticias relevantes'},
 {id:'ultimas-noticias',label:'Últimas noticias'},
 {id:'en-mi-ciudad',label:'En mi ciudad'}
];
const cities = {necochea:'Necochea, Buenos Aires',tandil:'Tandil, Buenos Aires',pergamino:'Pergamino, Buenos Aires','venado-tuerto':'Venado Tuerto, Santa Fe',balcarce:'Balcarce, Buenos Aires'};
const summaries = [
 'Con buen piso en los lotes y humedad óptima tras las lluvias de noviembre, los contratistas avanzan sobre el 68% del área sembrada entre Tres Arroyos, Lobería y Necochea. El peso hectolítrico se sostiene por encima de los 79 puntos.',
 'En las ferias de Ayacucho y Rauch la demanda de recría absorbió más de 3.200 cabezas con plazos de 30 y 60 días.',
 'La terminal cerealera anticipa un cierre de campaña con fuerte movimiento de buques y camiones en el sudeste bonaerense.'
];
const featured = Object.entries(ARTICLES).map(([id, a],i)=>({...a,id,tag:a.kicker,summary:summaries[i]}));
const photoTypes=['ALJJyrBlWQB7','ALJJyrBbGH5','ALJJyrBtgQA','ALJJyrADON','ALJJyrBRw0','ALJJyrCmcC'];
function Photo({item, className=''}) {
 const type=Math.max(0,photoTypes.findIndex(p=>item.img?.includes(p)));
 return <div className={'photo '+className} style={{'--photo-x': (type%2)*100+'%', '--photo-y': Math.floor(type/2)*50+'%'}} role="img" aria-label={item.alt||item.title}></div>;
}
function SectionTitle({id, children, right}) {return <div className="section-title"><h2 id={id}>{children}</h2>{right}</div>}
function Card({item,main=false,local=false,onOpen}){return <article className={'article-card '+(main?'main-card':local?'local-card':'compact-card')}>
 <div className="card-content"><button className="photo-button" onClick={()=>onOpen(item)} aria-label={'Leer '+item.title}><Photo item={item}/></button>
 <div className="card-copy"><div className="meta"><span className="kicker">{item.tag}</span>{main||local?<time>{item.date}</time>:null}</div>
 <button className="headline-button" onClick={()=>onOpen(item)}><h3>{item.title}</h3></button><p>{item.summary}</p></div></div>
 <div className="card-footer"><span>{item.author}</span><button className={main?'button primary':'button outline'} onClick={()=>onOpen(item)}>{main?'Leer nota completa':local?'Leer nota local':'Leer nota'} <span aria-hidden="true">→</span></button></div>
 </article>}
function Reader({item,onClose}){
 const dialog=useRef(null);
 useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();const previous=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=previous;el.close()}},[]);
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===dialog.current)onClose()}} className="reader"><div className="reader-inner"><div className="reader-bar"><span className="kicker">{item.kicker||item.tag}</span><button autoFocus className="button outline" onClick={onClose}>✕ Cerrar lectura</button></div><div className="reader-content"><h2>{item.title}</h2><p className="reader-meta">{item.author} · {item.date}</p><Photo item={item}/><p className="lead">{item.summary}</p>{item.paragraphs?.map((p,i)=><p key={i}>{p}</p>)}</div></div></dialog>;
}
export default function App(){
 const [city,setCity]=useState('necochea'),[active,setActive]=useState(0),[article,setArticle]=useState(null);
 const [activeSection,setActiveSection]=useState(navigation[0].id);
 useEffect(()=>{
  let frame;
  const updateSection=()=>{
   const sections=navigation.map(({id})=>document.getElementById(id));
   const current=sections.filter(section=>section.getBoundingClientRect().top<=120).at(-1);
   const atBottom=window.scrollY>0&&window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-2;
   setActiveSection(atBottom?navigation.at(-1).id:current?.id||navigation[0].id);
  };
  const scheduleUpdate=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(updateSection)};
  updateSection();
  window.addEventListener('scroll',scheduleUpdate,{passive:true});
  window.addEventListener('resize',scheduleUpdate);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',scheduleUpdate);window.removeEventListener('resize',scheduleUpdate)};
 },[]);
 const selected=CITY_DATA[city], latest=ULTIMAS_REEL[active];
 const move=offset=>setActive(i=>(i+offset+ULTIMAS_REEL.length)%ULTIMAS_REEL.length);
 return <>
 <nav className="main-nav" aria-label="Secciones principales"><div className="shell main-nav-inner">{navigation.map(({id,label})=><a key={id} href={'#'+id} aria-current={activeSection===id?'location':undefined}>{label}</a>)}</div></nav>
 <header className="masthead"><div className="shell masthead-inner"><span className="edition">REPÚBLICA ARGENTINA · EDICIÓN DEMOSTRATIVA</span><h1>Diario Rural</h1><p>Información agropecuaria, mercados de granos, hacienda y crónicas del interior</p></div>
 <div className="market"><div className="shell market-inner"><div className="market-label">▥ PIZARRA</div>{[['Trigo Quequén','US$ 218/t'],['Soja Rosario','$ 312.500/t'],['Maíz Disp.','US$ 194/t'],['Novillo Cañuelas','$ 2.340/kg'],['Lluvia 24h Necochea','18 mm']].map(([k,v])=><span key={k}>{k}: <strong>{v}</strong></span>)}</div></div></header>
 <div className="demo-notice shell">Prototipo visual · Noticias, cotizaciones y clima de ejemplo (no son datos en tiempo real).</div>
 <main className="shell">
 <section id="noticias-relevantes"><SectionTitle id="heading-relevantes" right={<span className="section-note">3 notas centrales</span>}>Noticias relevantes</SectionTitle><div className="featured-grid"><Card item={featured[0]} main onOpen={setArticle}/><div className="side-grid">{featured.slice(1).map(item=><Card key={item.id} item={item} onOpen={setArticle}/>)}</div></div></section>
 <section id="ultimas-noticias"><SectionTitle id="heading-ultimas" right={<div className="slider-nav"><span className="section-note">{active+1} de {ULTIMAS_REEL.length}</span><button className="button outline square" aria-label="Noticia anterior" onClick={()=>move(-1)}>‹</button><button className="button outline square" aria-label="Siguiente noticia" onClick={()=>move(1)}>›</button></div>}>Últimas noticias</SectionTitle>
 <div className="stage" aria-live="polite"><Photo item={latest}/><div className="stage-content"><div><div className="meta"><span className="kicker">{latest.tag}</span><span>{latest.place}</span></div><h3>{latest.title}</h3><p>{latest.summary}</p></div><div className="card-footer"><span>{latest.author}</span><button className="button primary" onClick={()=>setArticle(latest)}>Entrar a la nota →</button></div></div></div>
 <div className="strip-heading"><span className="section-note">Elegí una noticia para previsualizar</span><div className="dots">{ULTIMAS_REEL.map((item,i)=><button key={item.id} className={i===active?'active':''} aria-label={'Noticia '+(i+1)} aria-current={i===active} onClick={()=>setActive(i)}/>)}</div></div>
 <div className="news-strip">{ULTIMAS_REEL.map((item,i)=><button key={item.id} onClick={()=>setActive(i)} className={'strip-card '+(i===active?'selected':'')} aria-pressed={i===active}><Photo item={item}/><span className="kicker">{item.tag}</span><h4>{item.title}</h4><span className="strip-place">{item.place}</span></button>)}</div>
 </section>
 <section id="en-mi-ciudad"><SectionTitle id="heading-ciudad" right={<label className="city-control">Seleccioná tu ciudad <select value={city} onChange={e=>setCity(e.target.value)}>{Object.entries(cities).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>}>En mi ciudad</SectionTitle>
 <div className="city-banner"><strong>⌖ {selected.bannerName}</strong><div>{selected.stats.map(s=><span key={s.label}>{s.label}: <b>{s.value}</b></span>)}</div></div>
 <div className="local-grid">{selected.news.map(item=><Card key={item.id} item={item} local onOpen={setArticle}/>)}</div></section>
 </main><footer className="page-footer"><div className="shell"><div><strong>Diario Rural</strong><span>Redacción agropecuaria · Buenos Aires y Región Pampeana</span></div><span>© 2026 · Prototipo</span></div></footer>
 {article&&<Reader item={article} onClose={()=>setArticle(null)}/>}
 </>;
}
