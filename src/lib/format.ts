/** Prix en francs CFA (FCFA), sans décimales : « 32 500 FCFA ». */
const fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export const price = (n: number) => `${fmt.format(Math.round(n)).replace(/\u202f|\u00a0/g, '\u00a0')}\u00a0FCFA`;
