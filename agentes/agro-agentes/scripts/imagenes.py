"""Contrato visual, validación de archivos y persistencia de imágenes manuales."""
import argparse
import base64
import binascii
import json
import os
import re
import tempfile
import uuid
from pathlib import Path
from urllib.parse import urlparse

MAX_BYTES = 10 * 1024 * 1024
NOMBRE = re.compile(r'imagenes/(N0[1-5])(?:-manual-[a-f0-9]{12})?\.(jpg|png|webp)')
MIME = {'jpg': 'image/jpeg', 'png': 'image/png', 'webp': 'image/webp'}


def formato(data):
    if data.startswith(b'\xff\xd8\xff') and data.endswith(b'\xff\xd9'):
        return 'jpg'
    if data.startswith(b'\x89PNG\r\n\x1a\n') and b'IEND' in data[-20:]:
        return 'png'
    if len(data) >= 16 and data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'webp'
    raise ValueError('Solo se admiten archivos JPG, PNG o WebP válidos.')


def ruta_segura(carpeta, archivo):
    match = NOMBRE.fullmatch(archivo) if isinstance(archivo, str) else None
    if not match:
        raise ValueError('Ruta de imagen inválida.')
    root = carpeta.resolve()
    path = (root / archivo).resolve()
    if path.parent != root / 'imagenes' or not path.is_file():
        raise ValueError('Imagen inexistente o fuera de la carpeta permitida.')
    return path, match.group(2)


def texto(value):
    return isinstance(value, str) and bool(value.strip())


def url(value):
    return texto(value) and urlparse(value).scheme in ('http', 'https') and bool(urlparse(value).netloc)


def validar_entrada(carpeta, item, ids):
    if not isinstance(item, dict) or item.get('noticia_id') not in ids:
        raise ValueError('Imagen sin artículo asociado.')
    limits = item.get('limitaciones')
    if not isinstance(limits, list) or not all(texto(t) for t in limits):
        raise ValueError('Limitaciones visuales inválidas.')
    if item.get('estado') == 'sin_imagen':
        if not limits:
            raise ValueError('Falta explicar por qué no hay imagen.')
        return
    if item.get('estado') != 'seleccionada' or item.get('tipo') not in ('web', 'manual', 'generada') or item.get('contexto') not in ('documental', 'ilustrativa', 'no_verificado') or item.get('derechos') not in ('verificado', 'pendiente'):
        raise ValueError('Estado, tipo, contexto o derechos inválidos.')
    for key in ('archivo', 'alt', 'pie', 'autor', 'licencia', 'evidencia_permiso'):
        if not texto(item.get(key)):
            raise ValueError(f'Falta metadato {key}.')
    if not item['archivo'].startswith('imagenes/' + item['noticia_id']):
        raise ValueError('Archivo asociado a otro artículo.')
    for key in ('pagina_url', 'imagen_url', 'licencia_url'):
        if key not in item or (item[key] is not None and not url(item[key])):
            raise ValueError(f'URL inválida: {key}.')
    if item['tipo'] == 'web' and (item['derechos'] != 'verificado' or item['contexto'] == 'no_verificado' or not all(url(item[k]) for k in ('pagina_url', 'imagen_url', 'licencia_url'))):
        raise ValueError('Imagen web sin evidencias de licencia o contexto.')
    if item['tipo'] == 'generada' and (item['contexto'] != 'ilustrativa' or 'ia' not in item['pie'].lower()):
        raise ValueError('La ilustración generada debe rotularse como IA.')
    path, ext = ruta_segura(carpeta, item['archivo'])
    if not 0 < path.stat().st_size <= MAX_BYTES or formato(path.read_bytes()) != ext:
        raise ValueError('Formato o tamaño de imagen inválido.')


def leer(carpeta, ids):
    """Combina manifiesto base y cambios manuales, sin cambiar los originales."""
    resultado = {}
    for nombre in ('imagenes.json', 'imagenes_editadas.json'):
        path = carpeta / nombre
        if not path.is_file():
            continue
        doc = json.loads(path.read_text(encoding='utf-8'))
        if doc.get('version') != 1 or not isinstance(doc.get('imagenes'), list):
            raise ValueError(f'Manifiesto inválido: {nombre}.')
        vistos = set()
        for item in doc['imagenes']:
            validar_entrada(carpeta, item, ids)
            nid = item['noticia_id']
            if nid in vistos:
                raise ValueError(f'Imagen repetida: {nid}.')
            vistos.add(nid)
            resultado[nid] = item
        if nombre == 'imagenes.json' and vistos != set(ids):
            raise ValueError('El manifiesto visual no contiene todos los artículos.')
    return resultado


def escribir_json(path, data):
    temp = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=path.parent, suffix='.tmp', delete=False) as f:
            temp = Path(f.name)
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write('\n')
        os.replace(temp, path)
    finally:
        if temp and temp.exists():
            temp.unlink()


def guardar_manual(carpeta, nid, cambios, ids):
    if nid not in ids or not isinstance(cambios, dict):
        raise ValueError('Artículo o datos inválidos.')
    base = leer(carpeta, ids)
    accion = cambios.get('accion')
    if accion == 'quitar':
        item = {'noticia_id': nid, 'estado': 'sin_imagen', 'limitaciones': ['Imagen retirada manualmente.']}
    elif accion in ('subir', 'actualizar'):
        pie, alt = cambios.get('pie'), cambios.get('alt')
        if not texto(pie) or not texto(alt):
            raise ValueError('Completá el pie de foto y el texto alternativo.')
        if accion == 'actualizar':
            item = dict(base.get(nid, {}))
            if item.get('estado') != 'seleccionada':
                raise ValueError('Todavía no hay imagen seleccionada.')
            item.update(pie=pie.strip(), alt=alt.strip())
        else:
            try:
                data = base64.b64decode(cambios.get('datos', ''), validate=True)
            except (ValueError, TypeError, binascii.Error) as exc:
                raise ValueError('Carga de imagen inválida.') from exc
            if not 0 < len(data) <= MAX_BYTES:
                raise ValueError('La imagen debe pesar hasta 10 MB.')
            ext = formato(data)
            root = carpeta.resolve()
            images = root / 'imagenes'
            images.mkdir(exist_ok=True)
            if images.resolve() != images:
                raise ValueError('Carpeta de imágenes fuera de la ruta permitida.')
            archivo = f'imagenes/{nid}-manual-{uuid.uuid4().hex[:12]}.{ext}'
            with (root / archivo).open('xb') as f:
                f.write(data)
            autor = cambios.get('autor')
            item = {'noticia_id': nid, 'estado': 'seleccionada', 'archivo': archivo, 'tipo': 'manual', 'contexto': 'no_verificado', 'alt': alt.strip(), 'pie': pie.strip(), 'autor': autor.strip() if texto(autor) else 'No indicado', 'licencia': 'Pendiente de verificación', 'evidencia_permiso': 'Imagen aportada manualmente por el usuario; permiso no comprobado.', 'derechos': 'pendiente', 'pagina_url': None, 'imagen_url': None, 'licencia_url': None, 'limitaciones': ['Verificar autoría, permiso de publicación y contexto antes de publicar.']}
    else:
        raise ValueError('Acción visual inválida.')
    validar_entrada(carpeta, item, ids)
    dest = carpeta / 'imagenes_editadas.json'
    previous = json.loads(dest.read_text(encoding='utf-8'))['imagenes'] if dest.is_file() else []
    previous = [i for i in previous if i['noticia_id'] != nid] + [item]
    escribir_json(dest, {'version': 1, 'imagenes': previous})
    return item


def ids_articulos(carpeta):
    doc = json.loads((carpeta / 'articulos.json').read_text(encoding='utf-8'))
    return {a['noticia_id'] for a in doc['articulos']}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('carpeta', type=Path)
    args = parser.parse_args()
    try:
        if not (args.carpeta / 'imagenes.json').is_file():
            raise ValueError('No existe imagenes.json; la etapa visual no fue ejecutada.')
        items = leer(args.carpeta, ids_articulos(args.carpeta))
        print(f'OK: {sum(i["estado"] == "seleccionada" for i in items.values())} imágenes disponibles de {len(items)} artículos. Validación estructural, no jurídica.')
    except (ValueError, OSError, KeyError, TypeError) as exc:
        parser.exit(1, f'ERROR: {exc}\n')
