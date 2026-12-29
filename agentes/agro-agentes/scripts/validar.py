"""Comprobación estructural del intercambio JSON, no de la veracidad periodística."""
import json, re, sys
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

def check(condition, msg):
    if not condition:
        raise ValueError(msg)

def string(value):
    return isinstance(value, str) and bool(value.strip())

def texts(value):
    return isinstance(value, list) and all(string(x) for x in value)

def day(value):
    try:
        return bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}", value)) and date.fromisoformat(value) is not None
    except (TypeError, ValueError):
        return False

def fields(obj, keys, where):
    for key in keys:
        check(key in obj and string(obj[key]), f"{where}: texto requerido {key}")

def research(doc):
    check(doc["version"] == 1 and day(doc["fecha_busqueda"]), "versión/fecha de búsqueda")
    check(string(doc["cobertura"]) and texts(doc["limitaciones"]), "cobertura/limitaciones")
    items = doc["noticias"]
    check(isinstance(items,list) and len(items) <= 5, "noticias debe contener 0 a 5 elementos")
    status = doc["estado"]
    check((status == "completo" and len(items) == 5) or (status == "parcial" and len(items) < 5) or (status == "sin_acceso_web" and not items), "estado incompatible con cantidad")
    check(status == "completo" or bool(doc["limitaciones"]), "faltan limitaciones")
    ids=set()
    for item in items:
        fields(item, ["id","titulo","tema","resumen","impacto"], "noticia")
        nid=item["id"]
        check(re.fullmatch(r"N0[1-5]",nid) and nid not in ids, f"ID inválido o repetido: {nid}")
        ids.add(nid)
        check(day(item["fecha_publicacion"]) and (item["fecha_hecho"] is None or day(item["fecha_hecho"])), f"{nid}: fechas")
        check(item["alcance"] in ["internacional","nacional","regional","local"] and texts(item["limitaciones"]), f"{nid}: alcance/limitaciones")
        sources=item["fuentes"]
        check(isinstance(sources,list) and sources, f"{nid}: faltan fuentes")
        fids=set()
        for src in sources:
            fields(src,["id","medio","titulo","url","tipo"],nid)
            fid=src["id"]
            url=urlparse(src["url"])
            check(fid not in fids and re.fullmatch(r"F\d{2}",fid) and url.scheme in ["http","https"] and bool(url.netloc), f"{nid}: fuente inválida")
            check(src["tipo"] in ["primaria","secundaria"] and (src["fecha"] is None or day(src["fecha"])), f"{nid}: metadatos de fuente")
            fids.add(fid)
        check(isinstance(item["hechos"],list) and item["hechos"],f"{nid}: faltan hechos")
        for fact in item["hechos"]:
            fields(fact,["texto"],nid)
            refs=fact["fuentes_ids"]
            check(texts(refs) and bool(refs) and set(refs)<=fids, f"{nid}: referencia a fuente inválida")

def articles(doc, original):
    research(original)
    check(original["estado"] != "sin_acceso_web" and bool(original["noticias"]), "investigación sin noticias")
    check(doc["version"] == 1 and day(doc["fecha_redaccion"]), "versión/fecha de redacción")
    base={n["id"]:n for n in original["noticias"]}
    seen=set()
    for a in doc["articulos"]:
        fields(a,["noticia_id","volanta","titular","bajada","lead","cierre"],"artículo")
        nid=a["noticia_id"]
        check(nid in base and nid not in seen, f"artículo sin noticia única: {nid}")
        check(a["estado"]=="borrador" and texts(a["cuerpo"]) and bool(a["cuerpo"]) and texts(a["pendientes_revision"]),f"{nid}: contenido/estado")
        check(a["fuentes"]==base[nid]["fuentes"],f"{nid}: fuentes no coinciden")
        seen.add(nid)
    for a in doc["omitidas"]:
        fields(a,["noticia_id","motivo"],"omisión")
        nid=a["noticia_id"]
        check(nid in base and nid not in seen, f"omisión inválida: {nid}")
        seen.add(nid)
    check(seen==set(base), "faltan noticias por redactar u omitir")

def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

if __name__=="__main__":
    try:
        mode=sys.argv[1]
        if mode=="investigacion" and len(sys.argv)==3:
            research(load(sys.argv[2]))
        elif mode=="redaccion" and len(sys.argv)==4:
            articles(load(sys.argv[2]),load(sys.argv[3]))
        else:
            raise ValueError("Uso: validar.py investigacion noticias.json | redaccion articulos.json noticias.json")
        print("OK: estructura JSON válida. La verificación periodística es independiente.")
    except (ValueError,KeyError,TypeError,AttributeError,IndexError,OSError) as exc:
        print(f"ERROR: {exc}",file=sys.stderr)
        sys.exit(1)
