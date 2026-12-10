import { ArrowLeftRight, Bell, Gauge, RefreshCw, Replace, Settings2, UserCheck } from 'lucide-react';

/*
 * Paramètres › Réclamations › « Création automatique des réclamations » : réglages rangés en onglets,
 * avec un libellé et une aide courts (une ligne). Les réglages restent ceux du serveur (mêmes clés).
 */
export const ONGLETS_DETECTION = [
  {
    cle: 'alertes', label: 'Alertes machines', icone: Bell,
    lignes: [
      { cle: 'detection.alerte.critique.mode', libelle: 'Alerte « Critique »', aide: 'Alarme grave envoyée par l’agent.' },
      { cle: 'detection.alerte.alerte.mode', libelle: 'Alerte « Alerte »', aide: 'Alarme à surveiller.' },
      { cle: 'detection.alerte.info.mode', libelle: 'Alerte « Info »', aide: 'Simple information.' },
    ],
  },
  {
    cle: 'conditionnelle', label: 'Maintenance conditionnelle', icone: Gauge,
    lignes: [
      { cle: 'detection.conditionnelle.mode', libelle: 'Règle atteinte', aide: 'Seuil, tendance ou compteur d’une sonde dépassé.' },
    ],
  },
  {
    cle: 'cubix', label: 'Pannes Cubix', icone: RefreshCw,
    lignes: [
      { cle: 'detection.cubix.mode', libelle: 'Panne déclarée dans Cubix', aide: 'Équipement passé « En panne » dans Cubix.' },
      { cle: 'detection.cubix.intervalle_minutes', libelle: 'Fréquence de lecture', aide: 'Lecture de l’état des équipements dans Cubix.' },
    ],
  },
  {
    cle: 'remplacement', label: 'Remplacement', icone: Replace,
    lignes: [
      { cle: 'detection.remplacement.mode', libelle: 'Remplacement de l’équipement', aide: 'Après une remise en service refusée.' },
      { cle: 'detection.remplacement.declencheur', libelle: 'Déclencher sur', aide: 'Au refus, ou seulement à la clôture du bon.' },
      { cle: 'detection.remplacement.plan_renouvellement', libelle: 'Inscrire au plan de renouvellement', aide: 'À la validation, pour l’année en cours.' },
    ],
  },
  {
    cle: 'pret', label: 'Prêt', icone: ArrowLeftRight,
    lignes: [
      { cle: 'detection.pret.mode', libelle: 'Prêt pendant une réparation', aide: 'Équipement libre de la même famille.' },
      { cle: 'detection.pret.delai_en_cours_jours', libelle: 'Délai bon en cours', aide: 'Avant de proposer un prêt (0 = tout de suite).' },
      { cle: 'detection.pret.delai_suspendu_jours', libelle: 'Délai bon suspendu', aide: 'Avant de proposer un prêt (0 = tout de suite).' },
      { criticites: true, libelle: 'Criticités concernées', aide: 'Équipements pour lesquels un prêt est proposé.' },
      { cle: 'detection.pret.recherche', libelle: 'Où chercher l’équipement', aide: 'Même service d’abord, ou toute la famille.' },
      { cle: 'detection.pret.duree_jours', libelle: 'Durée du prêt', aide: 'Si le bon n’a pas de date de fin.' },
    ],
  },
  {
    cle: 'affectation', label: 'Affectation', icone: UserCheck,
    lignes: [
      { cle: 'detection.affectation.mode', libelle: 'Affectation automatique', aide: 'Technicien choisi selon formations, historique et charge.' },
      { cle: 'detection.affectation.portee', libelle: 'Réclamations concernées', aide: 'Toutes, ou seulement celles créées par le GMAO.' },
      { cle: 'detection.affectation.urgence_min', libelle: 'Urgence minimale', aide: 'Affecter automatiquement à partir de cette urgence.' },
    ],
  },
  {
    cle: 'general', label: 'Général', icone: Settings2,
    lignes: [
      { cle: 'detection.repit_heures', libelle: 'Délai de répit', aide: 'Après une clôture ou un rejet, pas de nouvelle réclamation identique.' },
    ],
  },
];

export const CRITICITES_PRET = ['C1', 'C2', 'C3', 'C4'];
export const cleCriticitePret = (c) => `detection.pret.criticite.${c}`;
