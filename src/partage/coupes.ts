const VOYELLE = /^(a|e|i|o|u|y|é|è|ê|ou|on|an|in|un|eu|oi|oin|au|ai)/
/** Dans l'enregistrement d'un mot entier, à quelle seconde commence chaque syllabe ? Estimation : la part de chaque son, puis le creux de volume le plus proche. */
export function coupes(son: Float32Array, freq: number, ph: string[]): number[] {
  const h = Math.round(freq * 0.01), n = Math.floor(son.length / h), vol = new Float32Array(n)
  let max = 0
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * h; k < (i + 1) * h; k++) s += son[k] * son[k]; vol[i] = Math.sqrt(s / h); if (vol[i] > max) max = vol[i] }
  let de = 0, a = n - 1
  while (de < a && vol[de] < max * 0.05) de++
  while (a > de && vol[a] < max * 0.05) a--
  const poids = ph.map((p, i) => p.split('.').reduce((t, x) => t + (VOYELLE.test(x) ? 1.3 : 1), 0) * (i === ph.length - 1 ? 1.3 : 1)), total = poids.reduce((x, y) => x + y, 0)
  const r = [0]; let p = 0
  for (let i = 1; i < ph.length; i++) {
    p += poids[i - 1]
    const vise = de + (a - de) * p / total; let mieux = Math.round(vise), note = Infinity
    for (let k = Math.max(de + 3, Math.round(vise) - 8); k <= Math.min(a - 3, Math.round(vise) + 8); k++) { const v = (vol[k - 1] + vol[k] + vol[k + 1]) / (3 * max) + Math.abs(k - vise) * 0.03; if (v < note) { note = v; mieux = k } }
    r.push(Math.max(r[i - 1] + 0.05, mieux * h / freq))
  }
  return r
}
