function text(value) {
  if(value==null)return '';
  if(typeof value!=='string')throw Error('Revisá el formato de los textos en la plantilla.');
  return value.trim();
}

export function parseNews(raw) {
  let data;
  try {data=JSON.parse(raw.trim())}
  catch {throw Error('JSON inválido. Adjuntá solo el objeto JSON, sin bloques de código ni comentarios.')}
  data=data?.articulos ?? data?.noticia ?? data;
  if(Array.isArray(data)){
    if(data.length!==1)throw Error('Adjuntá una sola noticia por archivo.');
    data=data[0];
  }
  if(!data || typeof data!=='object')throw Error('El archivo debe contener una noticia.');
  const title=text(data.titular??data.titulo??data.title);
  const paragraphs=data.cuerpo??data.texto??data.body??data.paragraphs;
  const body=Array.isArray(paragraphs)?paragraphs.map(text).filter(Boolean).join('\n'):text(paragraphs);
  if(!title||!body)throw Error('Faltan el titular o el cuerpo de la noticia.');
  const source=data.fuente??data.fuentes?.[0]??data.source;
  const url=text(source?.url||data.url_fuente||data.enlace_fuente||data.url);
  if(url && (!URL.canParse(url)||!/^https?:\/\//i.test(url)))throw Error('El enlace de la fuente debe ser una URL http o https válida.');
  const image=data.imagen??{};
  const references=[];
  for(const [label,href] of [['Foto original',image.pagina_url],['Licencia de la foto',image.licencia_url]]){
    if(!href)continue;
    if(typeof href!=='string'||!URL.canParse(href)||!/^https?:\/\//i.test(href))throw Error('Enlace de imagen inválido.');
    references.push({label,url:href});
  }
  return {
    title,body,url,references,
    kicker:text(data.volanta??data.kicker),summary:text(data.bajada??data.resumen??data.summary),
    lead:text(data.lead??data.entrada),closing:text(data.cierre??data.closing),
    author:text(data.autor??data.firma??data.author),
    source:text(typeof source==='string'?source:source?.nombre??source?.medio),
    alt:text(image.alt??data.alt),caption:text(image.epigrafe??image.pie??data.epigrafe??data.caption),
    extraSources:Array.isArray(data.fuentes)&&data.fuentes.length>1
  };
}
