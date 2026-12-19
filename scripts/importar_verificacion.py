"""Convierte la verificación valor a valor de la hoja de CMAs (JSON) en public/verificacion-excipientes.js, sin cambiar nada.
Uso: python3 scripts/importar_verificacion.py datos/verificados_rev10.json"""
import json, sys
d = json.load(open(sys.argv[1], encoding='utf-8'))
js = ("/* Generado por scripts/importar_verificacion.py a partir de " + sys.argv[1] + ". No editar a mano. */\n"
      "(function (root) { root.VerificacionExcipientes = " + json.dumps(d, ensure_ascii=False) + "; }"
      "(typeof globalThis !== 'undefined' ? globalThis : this));\n")
open('public/verificacion-excipientes.js', 'w', encoding='utf-8').write(js)
print(len(d['verificados']), 'grados verificados')
