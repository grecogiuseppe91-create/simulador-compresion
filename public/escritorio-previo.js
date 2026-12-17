/* Puente síncrono de la aplicación de escritorio. Se carga justo después de defaults.js y antes del resto
   del simulador, cuyos ficheros no se modifican:
   1. Aplica a SimData.LIB la biblioteca guardada en la base SQLite (copia en caché que mantiene src/main.ts).
   2. Ofrece al simulador la capacidad «downloads» con la misma interfaz que el visor de artefactos,
      implementada con el diálogo «Guardar como» del sistema. */
(function () {
  'use strict';
  /* Copia de la biblioteca original del motor, antes de aplicar la caché (para sembrar la base). */
  try { window.__LIB_ORIGINAL = JSON.parse(JSON.stringify(window.SimData.LIB)); } catch (e) { window.__LIB_ORIGINAL = null; }
  try {
    var lib = JSON.parse(localStorage.getItem('simcomp-biblioteca-cache') || 'null');
    if (lib && window.SimData && window.SimData.LIB) {
      for (var nombre in lib) {
        if (!window.SimData.LIB[nombre]) window.SimData.LIB[nombre] = {};
        Object.assign(window.SimData.LIB[nombre], lib[nombre]);
      }
    }
  } catch (e) { /* sin caché: biblioteca original del motor */ }

  var listo;
  window.__escritorioListo = new Promise(function (r) { listo = r; });
  window.__escritorioResolver = listo;
  var descargas = {
    save: function (o) {
      return window.__escritorioListo.then(function (api) { return api.guardar(o.filename, o.data); });
    }
  };
  window.claude = window.claude || {
    use: function (nombre) { return Promise.resolve(nombre === 'downloads' ? descargas : null); }
  };
})();
