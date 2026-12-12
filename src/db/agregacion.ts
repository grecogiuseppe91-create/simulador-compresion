/* Síntesis de varias mediciones de un mismo parámetro en un valor de biblioteca.
   - 1 medición: se usa tal cual (IC95 = ±1,96·u si hay incertidumbre).
   - Todas con incertidumbre: media ponderada por la inversa de la varianza; si la Q de Cochran
     indica heterogeneidad (τ² > 0), modelo de efectos aleatorios de DerSimonian y Laird (1986).
   - Alguna sin incertidumbre: media aritmética, IC95 con t de Student si k ≥ 2. */
import type { MetodoAgregacion } from './tipos';

export interface Dato { id: string; valor: number; u: number | null; }
export interface Sintesis { valor: number; ic95_inf: number | null; ic95_sup: number | null; metodo: MetodoAgregacion; tau2?: number; Q?: number; }

const T975 = [NaN, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045, 2.042];
const t975 = (gl: number): number => (gl < T975.length ? T975[gl] : 1.96);

export function sintetizar(datos: Dato[]): Sintesis {
  const k = datos.length;
  if (k === 0) throw new Error('sin mediciones que sintetizar');
  if (k === 1) {
    const { valor, u } = datos[0];
    return { valor, ic95_inf: u != null ? valor - 1.96 * u : null, ic95_sup: u != null ? valor + 1.96 * u : null, metodo: 'unico' };
  }
  if (datos.every((d) => d.u != null && d.u > 0)) {
    const w = datos.map((d) => 1 / (d.u! * d.u!));
    const sw = w.reduce((a, b) => a + b, 0);
    const fijo = datos.reduce((a, d, i) => a + w[i] * d.valor, 0) / sw;
    const Q = datos.reduce((a, d, i) => a + w[i] * (d.valor - fijo) ** 2, 0);
    const C = sw - w.reduce((a, b) => a + b * b, 0) / sw;
    const tau2 = Math.max(0, (Q - (k - 1)) / C);
    if (tau2 === 0) {
      const se = Math.sqrt(1 / sw);
      return { valor: fijo, ic95_inf: fijo - 1.96 * se, ic95_sup: fijo + 1.96 * se, metodo: 'inversa_varianza', tau2, Q };
    }
    const wr = datos.map((d) => 1 / (d.u! * d.u! + tau2));
    const swr = wr.reduce((a, b) => a + b, 0);
    const mr = datos.reduce((a, d, i) => a + wr[i] * d.valor, 0) / swr;
    const se = Math.sqrt(1 / swr);
    return { valor: mr, ic95_inf: mr - 1.96 * se, ic95_sup: mr + 1.96 * se, metodo: 'dersimonian_laird', tau2, Q };
  }
  const m = datos.reduce((a, d) => a + d.valor, 0) / k;
  const s = Math.sqrt(datos.reduce((a, d) => a + (d.valor - m) ** 2, 0) / (k - 1));
  const h = t975(k - 1) * s / Math.sqrt(k);
  return { valor: m, ic95_inf: m - h, ic95_sup: m + h, metodo: 'media' };
}
