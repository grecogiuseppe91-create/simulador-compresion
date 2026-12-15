"""Convierte la hoja «Base de datos de CMAs de excipientes» (revisión exportada a JSON) en public/datos-excipientes.js.
No transforma ningún valor: copia cada celda tal como está. Las celdas numéricas quedan como número y las de texto
(intervalos, «≤», valores nominales) como texto. Uso: python3 scripts/importar_hoja.py datos/cma_excipientes_rev10.json"""
import json, re, sys, unicodedata

COLS = {  # columna de la hoja -> clave interna, unidad
    'Concentración de uso habitual (% p/p)': ('uso', '% p/p'),
    'Ingesta diaria: evaluación regulatoria': ('regulatorio', ''),
    'Tamaño medio nominal (µm)': ('tamMedio', 'µm'), 'd10 (µm)': ('d10', 'µm'), 'd50 (µm)': ('d50', 'µm'),
    'd90 (µm)': ('d90', 'µm'), 'Span (–)': ('span', '–'), 'D[3,2] (µm)': ('d32', 'µm'),
    'Finos <50 µm (%)': ('finos50', '%'), 'SSA (m²/g)': ('ssa', 'm²/g'),
    'SSA calculada por difracción láser (m²/g)': ('ssaLD', 'm²/g'), 'Morfología': ('morfologia', ''),
    'LOD (%)': ('lod', '%'), 'Agua KF (%)': ('kf', '%'), 'Higroscopicidad (%)': ('higro', '%'),
    'ρ real (g/cm³)': ('rhoT', 'g/cm³'), 'ρ aparente (g/mL)': ('rhoB', 'g/mL'), 'ρ compactada (g/mL)': ('rhoTap', 'g/mL'),
    'Índice de Hausner (–)': ('hr', '–'), 'Índice de Carr (%)': ('ci', '%'), 'Porosidad del lecho (%)': ('porLecho', '%'),
    'ffc (–)': ('ffc', '–'), 'Ángulo de reposo (°)': ('reposo', '°'),
    'Ángulo efectivo de fricción interna φe (°)': ('phie', '°'), 'Flujo por orificio (g/s)': ('flujoOrif', 'g/s'),
    'Tiempo de flujo Ph. Eur. 2.9.16 (s)': ('tFlujo', 's'), 'Py Heckel (MPa)': ('py', 'MPa'),
    'Py lento, 1 mm/s (MPa)': ('pyLento', 'MPa'), 'Py rápido, 90 mm/s (MPa)': ('pyRapido', 'MPa'), 'SRS (%)': ('srs', '%'),
    'Módulo elástico E (GPa)': ('E', 'GPa'), 'Módulo de compresibilidad K (GPa)': ('K', 'GPa'),
    'Plasticidad a 130 MPa (%)': ('plast130', '%'), 'Comportamiento de compactación': ('comportamiento', ''),
    'Viscosidad nominal (mPa·s)': ('visc', 'mPa·s'), 'Valor K': ('valorK', '–'), 'Mw nominal (g/mol)': ('mw', 'g/mol'),
    'Metoxilo (%)': ('metoxilo', '%'), 'Hidroxipropoxilo (%)': ('hidroxipropoxilo', '%'),
    'Viscosidad de dispersión al 3 % (cP)': ('visc3', 'cP'), 'Otros atributos declarados': ('otros', ''),
}

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

def main(path):
    d = json.load(open(path, encoding='utf-8'))
    h = d['header']
    idx = {c: i for i, c in enumerate(h)}
    out, vistos = [], set()
    for r in d['rows']:
        if not r[2]:
            continue
        base = slug(r[2] + '-' + (r[3] or ''))
        i, mid = 2, base
        while mid in vistos:
            mid = f'{base}-{i}'; i += 1
        vistos.add(mid)
        props = {}
        for col, (k, u) in COLS.items():
            v = r[idx[col]]
            if v is None or v == '':
                continue
            props[k] = v
        out.append({'id': mid, 'funcion': r[0], 'excipiente': r[1], 'grado': r[2], 'fabricante': r[3],
                    'props': props, 'tipoFuente': r[idx['Tipo de fuente']], 'fuentes': r[idx['Fuentes']]})
    unidades = {k: u for (k, u) in COLS.values()}
    nombres = {k: c for c, (k, u) in COLS.items()}
    js = ('/* Generado por scripts/importar_hoja.py a partir de la hoja «Base de datos de CMAs de excipientes para formas sólidas»\n'
          '   (https://claude.ai/artifact/PLeQrri6RyUyTVTh3LJsmB, revisión 10). No editar a mano: se regenera desde la hoja. */\n'
          '(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.DatosExcipientes = f(); }'
          '(typeof globalThis !== "undefined" ? globalThis : this, function () {\n  return ' +
          json.dumps({'origen': 'https://claude.ai/artifact/PLeQrri6RyUyTVTh3LJsmB', 'revision': 10, 'unidades': unidades,
                      'nombres': nombres, 'materiales': out}, ensure_ascii=False, indent=0) + ';\n}));\n')
    open('public/datos-excipientes.js', 'w', encoding='utf-8').write(js)
    print(len(out), 'materiales')

if __name__ == '__main__':
    main(sys.argv[1])
