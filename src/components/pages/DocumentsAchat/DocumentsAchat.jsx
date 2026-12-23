import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Eye, Printer, RefreshCw, Send, X } from 'lucide-react';
import PageListe from '../../commun/PageListe';
import { Badge } from '../../commun/TableauBord';
import Modale from '../../commun/Modale';
import ConfirmModal from '../../ui/modals/ConfirmModal';
import bonMaintenanceDocumentAchatService from '../../../services/Bonmaintenancedocumentachatservice';
import { obtenirDepots, obtenirPrestataires } from '../../../store/referentiels';
import {
  CODE_BESOIN, CODE_COMMANDE, CODE_DEMANDE, TYPES_PIECE, auteurAchat, estDocumentAchat, imprimerDocumentAchat, libelleStatutAchat, messageTransfert,
  aValiderAchat, messageValidation, statutAchat, tonStatutAchat, transfererAuStock, validerEtEnvoyer,
} from '../bonmaintenance/circuitAchat';
import FicheDocumentAchat from './FicheDocumentAchat';
import { t, locale } from '../../../i18n';
import './DocumentsAchat.css';

// Circuit court : Demande → Valider et envoyer à Cubix.
const VUES = [
  { id: 'tous', label: 'Tous', garde: () => true },
  { id: 'a-valider', label: 'À valider', garde: (s) => aValiderAchat(s) },
  // { id: 'a-renvoyer', label: 'Validés, pas encore dans Cubix', garde: (s) => s === 'VALIDE' },
  { id: 'a-renvoyer', label: 'Validés, pas encore dans MEDSYS', garde: (s) => s === 'VALIDE' },
  // { id: 'envoyes', label: 'Envoyés à Cubix', garde: (s) => ['COMMANDE', 'PARTIELLEMENT_RECEPTIONNE', 'RECEPTIONNE', 'CLOTURE'].includes(s) },
  { id: 'envoyes', label: 'Envoyés à MEDSYS', garde: (s) => ['COMMANDE', 'PARTIELLEMENT_RECEPTIONNE', 'RECEPTIONNE', 'CLOTURE'].includes(s) },
];
// Anciennes vues (circuit complet) :
// { id: 'a-valider', label: 'À valider', garde: (s) => s === 'EN_ATTENTE_VALIDATION' },
// { id: 'a-commander', label: 'À commander', garde: (s) => s === 'VALIDE' },
// { id: 'en-reception', label: 'En attente de réception', garde: (s) => s === 'COMMANDE' || s === 'PARTIELLEMENT_RECEPTIONNE' },
// { id: 'receptionnes', label: 'Réceptionnés', garde: (s) => s === 'RECEPTIONNE' },
// { id: 'clotures', label: 'Clôturés', garde: (s) => s === 'CLOTURE' },
// { id: 'brouillons', label: 'Brouillons', garde: (s) => s === 'BROUILLON' },

const PERIODES = [
  { id: 'tout', label: 'Toute période', jours: null },
  { id: '30', label: '30 derniers jours', jours: 30 },
  { id: '90', label: '90 derniers jours', jours: 90 },
  { id: '365', label: '12 derniers mois', jours: 365 },
];

const nomTiers = (p) => (p ? (p.raisonSociale || `${p.nom || ''} ${p.prenom || ''}`.trim() || `#${p.id}`) : '');
const nomDepot = (d) => (d ? (d.nom || d.codeDepots || d.libelle || `#${d.id}`) : '');
const montant = (v) => (v == null ? '' : Number(v).toLocaleString(locale(), { minimumFractionDigits: 3, maximumFractionDigits: 3 }));
const dateCourte = (d) => (d ? new Date(d).toLocaleDateString(locale()) : '');
const numDe = (d) => d.piece?.numPiece || `#${d.pieceId}`;
const statutDe = (d) => statutAchat(d.piece);

const ACTIONS_GROUPE = {
  // valider: { garde: (d) => aValiderAchat(statutDe(d)), fait: 'validé(s) et envoyé(s) à Cubix' },
  valider: { garde: (d) => aValiderAchat(statutDe(d)), fait: 'validé(s) et envoyé(s) à MEDSYS' },
  stock: { garde: (d) => statutDe(d) === 'VALIDE' && !d.piece?.cubixNumPiece, fait: 'envoyé(s) au stock' },
  // Ancien circuit :
  // valider: { garde: (d) => statutDe(d) === 'EN_ATTENTE_VALIDATION', fait: 'validé(s)' },
  // refuser: { garde: (d) => statutDe(d) === 'EN_ATTENTE_VALIDATION', fait: 'refusé(s)' },
  // cloturer: { garde: (d) => statutDe(d) === 'RECEPTIONNE', fait: 'clôturé(s)' },
};

const executerAction = async (action, d, commentaire) => {
  if (action === 'valider') {
    // valide puis envoie à Cubix ; si Cubix échoue, la demande reste « Validé »
    const r = await validerEtEnvoyer(d.pieceId);
    // if (r && r.succes === false && !r.enAttente) throw new Error(r.message || t('Cubix est injoignable pour le moment.'));
    if (r && r.succes === false && !r.enAttente) throw new Error(r.message || t('MEDSYS est injoignable pour le moment.'));
    return r;
  }
  if (action === 'stock') {
    const r = await transfererAuStock(d.pieceId);
    // if (r && r.succes === false) throw new Error(r.message || t('Cubix est injoignable pour le moment.'));
    if (r && r.succes === false) throw new Error(r.message || t('MEDSYS est injoignable pour le moment.'));
    return r;
  }
  return bonMaintenanceDocumentAchatService.workflow(d.pieceId, action, { ...auteurAchat(), ...(commentaire ? { commentaire } : {}) });
};

export default function DocumentsAchat() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [vue, setVue] = useState('tous');
  const [type, setType] = useState('tous');
  const [periode, setPeriode] = useState('tout');
  const [selection, setSelection] = useState(null);
  const [fiche, setFiche] = useState(null);
  const [modeFiche, setModeFiche] = useState(null);
  const [coches, setCoches] = useState(() => new Set());
  const [confirmation, setConfirmation] = useState(null);
  const [refusGroupe, setRefusGroupe] = useState(null);
  const [motif, setMotif] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [tiers, setTiers] = useState({ prestataires: new Map(), depots: new Map() });
  const [maintenant] = useState(() => Date.now());

  const charger = useCallback(async () => {
    try {
      const liste = await bonMaintenanceDocumentAchatService.getAll();
      setDocuments((liste ?? []).filter((d) => estDocumentAchat(d.piece) || d.piece?.codePieceType === CODE_BESOIN));
      setErreur(null);
    } catch (err) {
      setErreur(err?.response?.data?.message || t('Impossible de charger les documents d’achat.'));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    let annule = false;
    bonMaintenanceDocumentAchatService.getAll()
      .then((liste) => { if (!annule) { setDocuments((liste ?? []).filter((d) => estDocumentAchat(d.piece) || d.piece?.codePieceType === CODE_BESOIN)); setErreur(null); } })
      .catch((err) => { if (!annule) setErreur(err?.response?.data?.message || t('Impossible de charger les documents d’achat.')); })
      .finally(() => { if (!annule) setChargement(false); });
    return () => { annule = true; };
  }, []);

  useEffect(() => {
    let annule = false;
    Promise.all([obtenirPrestataires().catch(() => []), obtenirDepots().catch(() => [])]).then(([ps, ds]) => {
      if (annule) return;
      setTiers({
        prestataires: new Map((ps || []).map((p) => [String(p.id), p])),
        depots: new Map((ds || []).map((d) => [String(d.id), d])),
      });
    });
    return () => { annule = true; };
  }, []);

  const tiersDe = useCallback((d) => {
    const p = d.piece || {};
    if (p.codePieceType === CODE_COMMANDE) return nomTiers(tiers.prestataires.get(String(p.cibleId)));
    const source = nomDepot(tiers.depots.get(String(p.depotId)));
    const dest = nomDepot(tiers.depots.get(String(p.depotDestinationId)));
    return [source, dest].filter(Boolean).join(' → ');
  }, [tiers]);

  const lignes = useMemo(() => {
    const garde = VUES.find((v) => v.id === vue)?.garde || (() => true);
    const jours = PERIODES.find((x) => x.id === periode)?.jours;
    const limite = jours ? maintenant - jours * 86400000 : null;
    return documents.filter((d) => {
      const p = d.piece || {};
      if (!garde(statutAchat(p))) return false;
      if (type !== 'tous' && p.codePieceType !== type) return false;
      if (limite && (!p.date || new Date(p.date).getTime() < limite)) return false;
      return true;
    });
  }, [documents, vue, type, periode, maintenant]);

  const nombreVue = (v) => documents.filter((d) => v.garde(statutAchat(d.piece))).length;

  const colonnes = [
    {
      cle: 'numero', label: 'Numéro', valeur: (d) => d.piece?.numPiece || `#${d.pieceId}`,
      rendu: (d) => <strong className="dac-num">{d.piece?.numPiece || `#${d.pieceId}`}</strong>,
    },
    {
      cle: 'type', label: 'Type', filtre: 'liste', valeur: (d) => t(TYPES_PIECE[d.piece?.codePieceType] || ''),
      rendu: (d) => <span className={`dac-type dac-type--${d.piece?.codePieceType === CODE_COMMANDE ? 'commande' : d.piece?.codePieceType === CODE_BESOIN ? 'besoin' : 'demande'}`}>{t(TYPES_PIECE[d.piece?.codePieceType] || '')}</span>,
    },
    {
      cle: 'bon', label: 'Bon', valeur: (d) => [d.bonNum, d.bonTitre].filter(Boolean).join(' · '),
      rendu: (d) => (d.bonMaintenanceId ? (
        <button type="button" className="dac-lien" onClick={(e) => { e.stopPropagation(); navigate(`/bons-maintenance?id=${d.bonMaintenanceId}`); }}
          title={t('Ouvrir le bon')}>
          <b>{d.bonNum}</b>{d.bonTitre ? <span> · {d.bonTitre}</span> : null}
        </button>
      ) : '—'),
    },
    { cle: 'tiers', label: 'Fournisseur / dépôt', valeur: (d) => tiersDe(d), rendu: (d) => tiersDe(d) || '—' },
    {
      cle: 'date', label: 'Date', valeur: (d) => (d.piece?.date ? new Date(d.piece.date).getTime() : 0),
      texte: (d) => dateCourte(d.piece?.date), rendu: (d) => dateCourte(d.piece?.date) || '—',
    },
    { cle: 'articles', label: 'Articles', alignement: 'droite', valeur: (d) => (d.lignes || []).length },
    {
      cle: 'ttc', label: 'Montant TTC', alignement: 'droite', valeur: (d) => Number(d.piece?.ttc) || 0,
      texte: (d) => montant(d.piece?.ttc), rendu: (d) => (d.piece?.ttc != null ? montant(d.piece.ttc) : '—'),
    },
    {
      cle: 'statut', label: 'Statut', filtre: 'liste', valeur: (d) => libelleStatutAchat(statutAchat(d.piece), d.piece),
      rendu: (d) => <Badge ton={tonStatutAchat(statutAchat(d.piece))}>{libelleStatutAchat(statutAchat(d.piece), d.piece)}</Badge>,
    },
    // { cle: 'cubix', label: 'N° Cubix', valeur: (d) => d.piece?.cubixNumPiece || '', rendu: (d) => d.piece?.cubixNumPiece || '—' },
    { cle: 'cubix', label: 'N° MEDSYS', valeur: (d) => d.piece?.cubixNumPiece || '', rendu: (d) => d.piece?.cubixNumPiece || '—' },
  ];

  const ouvrir = (d, mode = null) => { setSelection(d); setModeFiche(mode); setFiche(d); };
  const sel = selection ? documents.find((d) => d.id === selection.id) || selection : null;
  const statutSel = sel ? statutDe(sel) : null;

  const resultat = (titre, message) => setConfirmation({ titre, message, info: true });

  const lancer = async (action, cibles, commentaire) => {
    setOccupe(true);
    const echecs = [];
    for (const d of cibles) {
      try { await executerAction(action, d, commentaire); } catch (err) {
        echecs.push(`${numDe(d)} : ${err?.response?.data?.message || err?.message || t("L'action n'a pas pu être enregistrée.")}`);
      }
    }
    setOccupe(false);
    await charger();
    const reussis = cibles.length - echecs.length;
    if (cibles.length > 1 || echecs.length) {
      const texte = action === 'soumettre' ? t('{n} document(s) soumis.', { n: reussis })
        : t('{n} document(s) {fait}.', { n: reussis, fait: t(ACTIONS_GROUPE[action]?.fait || '') });
      resultat(t('Résultat'), (
        <>{texte}{echecs.map((e) => <span key={e}><br />{e}</span>)}</>
      ));
    }
    if (!echecs.length) setCoches(new Set());
  };

  const demander = (action, cibles) => {
    if (!cibles.length) return;
    if (action === 'refuser') { setMotif(''); setRefusGroupe(cibles); return; }
    const un = cibles.length === 1 ? numDe(cibles[0]) : null;
    const textes = {
      soumettre: [t('Soumettre à validation'), t('Envoyer {num} au responsable pour validation ?', { num: un }), t('Soumettre')],
      // valider: [t('Valider et envoyer à Cubix'), un ? messageValidation(cibles[0].piece, cibles[0].pieceId) : t('Valider les {n} documents sélectionnés et les envoyer à Cubix ?', { n: cibles.length }), t('Valider')],
      valider: [t('Valider et envoyer à MEDSYS'), un ? messageValidation(cibles[0].piece, cibles[0].pieceId) : t('Valider les {n} documents sélectionnés et les envoyer à MEDSYS ?', { n: cibles.length }), t('Valider')],
      // stock: [t('Réessayer l’envoi à Cubix'), un ? messageTransfert(cibles[0].piece, cibles[0].pieceId) : t('Envoyer les {n} documents sélectionnés au stock ?', { n: cibles.length }), t('Envoyer')],
      stock: [t('Réessayer l’envoi à MEDSYS'), un ? messageTransfert(cibles[0].piece, cibles[0].pieceId) : t('Envoyer les {n} documents sélectionnés au stock ?', { n: cibles.length }), t('Envoyer')],
      cloturer: [t('Clôturer'), un ? t('Clôturer {num} ? Documents et mouvements de stock sont rapprochés.', { num: un }) : t('Clôturer les {n} documents sélectionnés ?', { n: cibles.length }), t('Clôturer')],
    }[action];
    setConfirmation({ titre: textes[0], message: textes[1], bouton: textes[2], action: () => lancer(action, cibles) });
  };

  const imprimer = async (cibles) => {
    setOccupe(true);
    try {
      for (const d of cibles) await imprimerDocumentAchat({ doc: d, bon: null });
    } catch {
      resultat(t('Impression'), t("L'impression n'a pas pu être préparée."));
    } finally {
      setOccupe(false);
    }
  };

  const cochees = documents.filter((d) => coches.has(d.id));
  const pour = (action) => cochees.filter(ACTIONS_GROUPE[action].garde);
  const boutonGroupe = (action, icone, label, classe = '') => {
    const cibles = pour(action);
    const Icone = icone;
    if (cibles.length === 0) return null;
    return (
      <button type="button" className={`dac-groupe ${classe}`} disabled={occupe || cibles.length === 0} onClick={() => demander(action, cibles)}>
        <Icone size={15} /> {label} ({cibles.length})
      </button>
    );
  };

  const actions = [
    { label: t('Détails'), icone: Eye, classe: 'cl-action--teal', besoinSelection: true, onClick: () => ouvrir(sel) },
    // aValiderAchat(statutSel) && { label: t('Valider et envoyer à Cubix'), icone: Check, classe: 'cl-action--vert', desactive: occupe, onClick: () => demander('valider', [sel]) },
    aValiderAchat(statutSel) && { label: t('Valider et envoyer à MEDSYS'), icone: Check, classe: 'cl-action--vert', desactive: occupe, onClick: () => demander('valider', [sel]) },
    // sel && ACTIONS_GROUPE.stock.garde(sel) && { label: t('Réessayer l’envoi à Cubix'), icone: Send, classe: 'cl-action--teal', desactive: occupe, onClick: () => demander('stock', [sel]) },
    sel && ACTIONS_GROUPE.stock.garde(sel) && { label: t('Réessayer l’envoi à MEDSYS'), icone: Send, classe: 'cl-action--teal', desactive: occupe, onClick: () => demander('stock', [sel]) },
    // Ancien circuit :
    // statutSel === 'BROUILLON' && { label: t('Soumettre'), icone: FileCheck, classe: 'cl-action--bleu', desactive: occupe, onClick: () => demander('soumettre', [sel]) },
    // statutSel === 'EN_ATTENTE_VALIDATION' && { label: t('Valider'), icone: Check, classe: 'cl-action--vert', desactive: occupe, onClick: () => demander('valider', [sel]) },
    // statutSel === 'EN_ATTENTE_VALIDATION' && { label: t('Refuser'), icone: X, classe: 'cl-action--rouge', desactive: occupe, onClick: () => ouvrir(sel, 'refus') },
    // ['COMMANDE', 'PARTIELLEMENT_RECEPTIONNE'].includes(statutSel) && { label: t('Réceptionner'), icone: PackageSearch, classe: 'cl-action--orange', desactive: occupe, onClick: () => ouvrir(sel, 'reception') },
    // statutSel === 'RECEPTIONNE' && { label: t('Clôturer'), icone: CheckCheck, classe: 'cl-action--violet', desactive: occupe, onClick: () => demander('cloturer', [sel]) },
    { label: t('Imprimer'), icone: Printer, classe: 'cl-action--gris', besoinSelection: true, desactive: occupe, onClick: () => imprimer([sel]) },
    { label: t('Actualiser'), icone: RefreshCw, classe: 'cl-action--gris', desactive: occupe, onClick: () => charger() },
  ].filter(Boolean);

  return (
    <>
      <PageListe
        titre={t('Documents d’achat')}
        sansEntete
        actions={actions}
        coches={coches}
        onCoches={setCoches}
        libelleCoches={(n) => t('Documents sélectionnés : {n}', { n })}
        actionsCoches={(
          <>
            {/* {boutonGroupe('valider', Check, t('Valider et envoyer à Cubix'))} */}
            {boutonGroupe('valider', Check, t('Valider et envoyer à MEDSYS'))}
            {/* {boutonGroupe('stock', Send, t('Réessayer l’envoi à Cubix'))} */}
            {boutonGroupe('stock', Send, t('Réessayer l’envoi à MEDSYS'))}
            {/* Ancien circuit : Refuser et Clôturer en groupe */}
            <button type="button" className="dac-groupe" disabled={occupe || cochees.length === 0} onClick={() => imprimer(cochees)}>
              <Printer size={15} /> {t('Imprimer')} ({cochees.length})
            </button>
          </>
        )}
        filtres={(
          <>
            <select value={vue} onChange={(e) => setVue(e.target.value)} aria-label={t('Vue')}>
              {VUES.map((v) => <option key={v.id} value={v.id}>{`${t(v.label)} (${nombreVue(v)})`}</option>)}
            </select>
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label={t('Type')}>
              <option value="tous">{t('Tous les types')}</option>
              <option value={CODE_COMMANDE}>{t(TYPES_PIECE[CODE_COMMANDE])}</option>
              <option value={CODE_DEMANDE}>{t(TYPES_PIECE[CODE_DEMANDE])}</option>
              <option value={CODE_BESOIN}>{t(TYPES_PIECE[CODE_BESOIN])}</option>
            </select>
            <select value={periode} onChange={(e) => setPeriode(e.target.value)} aria-label={t('Période')}>
              {PERIODES.map((p) => <option key={p.id} value={p.id}>{t(p.label)}</option>)}
            </select>
          </>
        )}
        colonnes={colonnes}
        lignes={lignes}
        chargement={chargement}
        erreur={erreur}
        selection={selection}
        onSelection={setSelection}
        onOuvrir={ouvrir}
        recherchePlaceholder={t('Numéro, bon, fournisseur…')}
        cleStockage="documents-achat"
        nomExport="documents-achat"
        triInitial={{ cle: 'date', sens: 'desc' }}
        filtresImpression={[
          { label: t('Vue'), valeur: t(VUES.find((v) => v.id === vue)?.label || '') },
          { label: t('Type'), valeur: type === 'tous' ? '' : t(TYPES_PIECE[type]) },
          { label: t('Période'), valeur: periode === 'tout' ? '' : t(PERIODES.find((p) => p.id === periode)?.label || '') },
        ]}
        vide={{ aucun: t('Aucun document d’achat pour l’instant.'), aucunFiltre: t('Aucun document ne correspond à ces filtres.') }}
      />

      {fiche && (
        <FicheDocumentAchat
          doc={documents.find((d) => d.id === fiche.id) || fiche}
          tiers={tiersDe(documents.find((d) => d.id === fiche.id) || fiche)}
          modeInitial={modeFiche}
          onFermer={() => { setFiche(null); setModeFiche(null); }}
          onChange={charger}
          onOuvrirBon={(id) => navigate(`/bons-maintenance?id=${id}`)}
        />
      )}

      {refusGroupe && (
        <Modale ouvert onFermer={() => setRefusGroupe(null)} icone={X} taille="sm" titre={t('Refuser {n} document(s)', { n: refusGroupe.length })}
          pied={(
            <div className="dac-pied">
              <span className="dac-pied-espace" />
              <button type="button" className="dac-btn" onClick={() => setRefusGroupe(null)} disabled={occupe}>{t('Annuler')}</button>
              <button type="button" className="dac-btn dac-btn--danger" disabled={occupe || !motif.trim()}
                onClick={async () => { const cibles = refusGroupe; setRefusGroupe(null); await lancer('refuser', cibles, motif.trim()); }}>
                <X size={15} /> {t('Refuser')}
              </button>
            </div>
          )}>
          <label className="dac-motif">
            {t('Motif du refus')}
            <textarea rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} data-autofocus />
          </label>
        </Modale>
      )}

      <ConfirmModal
        show={Boolean(confirmation)}
        onClose={() => setConfirmation(null)}
        onConfirm={async () => { const c = confirmation; setConfirmation(null); if (!c?.info) await c?.action(); }}
        title={confirmation?.titre}
        message={confirmation?.message}
        confirmText={confirmation?.info ? t('OK') : confirmation?.bouton}
        cancelText={confirmation?.info ? null : t('Annuler')}
        type={confirmation?.info ? 'warning' : 'info'}
      />
    </>
  );
}
