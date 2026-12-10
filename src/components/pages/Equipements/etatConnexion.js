import { t } from '../../../i18n';
import { ilYa } from '../../ui/Veille/Veille';

const TON_LIAISON = { OK: 'vert', ALERTE: 'orange', ERREUR: 'rouge', ABSENT: 'rouge', ATTENTE: 'bleu', NON_SUIVIE: 'gris' };

const nombre = (v) => (v == null ? '' : Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 }));

/**
 * État de connexion d'un équipement, à partir de sa connexion réseau (IP) et de ses liaisons d'agent.
 * Rend { cle, ton, label, detail, rang } — rang : ordre de tri (les problèmes d'abord).
 */
export function etatConnexion(connexion, liaisons = []) {
  const actives = (liaisons || []).filter((l) => l && l.actif !== false);
  const liaison = [...actives].sort((a, b) => String(b.derniereLecture || '').localeCompare(String(a.derniereLecture || '')))[0];
  const mesure = liaison && liaison.derniereValeur != null ? `${nombre(liaison.derniereValeur)} ${liaison.unite || ''}`.trim() : null;
  const detailAgent = liaison
    ? [t('agent {a}', { a: liaison.agentNom || '—' }), mesure, liaison.derniereLecture ? t('mesure {d}', { d: ilYa(liaison.derniereLecture) }) : null].filter(Boolean).join(' · ')
    : null;

  if (connexion?.horsLigneDepuis) {
    return { cle: 'HORS_LIGNE', ton: 'rouge', rang: 0, label: t('Hors ligne'),
      detail: [t('depuis {d}', { d: ilYa(connexion.horsLigneDepuis) }), connexion.adresseIp, detailAgent].filter(Boolean).join(' · ') };
  }
  if (liaison && ['ERREUR', 'ABSENT'].includes(liaison.dernierEtat)) {
    return { cle: 'AGENT_ERREUR', ton: 'rouge', rang: 1, label: t('Agent en erreur'), detail: detailAgent };
  }
  if (connexion?.surveillee && connexion.derniereVerification) {
    return { cle: 'EN_LIGNE', ton: 'vert', rang: 2, label: t('En ligne'),
      detail: [connexion.adresseIp, t('vérifiée {d}', { d: ilYa(connexion.derniereVerification) }), detailAgent].filter(Boolean).join(' · ') };
  }
  if (liaison) {
    return { cle: 'AGENT', ton: TON_LIAISON[liaison.dernierEtat] || 'bleu', rang: 3, label: t('Agent'), detail: detailAgent };
  }
  if (connexion) {
    return { cle: 'IP', ton: 'gris', rang: 4, label: t('IP non surveillée'), detail: connexion.adresseIp };
  }
  return { cle: 'AUCUNE', ton: 'gris', rang: 5, label: t('Non relié'), detail: null };
}
