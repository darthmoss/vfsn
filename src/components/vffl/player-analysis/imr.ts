/**
 * Individuals & Moving Range (IMR / XmR) control-chart math.
 *
 * For a series of individual observations x_1..x_n (nulls ignored):
 *   Mean (X̄)        = Σ x_i / n
 *   Moving Range    = MR_i = |x_i − x_{i−1}|          (i = 2..n, consecutive non-null values)
 *   MR̄             = Σ MR_i / (n − 1)
 *   σ̂ (process σ)   = MR̄ / d2,  where d2 = 1.128 (bias constant for subgroup size 2)
 *   UCL             = X̄ + 2σ̂
 *   LCL             = X̄ − 2σ̂   (clamped at 0 for stats that can never be negative)
 */
export const IMR_D2 = 1.128;
export type ImrSigmaMultiplier = 1 | 1.5 | 2;
export const IMR_SIGMA_OPTIONS: readonly ImrSigmaMultiplier[] = [1, 1.5, 2] as const;
export const IMR_SIGMA_MULTIPLIER: ImrSigmaMultiplier = 1;

export interface ImrStats {
  mean: number;
  sigma: number;
  ucl: number;
  lcl: number;
  n: number;
}

export function computeImr(
  values: ReadonlyArray<number | null | undefined>,
  nonNegative: boolean,
  sigmaMultiplier: ImrSigmaMultiplier = IMR_SIGMA_MULTIPLIER
): ImrStats | null {
  const xs = values.filter(
    (v): v is number => v !== null && v !== undefined && Number.isFinite(v)
  );
  if (xs.length === 0) return null;

  const mean = xs.reduce((s, v) => s + v, 0) / xs.length;

  let mrSum = 0;
  for (let i = 1; i < xs.length; i++) mrSum += Math.abs(xs[i] - xs[i - 1]);
  const mrBar = xs.length > 1 ? mrSum / (xs.length - 1) : 0;
  const sigma = mrBar / IMR_D2;

  const ucl = mean + sigmaMultiplier * sigma;
  const rawLcl = mean - sigmaMultiplier * sigma;
  const lcl = nonNegative ? Math.max(0, rawLcl) : rawLcl;

  return { mean, sigma, ucl, lcl, n: xs.length };
}
