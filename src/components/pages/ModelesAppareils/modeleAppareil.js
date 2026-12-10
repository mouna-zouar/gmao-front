import { t } from '../../../i18n';

const SERIE = ['USB', 'RS232', 'BLUETOOTH'];
const RESEAU = ['MQTT', 'HL7', 'BACNET', 'OPCUA', 'SNMP'];

/** Ce qu'il faut saisir par équipement pour appliquer ce modèle. */
export function besoinsModele(modele) {
  const ls = modele?.liaisons || [];
  const modbus = (l) => l.type === 'RS485' || l.type === 'ALARMES';
  const tcp = (l) => modbus(l) && String(l.transport || '').toUpperCase() === 'TCP';
  return {
    hote: ls.some((l) => RESEAU.includes(l.type) || tcp(l)),
    port: ls.some((l) => SERIE.includes(l.type) || (modbus(l) && !tcp(l))),
    esclave: ls.some(modbus),
    zigbee: ls.some((l) => l.type === 'ZIGBEE'),
  };
}

export const normeTexte = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Modèle de la bibliothèque pour cette marque et ce modèle (ou null). */
export function modelePour(modeles, marque, modele) {
  const a = normeTexte(marque);
  const b = normeTexte(modele);
  if (!a && !b) return null;
  return (modeles || []).find((m) => (normeTexte(m.marque) || normeTexte(m.modele)) && normeTexte(m.marque) === a && normeTexte(m.modele) === b) || null;
}

export const nomModele = (m) => m?.libelle || [m?.marque, m?.modele].filter(Boolean).join(' ') || t('Modèle sans nom');

export const MODES_REGLE = { SEUIL: 'Seuil (moyenne)', TENDANCE: 'Tendance', COMPTEUR: 'Compteur' };
export const OPERATEURS = { SUP: 'au-dessus de', INF: 'en dessous de' };
