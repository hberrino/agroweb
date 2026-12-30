import {WeatherPicker,defaultPlace} from './WeatherPicker.jsx';
import { useEffect, useState } from 'react';
import './board.css';

const locations = {
  necochea: [-38.55,-58.74], tandil: [-37.32,-59.13], pergamino: [-33.89,-60.57],
  'venado-tuerto': [-33.75,-61.97], balcarce: [-37.85,-58.25]
};

async function json(url, signal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]), cache:'no-cache' });
  if (!response.ok) throw Error(response.status);
  return response.json();
}

function useHourly(load, key) {
  const [state, setState] = useState({});
  useEffect(() => {
    if(key===null)return;
    const controller = new AbortController();
    let timer;
    async function update() {
      let delay = 3600000 - Date.now() % 3600000 + 1000;
      try {
        const value = await load(key, controller.signal);
        if (!controller.signal.aborted) setState({key,value});
      } catch {
        if (!controller.signal.aborted) setState({key,value:null});
        delay = Math.min(delay, 300000);
      }
      if (!controller.signal.aborted) timer = setTimeout(update, delay);
    }
    update();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [load,key]);
  return state.key === key ? state.value : undefined;
}

function condition(code) {
  if (code === 0) return 'Despejado';
  if (code < 3) return 'Parcialmente nublado';
  if (code === 3) return 'Nublado';
  if (code < 50) return 'Niebla';
  if (code < 60) return 'Llovizna';
  if (code >= 95) return 'Tormentas';
  if ((code >= 70 && code < 80) || code >= 85) return 'Nieve';
  return 'Lluvia';
}

async function forecast(city, signal) {
  const [latitude,longitude] = Array.isArray(city)?city:locations[city];
  const params = new URLSearchParams({
    latitude,longitude,timezone:'auto',forecast_days:2,
    hourly:'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
    daily:'temperature_2m_max,temperature_2m_min'
  });
  const {hourly:h,daily,utc_offset_seconds} = await json('https://api.open-meteo.com/v1/forecast?' + params, signal);
  const hour = new Date(Date.now()+utc_offset_seconds*1000).toISOString().slice(0,13);
  const i = h.time.indexOf(hour + ':00');
  const day = daily.time.indexOf(hour.slice(0,10));
  const values = [h.temperature_2m[i],h.wind_speed_10m[i],h.relative_humidity_2m[i],
    daily.temperature_2m_max[day],daily.temperature_2m_min[day],h.weather_code[i]];
  if (!values.every(Number.isFinite)) throw Error('Pronóstico incompleto');
  const [temp,wind,humidity,max,min,code] = values.map(Math.round);
  return {temp,wind,humidity,max,min,description:condition(code), time:hour.slice(-2)+':00',
    symbol:code === 0 ? (h.is_day[i] ? '☀' : '☾') : code <= 48 ? '☁' : code >= 95 ? 'ϟ' : '☂'};
}

export function useWeather(city) {
  return useHourly(forecast,city);
}

async function markets(_,signal) {
  if (!location.hostname.endsWith('.github.io')) {
    try {
      return await json('/api/mercados',signal);
    } catch {
      if (signal.aborted) throw signal.reason;
    }
  }
  return {...await json(location.hostname.endsWith('.github.io')?'./mercados.json':'/mercados.json',signal), snapshot:true};
}

function Quotes({title, rows}) {
  return <div className="board-cell">
    <h3>{title}</h3>
    {rows?.map(({n,v,u,var:delta,porcentaje}) =>
      <div className="quote" key={n}>
        <span>{n}</span><b>{v} <small>{u}</small></b>
        <span className={delta > 0 ? 'rise' : delta < 0 ? 'fall' : ''}>
          {delta == null ? '—' : (delta > 0 ? '▲ ' : delta < 0 ? '▼ ' : '= ') +
            Math.abs(delta).toLocaleString('es-AR',{maximumFractionDigits:2}) + (porcentaje ? '%' : '')}
        </span>
      </div>)}
  </div>;
}

export function useMarkets(enabled) {
  return useHourly(markets,enabled?'markets':null);
}

export default function Board({place,setPlace,data}) {
  const w=useWeather((place??defaultPlace).coords);

  const [grain,cattle,dollar,stocks] = data?.groups ?? [];
  return <section className="producer" aria-labelledby="board-title">
    <div className="board-head">
      <div><h2 id="board-title">Tablero del Productor</h2>Mercados, clima y bolsas</div>
      <span>{data ? (data.snapshot ? 'Cotizaciones guardadas · ' : 'Cotizaciones · ') + data.date :
        data === null ? 'Cotizaciones no disponibles' : 'Consultando mercados…'}</span>
    </div>
    <div className="board-grid">
      <Quotes title="Granos" rows={grain}/>
      <Quotes title="Ganadería" rows={cattle}/>
      <Quotes title="Dólar y tasas" rows={dollar}/>
      <div className="board-cell">
        <h3>Clima productivo</h3>
        <WeatherPicker place={place} setPlace={setPlace}/>
        {w ? <>
          <div className="temperature"><span aria-hidden="true">{w.symbol}</span>
            <div><strong>{w.temp}°</strong> {w.time} h<p>{w.description}</p></div>
          </div>
          <div className="quote">Máx. / Mín.<b>{w.max}° / {w.min}°</b></div>
          <div className="quote">Humedad<b>{w.humidity}%</b></div>
          <div className="quote">Viento<b>{w.wind} km/h</b></div>
        </> : <p>{w === null ? 'Pronóstico no disponible' : 'Consultando clima…'}</p>}
      </div>
      <Quotes title="Bolsas" rows={stocks}/>
    </div>
    <div className="board-foot">Mercados diarios · <a href="https://agroempresario.com/">Agroempresario</a>
      {'　'}Pronóstico por hora · <a href="https://open-meteo.com/">Open-Meteo</a> · <a href="https://www.argentina.gob.ar/georef">Georef</a> · <a href="https://www.geonames.org/">GeoNames</a></div>
  </section>;
}
