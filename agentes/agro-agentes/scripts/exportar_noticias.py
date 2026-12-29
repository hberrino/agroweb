"""Exportaciones ZIP de borradores guardados, sin modificar ni publicar la edición."""
import io
import json
import re
import unicodedata
from urllib.parse import urlsplit
from zipfile import ZipFile, ZIP_DEFLATED

from imagenes import leer, ruta_segura, formato, MIME, MAX_BYTES
from validar import articles


def cargar(path):
    return json.loads(path.read_text(encoding='utf-8'))


def url_web(value):
    if not isinstance(value, str):
        return None
    try:
        p = urlsplit(value)
        return value if p.scheme in ('http', 'https') and p.hostname and not p.username and not p.password else None
    except ValueError:
        return None


def slug(value):
    ascii_text = unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode('ascii').lower()
    return re.sub(r'[^a-z0-9]+', '-', ascii_text).strip('-')[:80].rstrip('-') or 'noticia'


def metadatos_imagen(item):
    keys = ('tipo', 'contexto', 'alt', 'pie', 'autor', 'licencia', 'evidencia_permiso', 'derechos')
    metadata = {k: item.get(k) for k in keys}
    metadata.update({k: url_web(item.get(k)) for k in ('pagina_url', 'imagen_url', 'licencia_url')})
    return metadata


def imagen_exportable(carpeta, nid, efectiva, candidatas, retirada):
    """La elección manual siempre tiene precedencia; la URL no es prueba de descarga."""
    item = efectiva.get(nid, {})
    limites = item.get('limitaciones', [])
    if item.get('estado') == 'seleccionada':
        path, ext = ruta_segura(carpeta, item['archivo'])
        data = path.read_bytes()
        if not 0 < len(data) <= MAX_BYTES or formato(data) != ext:
            raise ValueError('Imagen local inválida.')
        return {**metadatos_imagen(item), 'estado': 'local', 'archivo': f'portada.{ext}',
                'mime': MIME[ext], 'limitaciones': limites}, data
    if retirada:
        return {'estado': 'sin_imagen', 'archivo': None, 'imagen_url': None,
                'limitaciones': ['Imagen retirada manualmente por el editor.']}, None

    opciones = [metadatos_imagen(c) for c in candidatas if isinstance(c, dict) and c.get('noticia_id') == nid]
    # Solo proponer como portada remota una URL directa con permiso documentado.
    remota = next((c for c in opciones if c['imagen_url'] and c['derechos'] == 'verificado'), None)
    referencia = remota or next((c for c in opciones if c['pagina_url'] or c['imagen_url']), None)
    if referencia:
        estado = 'remota_pendiente' if remota else 'referencia_pendiente'
        return {**referencia, 'estado': estado, 'archivo': None, 'candidatas': opciones,
                'limitaciones': limites + ['No hay archivo de imagen local. Revisar la URL, licencia y contexto antes de publicar.']}, None
    return {'estado': 'sin_imagen', 'archivo': None, 'imagen_url': None,
            'limitaciones': limites or ['No hay imagen seleccionada.']}, None


def json_zip(zip_file, ruta, value):
    zip_file.writestr(ruta, json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def exportar(carpeta, noticia_id=None):
    carpeta = carpeta.resolve()
    original = cargar(carpeta / 'articulos.json')
    corregido = carpeta / 'articulos_editados.json'
    doc = cargar(corregido) if corregido.is_file() else original
    investigacion = cargar(carpeta / 'noticias.json')
    articles(doc, investigacion)
    articulos = doc['articulos']
    if noticia_id is not None:
        articulos = [a for a in articulos if a['noticia_id'] == noticia_id]
        if not articulos:
            raise ValueError('Noticia inexistente.')
    ids = {a['noticia_id'] for a in doc['articulos']}
    visual = leer(carpeta, ids)
    candidatos_path = carpeta / 'candidatas_imagenes.json'
    candidatas = cargar(candidatos_path).get('candidatas', []) if candidatos_path.is_file() else []
    manual_path = carpeta / 'imagenes_editadas.json'
    retiradas = {i['noticia_id'] for i in cargar(manual_path)['imagenes'] if i['estado'] == 'sin_imagen'} if manual_path.is_file() else set()
    noticias = {n['id']: n for n in investigacion['noticias']}
    originales = {a['noticia_id']: a for a in original['articulos']}
    buffer = io.BytesIO()
    indice = []
    with ZipFile(buffer, 'w', compression=ZIP_DEFLATED) as z:
        for articulo in articulos:
            nid = articulo['noticia_id']
            n = noticias[nid]
            portada, data = imagen_exportable(carpeta, nid, visual, candidatas, nid in retiradas)
            paquete = {'version': 1, 'tipo': 'noticia', 'id_externo': f'{carpeta.name}-{nid}',
                       'edicion_id': carpeta.name, 'noticia_id': nid, 'estado': 'borrador',
                       'fecha_redaccion': doc['fecha_redaccion'], 'fecha_publicacion_fuente': n['fecha_publicacion'],
                       'fecha_hecho': n['fecha_hecho'], 'categoria': n['tema'], 'alcance': n['alcance'],
                       'editada': articulo != originales.get(nid),
                       **{k: articulo[k] for k in ('volanta', 'titular', 'bajada', 'lead', 'cuerpo', 'cierre', 'fuentes', 'pendientes_revision')},
                       'imagen': portada}
            prefijo = f'{nid}/' if noticia_id is None else ''
            json_zip(z, prefijo + 'noticia.json', paquete)
            if data is not None:
                z.writestr(prefijo + portada['archivo'], data)
            indice.append({'id_externo': paquete['id_externo'], 'noticia_id': nid,
                           'titular': articulo['titular'], 'archivo': prefijo + 'noticia.json'})
        if noticia_id is None:
            json_zip(z, 'edicion.json', {'version': 1, 'tipo': 'edicion', 'edicion_id': carpeta.name,
                                         'fecha_redaccion': doc['fecha_redaccion'], 'cantidad': len(indice), 'noticias': indice})
    nombre = f'edicion-{carpeta.name}.zip' if noticia_id is None else f'noticia-{carpeta.name}-{noticia_id}-{slug(articulos[0]["titular"])}.zip'
    return nombre, buffer.getvalue()
