"""Genera una edición HTML autónoma a partir de una corrida editorial."""
import argparse
import json
import re
from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import urlparse
from imagenes import leer as leer_imagenes


CSS = """
:root{color-scheme:light;--bg:#f7f6f1;--panel:#fffefa;--ink:#242c27;--muted:#667169;--line:#dedfd5;--accent:#29543d;--soft:#e8efe5;--read:19px}
html[data-theme=dark]{color-scheme:dark;--bg:#171d19;--panel:#212923;--ink:#eef0e8;--muted:#a8b5a9;--line:#3a483d;--accent:#a5d3a9;--soft:#2b3c30}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:95px}body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,-apple-system,'Segoe UI',sans-serif}a{color:var(--accent);text-underline-offset:3px}button{font:inherit;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:9px 13px;cursor:pointer}button:hover{border-color:var(--accent)}:focus-visible{outline:2px solid var(--accent);outline-offset:4px}.masthead{border-top:5px solid var(--accent);border-bottom:1px solid var(--line);padding:19px max(24px,calc((100% - 1180px)/2));background:var(--panel);display:flex;align-items:center;justify-content:space-between;gap:18px;position:sticky;top:0;z-index:2}.brand{font-family:Georgia,serif;font-weight:bold;font-size:28px;white-space:nowrap;letter-spacing:-1.4px}.brand span{color:var(--accent)}.toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.edition{max-width:1180px;margin:0 auto;padding:40px 24px 16px;border-bottom:1px solid var(--line)}.edition h1{font:700 clamp(32px,5vw,48px)/1.1 Georgia,serif;margin:0 0 12px;letter-spacing:-1.6px}.meta{color:var(--muted);font-size:13px;line-height:1.5}.layout{max-width:1180px;margin:0 auto;display:grid;grid-template-columns:285px minmax(0,1fr);gap:48px;padding:28px 24px 70px}.index{position:sticky;top:106px;align-self:start;max-height:calc(100vh - 130px);overflow:auto}.index h2{font-size:13px;color:var(--accent);margin:0 0 12px;text-transform:uppercase;letter-spacing:1.6px}.index ol{list-style:none;margin:0;padding:0}.index li{border-top:1px solid var(--line)}.index a{display:block;text-decoration:none;color:var(--ink);padding:15px 9px 15px 2px;line-height:1.4;font-size:15px;font-weight:550}.index a:hover,.index a.current{color:var(--accent);background:var(--soft)}.index small{display:block;color:var(--muted);font-size:11px;font-weight:500;margin-bottom:5px;text-transform:uppercase;letter-spacing:.75px}.article{max-width:790px;margin:0 0 48px;background:var(--panel);border:1px solid var(--line);padding:clamp(22px,4vw,48px);border-radius:7px}.eyebrow{color:var(--accent);text-transform:uppercase;letter-spacing:1.7px;font-size:12px;font-weight:700}.article h2{font:700 clamp(29px,4vw,45px)/1.12 Georgia,serif;letter-spacing:-1.1px;margin:13px 0 18px}.standfirst{font:400 21px/1.45 Georgia,serif;color:var(--muted);margin:0 0 20px}.byline{border-bottom:1px solid var(--line);padding-bottom:19px;margin:0 0 25px}.prose{font-family:Georgia,'Times New Roman',serif;font-size:var(--read);line-height:1.8}.prose p{margin:0 0 1.2em}.prose .lead{font-weight:600}.sources{border-top:1px solid var(--line);margin:34px 0 0;padding-top:20px}.sources h3{font-size:14px;margin:0 0 10px}.sources ul,.review ul{padding-left:19px;margin:8px 0}.sources li{margin:0 0 12px;font-size:14px;line-height:1.45}.sources small{display:block;color:var(--muted)}.review{background:var(--soft);border-radius:5px;margin-top:24px;padding:14px 17px;font-size:14px;line-height:1.5}.review summary{cursor:pointer;font-weight:700;color:var(--accent)}.review li{margin:9px 0}.back{display:inline-block;margin-top:21px;font-size:13px}.footer{text-align:center;border-top:1px solid var(--line);padding:24px;color:var(--muted);font-size:13px}.empty{padding:24px;background:var(--panel)}
@media(max-width:800px){.masthead{position:static;flex-wrap:wrap;padding:15px 20px}.layout{grid-template-columns:1fr;gap:20px;padding:22px 16px}.index{position:static;max-height:none}.index ol{display:grid;grid-template-columns:1fr 1fr;gap:0 18px}.article{margin-bottom:24px}html{scroll-padding-top:12px}.edition{padding:24px 20px}.toolbar button{padding:8px 10px}.index a{font-size:14px}}
@media(max-width:490px){.index ol{grid-template-columns:1fr}.article h2{font-size:29px}.standfirst{font-size:19px}.brand{font-size:25px}}
.editor-actions{display:flex;gap:8px;margin:0 0 18px;align-items:center;flex-wrap:wrap}.editor-actions .save{background:var(--accent);color:var(--panel);font-weight:650}.editor-actions .status{color:var(--muted);font-size:13px}.editor-form label{display:block;color:var(--accent);font-size:13px;font-weight:650;margin:14px 0 6px}.editor-form textarea{display:block;width:100%;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:5px;padding:12px;font:inherit;line-height:1.5;resize:vertical}.editor-form textarea[data-key=cuerpo]{min-height:320px}.editor-form p{font-size:13px;color:var(--muted);margin:6px 0 18px}.editor-form[hidden],.article-reading[hidden],button[hidden]{display:none!important}.editor-notice{margin-top:10px;color:var(--muted);font-size:13px}.article.editing{border-color:var(--accent)}
@media print{html,html[data-theme=dark],html[data-theme=light]{--bg:#fff;--panel:#fff;--ink:#000;--muted:#222;--line:#777;--accent:#163b26;--soft:#fff;color-scheme:light!important}html,body,.masthead,.article{background:#fff!important;color:#000!important}.article h2,.prose,.prose p,.prose .lead,.standfirst,.brand{color:#000!important}.meta,.sources small,.review,.review li{color:#222!important}.eyebrow,.brand span,.review summary,a{color:#163b26!important}.masthead{position:static;padding:12px 0}.toolbar,.index,.back,.footer{display:none}.edition{padding:14px 0}.layout{display:block;padding:0}.article{border:0;border-radius:0;padding:0;margin:0;max-width:none;break-before:page}.article:first-child{break-before:auto}.article h2{font-size:30px}.prose{font-size:12pt;line-height:1.55}.standfirst{font-size:15pt}.sources,.review{break-inside:avoid}.review{background:#fff!important;border:1px solid #aaa}details>*{display:block!important}}
@media print{.editor-actions,.editor-form,.editor-notice{display:none!important}.article-reading[hidden]{display:block!important}}
.hero{margin:0 0 26px}.hero img{display:block;width:100%;max-height:440px;object-fit:contain;background:var(--soft);border-radius:5px}.hero figcaption{font-size:13px;color:var(--muted);line-height:1.5;margin-top:8px}.hero .attribution{display:block;font-size:12px}.image-missing{border:1px dashed var(--line);padding:14px 16px;color:var(--muted);font-size:13px;border-radius:5px;margin:0 0 18px}.image-tools{margin:0 0 20px;border:1px solid var(--line);padding:12px 15px;border-radius:6px;font-size:14px}.image-tools summary{color:var(--accent);cursor:pointer;font-weight:650}.image-tools label{display:block;font-size:13px;margin:12px 0 5px;color:var(--accent);font-weight:650}.image-tools input,.image-tools textarea{width:100%;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:4px;padding:9px;font:inherit}.image-tools input[type=file]{padding:8px}.image-tools .image-buttons{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.image-tools .image-status{display:block;margin-top:8px;color:var(--muted);font-size:13px}.image-tools .rights-note{font-size:12px;color:var(--muted)}
@media print{.image-tools,.image-missing{display:none!important}.hero{break-inside:avoid}.hero img{max-height:240px;background:#fff}.hero figcaption,.hero .attribution{color:#222!important}}
.edition-picker{display:flex;align-items:center;gap:9px;min-width:0;flex:1;justify-content:center}.edition-picker label{font-size:13px;font-weight:650;color:var(--muted);white-space:nowrap}.edition-picker select{font:inherit;font-size:14px;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:10px 12px;min-width:0;max-width:100%;cursor:pointer}.edition-picker select:hover{border-color:var(--accent)}@media(max-width:800px){.edition-picker{order:3;flex-basis:100%;justify-content:flex-start}.edition-picker select{flex:1}}@media print{.edition-picker{display:none!important}}
.export-button{display:inline-flex;align-items:center;gap:7px;font-weight:650;color:var(--accent)}.export-button::before{content:'↓';font-size:17px;line-height:1}.export-button:disabled{opacity:.6;cursor:wait}.edition-export{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:16px}.export-status{font-size:13px;color:var(--muted)}@media print{.edition-export,.export-button,.export-status{display:none!important}}
"""


JS = """
const root=document.documentElement;
let size=19;
function changeSize(delta){size=Math.max(15,Math.min(27,size+delta));root.style.setProperty('--read',size+'px');}
function toggleTheme(){const dark=root.dataset.theme==='dark';root.dataset.theme=dark?'light':'dark';document.getElementById('theme').textContent=dark?'Modo oscuro':'Modo claro';document.getElementById('theme').setAttribute('aria-pressed',String(!dark));}
document.getElementById('minus').addEventListener('click',()=>changeSize(-2));
document.getElementById('plus').addEventListener('click',()=>changeSize(2));
document.getElementById('theme').addEventListener('click',toggleTheme);
document.getElementById('print').addEventListener('click',()=>window.print());
let prior=[];window.addEventListener('beforeprint',()=>{prior=[...document.querySelectorAll('details')].map(d=>d.open);document.querySelectorAll('details').forEach(d=>d.open=true);});window.addEventListener('afterprint',()=>document.querySelectorAll('details').forEach((d,i)=>d.open=prior[i]));
if('IntersectionObserver' in window){const links=[...document.querySelectorAll('.index a')];const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){links.forEach(link=>link.classList.toggle('current',link.hash==='#'+entry.target.id));}}},{rootMargin:'-12% 0px -60% 0px'});document.querySelectorAll('.article').forEach(article=>observer.observe(article));}
const server=location.protocol==='http:' && location.hostname==='127.0.0.1';
const editing=new Set();
function imagenSinGuardar(article){const panel=article.querySelector('.image-tools');return panel&&([...panel.querySelectorAll('input[type=file]')].some(f=>f.files.length)||[...panel.querySelectorAll('textarea,input:not([type=file])')].some(f=>f.value!==f.defaultValue));}
document.querySelectorAll('[data-export]').forEach(button=>{button.addEventListener('click',async()=>{const destino=button.dataset.export;const status=button.parentElement.querySelector('.export-status');const articulo=button.closest('.article');const pendientes=destino==='edicion'?[...document.querySelectorAll('.article')]:[articulo];if(!server){status.textContent='Abrí Abrir-editor.cmd para exportar.';return;}if(pendientes.some(a=>editing.has(a)||imagenSinGuardar(a))){status.textContent='Guardá o cancelá los cambios antes de exportar.';return;}button.disabled=true;status.textContent='Preparando ZIP…';try{const r=await fetch('api/exportar/'+destino,{headers:{'X-Agro-Editor':'local'}});if(!r.ok){const error=await r.json();throw Error(error.error||'No se pudo exportar');}const blob=await r.blob();const nombre=(r.headers.get('Content-Disposition')||'').match(/filename="([^"]+)"/);const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=nombre?nombre[1]:'noticias.zip';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);status.textContent='ZIP preparado para descargar.';}catch(err){status.textContent='Error: '+err.message;}finally{button.disabled=false;}});});
const selector=document.getElementById('edition-select');
if(selector){const actual=selector.value;let actualizaciones='';
function cambiarEdicion(){const elegida=selector.value;if(!elegida||elegida===actual)return;if(editing.size){selector.value=actual;alert('Guardá o cancelá los cambios antes de cambiar de edición.');return;}location.href='/ediciones/'+encodeURIComponent(elegida)+'/';}
selector.addEventListener('change',cambiarEdicion);
async function refrescarEdiciones(){try{const r=await fetch('/api/ediciones',{cache:'no-store'});if(!r.ok)return;const {ediciones}=await r.json();const firma=JSON.stringify(ediciones);if(firma===actualizaciones)return;if(!ediciones.some(e=>e.id===actual)){if(!editing.size)location.replace('/');return;}actualizaciones=firma;selector.replaceChildren(...ediciones.map(e=>{const opt=document.createElement('option');opt.value=e.id;opt.textContent='Edición '+e.numero+' · '+e.fecha;opt.selected=e.id===actual;return opt;}));}catch{}}
window.addEventListener('focus',refrescarEdiciones);setInterval(refrescarEdiciones,10000);}
function showForm(article,active){article.classList.toggle('editing',active);article.querySelector('.article-reading').hidden=active;article.querySelector('.editor-form').hidden=!active;article.querySelector('.edit').hidden=active;article.querySelector('.save').hidden=!active;article.querySelector('.cancel').hidden=!active;if(active)editing.add(article);else editing.delete(article);}
function readFields(article){const values={};article.querySelectorAll('.editor-form textarea').forEach(t=>{values[t.dataset.key]=t.dataset.key==='cuerpo'?t.value.trim().split(/\\n\\n+/).map(p=>p.trim()).filter(Boolean):t.value.trim();});return values;}
function updateReading(article,data){for(const key of ['volanta','titular','bajada','lead','cierre'])article.querySelector('[data-field="'+key+'"]').textContent=data[key];const body=article.querySelector('[data-field="cuerpo"]');body.replaceChildren(...data.cuerpo.map(t=>{const p=document.createElement('p');p.textContent=t;return p;}));const link=document.querySelector('.index a[href="#'+article.id+'"]');link.querySelector('small').textContent=data.volanta;link.querySelector('.index-title').textContent=data.titular;article.querySelectorAll('.editor-form textarea').forEach(t=>{t.value=t.dataset.key==='cuerpo'?data.cuerpo.join('\\n\\n'):data[t.dataset.key];t.defaultValue=t.value;});}
document.querySelectorAll('.article').forEach(article=>{const status=article.querySelector('.status');article.querySelector('.edit').addEventListener('click',()=>{if(!server){status.textContent='Para guardar en el proyecto, abrí Abrir-editor.cmd desde la carpeta principal.';return;}showForm(article,true);status.textContent='Editando borrador';article.querySelector('textarea').focus();});article.querySelector('.cancel').addEventListener('click',()=>{article.querySelector('.editor-form').reset();showForm(article,false);status.textContent='Cambios descartados';});article.querySelector('.save').addEventListener('click',async()=>{const data=readFields(article);if(Object.values(data).some(v=>!v.length)){status.textContent='Completá todos los campos antes de guardar.';return;}const button=article.querySelector('.save');button.disabled=true;status.textContent='Guardando…';try{const response=await fetch('api/articulo/'+article.id,{method:'POST',headers:{'Content-Type':'application/json','X-Agro-Editor':'local'},body:JSON.stringify(data)});const result=await response.json();if(!response.ok)throw Error(result.error||'No se pudo guardar');updateReading(article,result.articulo);showForm(article,false);status.textContent='Guardado en articulos_editados.json';}catch(err){status.textContent='Error: '+err.message;}finally{button.disabled=false;}});});
window.addEventListener('beforeunload',event=>{if(editing.size){event.preventDefault();event.returnValue='';}});
document.querySelectorAll('.image-tools').forEach(panel=>{const article=panel.closest('.article');const status=panel.querySelector('.image-status');const field=name=>panel.querySelector('[data-image="'+name+'"]');
function readImage(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(new Error('No se pudo leer la imagen'));reader.readAsDataURL(file);});}
async function saveImage(remove){if(!server){status.textContent='Abrí Abrir-editor.cmd para guardar imágenes en disco.';return;}if(editing.size){status.textContent='Guardá o cancelá el texto que estés editando antes de cambiar una imagen.';return;}const file=field('file').files[0];const data={accion:remove?'quitar':file?'subir':'actualizar',pie:field('pie').value.trim(),alt:field('alt').value.trim(),autor:field('autor').value.trim()};if(!remove&&(!data.pie||!data.alt)){status.textContent='Completá el pie y el texto alternativo.';return;}if(file&&!remove&&file.size>10*1024*1024){status.textContent='La imagen debe pesar hasta 10 MB.';return;}const buttons=[...panel.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);status.textContent='Guardando imagen…';try{if(file&&!remove)data.datos=await readImage(file);const r=await fetch('api/imagen/'+article.id,{method:'POST',headers:{'Content-Type':'application/json','X-Agro-Editor':'local'},body:JSON.stringify(data)});const result=await r.json();if(!r.ok)throw Error(result.error||'No se pudo guardar');status.textContent='Imagen guardada';location.hash=article.id;location.reload();}catch(err){status.textContent='Error: '+err.message;buttons.forEach(b=>b.disabled=false);}}
panel.querySelector('.image-save').addEventListener('click',()=>saveImage(false));panel.querySelector('.image-remove').addEventListener('click',()=>{if(confirm('¿Quitar la imagen de esta noticia? El archivo original se conservará.'))saveImage(true);});});
"""


def e(value):
    return escape(str(value), quote=True)


def enlaces_en_texto(value):
    """Conserva el diagnóstico y permite abrir las fuentes candidatas."""
    partes = re.split(r'(https?://[^\s<>]+)', str(value))
    resultado = []
    for i, parte in enumerate(partes):
        if i % 2:
            url = parte.rstrip('.,;')
            sufijo = parte[len(url):]
            if urlparse(url).scheme in ('http', 'https') and urlparse(url).netloc:
                resultado.append(f'<a href="{e(url)}" target="_blank" rel="noopener noreferrer">Abrir enlace</a>{e(sufijo)}')
                continue
        resultado.append(e(parte))
    return ''.join(resultado)


def fecha(value):
    if not value:
        return 'Fecha no indicada'
    return date.fromisoformat(value).strftime('%d/%m/%Y')


def fuente(src):
    url = src['url']
    title = e(src['titulo'])
    if urlparse(url).scheme in ('http', 'https') and urlparse(url).netloc:
        title = f'<a href="{e(url)}" target="_blank" rel="noopener noreferrer">{title}</a>'
    return f'<li>{title}<small>{e(src["medio"])} · {e(fecha(src.get("fecha")))} · {e(src["tipo"])}</small></li>'


def cabecera(nid, image):
    image = image or {}
    selected = image.get('estado') == 'seleccionada'
    if selected:
        credit = e(image['autor']) + ' · ' + e(image['licencia'])
        if image.get('pagina_url'):
            credit += f' · <a href="{e(image["pagina_url"])}" target="_blank" rel="noopener noreferrer">Origen</a>'
        if image.get('licencia_url'):
            credit += f' · <a href="{e(image["licencia_url"])}" target="_blank" rel="noopener noreferrer">Licencia</a>'
        if image['derechos'] == 'pendiente':
            credit += ' · Derechos pendientes de revisión'
        context = {'documental': 'Imagen documental', 'ilustrativa': 'Imagen ilustrativa', 'no_verificado': 'Contexto pendiente de verificar'}[image['contexto']]
        figure = f'<figure class="hero"><img src="{e(image["archivo"])}" alt="{e(image["alt"])}"><figcaption>{e(context)} · {e(image["pie"])}<span class="attribution">{credit}</span></figcaption></figure>'
    else:
        reasons = image.get('limitaciones', [])
        if reasons:
            items = ''.join(f'<li>{enlaces_en_texto(reason)}</li>' for reason in reasons)
            figure = f'<details class="image-missing"><summary>Imagen de cabecera pendiente · Ver opciones y motivo</summary><ul>{items}</ul></details>'
        else:
            figure = '<div class="image-missing">Imagen de cabecera pendiente.</div>'
    tools = f'''<details class="image-tools"><summary>{'Editar / reemplazar imagen' if selected else 'Agregar imagen de cabecera'}</summary>
    <label for="{nid}-file">Subir JPG, PNG o WebP (hasta 10 MB)</label><input id="{nid}-file" data-image="file" type="file" accept="image/jpeg,image/png,image/webp">
    <label for="{nid}-pie">Pie de foto</label><textarea id="{nid}-pie" data-image="pie" rows="2">{e(image.get('pie',''))}</textarea>
    <label for="{nid}-alt">Texto alternativo (descripción visual)</label><textarea id="{nid}-alt" data-image="alt" rows="2">{e(image.get('alt',''))}</textarea>
    <label for="{nid}-autor">Autor o crédito (para nuevas cargas)</label><input id="{nid}-autor" data-image="autor" value="{e(image.get('autor',''))}" placeholder="Autor de la fotografía">
    <p class="rights-note">La imagen manual queda con permisos pendientes de verificar. Editar el pie de una imagen existente conserva su fuente y licencia.</p>
    <div class="image-buttons"><button class="image-save">Guardar imagen / pie</button><button class="image-remove" {'hidden' if not selected else ''}>Quitar imagen</button></div><span role="status" aria-live="polite" class="image-status"></span></details>'''
    return figure, tools


def renderizar(carpeta, ediciones=None):
    edited = carpeta / 'articulos_editados.json'
    doc = json.loads((edited if edited.is_file() else carpeta / 'articulos.json').read_text(encoding='utf-8'))
    inv = json.loads((carpeta / 'noticias.json').read_text(encoding='utf-8'))
    noticias = {n['id']: n for n in inv['noticias']}
    articulos = doc['articulos']
    visuales = leer_imagenes(carpeta, {a['noticia_id'] for a in articulos})
    idx, blocks = [], []
    for a in articulos:
        nid = a['noticia_id']
        n = noticias[nid]
        paragraphs = ''.join(f'<p>{e(p)}</p>' for p in a['cuerpo'])
        sources = ''.join(fuente(s) for s in a['fuentes'])
        pending = ''.join(f'<li>{e(p)}</li>' for p in a['pendientes_revision'])
        figure, image_tools = cabecera(nid, visuales.get(nid))
        fields = []
        for key, label, rows in [('volanta', 'Volanta', 2), ('titular', 'Titular', 3), ('bajada', 'Bajada', 4), ('lead', 'Entrada', 5), ('cuerpo', 'Cuerpo (separá párrafos con una línea vacía)', 16), ('cierre', 'Cierre', 5)]:
            value = '\n\n'.join(a[key]) if key == 'cuerpo' else a[key]
            fields.append(f'<label for="{e(nid)}-{key}">{label}</label><textarea id="{e(nid)}-{key}" data-key="{key}" rows="{rows}">{e(value)}</textarea>')
        idx.append(f'<li><a href="#{e(nid)}"><small>{e(a["volanta"])}</small><span class="index-title">{e(a["titular"])}</span></a></li>')
        blocks.append(f'''<article class="article" id="{e(nid)}">
          <div class="editor-actions"><button class="edit">Editar noticia</button><button class="export-button" data-export="{e(nid)}" type="button">Exportar noticia</button><button class="save" hidden>Guardar</button><button class="cancel" hidden>Cancelar</button><span class="status" role="status" aria-live="polite"></span><span class="export-status" role="status" aria-live="polite"></span></div>
          {image_tools}
          <form class="editor-form" hidden>{''.join(fields)}<p>Los cambios se guardan como borrador editado. Las fuentes originales no se modifican.</p></form>
          <div class="article-reading"><div class="eyebrow" data-field="volanta">{e(a['volanta'])}</div>
          <h2 data-field="titular">{e(a['titular'])}</h2><p class="standfirst" data-field="bajada">{e(a['bajada'])}</p>
          <div class="meta byline">{e(fecha(n['fecha_publicacion']))} · Alcance {e(n['alcance'])} · {e(a['estado'].capitalize())}</div>
          {figure}<div class="prose"><p class="lead" data-field="lead">{e(a['lead'])}</p><div data-field="cuerpo">{paragraphs}</div><p data-field="cierre">{e(a['cierre'])}</p></div></div>
          <section class="sources"><h3>Fuentes consultadas</h3><ul>{sources}</ul></section>
          <details class="review"><summary>Pendientes de revisión ({len(a['pendientes_revision'])})</summary><ul>{pending}</ul></details>
          <a class="back" href="#inicio">↑ Volver al índice</a></article>''')
    omitted = ''.join(f'<li>{e(o["noticia_id"])}: {e(o["motivo"])}</li>' for o in doc.get('omitidas', []))
    omit_block = f'<section class="empty"><h2>Noticias omitidas</h2><ul>{omitted}</ul></section>' if omitted else ''
    selector = ''
    if ediciones is not None:
        opciones = ''.join(f'<option value="{e(x["id"])}" {"selected" if x["id"] == carpeta.name else ""}>Edición {x["numero"]} · {e(x["fecha"])}</option>' for x in ediciones)
        selector = f'<div class="edition-picker"><label for="edition-select">Edición</label><select id="edition-select">{opciones}</select></div>'
    html = f'''<!DOCTYPE html><html lang="es-AR" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Agro | Edición editorial {e(fecha(doc['fecha_redaccion']))}</title><style>{CSS}</style></head><body>
    <header class="masthead"><div class="brand">agro<span>.</span></div>{selector}<div class="toolbar"><button id="minus" aria-label="Reducir tamaño de letra">A-</button><button id="plus" aria-label="Aumentar tamaño de letra">A+</button><button id="theme" aria-pressed="false">Modo oscuro</button><button id="print">Imprimir / PDF</button></div></header>
    <section class="edition" id="inicio"><h1>Edición editorial</h1><div class="meta">{e(fecha(doc['fecha_redaccion']))} · {len(articulos)} artículos · Borradores privados para revisión</div><div class="edition-export"><button class="export-button" data-export="edicion" type="button">Exportar todas las noticias</button><span class="export-status" role="status" aria-live="polite"></span></div></section>
    <div class="layout"><nav class="index" aria-label="Índice de artículos"><h2>En esta edición</h2><ol>{''.join(idx)}</ol></nav><main>{''.join(blocks)}{omit_block}</main></div>
    <footer class="footer">Edición local · Sin publicación automática</footer><script>{JS}</script></body></html>'''
    return html


def generar(carpeta):
    destino = carpeta / 'lectura.html'
    destino.write_text(renderizar(carpeta), encoding='utf-8')
    return destino


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('carpeta', type=Path, nargs='?', help='Carpeta de ejecución; si se omite se usa la última con artículos.')
    args = parser.parse_args()
    carpeta = args.carpeta
    if carpeta is None:
        root = Path(__file__).resolve().parents[1] / 'outputs'
        candidatas = sorted((p for p in root.iterdir() if p.is_dir() and (p / 'articulos.json').is_file()), reverse=True)
        if not candidatas:
            parser.error('No se encontraron ejecuciones con artículos.')
        carpeta = candidatas[0]
    print(generar(carpeta).resolve())
