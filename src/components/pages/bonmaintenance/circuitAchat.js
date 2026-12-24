import authService from '../../../services/Authservice';
import prestataireService from '../../../services/prestataireService';
import depotCubixService from '../../../services/depotCubixService';
import prestataireArticleService from '../../../services/prestataireArticleService';
import bonMaintenanceDocumentAchatService from '../../../services/Bonmaintenancedocumentachatservice';
import { obtenirReferentiel } from '../../../store/referentiels';
import { imprimerPiece } from '../../../utils/imprimerPiece';
import { t } from '../../../i18n';

export const CODE_COMMANDE = '.COMMANDE_FOURNISSEUR';
export const CODE_DEMANDE = '.D_Fourniture';
export const CODE_BESOIN = '.EXP_BESOIN_ACHAT';
// export const TYPES_PIECE = { [CODE_COMMANDE]: 'Commande fournisseur', [CODE_DEMANDE]: 'Demande de fourniture' };
export const TYPES_PIECE = { [CODE_COMMANDE]: 'Commande fournisseur', [CODE_DEMANDE]: 'Demande de fourniture', [CODE_BESOIN]: 'Expression des besoins' };

// Circuit court : Demande → « Valider et envoyer à Cubix » (Validé puis Envoyé à Cubix).
// Les autres statuts restent connus pour les anciens documents (masque : absents de la barre d'étapes).
export const CIRCUIT_ACHAT = [
  { cle: 'BROUILLON', label: 'Demande', ton: 'gris' },
  { cle: 'EN_ATTENTE_VALIDATION', label: 'En attente de validation', ton: 'ambre', masque: true },
  { cle: 'VALIDE', label: 'Validé', ton: 'bleu' },
  // { cle: 'COMMANDE', label: 'Envoyé à Cubix', ton: 'teal' },
  { cle: 'COMMANDE', label: 'Envoyé à MEDSYS', ton: 'teal' },
  { cle: 'PARTIELLEMENT_RECEPTIONNE', label: 'Partiellement réceptionné', ton: 'orange', masque: true },
  // { cle: 'RECEPTIONNE', label: 'Réceptionné', ton: 'vert', masque: true },
  // { cle: 'CLOTURE', label: 'Clôturé', ton: 'neutre', masque: true },
  { cle: 'RECEPTIONNE', label: 'Réceptionné', ton: 'vert' },
  { cle: 'CLOTURE', label: 'Clôturé', ton: 'neutre' },
];
// Ancien circuit complet (Soumettre → Valider → Transférer → Réceptionner → Clôturer) :
// { cle: 'BROUILLON', label: 'Brouillon' }, { cle: 'COMMANDE', label: 'Commandé', labelDemande: 'Transmis' }, étapes non masquées.

/** Étapes affichées dans la barre du circuit. */
export const ETAPES_ACHAT = CIRCUIT_ACHAT.filter((e) => !e.masque);

/** Position d'un statut dans la barre. Un statut masqué prend la place de l'étape visible qui le précède ;
 *  une fois « Envoyé à Cubix » (ou au-delà pour les anciens documents), toutes les étapes sont faites. */
// export const indexEtapeAchat = (statut) => {
//   if (statut === 'PARTIELLEMENT_RECEPTIONNE') return ETAPES_ACHAT.findIndex((e) => e.cle === 'RECEPTIONNE');
//   const i = CIRCUIT_ACHAT.findIndex((e) => e.cle === statut);
//   if (i < 0) return -1;
//   const precedente = CIRCUIT_ACHAT.slice(0, i + 1).filter((e) => !e.masque).pop();
//   const k = ETAPES_ACHAT.indexOf(precedente);
//   return k === ETAPES_ACHAT.length - 1 ? ETAPES_ACHAT.length : k;
// };
export const etapesAchat = (piece, { sansReception = false } = {}) => (
  sansReception || [CODE_DEMANDE, CODE_BESOIN].includes(piece?.codePieceType)
    ? ETAPES_ACHAT.filter((e) => e.cle !== 'RECEPTIONNE')
    : ETAPES_ACHAT
);

export const indexEtapeAchat = (statut, etapes = ETAPES_ACHAT) => {
  const visibles = new Set(etapes.map((e) => e.cle));
  if (statut === 'PARTIELLEMENT_RECEPTIONNE' && visibles.has('RECEPTIONNE')) return etapes.findIndex((e) => e.cle === 'RECEPTIONNE');
  const i = CIRCUIT_ACHAT.findIndex((e) => e.cle === statut);
  if (i < 0) return -1;
  const precedente = CIRCUIT_ACHAT.slice(0, i + 1).filter((e) => visibles.has(e.cle)).pop();
  const k = etapes.indexOf(precedente);
  return k === etapes.length - 1 ? etapes.length : k;
};

/** Demande encore à valider (y compris un ancien document « En attente de validation »). */
export const aValiderAchat = (statut) => statut === 'BROUILLON' || statut === 'EN_ATTENTE_VALIDATION';

export const estDocumentAchat = (piece) => [CODE_COMMANDE, CODE_DEMANDE].includes(piece?.codePieceType);

export const statutAchat = (piece) => piece?.statutAchat || (piece?.cubixPieceId != null ? 'COMMANDE' : 'BROUILLON');

export const libelleStatutAchat = (cle, piece) => {
  const e = CIRCUIT_ACHAT.find((x) => x.cle === cle);
  if (!e) return cle;
  return t(piece?.codePieceType === CODE_DEMANDE && e.labelDemande ? e.labelDemande : e.label);
};

export const tonStatutAchat = (cle) => CIRCUIT_ACHAT.find((x) => x.cle === cle)?.ton || 'gris';

export const lireSuiviAchat = (piece) => {
  try { const v = JSON.parse(piece?.suiviAchat || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

export const auteurAchat = () => {
  const u = authService.getCurrentUser() || {};
  return { personnelId: u.personnelId ?? u.userId ?? null, personnelNom: u.userNom || u.login || null };
};

export const messageTransfert = (piece, pieceId) => (piece?.codePieceType === CODE_COMMANDE
  // ? t('Créer la commande fournisseur {num} dans Cubix ? Le stock du dépôt sera crédité.', { num: piece?.numPiece || `#${pieceId}` })
  ? t('Créer la commande fournisseur {num} dans MEDSYS ? Le stock du dépôt sera crédité.', { num: piece?.numPiece || `#${pieceId}` })
  // : t('Créer le bon de fourniture de la demande {num} dans Cubix ? Les articles sortiront du dépôt source et entreront dans le dépôt destinataire.', { num: piece?.numPiece || `#${pieceId}` }));
  : t('Créer le bon de fourniture de la demande {num} dans MEDSYS ? Les articles sortiront du dépôt source et entreront dans le dépôt destinataire.', { num: piece?.numPiece || `#${pieceId}` }));

/** Valide la demande puis l'envoie à Cubix (si Cubix échoue, elle reste « Validé » et l'envoi se relance). */
export async function validerEtEnvoyer(pieceId) {
  const a = auteurAchat();
  return bonMaintenanceDocumentAchatService.accepter(pieceId, { id: a.personnelId, nom: a.personnelNom });
}

// export const messageValidation = (piece, pieceId) => t('Valider {num} et l’envoyer à Cubix ?', { num: piece?.numPiece || `#${pieceId}` });
export const messageValidation = (piece, pieceId) => t('Valider {num} et l’envoyer à MEDSYS ?', { num: piece?.numPiece || `#${pieceId}` });

export async function transfererAuStock(pieceId) {
  const a = auteurAchat();
  return bonMaintenanceDocumentAchatService.transfererCubix(pieceId, { id: a.personnelId, nom: a.personnelNom });
}

export async function enteteImpression() {
  const params = await obtenirReferentiel('parametres').catch(() => []);
  const v = (cle) => (params || []).find((p) => p.cle === cle)?.valeur?.trim() || '';
  const contexte = authService.getContexteMetier() || {};
  let presta = null;
  if ((!v('impression.societe.nom') || !v('impression.societe.telephone')) && Number(contexte.prestataireId) > 0) {
    presta = await prestataireService.getById(contexte.prestataireId).catch(() => null);
  }
  const nomPresta = presta ? (presta.raisonSociale || `${presta.nom || ''} ${presta.prenom || ''}`.trim()) : '';
  return {
    nom: v('impression.societe.nom') || nomPresta || contexte.prestataireNom || '',
    adresse: v('impression.societe.adresse'),
    ville: v('impression.societe.ville'),
    codePostal: v('impression.societe.code_postal'),
    matriculeFiscal: v('impression.societe.matricule_fiscal'),
    telephone: v('impression.societe.telephone') || presta?.telephone || '',
  };
}

export async function imprimerDocumentAchat({ doc, bon, articleSecours, pret }) {
  const piece = doc.piece || {};
  const commande = piece.codePieceType === CODE_COMMANDE;
  const [entete, depotCubix, depotDest, cible, artsLignes] = await Promise.all([
    enteteImpression(),
    piece.depotId ? depotCubixService.getById(piece.depotId).catch(() => null) : Promise.resolve(null),
    !commande && piece.depotDestinationId ? depotCubixService.getById(piece.depotDestinationId).catch(() => null) : Promise.resolve(null),
    piece.cibleId ? prestataireService.getById(piece.cibleId).catch(() => null) : Promise.resolve(null),
    prestataireArticleService.getParIds((doc.lignes ?? []).map((l) => l.prestataireArticlesId)).catch(() => ({})),
  ]);
  const depotNom = depotCubix?.nom || depotCubix?.codeDepots || bon?.depotNom || bon?.depot?.codeDepots;
  const user = authService.getCurrentUser() || {};
  const titre = TYPES_PIECE[piece.codePieceType] || piece.description || t('Pièce');
  imprimerPiece({
    type: commande ? 'COMMANDE' : 'DEMANDE',
    entete,
    titre,
    numero: piece.numPiece || piece.num || `#${doc.pieceId}`,
    date: piece.date || piece.dateCreation,
    dateLivraison: piece.dateLivraison,
    saisiePar: piece.personnelCreationNom || user.userNom || user.login || '',
    cubixNumPiece: piece.cubixNumPiece,
    objet: piece.description && piece.description !== titre ? piece.description : null,
    note: piece.note || piece.commentaire,
    devise: piece.devise,
    reference: {
      bonNum: bon?.num ? String(bon.num) : (doc.bonNum || (bon?.id ? `#${bon.id}` : null)),
      bonTitre: bon?.titre || doc.bonTitre,
      demandeur: bon?.personnelDemandantNom,
    },
    depot: depotNom ? { nom: depotNom } : null,
    depotDestination: depotDest ? { nom: depotDest.nom || depotDest.codeDepots } : null,
    cible: cible ? { nom: cible.raisonSociale || `${cible.nom || ''} ${cible.prenom || ''}`.trim(), telephone: cible.telephone } : null,
    service: bon?.serviceNom || bon?.service?.description || null,
    pret: pret || null,
    besoin: pret ? piece.autresBesoins || null : null,
    totaux: { tht: piece.tht, tremise: piece.tRemise, ttva: piece.ttva, timbre: piece.timbre, ttc: piece.ttc },
    lignes: (doc.lignes ?? []).map((l) => {
      const art = artsLignes[String(l.prestataireArticlesId)] || articleSecours?.(l);
      return {
        code: art?.code,
        designation: art?.designation || t('Article #{id}', { id: l.prestataireArticlesId }),
        unite: l.unite || art?.uniteStock,
        qte: l.qte,
        qteEmballage: l.qteColisee,
        prixUnitaire: l.prixUnitaire,
        remise: l.remise,
        tva: l.tva,
        montantHT: l.netHT ?? l.montantHT,
        gratuit: l.estGratuit === true,
      };
    }),
  });
}
