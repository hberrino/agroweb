"""Selecciona candidatas y prepara archivos locales para /redactor. Sin red ni publicación."""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

from exportar_noticias import cargar, slug, url_web
from imagenes import leer, ruta_segura
from validar import research, articles


def encode(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode('utf-8')


def nuevo(root, nombre):
    for i in range(1, 1000):
        dest = root / (nombre if i == 1 else f'{nombre}-{i}')
        try:
            dest.mkdir()
            return dest
        except FileExistsError:
            continue
    raise ValueError('Demasiadas versiones de esta entrega.')


def elegir(root, ids):
    data = cargar(root / 'noticias.json')
    research(data)
    by_id = {n['id']: n for n in data['noticias']}
    if not ids or len(set(ids)) != len(ids) or any(i not in by_id for i in ids):
        raise ValueError('Elegí identificadores válidos, sin repetir, de la lista presentada.')
    selected = dict(data, noticias=[by_id[i] for i in ids])
    if len(ids) < 5:
        selected['estado'] = 'parcial'
        selected['limitaciones'] = data['limitaciones'] + ['Selección editorial limitada a ' + ', '.join(ids)]
    research(selected)
    dest = nuevo(root, 'seleccion-' + '-'.join(ids))
    (dest / 'noticias.json').write_bytes(encode(selected))
    (dest / 'eleccion.json').write_bytes(encode({'ids': ids, 'fecha': datetime.now().astimezone().isoformat()}))
    return dest


def preparar(article, photo, root, date):
    nid = article['noticia_id']
    if not photo or photo['estado'] != 'seleccionada' or photo['derechos'] != 'verificado' or photo['contexto'] == 'no_verificado':
        raise ValueError('Falta una imagen con derechos y contexto comprobados.')
    path, ext = ruta_segura(root, photo['archivo'])
    if path.stat().st_size > 10_000_000:
        raise ValueError('La foto supera los 10 MB del formulario.')
    source = article['fuentes'][0]
    if not url_web(source['url']):
        raise ValueError('Fuente principal inválida.')
    data = {k: article[k] for k in ('volanta', 'titular', 'bajada', 'lead', 'cuerpo', 'cierre')}
    data['autor'] = 'Redacción AgroLegales'
    data['fuente'] = {'nombre': source['medio'], 'url': source['url']}
    pie = photo['pie'].strip()
    if photo['contexto'] == 'ilustrativa' and not any(x in pie.lower() for x in ('ilustrativ', 'archivo', 'ilustración')):
        pie = 'Imagen ilustrativa. ' + pie
    data['imagen'] = {
        'alt': photo['alt'],
        'epigrafe': f"{pie} · {photo['autor']} · {photo['licencia']} · Adaptación web de tamaño y formato."
    }
    for k in ('pagina_url', 'licencia_url'):
        if photo.get(k):
            if not url_web(photo[k]):
                raise ValueError('Enlace de crédito inválido.')
            data['imagen'][k] = photo[k]
    payload = encode(data)
    if len(payload) > 1_000_000 or len(payload.decode().encode('utf-16-le')) // 2 > 199_000:
        raise ValueError('El texto excede el margen para importar en AgroLegales.')
    label = slug(article.get('nombre_archivo') or data['titular'])
    if len(label) > 55:
        label = label[:56].rsplit('-', 1)[0][:55].rstrip('-')
    stem = f"{date}-{nid}-{label}"
    return stem, payload, path, ext


def entregar(root):
    ids = cargar(root / 'eleccion.json')['ids']
    original = cargar(root / 'noticias.json')
    if not ids or ids != [n['id'] for n in original['noticias']]:
        raise ValueError('La selección no coincide con la investigación de esta carpeta.')
    doc = cargar(root / ('articulos_editados.json' if (root / 'articulos_editados.json').is_file() else 'articulos.json'))
    articles(doc, original)
    by_id = {a['noticia_id']: a for a in doc['articulos']}
    fotos = leer(root, set(by_id))
    dates = {n['id']: n['fecha_publicacion'] for n in original['noticias']}
    pending = {o['noticia_id']: o['motivo'] for o in doc['omitidas']}
    pairs = []
    for nid in ids:
        if nid not in by_id:
            continue
        try:
            pairs.append(preparar(by_id[nid], fotos.get(nid), root, dates[nid]))
        except ValueError as error:
            pending[nid] = str(error)
    if pairs:
        dest = nuevo(root, 'para-diario')
        for stem, payload, photo, ext in pairs:
            (dest / f'{stem}.{ext}').write_bytes(photo.read_bytes())
            (dest / f'{stem}.json').write_bytes(payload)
            print(dest / f'{stem}.json')
            print(dest / f'{stem}.{ext}')
    for nid, reason in pending.items():
        print(f'Pendiente {nid}: {reason}', file=sys.stderr)
    return 2 if pending else 0


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='modo', required=True)
    selection = sub.add_parser('elegir')
    selection.add_argument('carpeta', type=Path)
    selection.add_argument('ids', nargs='+')
    sub.add_parser('entregar').add_argument('carpeta', type=Path)
    args = parser.parse_args()
    try:
        if args.modo == 'elegir':
            print(elegir(args.carpeta.resolve(), [i.upper() for i in args.ids]))
        else:
            sys.exit(entregar(args.carpeta.resolve()))
    except (ValueError, KeyError, OSError, TypeError, AttributeError, IndexError) as exc:
        sys.exit(f'Error editorial: {exc}')
