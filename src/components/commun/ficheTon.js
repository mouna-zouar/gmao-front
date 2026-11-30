/* Couleurs des constantes métier (red, amber…) → tons des Badge (rouge, ambre…). */
const COULEUR_VERS_TON = {
  red: 'rouge', rouge: 'rouge', amber: 'ambre', ambre: 'ambre', yellow: 'ambre', orange: 'orange',
  green: 'vert', vert: 'vert', emerald: 'vert', blue: 'bleu', bleu: 'bleu', indigo: 'bleu', sky: 'bleu',
  teal: 'teal', cyan: 'teal', violet: 'violet', purple: 'violet', slate: 'gris', gray: 'gris', gris: 'gris',
};
export const tonDepuisCouleur = (c) => COULEUR_VERS_TON[c] || 'gris';
