import { GraduationCap, PackageOpen, Power, ShieldCheck, Wrench } from 'lucide-react';

// Les 5 étapes du dossier d'installation, validées dans l'ordre.
// checklist : tous les points doivent être cochés pour valider ; resultat : conforme / non conforme obligatoire.
export const ETAPES_INSTALLATION = [
  {
    cle: 'reception', label: 'Réception', icone: PackageOpen,
    description: 'Contrôle de la livraison et des documents fournis.',
    checklist: [
      { cle: 'colis', label: 'Colis intact, sans dommage visible' },
      { cle: 'commande', label: 'Matériel conforme à la commande (modèle, quantité)' },
      { cle: 'accessoires', label: 'Accessoires et consommables présents' },
      { cle: 'manuel', label: 'Manuel d’utilisation fourni' },
      { cle: 'ce', label: 'Marquage CE ou certificat de conformité fourni' },
    ],
    champs: [
      { nom: 'dateLivraison', label: 'Date de livraison', type: 'date' },
      { nom: 'bonLivraison', label: 'N° du bon de livraison', type: 'texte' },
      { nom: 'numSerie', label: 'N° de série', type: 'texte' },
      { nom: 'fournisseur', label: 'Fournisseur', type: 'texte' },
    ],
    resultat: true,
  },
  {
    cle: 'installation', label: 'Installation', icone: Wrench,
    description: 'Mise en place à l’emplacement définitif et raccordements.',
    checklist: [
      { cle: 'emplacement', label: 'Installé à son emplacement définitif' },
      { cle: 'electricite', label: 'Raccordement électrique vérifié (prise, terre)' },
      { cle: 'fluides', label: 'Fluides médicaux raccordés, ou sans objet' },
      { cle: 'reseau', label: 'Réseau ou agent de terrain raccordé, ou sans objet' },
      { cle: 'poste', label: 'Fixation et ergonomie du poste vérifiées' },
    ],
    champs: [
      { nom: 'dateInstallation', label: 'Date d’installation', type: 'date' },
      { nom: 'installePar', label: 'Installé par (technicien ou fournisseur)', type: 'texte' },
    ],
  },
  {
    cle: 'essais', label: 'Essais et contrôles', icone: ShieldCheck,
    description: 'Sécurité électrique, essais de fonctionnement et contrôle qualité.',
    checklist: [
      { cle: 'securite', label: 'Contrôle de sécurité électrique' },
      { cle: 'fonctionnement', label: 'Essais de fonctionnement selon le manuel' },
      { cle: 'alarmes', label: 'Alarmes et sécurités testées' },
      { cle: 'qualite', label: 'Contrôle qualité et performances mesurées' },
    ],
    champs: [
      { nom: 'dateEssais', label: 'Date des essais', type: 'date' },
      { nom: 'realisePar', label: 'Réalisés par', type: 'texte' },
      { nom: 'certificat', label: 'N° du certificat ou du PV d’essai', type: 'texte' },
    ],
    resultat: true,
  },
  {
    cle: 'formation', label: 'Formation', icone: GraduationCap,
    description: 'Formation des utilisateurs du service.',
    checklist: [
      { cle: 'utilisation', label: 'Formation à l’utilisation donnée' },
      { cle: 'nettoyage', label: 'Nettoyage et désinfection expliqués' },
      { cle: 'panne', label: 'Conduite à tenir en cas d’alarme ou de panne expliquée' },
      { cle: 'signalement', label: 'Signalement d’une panne par le QR code expliqué' },
    ],
    // la formation des utilisateurs est gérée dans le module Formations (participants, statut, résultats)
    champs: [
      // { nom: 'dateFormation', label: 'Date de la formation', type: 'date' },
      // { nom: 'formateur', label: 'Formateur', type: 'texte' },
      // { nom: 'personnesFormees', label: 'Personnes formées (nom, fonction)', type: 'zone' },
    ],
  },
  {
    cle: 'mise_en_service', label: 'Mise en service', icone: Power,
    description: 'Remise officielle de l’appareil au service.',
    checklist: [
      { cle: 'etiquette', label: 'Étiquette QR collée sur l’appareil' },
      { cle: 'fiche', label: 'Fiche équipement complétée (lieu, criticité, garantie)' },
      { cle: 'preventif', label: 'Maintenance préventive programmée' },
      { cle: 'remise', label: 'Appareil remis au service' },
    ],
    champs: [
      { nom: 'dateMiseEnService', label: 'Date de mise en service', type: 'date' },
      { nom: 'finGarantie', label: 'Fin de garantie', type: 'date' },
      { nom: 'receptionnePar', label: 'Réceptionné par (service)', type: 'texte' },
    ],
  },
];

export const etapeDe = (cle) => ETAPES_INSTALLATION.find((e) => e.cle === cle);

export const etapeParDefaut = (d) => d.etapeCourante || ETAPES_INSTALLATION.at(-1).cle;

// Points à cocher d'une étape : ceux figés à l'enregistrement si l'étape est validée, sinon ceux réglés
// (équipement → famille → défaut) renvoyés par le serveur ; à défaut, la liste d'origine.
export const pointsDe = (d, cle) => {
  const e = d.etapes?.[cle] || {};
  const origine = ETAPES_INSTALLATION.find((x) => x.cle === cle)?.checklist || [];
  if (e.valide === true) {
    if (Array.isArray(e.points)) return e.points;
    // dossier validé avant les check-lists réglables : cases enregistrées sous les anciennes clés
    return Object.keys(e.checklist || {}).map((k) => origine.find((o) => o.cle === k)?.label || k);
  }
  return d.checklists?.[cle] || origine.map((o) => o.label);
};
// Champs à remplir d'une étape : ceux réglés (équipement → famille → défaut) renvoyés par le serveur,
// à défaut ceux d'origine ; une valeur déjà saisie sous un champ retiré depuis reste affichée.
export const champsDe = (d, cle) => {
  const origine = ETAPES_INSTALLATION.find((x) => x.cle === cle)?.champs || [];
  const definis = Array.isArray(d?.champs?.[cle]) ? d.champs[cle] : origine;
  const saisis = d?.etapes?.[cle]?.champs || {};
  const anciens = Object.keys(saisis)
    .filter((n) => saisis[n] !== '' && saisis[n] != null && !definis.some((c) => c.nom === n))
    .map((n) => ({ nom: n, label: origine.find((o) => o.nom === n)?.label || n, type: origine.find((o) => o.nom === n)?.type || 'texte' }));
  return [...definis, ...anciens];
};
// case cochée : nouvelles données (clé = libellé du point) ou anciennes (clé courte)
export const estCoche = (checklist, point, cle) => {
  if (checklist?.[point] === true) return true;
  const ancien = ETAPES_INSTALLATION.find((x) => x.cle === cle)?.checklist?.find((o) => o.label === point);
  return Boolean(ancien && checklist?.[ancien.cle] === true);
};
