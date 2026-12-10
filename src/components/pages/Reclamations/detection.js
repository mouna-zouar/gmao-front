import { t } from '../../../i18n';
import authService from '../../../services/Authservice';
import { SOURCE_AUTOMATIQUE } from '../../../constants/FicheIntervention';

/*
 * Réclamations créées par le GMAO lui-même (alertes machines, maintenance conditionnelle) :
 * badge « Automatique · … » et bloc « Détection automatique » de la fiche.
 */

export const ORIGINES_DETECTION = {
  ALERTE: 'Alerte machine',
  CONDITIONNELLE: 'Maintenance conditionnelle',
  CUBIX: 'Panne déclarée dans Cubix',
  REMPLACEMENT: 'Remplacement',
};

export const DECLENCHEURS_REMPLACEMENT = { REFUS: 'Remise en service refusée', CLOTURE: 'Bon clôturé sans remise en service' };

export const ETATS_APRES = { 0: 'Fonctionnel', 1: 'Fonctionnel avec problème', 2: 'En panne', 3: 'À changer', 4: 'Hors service' };

/** Avis « réparer ou remplacer » du GMAO. */
export const AVIS_REMPLACEMENT = { REMPLACER: 'Remplacer', PLANIFIER: 'Remplacer bientôt', SURVEILLER: 'Réparer en surveillant', REPARER: 'Réparer' };

export const NIVEAUX_ALERTE = { CRITIQUE: 'Critique', ALERTE: 'Alerte', INFO: 'Info' };

export const estAutomatique = (r) => Number(r?.sourceInformation) === SOURCE_AUTOMATIQUE;

/** Réclamation automatique encore « Nouveau » : elle attend d'être validée ou rejetée. */
export const estAValider = (r) => estAutomatique(r) && Number(r?.etat ?? 0) === 0;

export function lireDetection(r) {
  if (!r?.detection) return null;
  try {
    const d = typeof r.detection === 'string' ? JSON.parse(r.detection) : r.detection;
    return d && typeof d === 'object' ? d : null;
  } catch {
    return null;
  }
}

/**
 * Bons à l'origine d'une réclamation automatique (ex. remise en service refusée) : le bon noté à la création et
 * celui de chaque occurrence, avec leurs constats. Pas les bons liés à la réclamation (créés à sa prise en charge).
 */
export function bonsOrigine(r) {
  const d = lireDetection(r);
  if (!d) return [];
  const parBon = new Map();
  const ajouter = (bonId, bonNum, occurrence) => {
    if (bonId == null) return;
    const cle = Number(bonId);
    if (!parBon.has(cle)) parBon.set(cle, { bonId: cle, bonNum: bonNum || null, constats: [] });
    const e = parBon.get(cle);
    if (!e.bonNum && bonNum) e.bonNum = bonNum;
    if (occurrence) e.constats.push(occurrence);
  };
  const premier = d.details?.bonId;
  ajouter(premier, d.details?.bonNum, null);
  (Array.isArray(d.dernieres) ? d.dernieres : []).forEach((o) => {
    // anciennes occurrences sans bon noté : celles du bon de départ
    ajouter(o.bonId ?? premier, o.bonNum ?? (o.bonId == null ? d.details?.bonNum : null), o);
  });
  return [...parBon.values()];
}

export const libelleOrigine = (r) => {
  const o = lireDetection(r)?.origine;
  return o ? t(ORIGINES_DETECTION[o] || o) : '';
};

/** Auteur des actions (comme dans ReclamationActions). */
export function auteur() {
  const u = authService.getCurrentUser();
  const id = u?.personnelId ?? u?.personnel?.id ?? u?.userId ?? null;
  return {
    auteurId: id != null ? Number(id) : null,
    auteurNom: u?.userNom || [u?.prenom, u?.nom].filter(Boolean).join(' ') || u?.login || null,
  };
}

