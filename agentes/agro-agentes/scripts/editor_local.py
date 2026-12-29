"""Servidor editorial privado: guarda una copia editada sin tocar los originales."""
import argparse
import json
import os
import re
import tempfile
import webbrowser
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit
from datetime import datetime

from generar_lectura import generar, renderizar
from validar import articles
from imagenes import guardar_manual, ids_articulos, ruta_segura, formato, MIME, MAX_BYTES
from exportar_noticias import exportar


KEYS = ('volanta', 'titular', 'bajada', 'lead', 'cuerpo', 'cierre')


def guardar(carpeta, nid, cambios):
    if not isinstance(cambios, dict) or set(cambios) != set(KEYS):
        raise ValueError('Campos de edición inválidos.')
    for key in KEYS:
        value = cambios[key]
        if key == 'cuerpo':
            valid = isinstance(value, list) and bool(value) and all(isinstance(p, str) and p.strip() for p in value)
        else:
            valid = isinstance(value, str) and bool(value.strip())
        if not valid:
            raise ValueError(f'Campo vacío o inválido: {key}.')

    original = carpeta / 'articulos.json'
    destino = carpeta / 'articulos_editados.json'
    doc = json.loads((destino if destino.is_file() else original).read_text(encoding='utf-8'))
    inv = json.loads((carpeta / 'noticias.json').read_text(encoding='utf-8'))
    article = next((a for a in doc['articulos'] if a['noticia_id'] == nid), None)
    if article is None:
        raise ValueError('Noticia no encontrada.')
    article.update(cambios)
    articles(doc, inv)
    # Escribir en el mismo directorio y reemplazar de forma atómica.
    temp = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=carpeta, suffix='.tmp', delete=False) as f:
            temp = Path(f.name)
            json.dump(doc, f, ensure_ascii=False, indent=2)
            f.write('\n')
        os.replace(temp, destino)
    finally:
        if temp is not None and temp.exists():
            temp.unlink()
    generar(carpeta)
    return article


PATRON_EDICION = re.compile(r'\d{4}-\d{2}-\d{2}_\d{6}')


def listar_ediciones(outputs):
    """Numeración cronológica calculada desde las carpetas disponibles, sin renombrarlas."""
    root = outputs.resolve()
    carpetas = []
    for p in root.iterdir():
        if not PATRON_EDICION.fullmatch(p.name) or not p.is_dir() or p.resolve().parent != root:
            continue
        if not (p / 'articulos.json').is_file() or not (p / 'noticias.json').is_file():
            continue
        try:
            fecha = datetime.strptime(p.name, '%Y-%m-%d_%H%M%S')
        except ValueError:
            continue
        carpetas.append((p.name, fecha))
    return [{'id': nombre, 'numero': i, 'fecha': fecha.strftime('%d/%m/%Y · %H:%M:%S')}
            for i, (nombre, fecha) in enumerate(sorted(carpetas), 1)]


def construir_servidor(carpeta=None, puerto=8765, outputs=None):
    outputs = (outputs or (carpeta.parent if carpeta else Path(__file__).resolve().parents[1] / 'outputs')).resolve()
    preferida = carpeta.name if carpeta else None

    class Handler(BaseHTTPRequestHandler):
        def respuesta(self, status, data, content_type='application/json; charset=utf-8', headers=None):
            self.send_response(status)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            for name, value in (headers or {}).items():
                self.send_header(name, value)
            self.end_headers()
            self.wfile.write(data)

        def json(self, status, value):
            self.respuesta(status, json.dumps(value, ensure_ascii=False).encode('utf-8'))

        def host_valido(self):
            return self.headers.get('Host') == f'127.0.0.1:{self.server.server_port}'

        def redirigir(self, ruta):
            self.send_response(302)
            self.send_header('Location', ruta)
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', '0')
            self.end_headers()

        def ruta_edicion(self, path):
            match = re.fullmatch(r'/ediciones/(\d{4}-\d{2}-\d{2}_\d{6})(/.*)?', path)
            if not match:
                return None, None, None
            nombre = match.group(1)
            ediciones = listar_ediciones(outputs)
            if not any(e['id'] == nombre for e in ediciones):
                return None, match.group(2), ediciones
            return outputs / nombre, match.group(2) or '/', ediciones

        def do_GET(self):
            if not self.host_valido():
                return self.json(403, {'error': 'Host no autorizado.'})
            path = urlsplit(self.path).path
            if path == '/api/ediciones':
                return self.json(200, {'ediciones': listar_ediciones(outputs)})
            if path in ('/', '/lectura.html'):
                ediciones = listar_ediciones(outputs)
                if not ediciones:
                    return self.respuesta(200, '<!doctype html><meta charset="utf-8"><h1>No hay ediciones disponibles</h1><p>Ejecutá los agentes y actualizá esta página.</p>'.encode(), 'text/html; charset=utf-8')
                elegida = preferida if any(e['id'] == preferida for e in ediciones) else ediciones[-1]['id']
                return self.redirigir(f'/ediciones/{elegida}/')
            carpeta, recurso, ediciones = self.ruta_edicion(path)
            if carpeta is None:
                if ediciones is not None and recurso in (None, '/', '/lectura.html'):
                    return self.redirigir('/')
                return self.json(404, {'error': 'Edición o página no encontrada.'})
            if path.endswith(carpeta.name):
                return self.redirigir(path + '/')
            descarga = re.fullmatch(r'/api/exportar/(edicion|N0[1-5])', recurso)
            if descarga:
                if self.headers.get('X-Agro-Editor') != 'local':
                    return self.json(403, {'error': 'Solicitud de exportación no autorizada.'})
                try:
                    objetivo = descarga.group(1)
                    nombre, data = exportar(carpeta, None if objetivo == 'edicion' else objetivo)
                    return self.respuesta(200, data, 'application/zip', {'Content-Disposition': f'attachment; filename="{nombre}"'})
                except (OSError, ValueError, KeyError, TypeError) as exc:
                    return self.json(400, {'error': f'No se pudo exportar: {exc}'})
            if recurso.startswith('/imagenes/'):
                try:
                    path, ext = ruta_segura(carpeta, recurso[1:])
                    if path.stat().st_size > MAX_BYTES:
                        raise ValueError('Tamaño de imagen inválido.')
                    data = path.read_bytes()
                    if formato(data) != ext:
                        raise ValueError('Formato de imagen inválido.')
                    return self.respuesta(200, data, MIME[ext])
                except (ValueError, OSError):
                    return self.json(404, {'error': 'Imagen no disponible.'})
            if recurso not in ('/', '/lectura.html'):
                return self.json(404, {'error': 'Página no encontrada.'})
            try:
                return self.respuesta(200, renderizar(carpeta, ediciones).encode('utf-8'), 'text/html; charset=utf-8')
            except (ValueError, KeyError, OSError, TypeError):
                return self.json(500, {'error': 'No se pudo leer la edición seleccionada.'})

        def do_POST(self):
            origin = f'http://127.0.0.1:{self.server.server_port}'
            if not self.host_valido() or self.headers.get('Origin') != origin or self.headers.get('X-Agro-Editor') != 'local':
                return self.json(403, {'error': 'Solicitud no autorizada.'})
            carpeta, recurso, _ = self.ruta_edicion(urlsplit(self.path).path)
            match = re.fullmatch(r'/api/(articulo|imagen)/(N0[1-5])', recurso or '')
            if not carpeta or not match:
                return self.json(404, {'error': 'Noticia no encontrada.'})
            try:
                size = int(self.headers.get('Content-Length', '0'))
                limite = 15 * 1024 * 1024 if match.group(1) == 'imagen' else 1024 * 1024
                if not (0 < size <= limite):
                    raise ValueError('Tamaño de edición inválido.')
                if self.headers.get_content_type() != 'application/json':
                    raise ValueError('Formato de edición inválido.')
                data = json.loads(self.rfile.read(size))
                if match.group(1) == 'imagen':
                    imagen = guardar_manual(carpeta, match.group(2), data, ids_articulos(carpeta))
                    generar(carpeta)
                    self.json(200, {'imagen': imagen})
                else:
                    articulo = guardar(carpeta, match.group(2), data)
                    self.json(200, {'articulo': articulo})
            except (ValueError, KeyError, TypeError) as exc:
                self.json(400, {'error': str(exc)})
            except OSError:
                self.json(500, {'error': 'No se pudo guardar o regenerar la edición local.'})

    return HTTPServer(('127.0.0.1', puerto), Handler)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('carpeta', type=Path, nargs='?')
    parser.add_argument('--puerto', type=int, default=8765)
    parser.add_argument('--sin-abrir', action='store_true')
    args = parser.parse_args()
    carpeta = args.carpeta.resolve() if args.carpeta else None
    server = construir_servidor(carpeta, args.puerto)
    url = f'http://127.0.0.1:{server.server_port}/'
    print(f'Editor local: {url}\nElegí una edición en el selector. Dejá esta ventana abierta mientras editás. Ctrl+C para cerrar.', flush=True)
    if not args.sin_abrir:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
