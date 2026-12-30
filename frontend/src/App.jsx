import {Footer,Privacy} from './Footer.jsx';
import {lazy,Suspense} from 'react';
const Admin=lazy(()=>import('./Admin.jsx'));
import {Search, ArrowRight, X} from 'lucide-react';
import {Masthead, useEdition, link} from './Edition.jsx';
import {motion, MotionConfig} from 'motion/react';
import Board, {useWeather,useMarkets} from './Board.jsx';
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
function Photo({item, className='',priority=false}) {
 if(item.cover)return <div className={'photo uploaded '+className}><img loading={priority?"eager":"lazy"} fetchPriority={priority?"high":"auto"} src={item.cover} alt={item.alt||item.title}/></div>;
 if(item.category)return null;
 const type=Math.max(0,photoTypes.findIndex(p=>item.img?.includes(p)));
 return <div className={'photo '+className} style={{'--photo-x': (type%2)*100+'%', '--photo-y': Math.floor(type/2)*50+'%'}} role="img" aria-label={item.alt||item.title}></div>;
}
function SectionTitle({id, children, right}) {return <div className="section-title"><h2 id={id}>{children}</h2>{right}</div>}
function Card({item,main=false,local=false,onOpen}){
 const Action=item.path?'a':'button';
 const attrs=item.path?{href:item.path}:{onClick:()=>onOpen(item),type:'button'};
 const action=item.path||item.paragraphs?.length?'Leer nota':'Ver resumen';
 return <article className={'article-card '+(main?'main-card':local?'local-card':'compact-card')}>
 <div className="card-content">{(!item.category||item.cover)&&<Action className="photo-button" {...attrs} aria-label={'Leer '+item.title}><Photo item={item} priority={main}/></Action>}
 <div className="card-copy"><div className="meta"><span className="kicker">{!item.category&&'Ejemplo · '}{item.tag}</span>{main||local?<time>{item.date}</time>:null}</div>
 <Action className="headline-button" {...attrs}><h3>{item.title}</h3></Action><p>{item.summary || item.paragraphs?.[0]?.slice(0,170)}</p></div></div>
 <div className="card-footer"><span>{item.author}</span><Action {...attrs} className="read-action" aria-label={action+' · '+item.title}>{action} <ArrowRight aria-hidden="true" size={17}/></Action></div>
 </article>}
function Story({item,Heading="h2"}){return <div className="reader-content"><Heading id="reader-title">{item.title}</Heading>{item.summary&&<p className="lead">{item.summary}</p>}<p className="reader-meta">{item.author} · {item.date}</p><Photo item={item} priority/>{item.cover&&item.caption&&<small>{item.caption}</small>}{item.paragraphs?.map((p,i)=><p key={i}>{p}</p>)}
 {(item.source||item.url)&&<p className="references">Fuente · {item.url?<a href={item.url} target="_blank" rel="noreferrer">{item.source||item.url}</a>:item.source}</p>}
 {item.references?.length>0&&<ul className="article-links">{item.references.map(({url,label},i)=>
   <li key={i}><a href={url} target="_blank" rel="noreferrer">{label}</a></li>)}</ul>}
 </div>}
function Reader({item,onClose}){
 const dialog=useRef(null);
 useEffect(()=>{const el=dialog.current;if(!el)return;const opener=document.activeElement;el.showModal();const previous=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=previous;el.close();if(opener?.isConnected)opener.focus({preventScroll:true})}},[]);
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===dialog.current)onClose()}} className="reader" aria-labelledby="reader-title"><div className="reader-inner"><div className="reader-bar"><span className="kicker">{!item.category&&'Ejemplo · '}{item.categories ? [...new Set([...item.categories,item.kicker].filter(Boolean))].join(' · ') : item.kicker||item.tag}</span><button autoFocus className="close-reader" aria-label="Cerrar lectura" onClick={onClose}><X size={19}/><span>Cerrar</span></button></div><Story item={item}/></div></dialog>;
}
const isEditor = /^\/redactor\/?$/.test(location.pathname);
export default function App(){
 const [city,setCity]=useState('necochea'),[article,setArticle]=useState(null);
 const edition=useEdition();
 const markets=useMarkets(!isEditor);
 const {category,posts,route}=edition;
 const story=posts.find(p=>p.path===location.pathname);
 const privacy=route==='#privacidad'||route==='/privacidad';
 useEffect(()=>{
   if(!edition.ready)return;
   const img=document.querySelector('.main-card img');
   const done=()=>window.dispatchEvent(new Event('al-ready'));
   if(img)img.decode().catch(()=>{}).then(done);else done();
 },[edition.ready]);
 const [query,setQuery]=useState('');
 const normalize=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const branch=new Set(edition.branch(category||'Noticias relevantes'));
 const visible=posts.filter(p=>p.categories.some(c=>branch.has(c)));
 const allItems=!category ? [...visible,...featured,...ULTIMAS_REEL] :
   [...visible,...(category==='Provincias'?Object.values(CITY_DATA).flatMap(c=>c.news):[])];
 const sectionItems=allItems.filter(item=>normalize([item.title,item.tag,item.summary,item.author].join(' ')).includes(normalize(query.trim())));
 const [lead,...others]=sectionItems;
 useEffect(()=>{setArticle(null);setQuery('')},[route]);
 const [place,setPlace]=useState(null);
 const weather=useWeather(!category&&!query&&!privacy&&!story&&!isEditor?city:null);
 const selected=CITY_DATA[city];
 return <MotionConfig reducedMotion="user">
 {edition.error&&<p role="alert">{edition.error}</p>}
 {isEditor?<Suspense fallback={null}><Admin edition={edition} preview={setArticle}/></Suspense>:<>
 <Masthead markets={markets} key={'head'+route} edition={edition}/>
 {story?<main className="story-page shell"><article><div className="story-path">{edition.tree.find(c=>c.name===story.category)?.path.map(name=><a className="kicker" key={name} href={link(name)}>{name}</a>)}</div><Story item={story} Heading="h1"/></article></main>:privacy?<Privacy/>:<motion.main className="shell" key={route} initial={{opacity:0.4,y:5}} animate={{opacity:1,y:0}} transition={{duration:.28}}>
 <section className="front"><h1 className="seo-heading">{category||"AgroLegales · Noticias del agro, economía y negocios"}</h1>
   <SectionTitle right={<label className="find-news"><Search size={17}/><input type="search" placeholder="Buscar en la sección" aria-label="Buscar en la sección" value={query} onChange={e=>setQuery(e.target.value)}/></label>}>
     {category || 'Noticias relevantes'}
   </SectionTitle>
   {lead ? <div className={'featured-grid'+(!others.length?' solo':'')}>
     <Card main item={lead} onOpen={setArticle}/>
     {others.length>0&&<div className="side-grid">{others.slice(0,2).map(item=><Card key={item.id} item={item} onOpen={setArticle}/>)}</div>}
   </div> : <div className="empty-section"><h3>{query?'No encontramos noticias para esa búsqueda':'Todavía no hay noticias en '+category}</h3>
     {query?<button className="button outline" onClick={()=>setQuery('')}>Limpiar búsqueda</button>:<a href={link("Noticias relevantes")}>Volver a la portada →</a>}</div>}
 </section>
 {!category&&!query&&<Board data={markets} place={place} setPlace={setPlace}/>}
 {others.length>2&&<section><SectionTitle>Más noticias</SectionTitle>
   <div className="news-grid">{others.slice(2).map(item=><Card key={item.id} local item={item} onOpen={setArticle}/>)}</div>
 </section>}
 {!category&&!query&&<>
 <section id="en-mi-ciudad"><SectionTitle id="heading-ciudad" right={<label className="city-control">Cobertura local <select value={city} onChange={e=>setCity(e.target.value)}>{Object.entries(cities).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>}>En mi ciudad</SectionTitle>
 <div className="city-banner"><strong>⌖ {selected.bannerName}</strong><div>{weather?.temp != null ? <span>{weather.temp}°C · Viento {weather.wind} km/h</span> : null}</div></div>
 <div className="local-grid">{selected.news.map(item=><Card key={item.id} item={item} local onOpen={setArticle}/>)}</div></section>
 </>}</motion.main>}<Footer categories={edition.categories} label={edition.label} link={link}/></>}
 {article&&<Reader item={article} onClose={()=>setArticle(null)}/>}
 </MotionConfig>;
}
