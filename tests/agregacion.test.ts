import { describe, it, expect } from 'vitest';
import { sintetizar } from '../src/db/agregacion';

describe('síntesis de mediciones', () => {
  it('DerSimonian-Laird amplía el intervalo cuando hay heterogeneidad', () => {
    const d = [{ id: 'a', valor: 60, u: 1 }, { id: 'b', valor: 70, u: 1 }, { id: 'c', valor: 65, u: 1 }];
    const s = sintetizar(d);
    expect(s.metodo).toBe('dersimonian_laird');
    // Q = 50, C = 3 − 3/3 = 2, τ² = (50 − 2)/2 = 24
    expect(s.Q).toBeCloseTo(50, 10);
    expect(s.tau2).toBeCloseTo(24, 10);
    expect(s.valor).toBeCloseTo(65, 10);
    expect(s.ic95_sup! - s.valor).toBeCloseTo(1.96 * Math.sqrt(25 / 3), 10);
  });
  it('sin incertidumbres usa la media con t de Student', () => {
    const s = sintetizar([{ id: 'a', valor: 1, u: null }, { id: 'b', valor: 3, u: null }]);
    expect(s.metodo).toBe('media');
    expect(s.valor).toBe(2);
    expect(s.ic95_sup! - 2).toBeCloseTo(12.706 * Math.SQRT2 / Math.SQRT2, 3);
  });
});
