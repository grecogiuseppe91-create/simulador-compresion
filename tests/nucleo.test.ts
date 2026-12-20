/* Pruebas del motor v2 (public/nucleo.js) y de la biblioteca (public/biblioteca.js).
   Los valores de referencia son ecuaciones cerradas o datos copiados de Schönfeld et al. (2022),
   Pharmaceutics 14(5):913, tablas 1 y 3 (doi:10.3390/pharmaceutics14050913). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const ctx = vm.createContext({ TextEncoder });
for (const f of ['nucleo.js', 'datos-excipientes.js', 'verificacion-excipientes.js', 'biblioteca.js', 'excel.js'])
  vm.runInContext(readFileSync(join(__dirname, '..', 'public', f), 'utf8'), ctx, { filename: f });
const N = (ctx as any).Nucleo;
const B = (ctx as any).Biblioteca;

describe('geometría del utillaje', () => {
  it('cara plana con bisel redonda: volumen exacto (cilindro central + anillo cónico)', () => {
    const r = 5, c = 0.5, w = c / Math.tan(30 * Math.PI / 180);
    const g = N.geometria({ forma: 'round', D: 10, c, copa: 'bisel', aW: 30 });
    expect(g.ok).toBe(true);
    const ex = Math.PI * c * (r - w) ** 2 + 2 * Math.PI * (c / w) * (r * (r * r - (r - w) ** 2) / 2 - (r ** 3 - (r - w) ** 3) / 3);
    expect(g.Vc / ex).toBeCloseTo(1, 3);
    expect(N.tensionDesdeFuerza(100, g, 4, 3).v).toBeNull();
  });
  it('copa redonda de doble ángulo: volumen exacto (dos anillos cónicos + cilindro central)', () => {
    const r = 5, h1 = 0.3, c = 0.8, w1 = h1 / Math.tan(40 * Math.PI / 180), w2 = (c - h1) / Math.tan(15 * Math.PI / 180);
    const g = N.geometria({ forma: 'round', D: 10, c, copa: 'bisel', aW: 40, h1, bW: 15 });
    expect(g.ok).toBe(true);
    // V = 2π ∫0^r z(r−ρ) ρ dρ, por tramos con integral exacta de polinomios
    const I = (f, a, b, n = 20000) => { let s = 0; for (let i = 0; i < n; i++) { const x = a + (b - a) * (i + 0.5) / n; s += f(x); } return s * (b - a) / n; };
    const z = d => d < w1 ? h1 * d / w1 : d < w1 + w2 ? h1 + (c - h1) * (d - w1) / w2 : c;
    const ex = 2 * Math.PI * I(p => z(r - p) * p, 0, r);
    expect(g.Vc / ex).toBeCloseTo(1, 3);
  });
  it('copa de dos radios con radios casi iguales: tiende a la copa de radio único', () => {
    const b = 5, c = 0.8, Rs = (b * b + c * c) / (2 * c);
    const g1 = N.geometria({ forma: 'round', D: 10, c, copa: 'compuesta', R1: Rs + 0.001, R2: Rs - 0.001 });
    const g0 = N.geometria({ forma: 'round', D: 10, c });
    expect(g1.ok).toBe(true);
    expect(g1.Vc / g0.Vc).toBeCloseTo(1, 3);
  });
  it('distribución granulométrica log-normal: x10, x50, x90, D[4,3] y D[3,2] exactos', () => {
    const erf = (x: number) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
    const sg = Math.log(1.5), F = (x: number) => 0.5 * (1 + erf(Math.log(x / 100) / sg / Math.SQRT2));
    const rows: number[][] = []; let prev = F(5); for (let x = 5 * 1.05; x < 2000; x *= 1.05) { rows.push([x, (F(x) - prev) * 100]); prev = F(x); }
    const r = N.psd(rows);
    expect(r.d50).toBeCloseTo(100, 0);
    expect(r.d10 / (100 * Math.exp(-1.28155 * sg))).toBeCloseTo(1, 2);
    expect(r.d43 / (100 * Math.exp(0.5 * sg * sg))).toBeCloseTo(1, 2);
    expect(r.d32 / (100 * Math.exp(-0.5 * sg * sg))).toBeCloseTo(1, 2);
  });
  it('bisel más ancho que la semianchura: no se calcula', () => {
    expect(N.geometria({ forma: 'round', D: 10, c: 2, copa: 'bisel', aW: 10 }).ok).toBe(false);
  });
  it('oblongo: óvalo de cuatro arcos, área entre la elipse y el rectángulo', () => {
    const g = N.geometria({ forma: 'oblong', D: 8, L: 17, c: 0, rSide: 30, rEnd: 3.7 });
    expect(g.ok).toBe(true);
    expect(g.A).toBeGreaterThan(Math.PI * 8.5 * 4);
    expect(g.A).toBeLessThan(17 * 8);
    expect(N.geometria({ forma: 'oblong', D: 8, L: 17, c: 0 }).ok).toBe(false);
  });
  it('punzón plano redondo de 10 mm: área π·25', () => {
    const g = N.geometria({ forma: 'round', D: 10, c: 0 });
    expect(g.ok).toBe(true);
    expect(g.A).toBeCloseTo(Math.PI * 25, 10);
    expect(g.Vc).toBeCloseTo(0, 12);
  });
  it('copa esférica: volumen del casquete πc²(3R − c)/3', () => {
    const D = 10, c = 1, R = (D * D / 4 + c * c) / (2 * c);
    const g = N.geometria({ forma: 'round', D, c });
    expect(g.Rc).toBeCloseTo(R, 10);
    expect(g.Vc).toBeCloseTo(Math.PI * c * c * (3 * R - c) / 3, 6);
  });
  it('sin datos no inventa: devuelve lo que falta', () => {
    const g = N.geometria({ forma: 'round' });
    expect(g.ok).toBe(false);
    expect(g.falta.length).toBeGreaterThan(0);
  });
});

describe('mezcla', () => {
  it('densidad real por 1/ρ = Σ xi/ρi (Vreeman y Sun, 2021) con ρpar de Schönfeld 2022', () => {
    const m = N.mezcla([{ nombre: 'PH101', w: 50, rhoT: 1.558 }, { nombre: 'FlowLac', w: 50, rhoT: 1.546 }]);
    expect(m.rhoT.v).toBeCloseTo(1 / (0.5 / 1.558 + 0.5 / 1.546), 12);
  });
  it('sin composición no hay propiedades de mezcla', () => {
    expect(N.mezcla([]).rhoT.v).toBeNull();
  });
  it('si falta una densidad, el resultado queda vacío', () => {
    expect(N.mezcla([{ nombre: 'a', w: 60, rhoT: 1.5 }, { nombre: 'b', w: 40 }]).rhoT.v).toBeNull();
  });
});

describe('flujo (USP <1174>)', () => {
  it.each([[0.5, 0.52, 'Excelente'], [0.5, 0.6, 'Aceptable'], [0.4, 0.6, 'Muy pobre'], [0.3, 0.6, 'Muy, muy pobre']])(
    'ρa %f, ρc %f → %s', (a, c, clase) => {
      const f = N.flujo(a, c);
      expect(f.ci.v).toBeCloseTo(100 * (c - a) / c, 12);
      expect(f.hr.v).toBeCloseTo(c / a, 12);
      expect(f.clase.v).toBe(clase);
    });
});

describe('Heckel', () => {
  const h = { Py: 69.3, A: 0.572, Pmin: 50, Pmax: 150 };
  it('ida y vuelta P → D → P dentro del intervalo', () => {
    const D = N.heckelSF(120, h).v;
    expect(N.heckelP(D, h).v).toBeCloseTo(120, 9);
  });
  it('no extrapola fuera del intervalo', () => {
    expect(N.heckelSF(200, h).v).toBeNull();
    expect(N.heckelSF(20, h).v).toBeNull();
  });
  it('el ajuste recupera Py y A de datos sintéticos exactos', () => {
    const P = [60, 80, 100, 120, 140], D = P.map((p) => 1 - Math.exp(-(p / 80 + 0.6)));
    const a = N.ajusteHeckel(P, D);
    expect(a.Py).toBeCloseTo(80, 8);
    expect(a.A).toBeCloseTo(0.6, 10);
    expect(a.r2).toBeCloseTo(1, 12);
  });
  it('los valores de biblioteca de Schönfeld no predicen SF (intervalo de ajuste no publicado)', () => {
    const e = B.MATERIALES.find((m: any) => m.id === 'avicel-ph-101-fmc').heckel[1];
    expect(N.heckelSF(150, e).v).toBeNull();
  });
});

describe('Ryshkewitch–Duckworth y rotura', () => {
  it('el ajuste recupera σ0 y b', () => {
    const eps = [0.1, 0.15, 0.2, 0.25], s = eps.map((e) => 12 * Math.exp(-9 * e));
    const a = N.ajusteRD(eps, s);
    expect(a.s0).toBeCloseTo(12, 9);
    expect(a.b).toBeCloseTo(9, 9);
  });
  it('Fell y Newton (1970): σ = 2F/(πDt) en plano redondo, y su inversa', () => {
    const g = N.geometria({ forma: 'round', D: 10, c: 0 });
    expect(N.tensionDesdeFuerza(100, g, 3, 3).v).toBeCloseTo(200 / (Math.PI * 30), 12);
    expect(N.fuerzaRotura(N.tensionDesdeFuerza(100, g, 3, 3).v, g, 3, 3).v).toBeCloseTo(100, 9);
  });
  it('Pitt et al. (1988): ida y vuelta dentro de validez y vacío fuera de ella', () => {
    const g = N.geometria({ forma: 'round', D: 10, c: 1 });
    const t = 4, W = 2;  // W/D = 0,2
    const s = N.tensionDesdeFuerza(150, g, t, W).v;
    expect(N.fuerzaRotura(s, g, t, W).v).toBeCloseTo(150, 9);
    expect(N.tensionDesdeFuerza(150, g, 6, 5).v).toBeNull(); // W/D = 0,5
  });
  it('cápsula: Pitt y Heasley (2013), ida y vuelta', () => {
    const g = N.geometria({ forma: 'capsule', D: 8, L: 18, c: 0 });
    const F = N.fuerzaRotura(2, g, 5, 5);
    expect(F.ref).toContain('pittheasley2013');
    expect(N.tensionDesdeFuerza(F.v, g, 5, 5).v).toBeCloseTo(2, 9);
  });
  it('elipse: sin ecuación publicada verificada, vacío', () => {
    const g = N.geometria({ forma: 'ellipse', D: 8, L: 14, c: 0 });
    expect(g.ok).toBe(true);
    expect(N.fuerzaRotura(2, g, 5, 5).v).toBeNull();
  });
});

describe('predicción de la mezcla desde los componentes puros', () => {
  const P = [50, 100, 150, 200];
  it('Gurnham recupera K y P0', () => {
    const K = 5, P0 = 1500;
    const g = N.ajusteGurnham(P, P.map(p => -Math.log(p / P0) / K));
    expect(g.K).toBeCloseTo(K, 9); expect(g.P0).toBeCloseTo(P0, 6);
    expect(g.Pmin).toBeCloseTo(50, 9); expect(g.Pmax).toBeCloseTo(200, 9);
  });
  const gur = { K: 5, P0: 1500, Pmin: 50, Pmax: 200 };
  it('componentes iguales: la porosidad de la mezcla es la del componente', () => {
    const c = [{ nombre: 'A', w: 60, rhoT: 1.5, gur }, { nombre: 'B', w: 40, rhoT: 1.5, gur }];
    expect(N.porosidadMezcla(100, c).v).toBeCloseTo(-Math.log(100 / 1500) / 5, 12);
  });
  it('sin extrapolar ni inventar', () => {
    const c = [{ nombre: 'A', w: 60, rhoT: 1.5, gur }, { nombre: 'B', w: 40, rhoT: 1.5 }];
    expect(N.porosidadMezcla(100, c).v).toBeNull();
    c[1].gur = gur;
    expect(N.porosidadMezcla(300, c).v).toBeNull();
  });
  it('fracción sólida objetivo: invierte la regla de mezcla dentro del intervalo ensayado', () => {
    const gB = { K: 4, P0: 2000, Pmin: 60, Pmax: 250 };
    const c = [{ nombre: 'A', w: 60, rhoT: 1.5, gur }, { nombre: 'B', w: 40, rhoT: 1.6, gur: gB }];
    const P = N.presionMezclaParaSF(0.45, c).P;
    expect(P.v).toBeGreaterThan(60);
    expect(1 - N.porosidadMezcla(P.v, c).v).toBeCloseTo(0.45, 8);
    expect(N.presionMezclaParaSF(0.999, c).P.v).toBeNull();
  });
  const rd = { s0: 10, b: 6, epsMin: 0.05, epsMax: 0.45 };
  it('Valekar y Buckner: σ iguales devuelven σ', () => {
    const c = [{ nombre: 'A', w: 60, rhoT: 1.5, rd }, { nombre: 'B', w: 40, rhoT: 1.6, rd }];
    expect(N.tsMezclaBinaria(0.2, c).v).toBeCloseTo(10 * Math.exp(-6 * 0.2), 12);
  });
  it('Valekar y Buckner: DCPA, tres componentes y fuera de 0,09–0,39 quedan vacíos', () => {
    const c = [{ nombre: 'A', w: 60, rhoT: 1.5, rd }, { nombre: 'B', w: 40, rhoT: 1.6, rd }];
    expect(N.tsMezclaBinaria(0.45, c).v).toBeNull();
    expect(N.tsMezclaBinaria(0.2, [c[0], { ...c[1], dcpa: true }]).v).toBeNull();
    expect(N.tsMezclaBinaria(0.2, [...c, { nombre: 'C', w: 5, rhoT: 1.5, rd }]).v).toBeNull();
  });
});

describe('biblioteca', () => {
  it('contiene los 316 grados de la hoja de CMAs, cada uno con su fuente', () => {
    expect(B.MATERIALES).toHaveLength(316);
    expect(B.MATERIALES.every((m: any) => String(m.fuentes || '').trim().length > 0)).toBe(true);
  });
  it('Heckel de Schönfeld 2022 (tabla 3, ρpar) en los 9 grados verificados', () => {
    const conH = B.MATERIALES.filter((m: any) => m.heckel.some((e: any) => e.ref === 'schonfeld2022'));
    expect(conH).toHaveLength(9);
    const ph101 = conH.find((m: any) => m.id === 'avicel-ph-101-fmc');
    expect(ph101.heckel.map((e: any) => [e.Py, e.A])).toEqual([[65.0, 0.544], [69.3, 0.572]]);
    expect(ph101.props.rhoT).toBe(1.558);
  });
  it('densidades de partícula de la tabla 1 de Schönfeld 2022', () => {
    const esp: Record<string, number> = { 'avicel-ph-101-fmc': 1.558, 'flowlac-100-meggle': 1.546, 'pearlitol-100-sd-roquette': 1.466,
      'di-cafos-a60-chemische-fabrik-budenheim': 2.819, 'tricaci-jungbunzlauer': 1.967, 'starch-1500-colorcon': 1.49,
      'kollidon-va-64-basf': 1.207, 'aqoat-as-mmp-shin-etsu': 1.281, 'soluplus-basf': 1.176 };
    for (const [id, r] of Object.entries(esp)) expect(B.MATERIALES.find((m: any) => m.id === id).props.rhoT).toBe(r);
  });
});

describe('verificación de la hoja', () => {
  it('60 grados verificados valor a valor; los valores excluidos no se usan', () => {
    expect(B.MATERIALES.filter((m: any) => m.verificado && m.verificado.detalle).length).toBe(60);
    const v = B.MATERIALES.find((m: any) => m.id === 'vivapur-102-jrs-pharma');
    expect(v.props.py).toBeUndefined();
    expect(v.propsExcluidas.py.motivo).toMatch(/media de dos ajustes/);
  });
  it('Wünsch 2019: intervalo publicado y sin A, que no predice SF', () => {
    const e = B.MATERIALES.find((m: any) => m.id === 'lactose-anhydrous-nf-dt-sheffield-bio-science').heckel.find((x: any) => x.Pmax === 300);
    expect([e.Py, e.Pmin, e.Pmax]).toEqual([145.6, 100, 300]);
    expect(N.heckelSF(200, e).v).toBeNull();
  });
});

describe('cinemática', () => {
  const p = { pcd: 260, rpm: 40, estaciones: 36, salidas: 1, cab: { D: 25.4, plano: 9.525, radio: 15.875 }, rodSup: 250, rodInf: 250, desfase: 0, h0: 9, hmin: 3, zDet: 0.15 };
  it('permanencia exacta = 2Rt·arcsen(Lp/2Rt)/v y ≈ Lp/v', () => {
    const k = N.cinematica(p), v = Math.PI * 260 * 40 / 60;
    expect(k.dwell.v).toBeCloseTo(260 * Math.asin(9.525 / 260) / v * 1000, 9);
    expect(Math.abs(k.dwell.v - 9.525 / v * 1000) / k.dwell.v).toBeLessThan(1e-3);
  });
  it('consolidación: la separación de bordes en el primer contacto es h0', () => {
    const k = N.cinematica(p);
    const sep0 = k.perfil.reduce((a: any, q: any) => (Math.abs(q.t - k.marcas.tC) < Math.abs(a.t - k.marcas.tC) ? q : a));
    expect(sep0.sep).toBeCloseTo(9, 1);
    expect(k.contacto.v).toBeCloseTo(k.consolidacion.v + k.dwell.v + k.descompresion.v, 9);
  });
  it('sin radio de cabeza no inventa: tiempos vacíos', () => {
    expect(N.cinematica({ ...p, cab: { D: 25.4, plano: 9.525 } }).consolidacion.v).toBeNull();
  });
});

describe('geometría cápsula modificada', () => {
  it('rechaza radios que no cierran un contorno tangente', () => {
    expect(N.geometria({ forma: 'modcap', D: 8, L: 18, c: 0, rSide: 5, rEnd: 3 }).ok).toBe(false);
  });
  it('área entre la elipse inscrita y el rectángulo', () => {
    const g = N.geometria({ forma: 'modcap', D: 8, L: 18, c: 0, rSide: 20, rEnd: 3 });
    expect(g.A).toBeGreaterThan(Math.PI * 9 * 4);
    expect(g.A).toBeLessThan(18 * 8);
  });
});

describe('libro Excel', () => {
  it('genera un ZIP válido con las hojas', () => {
    const S = { tipo: 'mono', modo: 'fuerza', utillaje: { forma: 'round', D: 10, c: 0 }, F: 12, capas: [{ nombre: 'C1', masa: 300, comps: [{ nombre: 'x', w: 100, rhoT: 1.5 }], heckel: { Py: 80, A: 0.6, Pmin: 50, Pmax: 250, tipo: 'in-die' }, er: 5, rd: {} }] };
    const b = (ctx as any).ExcelVivo.construir(S, N.comprimido(S), N, B, {});
    expect(b[0]).toBe(0x50); expect(b[1]).toBe(0x4b);
    expect(new TextDecoder().decode(b)).toContain('1-EXP(-(P_C1/Py_C1+AH_C1))');
  });
});

describe('prensa', () => {
  it('cinemática: v = π·PCD·n/60 y permanencia = plano de cabeza / v', () => {
    const p = N.prensa({ pcd: 300, rpm: 30, cabeza: 9.6, estaciones: 36, salidas: 1 });
    expect(p.vLin.v).toBeCloseTo(Math.PI * 300 * 30 / 60, 12);
    expect(p.dwell.v).toBeCloseTo(9.6 / p.vLin.v * 1000, 12);
    expect(p.produccion.v).toBe(36 * 30 * 60);
  });
});

describe('riesgos de incidencias', () => {
  it('presión de eyección = Fej / (π·D·h)', () => {
    const g = N.geometria({ forma: 'round', D: 10, c: 0 });
    expect(N.presionEyeccion(100, g, 3).v).toBeCloseTo(100 / (Math.PI * 10 * 3), 12);
    expect(N.presionEyeccion(null, g, 3).v).toBeNull();
  });
  it('solo compara con criterios publicados', () => {
    const L = N.riesgos({ sigma: 1.2, eyeccion: [{ P: 100, pej: 2 }, { P: 200, pej: 3.4 }, { P: 250, pej: 2.9 }], ci: 18, clase: 'Aceptable', srs: 40, multicapa: true });
    const de = (t: string) => L.find((x: any) => x.incidencia.startsWith(t));
    expect(de('Resistencia').estado).toBe('riesgo');
    expect(de('Eyección').estado).toBe('riesgo');
    expect(de('Laminación o grieta').estado).toBe('aviso');
    expect(de('Capping').estado).toBe('sin criterio');
    expect(de('Llenado').estado).toBe('sin criterio');
    expect(de('Separación de capas').estado).toBe('sin criterio');
  });
  it('sin datos: falta, nunca un valor', () => {
    const L = N.riesgos({});
    expect(L.find((x: any) => x.incidencia.startsWith('Eyección')).estado).toBe('falta');
    expect(L.some((x: any) => x.estado === 'ok' || x.estado === 'riesgo')).toBe(false);
  });
});

describe('tiempos de prensa (Muñoz-Ruiz et al., 1992)', () => {
  const base = { pcd: 228.6, rpm: 40, estaciones: 16, salidas: 1, rodSup: 177.8, rodInf: 177.8, r2: 7.9375, plano: 12.7, Hd: 12, Ht: 4 };
  it('permanencia: ec. 3 con plano de 1/2 pulgada', () => {
    expect(N.tiempos(base).dwell.v).toBeCloseTo(7.62e5 / (Math.PI * 40 * 228.6), 2);
  });
  it('consolidación: ec. 9 con rodillos iguales', () => {
    const r12 = 88.9 + 7.9375, H = 4, x2 = 6.35, r3 = 114.3;
    const tc = Math.asin((Math.sqrt(r12 ** 2 - (r12 - H) ** 2) + x2) / r3) / (1.047e-4 * 40);
    expect(N.tiempos(base).consolidacion.v).toBeCloseTo(tc, 9);
    expect(N.tiempos(base).A.v).toBe(1);
  });
  it('rodillos distintos: H1 + H2 = Hd − Ht (ec. 16–18)', () => {
    const t = N.tiempos({ ...base, pcd: 100, rodSup: 120, rodInf: 140 });
    expect(t.H1.v + t.H2.v).toBeCloseTo(8, 12);
    expect(t.H2.v).toBeLessThan(t.H1.v);
  });
  it('descompresión: ec. 9 con la expansión en matriz de ER (Schönfeld et al., 2022, ec. 5)', () => {
    const A = Math.PI * 25, t = N.tiempos({ ...base, erIn: 5, areaPunta: A, vCopa: 0 });
    const dH = 4 * 5 / 95;
    expect(t.expansion.v).toBeCloseTo(dH, 12);
    const r12 = 88.9 + 7.9375, x2 = 6.35, r3 = 114.3, k = 1.047e-4 * 40;
    const tD = Math.asin((Math.sqrt(r12 ** 2 - (r12 - dH / 2) ** 2) + x2) / r3) / k;
    expect(t.descompresion.v).toBeCloseTo(tD - Math.asin(x2 / r3) / k, 9);
    expect(t.contacto.v).toBeCloseTo(t.consolidacion.v + tD, 9);
  });
  it('sin ER en matriz no hay descompresión', () => {
    expect(N.tiempos(base).descompresion.v).toBeNull();
  });
  it('sin alturas no hay consolidación', () => {
    expect(N.tiempos({ ...base, Hd: null }).consolidacion.v).toBeNull();
  });
});

describe('resistencia a la tracción de la cápsula modificada', () => {
  it('Pitt y Heasley (2013) con la anchura como d', () => {
    const g = N.geometria({ forma: 'modcap', D: 8, L: 16, c: 1.2, rSide: 20, rEnd: 3.5 });
    const t = 5, W = t - 2 * 1.2, k = 2.84 * t / 8 - 0.126 * t / W + 3.15 * W / 8 + 0.01;
    expect(N.tensionDesdeFuerza(150, g, t, W).v).toBeCloseTo((2 / 3) * 10 * 150 / (Math.PI * 64) / k, 9);
  });
});

describe('copa de doble radio', () => {
  it('reduce al casquete esférico en un círculo', () => {
    const e = N.geometria({ forma: 'ellipse', D: 10, L: 10, c: 1 });
    expect(e.Vc).toBeCloseTo(Math.PI * (3 * 25 + 1) / 6, 3);
  });
  it('radios del eje menor y mayor distintos', () => {
    const g = N.geometria({ forma: 'modcap', D: 8, L: 16, c: 1.2, rSide: 20, rEnd: 3.5 });
    expect(g.RW).toBeCloseTo((16 + 1.44) / 2.4, 9);
    expect(g.RL).toBeCloseTo((64 + 1.44) / 2.4, 9);
  });
});

describe('propiedades exactas de la mezcla', () => {
  it('densidad armónica y LOD por masa; falta un dato, vacío', () => {
    const f = N.propsMezcla([{ nombre: 'a', w: 60, props: { rhoT: 1.5, lod: 4 } }, { nombre: 'b', w: 40, props: { rhoT: 1.6, lod: 2 } }]);
    expect(f[0].r.v).toBeCloseTo(100 / (60 / 1.5 + 40 / 1.6), 12);
    expect(f[1].r.v).toBeCloseTo(3.2, 12);
    expect(f[2].r.v).toBeNull();
  });
});

describe('análisis de datos de compresión (modo manual)', () => {
  const g = N.geometria({ forma: 'round', D: 10, c: 0 });
  it('calcula P, D en matriz y fuera, ER, σt y SRS desde datos medidos', () => {
    const rhoT = 1.5, A = Math.PI * 25;
    const fila = (v: string, F: number, Py: number) => {
      const P = F * 1000 / A, D = 1 - Math.exp(-(P / Py + 0.3));
      const tIn = 300 / rhoT / D / A;
      return { v, F, tIn, m: 300, tOut: tIn * 1.05, Frot: 100, Fej: 200 };
    };
    const filas = [5, 10, 15].map(F => fila('lenta', F, 80)).concat([5, 10, 15].map(F => fila('rapida', F, 100)));
    const r = N.analisisCompresion({ g, rhoT, filas });
    expect(r.heckelLenta.Py).toBeCloseTo(80, 6);
    expect(r.heckelRapida.Py).toBeCloseTo(100, 6);
    expect(r.SRS.v).toBeCloseTo(25, 6);
    expect(r.filas[0].ER.v).toBeCloseTo(5, 9);
    expect(r.filas[0].sigma.v).toBeCloseTo(2 * 100 / (Math.PI * 10 * r.filas[0].P.v ** 0 * (filas[0].tOut)), 9);
  });
  it('perfil: contacto, consolidación, descompresión y permanencia', () => {
    const d = [[0, 0, 5], [1, 0, 4], [2, 1, 3.2], [3, 5, 3.0], [4, 8, 3.0], [5, 7, 3.0], [6, 2, 3.1], [7, 0, 3.5]];
    const p = N.perfilCompresion(d);
    expect(p.contacto.v).toBe(4);
    expect(p.consolidacion.v).toBe(2);
    expect(p.descompresion.v).toBe(2);
    expect(p.dwell.v).toBe(2);
    expect(p.sMin.v).toBe(3);
  });
});

describe('registro de la comprimidora (posiciones y fuerzas)', () => {
  const g = N.geometria({ forma: 'round', D: 10, c: 0 });
  // Ciclo sintético de prueba: bajada lineal de 6 a 3 mm, subida elástica a 3,15 mm; fuerza solo mientras hay contacto
  const filas = [];
  for (let i = 0; i <= 60; i++) { const t = i; const sep = i <= 30 ? 6 - 0.1 * i : Math.min(3.15, 3 + 0.01 * (i - 30));
    const F = i <= 30 ? Math.max(0, (i - 5) * 0.4) : Math.max(0, 10 - (i - 30) * 1); filas.push([t, sep, 0, F, F * 0.9]); }
  it('calcula ER en matriz, separación mínima y transmisión', () => {
    const r = N.registroCompresion({ g, filas, s0: 0, m: 300, rhoT: 1.5 });
    expect(r.hMin.v).toBeCloseTo(3, 6);
    const Vmin = g.A * 3, Vfin = g.A * r.pts[r.jC].h;
    expect(r.erIn.v).toBeCloseTo((Vfin - Vmin) / Vfin * 100, 6);
    expect(r.transmision.v).toBeCloseTo(0.9, 6);
    expect(r.Dmax.v).toBeCloseTo(300 / (1.5 * g.A * 3), 6);
    expect(r.heckel).not.toBeNull();
  });
  it('sin calibración s0 no calcula', () => {
    expect(N.registroCompresion({ g, filas, m: 300, rhoT: 1.5 }).motivo).toMatch(/calibración/);
  });
});

describe('curvas publicadas de los componentes (Heckel de comprimidos expulsados)', () => {
  const a = { nombre: 'A', w: 60, rhoT: 1.56, hk: { Py: 122, A: 0.73, Pmin: 23.25, Pmax: 154.99, ref: 'choi2010' } };
  const b = { nombre: 'B', w: 40, rhoT: 1.54, hk: { Py: 270.3, A: 1.17, Pmin: 23.25, Pmax: 154.99, ref: 'choi2010' } };
  it('un componente: ε = exp(−(P/Py + A))', () => {
    expect(N.porosidadMezcla(100, [a]).v).toBeCloseTo(Math.exp(-(100 / 122 + 0.73)), 10);
  });
  it('mezcla: media de εi ponderada por volumen de sólido (Reynolds et al., 2017)', () => {
    const ea = Math.exp(-(100 / 122 + 0.73)), eb = Math.exp(-(100 / 270.3 + 1.17));
    const va = 60 / ((1 - ea) * 1.56), vb = 40 / ((1 - eb) * 1.54);
    expect(N.porosidadMezcla(100, [a, b]).v).toBeCloseTo((va * ea + vb * eb) / (va + vb), 10);
  });
  it('fuera del intervalo publicado no calcula', () => {
    expect(N.porosidadMezcla(200, [a, b]).v).toBeNull();
  });
  it('un componente sin curva bloquea el cálculo y se nombra', () => {
    expect(N.porosidadMezcla(100, [a, { nombre: 'Estearato', w: 1, rhoT: 1.09 }]).motivo).toMatch(/Estearato/);
  });
  it('fracción sólida objetivo: la presión se recupera por bisección', () => {
    const e = N.porosidadMezcla(120, [a, b]).v;
    expect(N.presionMezclaParaSF(1 - e, [a, b]).P.v).toBeCloseTo(120, 3);
  });
});
