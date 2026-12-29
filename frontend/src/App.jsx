import {Footer,Privacy} from './Footer.jsx';
import Admin from './Admin.jsx';
import {Search, ArrowRight, X} from 'lucide-react';
import {Masthead, useEdition, link} from './Edition.jsx';
import {motion, MotionConfig} from 'motion/react';
import Board, {useWeather} from './Board.jsx';
import { useEffect, useRef, useState } from 'react';
import { ARTICLES, ULTIMAS_REEL, CITY_DATA } from './data/noticias.js';

const cities = {necochea:'Necochea, Buenos Aires',tandil:'Tandil, Buenos Aires',pergamino:'Pergamino, Buenos Aires','venado-tuerto':'Venado Tuerto, Santa Fe',balcarce:'Balcarce, Buenos Aires'};
const summaries = [
 'Con buen piso en los lotes y humedad óptima tras las lluvias de noviembre, los contratistas avanzan sobre el 68% del área sembrada entre Tres Arroyos, Lobería y Necochea. El peso hectolítrico se sostiene por encima de los 79 puntos.',
 'En las ferias de Ayacucho y Rauch la demanda de recría absorbió más de 3.200 cabezas con plazos de 30 y 60 días.',
 'La terminal cerealera anticipa un cierre de campaña con fuerte movimiento de buques y camiones en el sudeste bonaerense.'
];
const featured = Object.entries(ARTICLES).map(([id, a],i)=>({...a,id,tag:a.kicker,summary:summaries[i]}));
const photoTypes=['ALJJyrBlWQB7','ALJJyrBbGH5','ALJJyrBtgQA','ALJJyrADON','ALJJyrBRw0','ALJJyrCmcC'];
function Photo({item, className=''}) {
 if(item.cover)return <div className={'photo uploaded '+className}><img loading="lazy" src={item.cover} alt={item.alt}/></div>;
 if(item.category)return null;
 const type=Math.max(0,photoTypes.findIndex(p=>item.img?.includes(p)));
 return <div className={'photo '+className} style={{'--photo-x': (type%2)*100+'%', '--photo-y': Math.floor(type/2)*50+'%'}} role="img" aria-label={item.alt||item.title}></div>;
}
function SectionTitle({id, children, right}) {return <div className="section-title"><h2 id={id}>{children}</h2>{right}</div>}
function Card({item,main=false,local=false,onOpen}){
 const action=item.paragraphs?.length?'Leer nota':'Ver resumen';
 return <article className={'article-card '+(main?'main-card':local?'local-card':'compact-card')}>
 <div className="card-content">{(!item.category||item.cover)&&<button className="photo-button" onClick={()=>onOpen(item)} aria-label={'Leer '+item.title}><Photo item={item}/></button>}
 <div className="card-copy"><div className="meta"><span className="kicker">{!item.category&&'Ejemplo · '}{item.tag}</span>{main||local?<time>{item.date}</time>:null}</div>
 <button className="headline-button" onClick={()=>onOpen(item)}><h3>{item.title}</h3></button><p>{item.summary || item.paragraphs?.[0]?.slice(0,170)}</p></div></div>
 <div className="card-footer"><span>{item.author}</span><button type="button" className="read-action" aria-label={action+' · '+item.title} onClick={()=>onOpen(item)}>{action} <ArrowRight aria-hidden="true" size={17}/></button></div>
 </article>}
function Reader({item,onClose}){
 const dialog=useRef(null);
 useEffect(()=>{const el=dialog.current;if(!el)return;const opener=document.activeElement;el.showModal();const previous=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=previous;el.close();if(opener?.isConnected)opener.focus({preventScroll:true})}},[]);
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===dialog.current)onClose()}} className="reader" aria-labelledby="reader-title"><div className="reader-inner"><div className="reader-bar"><span className="kicker">{!item.category&&'Ejemplo · '}{item.categories ? [...new Set([...item.categories,item.kicker].filter(Boolean))].join(' · ') : item.kicker||item.tag}</span><button autoFocus className="close-reader" aria-label="Cerrar lectura" onClick={onClose}><X size={19}/><span>Cerrar</span></button></div><div className="reader-content"><h2 id="reader-title">{item.title}</h2>{item.summary&&<p className="lead">{item.summary}</p>}<p className="reader-meta">{item.author} · {item.date}</p><Photo item={item}/>{item.cover&&item.caption&&<small>{item.caption}</small>}{item.paragraphs?.map((p,i)=><p key={i}>{p}</p>)}
 {(item.source||item.url)&&<p className="references">Fuente · {item.url?<a href={item.url} target="_blank" rel="noreferrer">{item.source||item.url}</a>:item.source}</p>}
 {item.references?.length>0&&<ul className="article-links">{item.references.map(({url,label},i)=>
   <li key={i}><a href={url} target="_blank" rel="noreferrer">{label}</a></li>)}</ul>}
 </div></div></dialog>;
}
const isEditor = /^\/redactor\/?$/.test(location.pathname);
export default function App(){
 const [city,setCity]=useState('necochea'),[article,setArticle]=useState(null);
 const edition=useEdition();
 const {category,posts,route}=edition;
 const [query,setQuery]=useState('');
 const normalize=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const visible=posts.filter(p=>p.categories.includes(category||'Noticias relevantes'));
 const allItems=!category ? [...visible,...featured,...ULTIMAS_REEL] :
   [...visible,...(category==='Provincias'?Object.values(CITY_DATA).flatMap(c=>c.news):[])];
 const sectionItems=allItems.filter(item=>normalize([item.title,item.tag,item.summary,item.author].join(' ')).includes(normalize(query.trim())));
 const [lead,...others]=sectionItems;
 useEffect(()=>{setArticle(null);setQuery('')},[route]);
 const [place,setPlace]=useState(null);
 const weather=useWeather(!category&&!query&&route!=='#privacidad'&&!isEditor?city:null);
 const selected=CITY_DATA[city];
 return <MotionConfig reducedMotion="user">
 {edition.error&&<p role="alert">{edition.error}</p>}
 {isEditor?<Admin edition={edition} preview={setArticle}/>:<>
 <Masthead key={'head'+route} edition={edition}/>
 {route==='#privacidad'?<Privacy/>:<motion.main className="shell" key={route} initial={{opacity:0.4,y:5}} animate={{opacity:1,y:0}} transition={{duration:.28}}>
 <section className="front">
   <SectionTitle right={<label className="find-news"><Search size={17}/><input type="search" placeholder="Buscar en la sección" aria-label="Buscar en la sección" value={query} onChange={e=>setQuery(e.target.value)}/></label>}>
     {category || 'Noticias relevantes'}
   </SectionTitle>
   {lead ? <div className={'featured-grid'+(!others.length?' solo':'')}>
     <Card main item={lead} onOpen={setArticle}/>
     {others.length>0&&<div className="side-grid">{others.slice(0,2).map(item=><Card key={item.id} item={item} onOpen={setArticle}/>)}</div>}
   </div> : <div className="empty-section"><h3>{query?'No encontramos noticias para esa búsqueda':'Todavía no hay noticias en '+category}</h3>
     {query?<button className="button outline" onClick={()=>setQuery('')}>Limpiar búsqueda</button>:<a href="#inicio">Volver a la portada →</a>}</div>}
 </section>
 {!category&&!query&&<Board place={place} setPlace={setPlace}/>}
 {others.length>2&&<section><SectionTitle>Más noticias</SectionTitle>
   <div className="news-grid">{others.slice(2).map(item=><Card key={item.id} local item={item} onOpen={setArticle}/>)}</div>
 </section>}
 {!category&&!query&&<>
 <section id="en-mi-ciudad"><SectionTitle id="heading-ciudad" right={<label className="city-control">Cobertura local <select value={city} onChange={e=>setCity(e.target.value)}>{Object.entries(cities).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>}>En mi ciudad</SectionTitle>
 <div className="city-banner"><strong>⌖ {selected.bannerName}</strong><div>{weather?.temp != null ? <span>{weather.temp}°C · Viento {weather.wind} km/h</span> : null}</div></div>
 <div className="local-grid">{selected.news.map(item=><Card key={item.id} item={item} local onOpen={setArticle}/>)}</div></section>
 </>}</motion.main>}<Footer categories={edition.categories} link={link}/></>}
 {article&&<Reader item={article} onClose={()=>setArticle(null)}/>}
 </MotionConfig>;
}
