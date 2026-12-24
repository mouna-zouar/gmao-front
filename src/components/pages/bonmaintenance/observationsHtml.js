import { echapperHtml, htmlUtile, texteSeulHtml } from './editeurHtml';

export const estHtml = (v) => /<[a-z][\s\S]*>/i.test(v || '');

export const versHtml = (v) => (!v ? '' : estHtml(v)
  ? v
  : echapperHtml(v).split('\n').map((l) => `<p>${l || '<br>'}</p>`).join(''));

export const observationsAEnvoyer = (v) => htmlUtile(v || '') || null;

export const texteObservations = (v) => (estHtml(v) ? texteSeulHtml(v) : (v || ''));
