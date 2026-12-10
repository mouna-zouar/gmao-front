/*
 * Paramètres › Automatisation › « Tout ce que le GMAO fait seul » : chaque traitement automatique sur une ligne,
 * avec son interrupteur (Oui / Non) ou son mode (Désactivé / À valider / Bon direct), et un lien vers ses réglages détaillés.
 * Ce sont les mêmes paramètres que dans leurs rubriques : rien n'est dupliqué côté serveur.
 */
export const CATEGORIES_AUTOMATISMES = [
  {
    titre: 'Création automatique des réclamations',
    aide: 'Le GMAO crée lui-même la réclamation ; une personne la valide (prise en charge → bon) ou la rejette.',
    lignes: [
      { cle: 'detection.alerte.critique.mode', rubrique: 'detection' },
      { cle: 'detection.alerte.alerte.mode', rubrique: 'detection' },
      { cle: 'detection.alerte.info.mode', rubrique: 'detection' },
      { cle: 'detection.conditionnelle.mode', rubrique: 'detection' },
      { cle: 'detection.cubix.mode', rubrique: 'detection' },
    ],
  },
  {
    titre: 'Maintenance planifiée',
    aide: 'Bons préventifs créés selon le calendrier ou l’état réel des équipements.',
    lignes: [
      { cle: 'planif.equipement_echeances.actif', rubrique: 'preventif' },
      { cle: 'planif.maintenance_conditionnelle.actif', rubrique: 'preventif' },
    ],
  },
  {
    titre: 'Analyses et alertes',
    aide: 'Surveillances qui tournent seules et préviennent par notification.',
    lignes: [
      { cle: 'planif.anomalies.actif', rubrique: 'planif' },
      { cle: 'planif.blocages.actif', rubrique: 'planif' },
      { cle: 'planif.sla_depassements.actif', rubrique: 'planif' },
      { cle: 'planif.parc_echeances.actif', rubrique: 'planif' },
      { cle: 'lecture.relance.actif', rubrique: 'lecture' },
      { cle: 'lecture.notifier_lecture', rubrique: 'lecture' },
    ],
  },
  {
    titre: 'Cubix',
    aide: 'Échanges automatiques avec Cubix.',
    lignes: [
      { cle: 'cubix.etat_fonc.actif', rubrique: 'cubix_etat' },
    ],
  },
  {
    titre: 'Répartition automatique du planning',
    aide: 'Types de bons que la répartition automatique distribue aux techniciens.',
    lignes: [
      { cle: 'repartition.type.curatif', rubrique: 'repartition' },
      { cle: 'repartition.type.correctif', rubrique: 'repartition' },
      { cle: 'repartition.type.preventif', rubrique: 'repartition' },
      { cle: 'repartition.type.installation', rubrique: 'repartition' },
      { cle: 'repartition.type.autre', rubrique: 'repartition' },
    ],
  },
];

export const CLES_AUTOMATISMES = new Set(CATEGORIES_AUTOMATISMES.flatMap((c) => c.lignes.map((l) => l.cle)));

/** Un automatisme est actif quand son interrupteur est sur Oui ou son mode n'est pas « Désactivé ». */
export const automatismeActif = (param, valeur) => (param?.type === 'CHOIX' ? valeur !== 'DESACTIVE' : valeur === 'true');
