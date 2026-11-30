import authService from '../../../../services/Authservice';
import { t } from '../../../../i18n';

export const TYPE_QUOTIDIEN = 0;
export const TYPE_DEPART = 1;
export const TYPE_RETOUR = 2;

export const TYPES_CONTROLE = {
  [TYPE_QUOTIDIEN]: 'Contrôle quotidien',
  [TYPE_DEPART]: 'État des lieux de départ',
  [TYPE_RETOUR]: 'État des lieux de retour',
};

export const RESULTATS = {
  0: { label: 'Conforme', ton: 'vert' },
  1: { label: 'Défaut mineur', ton: 'ambre' },
  2: { label: 'Bloquant', ton: 'rouge' },
};

/** critique = un défaut sur ce point bloque le véhicule. */
export const CHECKLIST = [
  { groupe: 'Extérieur', points: [
    { cle: 'carrosserie', libelle: 'Carrosserie' },
    { cle: 'pare_brise', libelle: 'Pare-brise et vitres' },
    { cle: 'retroviseurs', libelle: 'Rétroviseurs' },
    { cle: 'essuie_glaces', libelle: 'Essuie-glaces' },
  ] },
  { groupe: 'Pneumatiques', points: [
    { cle: 'pneus', libelle: 'État et pression des pneus', critique: true },
    { cle: 'roue_secours', libelle: 'Roue de secours' },
  ] },
  { groupe: 'Éclairage', points: [
    { cle: 'feux', libelle: 'Feux avant et arrière', critique: true },
    { cle: 'clignotants', libelle: 'Clignotants', critique: true },
    { cle: 'feux_stop', libelle: 'Feux stop', critique: true },
  ] },
  { groupe: 'Mécanique', points: [
    { cle: 'freins', libelle: 'Freins', critique: true },
    { cle: 'direction', libelle: 'Direction', critique: true },
    { cle: 'niveaux', libelle: 'Niveaux (huile, refroidissement, frein)', critique: true },
    { cle: 'fuites', libelle: 'Absence de fuite', critique: true },
    { cle: 'voyants', libelle: 'Voyants du tableau de bord' },
  ] },
  { groupe: 'Sécurité', points: [
    { cle: 'ceintures', libelle: 'Ceintures de sécurité', critique: true },
    { cle: 'klaxon', libelle: 'Klaxon' },
    { cle: 'extincteur', libelle: 'Extincteur' },
    { cle: 'triangle_gilet', libelle: 'Triangle et gilet' },
    { cle: 'trousse_secours', libelle: 'Trousse de secours' },
  ] },
  { groupe: 'Documents de bord', points: [
    { cle: 'carte_grise', libelle: 'Carte grise' },
    { cle: 'assurance', libelle: 'Attestation d’assurance' },
    { cle: 'vignette', libelle: 'Vignette' },
    { cle: 'visite_technique', libelle: 'Visite technique' },
  ] },
  { groupe: 'Habitacle', points: [
    { cle: 'proprete', libelle: 'Propreté' },
  ] },
];

export const ZONES_DOMMAGE = ['Avant', 'Arrière', 'Côté gauche', 'Côté droit', 'Toit', 'Pare-brise', 'Intérieur', 'Autre'];

export const pointsInitiaux = () => CHECKLIST.flatMap((g) => g.points.map((p) => ({
  cle: p.cle, groupe: g.groupe, libelle: p.libelle, critique: Boolean(p.critique), statut: 'OK', commentaire: '',
})));

export const lireJson = (texte) => {
  if (!texte) return [];
  try { const v = JSON.parse(texte); return Array.isArray(v) ? v : []; } catch { return []; }
};

export const evaluer = (points, dommages) => {
  let r = 0;
  points.forEach((p) => { if (p.statut === 'DEFAUT') r = Math.max(r, p.critique ? 2 : 1); });
  if (dommages.some((d) => d.nouveau !== false)) r = Math.max(r, 1);
  return r;
};

export const libelleCarburant = (n) => (n == null ? '—' : `${n}/8`);
export const libelleType = (type) => t(TYPES_CONTROLE[type] || 'Contrôle');

export const auteurControle = () => {
  const u = authService.getCurrentUser() || {};
  return { personnelCreationId: u.personnelId ?? u.userId ?? null, personnelCreationNom: u.userNom || u.login || null };
};
