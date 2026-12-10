import { /* CalendarClock, */ Wrench } from 'lucide-react';

export const TYPES_IMPORT = [
  // Plans préventifs : désactivé pour l'instant (le serveur sait toujours les importer)
  // {
  //   id: 'plans-preventifs',
  //   titre: 'Plans préventifs',
  //   Icone: CalendarClock,
  //   fichier: 'modele-plans-preventifs',
  //   colonnes: [
  //     { cle: 'code', entete: 'Code', alias: ['code', 'codeplan', 'reference', 'ref'], aide: 'Facultatif. Sert à mettre à jour un plan existant ; créé à partir du libellé s’il est vide.', exemple: 'PREV-DEFIB-3M' },
  //     { cle: 'libelle', entete: 'Libellé', requis: true, alias: ['libelle', 'intitule', 'designation', 'nom', 'operation', 'maintenance'], aide: 'Obligatoire pour un nouveau plan.', exemple: 'Contrôle trimestriel défibrillateur' },
  //     { cle: 'intervalleJours', entete: 'Intervalle (jours)', requis: true, alias: ['intervalle', 'intervallejours', 'periodicite', 'periodicitejours', 'frequence', 'frequencejours', 'tousles'], aide: 'Obligatoire. Nombre de jours entre deux interventions.', exemple: 90 },
  //     { cle: 'seuilAlerteJours', entete: 'Alerte avant (jours)', alias: ['alerte', 'alerteavant', 'seuilalerte', 'seuilalertejours', 'marge', 'prevenir'], aide: 'Inférieure à l’intervalle.', exemple: 10 },
  //     { cle: 'equipements', entete: 'Équipements', alias: ['equipement', 'equipements', 'immobilisation', 'immobilisations', 'appareil', 'appareils', 'numero', 'inventaire', 'codebarre'], aide: 'Numéro, code-barre, n° de pièce ou désignation exacte, séparés par « ; ». « Tous » = tout le parc.', exemple: '101; IMM-102' },
  //     { cle: 'lieu', entete: 'Lieu', alias: ['lieu', 'service', 'salle', 'emplacement', 'localisation'], aide: 'Code ou nom du lieu : le plan vaut pour les équipements de ce lieu.', exemple: '' },
  //     { cle: 'urgence', entete: 'Urgence', alias: ['urgence', 'priorite', 'urgencebon'], aide: '1 à 4, ou Faible, Normale, Haute, Critique.', exemple: 'Normale' },
  //     { cle: 'typeBon', entete: 'Type de bon', alias: ['typebon', 'type', 'typemaintenance', 'typedebon'], aide: 'Préventif (par défaut), Curatif, Correctif, Installation, Autre.', exemple: 'Préventif' },
  //     { cle: 'baseRecalcul', entete: 'Calcul de la prochaine date', alias: ['baserecalcul', 'calcul', 'prochainedate', 'calculdelaprochainedate', 'base'], aide: 'Date réelle (par défaut) ou Échéance théorique.', exemple: 'Date réelle' },
  //     { cle: 'gamme', entete: 'Gamme', alias: ['gamme', 'gammeintervention', 'procedure', 'codegamme'], aide: 'Code ou libellé d’une gamme validée.', exemple: '' },
  //     { cle: 'actif', entete: 'Actif', alias: ['actif', 'active', 'etat', 'enservice'], aide: 'Oui (par défaut) ou Non.', exemple: 'Oui' },
  //   ],
  // },
  {
    id: 'codes-panne',
    titre: 'Codes panne',
    Icone: Wrench,
    fichier: 'modele-codes-panne',
    colonnes: [
      { cle: 'code', entete: 'Code', requis: true, alias: ['code', 'codepanne', 'reference', 'ref'], aide: 'Obligatoire, 30 caractères au plus. Un code existant est mis à jour.', exemple: 'FLU-CIRCUIT' },
      { cle: 'libelle', entete: 'Libellé', requis: true, alias: ['libelle', 'intitule', 'designation', 'description', 'panne'], aide: 'Obligatoire pour un nouveau code.', exemple: 'Fuite sur le circuit patient' },
      { cle: 'categorie', entete: 'Catégorie', alias: ['categorie', 'famillepanne', 'groupe', 'nature'], aide: 'Électrique, Mécanique, Fluides…', exemple: 'Fluides' },
      { cle: 'motsCles', entete: 'Mots-clés', alias: ['motscles', 'motcle', 'cles', 'synonymes', 'symptomes'], aide: 'Mots des réclamations qui suggèrent ce code, séparés par des virgules.', exemple: 'fuite, circuit, tuyau' },
      { cle: 'familles', entete: 'Familles d’équipements', alias: ['familles', 'famille', 'famillesequipements', 'famillesdequipements', 'famillearticle'], aide: 'Noms ou numéros des familles, séparés par « ; ». Vide = toutes.', exemple: '' },
      { cle: 'actif', entete: 'Actif', alias: ['actif', 'active', 'etat'], aide: 'Oui (par défaut) ou Non.', exemple: 'Oui' },
    ],
  },
];
