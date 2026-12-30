import {useEffect,useRef,useState} from 'react';
import {LocateFixed,MapPin,ChevronDown,X} from 'lucide-react';

const clean = text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export const defaultPlace={name:'Buenos Aires',coords:[-34.6037,-58.3816]};
export function WeatherPicker({place,setPlace}){
  const dialog=useRef(null);
  const pending=useRef(0);
  const [state,setState]=useState('');
  const [rows,setRows]=useState([]);
  const [province,setProvince]=useState('');
  const [search,setSearch]=useState('');
  const [global,setGlobal]=useState([]);
  const [failed,setFailed]=useState(false);
  const [loading,setLoading]=useState(false);
  function choose(name,coords){
    pending.current++;
    setPlace({name,coords});
    setState('');
    dialog.current?.close();
  }
  function locate(automatic=false){
    const token=++pending.current;
    setState('Buscando ubicación…');
    const failure=()=>{
      if(token===pending.current)setState(automatic?'':'Ubicación no disponible. Elegí una localidad.');
    };
    if(!navigator.geolocation)return failure();
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(token===pending.current)choose('Mi ubicación',[+coords.latitude.toFixed(2),+coords.longitude.toFixed(2)]);
    },failure,{maximumAge:600000,timeout:10000});
  }
  useEffect(()=>{
    if(place===null)locate(true);
    return ()=>{pending.current++};
  },[]);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(location.hostname.endsWith('.github.io')?'./localidades.json':'/localidades.json',{signal:controller.signal}).then(r=>r.json()).then(setRows).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  const term=clean(search);
  useEffect(()=>{
    setGlobal([]);setFailed(false);setLoading(false);
    if(province||term.length<2)return;
    setLoading(true);
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try {
        const res=await fetch('https://geocoding-api.open-meteo.com/v1/search?language=es&count=20&name='+encodeURIComponent(term),{signal:controller.signal});
        if(!res.ok)throw Error();
        const data=await res.json();
        if(!controller.signal.aborted)setGlobal(data.results||[]);
      }catch{if(!controller.signal.aborted)setFailed(true)}
      finally{if(!controller.signal.aborted)setLoading(false)}
    },400);
    return ()=>{clearTimeout(timer);controller.abort()};
  },[term,province]);
  const provinces=[...new Set(rows.map(row=>row[1]))].sort((a,b)=>a.localeCompare(b,'es'));
  const local=rows.filter(([name,region])=>(!province||province===region)&&clean(name).includes(term))
    .sort((a,b)=>Number(clean(b[0]).startsWith(term))-Number(clean(a[0]).startsWith(term)));
  const matches=local.slice(0,province?local.length:12).map(([name,region,district,lat,lon])=>[name,[district,region].filter(Boolean).join(', '),lat,lon]);
  for(const r of global){
    if(r.country_code==='AR'&&local.some(row=>clean(row[0])===clean(r.name)))continue;
    matches.push([r.name,[r.admin1,r.country].filter(Boolean).join(', '),r.latitude,r.longitude]);
  }
  return <>
    <button className="weather-location" onClick={()=>{pending.current++;setState('');dialog.current.showModal()}}>
      <MapPin size={14}/>{(place??defaultPlace).name}<ChevronDown size={14}/>
    </button>
    {state&&<small role="status">{state}</small>}
    <dialog className="places" ref={dialog} aria-label="Elegir ubicación">
      <div><h3>Clima por localidad</h3><button aria-label="Cerrar" onClick={()=>dialog.current.close()}><X size={20}/></button></div>
      <button className="detect" onClick={()=>locate()}><LocateFixed size={17}/> Usar mi ubicación</button>
      {state&&<p role="status">{state}</p>}
      <select aria-label="Provincia" value={province} onChange={e=>{setProvince(e.target.value);setSearch('')}}>
        <option value="">Todas las provincias y el mundo</option>
        {provinces.map(p=><option key={p}>{p}</option>)}
      </select>
      <input type="search" aria-label="Buscar localidad" placeholder={province?'Buscar en la provincia':'Buscar ciudad o localidad del mundo'} value={search} onChange={e=>setSearch(e.target.value)}/>
      <div className="place-list" key={province+term}>
        {matches.map(([name,region,lat,lon],i)=><button key={i} onClick={()=>choose(name,[lat,lon])}>{name}<small>{region}</small></button>)}
        {loading?'Buscando…':failed?'Búsqueda internacional no disponible.':!matches.length?'Sin resultados. Probá con otro nombre.':null}
      </div>
    </dialog>
  </>;
}
