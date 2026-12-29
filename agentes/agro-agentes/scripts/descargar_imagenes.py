"""Descarga las cabeceras verificadas en una edición, desde Python con internet."""
import argparse
import ipaddress
import json
import socket
from pathlib import Path
from urllib.parse import unquote, urlencode, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

from imagenes import MAX_BYTES, formato, ids_articulos, leer, validar_entrada, escribir_json
from generar_lectura import generar


def url_publica(url):
    p = urlsplit(url)
    if p.scheme != 'https' or not p.hostname or p.username or p.password or p.port not in (None, 443):
        raise ValueError('Se requiere una URL HTTPS pública, sin credenciales.')
    ips = socket.getaddrinfo(p.hostname, 443, type=socket.SOCK_STREAM)
    if not ips or any(not ipaddress.ip_address(a[4][0]).is_global for a in ips):
        raise ValueError('No se permiten destinos privados o locales.')
    return url


class RedireccionPublica(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        url_publica(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def obtener(url, max_bytes, acepta):
    url_publica(url)
    req = Request(url, headers={'User-Agent': 'AgroAgentes/1.0 (editor editorial local)', 'Accept': acepta})
    with build_opener(RedireccionPublica()).open(req, timeout=20) as resp:
        data = resp.read(max_bytes + 1)
        if len(data) > max_bytes or not data:
            raise ValueError('Archivo vacío o mayor al límite permitido.')
        return data, resp.headers.get_content_type()


def resolver_commons(pagina):
    p = urlsplit(pagina)
    if p.hostname != 'commons.wikimedia.org' or not p.path.startswith('/wiki/File:'):
        raise ValueError('Falta la URL directa de imagen; solo se resuelven páginas File: de Commons.')
    titulo = unquote(p.path.removeprefix('/wiki/'))
    api = 'https://commons.wikimedia.org/w/api.php?' + urlencode({
        'action': 'query', 'titles': titulo, 'prop': 'imageinfo', 'iiprop': 'url',
        'format': 'json', 'formatversion': '2', 'iiurlwidth': '1600',
    })
    raw, _ = obtener(api, 1_000_000, 'application/json')
    paginas = json.loads(raw)['query']['pages']
    if len(paginas) != 1 or not paginas[0].get('imageinfo'):
        raise ValueError('Commons no devolvió un archivo de imagen.')
    info = paginas[0]['imageinfo'][0]
    return info.get('thumburl') or info['url']


def guardar(carpeta, candidata):
    nid = candidata['noticia_id']
    campos = ('autor', 'licencia', 'evidencia_permiso', 'pagina_url', 'licencia_url', 'alt', 'pie')
    if candidata.get('derechos') != 'verificado' or candidata.get('contexto') not in ('documental', 'ilustrativa'):
        raise ValueError('Candidata sin permiso o contexto verificado; revisión manual necesaria.')
    if any(not isinstance(candidata.get(k), str) or not candidata[k].strip() for k in campos):
        raise ValueError('Faltan metadatos de fuente, pie o permiso.')
    directa = candidata.get('imagen_url') or resolver_commons(candidata['pagina_url'])
    data, mime = obtener(directa, MAX_BYTES, 'image/jpeg,image/png,image/webp')
    ext = formato(data)
    if mime not in ('image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'):
        raise ValueError(f'La respuesta no es una imagen admitida ({mime}).')
    imagenes = carpeta / 'imagenes'
    imagenes.mkdir(exist_ok=True)
    if imagenes.resolve() != imagenes:
        raise ValueError('Carpeta de imágenes fuera de la ruta permitida.')
    archivo = f'imagenes/{nid}.{ext}'
    destino = carpeta / archivo
    if destino.exists():
        if destino.read_bytes() != data:
            raise ValueError('Ya existe otro archivo con ese nombre; no se sobrescribió.')
    else:
        with destino.open('xb') as f:
            f.write(data)
    entrada = {k: candidata[k] for k in campos}
    entrada.update(noticia_id=nid, estado='seleccionada', archivo=archivo, tipo='web',
                   contexto=candidata['contexto'], derechos='verificado', imagen_url=directa,
                   limitaciones=['Revisar encuadre, ausencia de marcas de agua y atribución antes de publicar.'])
    validar_entrada(carpeta, entrada, {nid})
    return entrada


def descargar(carpeta):
    carpeta = carpeta.resolve()
    ids = ids_articulos(carpeta)
    candidatas = json.loads((carpeta / 'candidatas_imagenes.json').read_text(encoding='utf-8'))
    if candidatas.get('version') != 1 or not isinstance(candidatas.get('candidatas'), list):
        raise ValueError('Manifiesto de candidatas inválido.')
    manifiesto = carpeta / 'imagenes.json'
    leer(carpeta, ids)  # comprueba ediciones previas y rutas antes de modificar nada
    previas = json.loads(manifiesto.read_text(encoding='utf-8'))['imagenes'] if manifiesto.exists() else []
    base = {i['noticia_id']: i for i in previas}
    manual = carpeta / 'imagenes_editadas.json'
    protegidas = {i['noticia_id'] for i in json.loads(manual.read_text(encoding='utf-8'))['imagenes']} if manual.exists() else set()
    for nid in sorted(ids):
        if nid in protegidas or base.get(nid, {}).get('estado') == 'seleccionada':
            print(f'{nid}: imagen existente conservada.')
            continue
        errores = []
        opciones = [c for c in candidatas['candidatas'] if c.get('noticia_id') == nid]
        for candidata in opciones[:3]:
            try:
                base[nid] = guardar(carpeta, candidata)
                print(f'{nid}: descargada {base[nid]["archivo"]}')
                break
            except (OSError, ValueError, KeyError, TypeError) as exc:
                errores.append(f'{candidata.get("pagina_url", "Fuente no indicada")}: {exc}')
        else:
            anterior = base.get(nid, {}).get('limitaciones', [])
            base[nid] = {'noticia_id': nid, 'estado': 'sin_imagen', 'limitaciones':
                         list(dict.fromkeys(anterior + (errores or ['No hay candidata verificada.'])))}
            print(f'{nid}: pendiente ({len(errores)} intentos fallidos).')
    for nid in ids:
        base.setdefault(nid, {'noticia_id': nid, 'estado': 'sin_imagen', 'limitaciones': ['Sección protegida por edición manual.']})
    for entrada in base.values():
        validar_entrada(carpeta, entrada, ids)
    escribir_json(manifiesto, {'version': 1, 'imagenes': [base[n] for n in sorted(ids)]})
    resultado = leer(carpeta, ids)
    print(f'{sum(i["estado"] == "seleccionada" for i in resultado.values())}/{len(ids)} cabeceras disponibles.')
    print(f'Edición actualizada: {generar(carpeta)}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('carpeta', nargs='?', type=Path)
    args = parser.parse_args()
    carpeta = args.carpeta
    if carpeta is None:
        opciones = sorted((p for p in (Path(__file__).resolve().parents[1] / 'outputs').iterdir()
                           if p.is_dir() and (p / 'candidatas_imagenes.json').is_file()), reverse=True)
        if not opciones:
            parser.error('No hay ediciones con candidatas_imagenes.json.')
        carpeta = opciones[0]
    try:
        descargar(carpeta)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        parser.exit(1, f'ERROR: {exc}\n')
