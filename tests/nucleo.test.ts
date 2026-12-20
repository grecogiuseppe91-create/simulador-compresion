/* Pruebas del motor v2 (public/nucleo.js), de la base de datos (public/biblioteca.js) y del libro Excel (public/excel.js).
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
    const g = N.geometria({ forma: 'round', D: 10, c, land: 0, copa: 'plana_bisel', ang: 30 });
    expect(g.ok).toBe(true);
    const ex = Math.PI * c * (r - w) ** 2 + 2 * Math.PI * (c / w) * (r * (r * r - (r - w) ** 2) / 2 - (r ** 3 - (r - w) ** 3) / 3);
    expect(Math.abs(g.Vc / ex - 1)).toBeLessThan(0.005);
    expect(N.tensionDesdeFuerza(100, g, 4, 3).v).toBeNull();
  });
  it('copa cóncava con bisel redonda: anillo cónico, cilindro y casquete esférico', () => {
    const b = 5, c = 1, cb = 0.3, ang = 30, w = cb / Math.tan(ang * Math.PI / 180), ri = b - w, cc = c - cb;
    const g = N.geometria({ forma: 'round', D: 10, c, land: 0, copa: 'concava_bisel', cb, ang });
    expect(g.ok).toBe(true);
    const casquete = Math.PI * cc * (3 * ri * ri + cc * cc) / 6;
    const anillo = 2 * Math.PI * (cb / w) * (b * (b * b - ri * ri) / 2 - (b ** 3 - ri ** 3) / 3);
    expect(Math.abs(g.Vc / (casquete + Math.PI * ri * ri * cb + anillo) - 1)).toBeLessThan(0.005);
    expect(g.RW).toBeCloseTo((ri * ri + cc * cc) / (2 * cc), 9);
    expect(N.geometria({ forma: 'round', D: 10, c: 0.3, land: 0, copa: 'concava_bisel', cb: 0.3, ang }).ok).toBe(false);
  });
  it('cara plana con borde redondeado: volumen por integración del perfil', () => {
    const b = 5, c = 0.4, Rb = 1.5, wR = Math.sqrt(Rb * Rb - (Rb - c) ** 2);
    const g = N.geometria({ forma: 'round', D: 10, c, land: 0, copa: 'plana_redondeada', Rb });
    expect(g.ok).toBe(true);
    const z = (d: number) => (d >= wR ? c : (c - Rb) + Math.sqrt(Rb * Rb - (wR - d) ** 2));
    let ex = 0; const n = 200000; for (let i = 0; i < n; i++) { const p = b * (i + 0.5) / n; ex += z(b - p) * p; } ex *= 2 * Math.PI * b / n;
    expect(Math.abs(g.Vc / ex - 1)).toBeLessThan(0.005);
    expect(N.geometria({ forma: 'round', D: 10, c: 0.4, land: 0, copa: 'plana_redondeada', Rb: 0.2 }).ok).toBe(false);
  });
  it('copa de dos radios con radios casi iguales: tiende a la copa de radio único', () => {
    const b = 5, c = 0.8, Rs = (b * b + c * c) / (2 * c);
    const g1 = N.geometria({ forma: 'round', D: 10, c, land: 0, copa: 'compuesta', R1: Rs + 0.001, R2: Rs - 0.001 });
    const g0 = N.geometria({ forma: 'round', D: 10, c, land: 0 });
    expect(g1.ok).toBe(true);
    expect(Math.abs(g1.Vc / g0.Vc - 1)).toBeLessThan(0.005);
  });
  it('tierra: la copa empieza en su borde interior (redondo de 10 mm, copa 0,6 mm, tierra 0,08 mm)', () => {
    const g = N.geometria({ forma: 'round', D: 10, c: 0.6, land: 0.08, copa: 'concava' });
    const bi = 4.92;
    expect(g.Vc).toBeCloseTo(Math.PI * 0.6 * (3 * bi * bi + 0.36) / 6, 9);
    expect(g.Vc).toBeCloseTo(22.92709, 4);
    expect(g.SAcara).toBeCloseTo(Math.PI * (bi * bi + 0.36) + Math.PI * (25 - bi * bi), 9);
    expect(g.SAcara).toBeCloseTo(79.67079, 4);
    expect(g.Rc).toBeCloseTo((bi * bi + 0.36) / 1.2, 9);
    expect(N.geometria({ forma: 'round', D: 10, c: 0.6 }).ok).toBe(false);
  });
  it('cápsula de 7 × 15 mm con copa cóncava: casquete más tramo cilíndrico', () => {
    const g = N.geometria({ forma: 'capsule', D: 7, L: 15, c: 1, land: 0.1, copa: 'concava' });
    const bi = 3.4, RW = (bi * bi + 1) / 2, seg = RW * RW * Math.acos((RW - 1) / RW) - (RW - 1) * Math.sqrt(2 * RW - 1);
    expect(g.A).toBeCloseTo(4 * 4 * 3.5 + Math.PI * 3.5 * 3.5, 9);
    expect(g.Vc).toBeCloseTo(Math.PI * (3 * bi * bi + 1) / 6 + 2 * 4 * seg, 9);
    expect(g.Vc).toBeCloseTo(55.56858, 4);
    expect(g.SAcara).toBeCloseTo(100.711, 3);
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
    expect(N.geometria({ forma: 'round', D: 10, c: 2, land: 0, copa: 'plana_bisel', ang: 10 }).ok).toBe(false);
  });
  it('oblongo: óvalo de cuatro arcos, área entre la elipse y el rectángulo', () => {
    const g = N.geometria({ forma: 'oblong', D: 8, L: 17, c: 0, land: 0, rSide: 30, rEnd: 3.7 });
    expect(g.ok).toBe(true);
    expect(g.A).toBeGreaterThan(Math.PI * 8.5 * 4);
    expect(g.A).toBeLessThan(17 * 8);
    expect(N.geometria({ forma: 'oblong', D: 8, L: 17, c: 0, land: 0 }).ok).toBe(false);
  });
  it('punzón plano redondo de 10 mm: área π·25', () => {
    const g = N.geometria({ forma: 'round', D: 10, c: 0, land: 0 });
    expect(g.ok).toBe(true);
    expect(g.A).toBeCloseTo(Math.PI * 25, 10);
    expect(g.Vc).toBeCloseTo(0, 12);
  });
  it('copa esférica: volumen del casquete πc²(3R − c)/3', () => {
    const D = 10, c = 1, R = (D * D / 4 + c * c) / (2 * c);
    const g = N.geometria({ forma: 'round', D, c, land: 0 });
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
    const g = N.geometria({ forma: 'round', D: 10, c: 0, land: 0 });
    expect(N.tensionDesdeFuerza(100, g, 3, 3).v).toBeCloseTo(200 / (Math.PI * 30), 12);
    expect(N.fuerzaRotura(N.tensionDesdeFuerza(100, g, 3, 3).v, g, 3, 3).v).toBeCloseTo(100, 9);
  });
  it('Pitt et al. (1988): ida y vuelta dentro de validez y vacío fuera de ella', () => {
    const g = N.geometria({ forma: 'round', D: 10, c: 1, land: 0 });
    const t = 4, W = 2;  // W/D = 0,2
    const s = N.tensionDesdeFuerza(150, g, t, W).v;
    expect(N.fuerzaRotura(s, g, t, W).v).toBeCloseTo(150, 9);
    expect(N.tensionDesdeFuerza(150, g, 6, 5).v).toBeNull(); // W/D = 0,5
  });
  it('cápsula: Pitt y Heasley (2013), ida y vuelta', () => {
    const g = N.geometria({ forma: 'capsule', D: 8, L: 18, c: 0, land: 0 });
    const F = N.fuerzaRotura(2, g, 5, 5);
    expect(F.ref).toContain('pittheasley2013');
    expect(N.tensionDesdeFuerza(F.v, g, 5, 5).v).toBeCloseTo(2, 9);
  });
  it('elipse: sin ecuación publicada verificada, vacío', () => {
    const g = N.geometria({ forma: 'ellipse', D: 8, L: 14, c: 0, land: 0 });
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

describe('geometría cápsula modificada', () => {
  it('rechaza radios que no cierran un contorno tangente', () => {
    expect(N.geometria({ forma: 'modcap', D: 8, L: 18, c: 0, land: 0, rSide: 5, rEnd: 3 }).ok).toBe(false);
  });
  it('área entre la elipse inscrita y el rectángulo', () => {
    const g = N.geometria({ forma: 'modcap', D: 8, L: 18, c: 0, land: 0, rSide: 20, rEnd: 3 });
    expect(g.A).toBeGreaterThan(Math.PI * 9 * 4);
    expect(g.A).toBeLessThan(18 * 8);
  });
});

describe('libro Excel', () => {
  it('genera un ZIP válido con las hojas', () => {
    const S = { tipo: 'mono', modo: 'fuerza', utillaje: { forma: 'round', D: 10, c: 0, land: 0 }, F: 12, capas: [{ nombre: 'C1', masa: 300, comps: [{ nombre: 'x', w: 100, rhoT: 1.5 }], heckel: { Py: 80, A: 0.6, Pmin: 50, Pmax: 250, tipo: 'in-die' }, er: 5, rd: {} }] };
    const b = (ctx as any).ExcelVivo.construir(S, N.comprimido(S), N, B, {});
    expect(b[0]).toBe(0x50); expect(b[1]).toBe(0x4b);
    const txt = new TextDecoder().decode(b);
    expect(txt).toContain('1-EXP(-(P_C1/Py_C1+AH_C1))');
    for (const hoja of ['Datos', 'Cálculo', 'Atributos', 'Comprimidos', 'Referencias']) expect(txt).toContain('name="' + hoja + '"');
    expect(txt).not.toContain('#REF!');
  });
});

describe('análisis de riesgos', () => {
  const de = (L: any[], t: string) => L.find((x: any) => x.incidencia.startsWith(t));
  it('presión de eyección = Fej / (π·D·h)', () => {
    const g = N.geometria({ forma: 'round', D: 10, c: 0, land: 0 });
    expect(N.presionEyeccion(100, g, 3).v).toBeCloseTo(100 / (Math.PI * 10 * 3), 12);
    expect(N.presionEyeccion(null, g, 3).v).toBeNull();
  });
  it('solo compara con criterios publicados', () => {
    const L = N.riesgos({ sigma: 1.2, eyeccion: [{ P: 100, pej: 2 }, { P: 200, pej: 3.4 }, { P: 250, pej: 2.9 }], ci: 18, srs: 40, multicapa: true, llenado: { hd: 12, tope: 13.5 }, friab: 0.3, disg: 20 });
    expect(de(L, 'Resistencia mecánica').estado).toBe('riesgo');
    expect(de(L, 'Eyección difícil').estado).toBe('riesgo');
    expect(de(L, 'Laminación o grieta').estado).toBe('aviso');
    expect(de(L, 'Variación de peso').estado).toBe('ok');
    expect(de(L, 'Llenado insuficiente').estado).toBe('ok');
    expect(de(L, 'Friabilidad').estado).toBe('ok');
    expect(de(L, 'Disgregación').estado).toBe('riesgo');
    expect(de(L, 'Capping').estado).toBe('sin criterio');
    expect(de(L, 'Pérdida de resistencia').estado).toBe('sin criterio');
    expect(de(L, 'Separación de capas').estado).toBe('sin criterio');
  });
  it('la profundidad de llenado no puede superar la leva menos el sobrellenado mínimo', () => {
    expect(de(N.riesgos({ llenado: { hd: 13.8, tope: 13.5 } }), 'Llenado insuficiente').estado).toBe('riesgo');
  });
  it('la presión de eyección a la presión de trabajo manda sobre la máxima del ensayo', () => {
    const e = de(N.riesgos({ pejTrabajo: 2.2, eyeccion: [{ P: 100, pej: 5 }] }), 'Eyección difícil');
    expect(e.estado).toBe('ok');
    expect(e.num).toBe(2.2);
  });
  it('la resistencia real de los comprimidos fabricados se declara como tal', () => {
    expect(de(N.riesgos({ sigma: 2.3, sigmaMedida: true }), 'Resistencia mecánica').detalle).toMatch(/real/);
    expect(de(N.riesgos({ sigma: 2.3 }), 'Resistencia mecánica').detalle).toMatch(/predicho/);
  });
  it('adherencia: una sola fila sin criterio y sin pedir ángulos de fricción; capping con la recuperación elástica axial', () => {
    const L = N.riesgos({ erAx: 4.13 });
    expect(L.filter((x: any) => x.incidencia === 'Adherencia a los punzones')).toHaveLength(1);
    expect(de(L, 'Adherencia').estado).toBe('sin criterio');
    expect(de(L, 'Adherencia').detalle).not.toMatch(/ángulo/);
    expect(de(L, 'Capping').indicador).toBe('Recuperación elástica axial');
    expect(de(L, 'Capping').valor).toBe('4,13 %');
  });
  it('sin datos: falta, nunca un valor', () => {
    const L = N.riesgos({});
    expect(de(L, 'Eyección difícil').estado).toBe('falta');
    expect(L.some((x: any) => x.estado === 'ok' || x.estado === 'riesgo')).toBe(false);
  });
});

describe('tiempos del ciclo de compresión (Muñoz-Ruiz et al., 1992)', () => {
  // Manesty Betapress del artículo: Dmt 228,6 mm, rodillos de 177,8 mm de diámetro; cabeza con plano de 1/2 pulgada y radio 7,9375 mm
  const base = { pcd: 228.6, rpm: 40, estaciones: 16, salidas: 1, rodSup: 177.8, rodInf: 177.8, desfase: 0, r2: 7.9375, plano: 12.7, Hd: 12, Ht: 4 };
  const k = 1.047e-4 * 40, r12 = 88.9 + 7.9375, x2 = 6.35, r3 = 114.3, tPl = Math.asin(x2 / r3) / k, v = Math.PI * 40 * 228.6 / 60;
  it('torreta: v = π·ω·Dmt (ec. 1), producción y tiempo por comprimido', () => {
    const t = N.tiempos(base);
    expect(t.v.v).toBeCloseTo(v, 9);
    expect(t.produccion.v).toBe(16 * 40 * 60);
    expect(t.vuelta.v).toBeCloseTo(1500, 9);
    expect(t.tComprimido.v).toBeCloseTo(60000 / (40 * 16), 9);
  });
  it('permanencia: arco del plano de la cabeza, igual a la ec. 3 con plano de 1/2 pulgada', () => {
    const td = N.tiempos(base).main.dwell.v;
    expect(td).toBeCloseTo(2 * tPl, 9);
    expect(Math.abs(td / (7.62e5 / (Math.PI * 40 * 228.6)) - 1)).toBeLessThan(2e-3);
  });
  it('consolidación: ec. 9 con rodillos iguales y sin desfase; cada punzón recorre (hd − ht)/2 (ec. 5)', () => {
    const t = N.tiempos(base).main, H = 4;
    const tc9 = Math.asin((Math.sqrt(r12 ** 2 - (r12 - H) ** 2) + x2) / r3) / k;   // del primer contacto al eje del rodillo
    expect(t.aproximacion.v).toBeCloseTo(tc9 - tPl, 6);
    expect(t.H1.v).toBeCloseTo(4, 6);
    expect(t.H2.v).toBeCloseTo(4, 6);
    expect(t.Smin.v).toBeCloseTo(4, 12);
    expect(t.vVert.v).toBeCloseTo(8 / (tc9 - tPl) * 1000, 3);
    expect(t.vMax.v).toBeGreaterThan(t.vVert.v);
  });
  it('rodillos distintos: H1 + H2 = hd − ht y el rodillo menor hace recorrer más a su punzón', () => {
    const t = N.tiempos({ ...base, pcd: 100, rodSup: 120, rodInf: 140 }).main;
    expect(t.H1.v + t.H2.v).toBeCloseTo(8, 6);
    expect(t.H2.v).toBeLessThan(t.H1.v);
  });
  it('desfase entre el rodillo superior y el inferior: acorta la permanencia en desfase/v', () => {
    const t = N.tiempos({ ...base, desfase: 3 }).main;
    expect(t.dwell.v).toBeCloseTo(2 * tPl - 3 / v * 1000, 9);
    expect(t.Smin.v).toBeCloseTo(4, 12);
    expect(t.H1.v + t.H2.v).toBeCloseTo(8, 6);
    expect(t.H1.v).not.toBeCloseTo(t.H2.v, 3);
  });
  it('sin desfase en la base de datos: calcula con los rodillos enfrentados y lo declara', () => {
    const t = N.tiempos({ ...base, desfase: undefined }).main;
    expect(t.aproximacion.v).toBeCloseTo(N.tiempos(base).main.aproximacion.v, 9);
    expect(t.aproximacion.nota).toMatch(/enfrentados/);
    expect(N.tiempos(base).main.aproximacion.nota).toBeUndefined();
  });
  it('descompresión: ec. 9 con la expansión en matriz de la recuperación elástica (Schönfeld et al., 2022, ec. 5)', () => {
    const A = Math.PI * 25, t = N.tiempos({ ...base, erIn: 5, areaPunta: A, vCopa: 0 });
    const dH = 4 * 5 / 95;
    expect(t.expansion.v).toBeCloseTo(dH, 12);
    const tD = Math.asin((Math.sqrt(r12 ** 2 - (r12 - dH / 2) ** 2) + x2) / r3) / k;
    expect(t.main.descompresion.v).toBeCloseTo(tD - tPl, 6);
    expect(t.main.contacto.v).toBeCloseTo(t.main.aproximacion.v + t.main.dwell.v + t.main.descompresion.v, 9);
  });
  it('precompresión: el lecho entra en la compresión principal con la distancia entre puntas de la precompresión', () => {
    const t = N.tiempos({ ...base, HtPre: 6, rodPreSup: 100, rodPreInf: 100, desfasePre: 0 });
    expect(t.pre.H1.v).toBeCloseTo(3, 6);
    expect(t.main.H1.v).toBeCloseTo(1, 6);
    expect(t.pre.descompresion.v).toBeNull();
  });
  it('tiempo entre precompresión y compresión principal: arco de la cuerda entre centros de rodillos', () => {
    expect(N.tiempos({ ...base, distPreMain: 60 }).tPreMain.v).toBeCloseTo(228.6 * Math.asin(60 / 228.6) / v * 1000, 9);
    expect(N.tiempos(base).tPreMain.v).toBeNull();
  });
  it('eyección: leva recta de inclinación α, velocidad vertical v·tan α', () => {
    const t = N.tiempos({ ...base, angEyec: 7, profInf: 5.6 }), tg = Math.tan(7 * Math.PI / 180);
    expect(t.vEyeccion.v).toBeCloseTo(v * tg, 9);
    expect(t.tEyeccion.v).toBeCloseTo(5.6 / (v * tg) * 1000, 9);
    expect(N.tiempos(base).tEyeccion.v).toBeNull();
  });
  it('llenado: tiempo bajo la boca del repartidor', () => {
    expect(N.tiempos({ ...base, arcoAlim: 127 }).tLlenado.v).toBeCloseTo(127 / v * 1000, 9);
  });
  it('sin datos no inventa: sin recuperación elástica no hay descompresión y sin alturas no hay consolidación', () => {
    expect(N.tiempos(base).main.descompresion.v).toBeNull();
    expect(N.tiempos({ ...base, Hd: null }).main.aproximacion.v).toBeNull();
    expect(N.tiempos({ ...base, r2: null }).main.aproximacion.v).toBeNull();
    expect(N.tiempos({ ...base, rodSup: null }).main.aproximacion.v).toBeNull();
    expect(N.tiempos({ ...base, rodSup: null }).main.dwell.v).toBeCloseTo(2 * tPl, 9);
  });
});

describe('resistencia a la tracción de la cápsula modificada', () => {
  it('Pitt y Heasley (2013) con la anchura como d', () => {
    const g = N.geometria({ forma: 'modcap', D: 8, L: 16, c: 1.2, land: 0, rSide: 20, rEnd: 3.5 });
    const t = 5, W = t - 2 * 1.2, k = 2.84 * t / 8 - 0.126 * t / W + 3.15 * W / 8 + 0.01;
    expect(N.tensionDesdeFuerza(150, g, t, W).v).toBeCloseTo((2 / 3) * 10 * 150 / (Math.PI * 64) / k, 9);
  });
});

describe('copa de doble radio', () => {
  it('reduce al casquete esférico en un círculo', () => {
    const e = N.geometria({ forma: 'ellipse', D: 10, L: 10, c: 1, land: 0 });
    expect(Math.abs(e.Vc / (Math.PI * (3 * 25 + 1) / 6) - 1)).toBeLessThan(0.005);
  });
  it('radios del eje menor y mayor distintos', () => {
    const g = N.geometria({ forma: 'modcap', D: 8, L: 16, c: 1.2, land: 0, rSide: 20, rEnd: 3.5 });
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
  const g = N.geometria({ forma: 'round', D: 10, c: 0, land: 0 });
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
  const g = N.geometria({ forma: 'round', D: 10, c: 0, land: 0 });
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

describe('posición de los punzones definida', () => {
  const A = Math.PI * 25, P = 10 * 1000 / A, SF = 1 - Math.exp(-(P / 80 + 0.6)), hIn = 300 / 1.5 / A / SF;
  const S = { tipo: 'mono', modo: 'posicion', hIn, utillaje: { forma: 'round', D: 10, c: 0, land: 0 },
    capas: [{ nombre: 'C1', masa: 300, comps: [{ nombre: 'x', w: 100, rhoT: 1.5 }], heckel: { Py: 80, A: 0.6, Pmin: 20, Pmax: 250, tipo: 'in-die' }, er: 5, rd: {} }] };
  it('recupera la fuerza con la que la altura de banda en matriz es la distancia entre puntas', () => {
    const R = N.comprimido(S);
    expect(R.Fprev.v).toBeCloseTo(10, 3);
    expect(R.capas[0].F.v).toBeCloseTo(10, 3);
    expect(R.capas[0].SFin.v).toBeCloseTo(SF, 4);
  });
  it('sin distancia entre puntas no calcula la fuerza', () => {
    expect(N.comprimido({ ...S, hIn: null }).Fprev.v).toBeNull();
  });
  it('la fuerza real tiene prioridad sobre la prevista', () => {
    const R = N.comprimido({ ...S, real: { F: 12 } });
    expect(R.capas[0].F.v).toBe(12);
    expect(R.capas[0].F.origen).toBe('medido');
    expect(R.capas[0].Fprev.v).toBeCloseTo(10, 3);
  });
});


describe('ajustes automáticos con los runs', () => {
  it('Heckel: el intervalo lineal es el tramo más amplio con R² ≥ 0,95 (Choi et al., 2010)', () => {
    // 5 puntos sobre una recta (Py = 100 MPa, A = 0,8) y uno muy desviado al principio (el ajuste con los seis no llega a R² 0,95)
    const P = [20, 60, 100, 140, 180, 220], D = P.map((p, i) => 1 - Math.exp(-(p / 100 + 0.8 + (i === 0 ? 2.5 : 0))));
    const a = N.ajusteHeckelAuto(P, D);
    expect(a.auto).toBe(true);
    expect(a.Pmin).toBe(60); expect(a.Pmax).toBe(220); expect(a.n).toBe(5); expect(a.total).toBe(6);
    expect(a.Py).toBeCloseTo(100, 6); expect(a.A).toBeCloseTo(0.8, 6); expect(a.r2).toBeGreaterThanOrEqual(0.95);
  });
  it('Heckel: con todos los puntos sobre la recta se usa el intervalo completo; con menos de tres puntos no hay ajuste', () => {
    const P = [50, 100, 150, 200], D = P.map(p => 1 - Math.exp(-(p / 120 + 0.7)));
    const a = N.ajusteHeckelAuto(P, D);
    expect(a.Pmin).toBe(50); expect(a.Pmax).toBe(200); expect(a.Py).toBeCloseTo(120, 6);
    expect(N.ajusteHeckelAuto([50, 100], [0.7, 0.8])).toBeNull();
  });
  it('recuperación elástica real: interpola entre runs y no extrapola', () => {
    const t = [[50, 3], [150, 5]];
    expect(N.erEn(t, 100)).toBeCloseTo(4, 9);
    expect(N.erEn(t, 50)).toBeCloseTo(3, 9);
    expect(N.erEn(t, 200)).toBeNull();
    expect(N.erEn(t, 20)).toBeNull();
    expect(N.erEn(4.2, 123)).toBe(4.2);
    expect(N.erEn(null, 100)).toBeNull();
  });
  it('expansión axial dada (espesor real − altura en matriz): entra en el tiempo de descompresión', () => {
    const base = { pcd: 228.6, rpm: 40, estaciones: 16, salidas: 1, rodSup: 177.8, rodInf: 177.8, desfase: 0, r2: 7.9375, plano: 12.7, Hd: 12, Ht: 4 };
    const sin = N.tiempos(base), con = N.tiempos({ ...base, dH: 0.15 });
    expect(sin.expansion.v).toBeNull();
    expect(sin.main.descompresion.v).toBeNull();
    expect(con.expansion.v).toBeCloseTo(0.15, 9);
    expect(con.main.descompresion.v).toBeGreaterThan(0);
    expect(con.main.contacto.v).toBeCloseTo(con.main.aproximacion.v + con.main.dwell.v + con.main.descompresion.v, 6);
  });
});
