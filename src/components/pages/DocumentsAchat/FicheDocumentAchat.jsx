import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, Check, ChevronDown, History, Loader2, PackageSearch, Printer, Send, ShoppingCart, X,
} from 'lucide-react';
import Modale from '../../commun/Modale';
import { Badge } from '../../commun/TableauBord';
import ConfirmModal from '../../ui/modals/ConfirmModal';
import bonMaintenanceDocumentAchatService from '../../../services/Bonmaintenancedocumentachatservice';
import prestataireArticleService from '../../../services/prestataireArticleService';
import {
  // ETAPES_ACHAT, CODE_COMMANDE, TYPES_PIECE, auteurAchat, imprimerDocumentAchat, libelleStatutAchat, lireSuiviAchat,
  CODE_COMMANDE, TYPES_PIECE, auteurAchat, imprimerDocumentAchat, libelleStatutAchat, lireSuiviAchat,
  aValiderAchat, etapesAchat, indexEtapeAchat, messageTransfert, messageValidation, statutAchat, tonStatutAchat, transfererAuStock, validerEtEnvoyer,
} from '../bonmaintenance/circuitAchat';
import { t, locale } from '../../../i18n';

const montant = (v) => (v == null ? '—' : Number(v).toLocaleString(locale(), { minimumFractionDigits: 3, maximumFractionDigits: 3 }));
const dateHeure = (d) => (d ? new Date(d).toLocaleString(locale()) : '—');
const dateCourte = (d) => (d ? new Date(d).toLocaleDateString(locale()) : '—');
const nb = (v) => (v == null ? '—' : Number(v).toLocaleString(locale(), { maximumFractionDigits: 3 }));

export default function FicheDocumentAchat({ doc, tiers, onFermer, onChange, onOuvrirBon, modeInitial = null }) {
  const piece = doc.piece || {};
  const statut = statutAchat(piece);
  const commande = piece.codePieceType === CODE_COMMANDE;
  // const index = indexEtapeAchat(statut);
  const etapes = etapesAchat(piece);
  const index = indexEtapeAchat(statut, etapes);
  const suivi = lireSuiviAchat(piece);
  const dernier = suivi[suivi.length - 1];
  const refuse = statut === 'BROUILLON' && dernier?.commentaire?.startsWith('Refusé');

  const [articles, setArticles] = useState({});
  const [receptions, setReceptions] = useState([]);
  const [mode, setMode] = useState(modeInitial === 'refus' ? 'refus' : null);
  const [saisies, setSaisies] = useState({});
  const [motif, setMotif] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [suiviOuvert, setSuiviOuvert] = useState(false);
  const receptionAuto = useRef(modeInitial === 'reception');

  const chargerLignes = useCallback(async () => {
    const ids = (doc.lignes ?? []).map((l) => l.prestataireArticlesId);
    const [arts, recs] = await Promise.all([
      prestataireArticleService.getParIds(ids).catch(() => ({})),
      bonMaintenanceDocumentAchatService.lignesPiece(doc.pieceId).catch(() => []),
    ]);
    setArticles(arts || {});
    setReceptions(recs || []);
    return recs || [];
  }, [doc.lignes, doc.pieceId]);

  useEffect(() => {
    let annule = false;
    Promise.all([
      prestataireArticleService.getParIds((doc.lignes ?? []).map((l) => l.prestataireArticlesId)).catch(() => ({})),
      bonMaintenanceDocumentAchatService.lignesPiece(doc.pieceId).catch(() => []),
    ]).then(([arts, recs]) => {
      if (annule) return;
      setArticles(arts || {});
      setReceptions(recs || []);
      if (receptionAuto.current) {
        receptionAuto.current = false;
        setSaisies(Object.fromEntries((recs || []).map((l) => [l.id, String(l.qteRecue ?? 0)])));
        setMode('reception');
      }
    });
    return () => { annule = true; };
  }, [doc.lignes, doc.pieceId]);

  const recue = (ligne) => receptions.find((r) => String(r.id) === String(ligne.id));
  const designation = (l) => articles[String(l.prestataireArticlesId)]?.designation || recue(l)?.designation || t('Article #{id}', { id: l.prestataireArticlesId });

  const executer = async (fn, succes) => {
    setOccupe(true);
    setMessage(null);
    try {
      const r = await fn();
      // if (r && r.succes === false) throw new Error(r.message || t('Cubix est injoignable pour le moment.'));
      if (r && r.succes === false) throw new Error(r.message || t('MEDSYS est injoignable pour le moment.'));
      setMessage({ ok: true, texte: (r && r.message) || succes });
      setMode(null);
      await onChange?.();
      await chargerLignes();
      return true;
    } catch (err) {
      setMessage({ ok: false, texte: err?.response?.data?.message || err?.message || t("L'action n'a pas pu être enregistrée.") });
      return false;
    } finally {
      setOccupe(false);
    }
  };

  const circuit = (action, corps = {}) => bonMaintenanceDocumentAchatService.workflow(doc.pieceId, action, { ...auteurAchat(), ...corps });
  const num = piece.numPiece || `#${doc.pieceId}`;

  const confirmer = (titre, texte, bouton, action) => setConfirmation({ titre, texte, bouton, action });

  // Réception (ancien circuit) :
  // const ouvrirReception = async () => {
  //   const recs = await chargerLignes();
  //   setSaisies(Object.fromEntries(recs.map((l) => [l.id, String(l.qteRecue ?? 0)])));
  //   setMode('reception');
  // };

  // Circuit court : une demande se valide et part à Cubix en une seule action.
  const validerPuisEnvoyer = async () => {
    const r = await validerEtEnvoyer(doc.pieceId);
    // Cubix injoignable : la demande est déjà « Validé », on rafraîchit pour proposer de réessayer l'envoi.
    if (r && r.succes === false && !r.enAttente) await onChange?.();
    return r;
  };

  const actions = [];
  if (aValiderAchat(statut)) {
    // actions.push({ cle: 'valider', icone: Check, label: t('Valider et envoyer à Cubix'), principal: true,
    actions.push({ cle: 'valider', icone: Check, label: t('Valider et envoyer à MEDSYS'), principal: true,
      // faire: () => confirmer(t('Valider et envoyer à Cubix'), messageValidation(piece, doc.pieceId), t('Valider'),
      faire: () => confirmer(t('Valider et envoyer à MEDSYS'), messageValidation(piece, doc.pieceId), t('Valider'),
        // () => executer(validerPuisEnvoyer, t('Document validé et envoyé à Cubix.'))) });
        () => executer(validerPuisEnvoyer, t('Document validé et envoyé à MEDSYS.'))) });
  }
  if (statut === 'VALIDE' && !piece.cubixNumPiece) {
    // actions.push({ cle: 'cubix', icone: Send, label: t('Réessayer l’envoi à Cubix'), principal: true,
    actions.push({ cle: 'cubix', icone: Send, label: t('Réessayer l’envoi à MEDSYS'), principal: true,
      // faire: () => confirmer(t('Réessayer l’envoi à Cubix'), messageTransfert(piece, doc.pieceId), t('Envoyer'),
      faire: () => confirmer(t('Réessayer l’envoi à MEDSYS'), messageTransfert(piece, doc.pieceId), t('Envoyer'),
        () => executer(() => transfererAuStock(doc.pieceId), t('Document envoyé au stock.'))) });
  }

  // Ancien circuit (Soumettre → Valider → Transférer → Réceptionner → Clôturer) :
  // const actions = [];
  // if (statut === 'BROUILLON') {
  //   actions.push({ cle: 'soumettre', icone: FileCheck, label: t('Soumettre à validation'), principal: true,
  //     faire: () => confirmer(t('Soumettre à validation'), t('Envoyer {num} au responsable pour validation ?', { num }), t('Soumettre'),
  //       () => executer(() => circuit('soumettre'), t('Document soumis à validation.'))) });
  // }
  // if (statut === 'EN_ATTENTE_VALIDATION') {
  //   actions.push({ cle: 'refuser', icone: X, label: t('Refuser'), danger: true, faire: () => { setMotif(''); setMode('refus'); } });
  //   actions.push({ cle: 'valider', icone: Check, label: t('Valider'), principal: true,
  //     faire: () => confirmer(t('Valider'), t('Valider {num} ? Elle pourra ensuite être envoyée au stock.', { num }), t('Valider'),
  //       () => executer(() => circuit('valider'), t('Document validé.'))) });
  // }
  // if (statut === 'VALIDE' && !piece.cubixNumPiece) {
  //   actions.push({ cle: 'cubix', icone: Send, label: t('Transférer à Cubix'), principal: true,
  //     faire: () => confirmer(t('Transférer à Cubix'), messageTransfert(piece, doc.pieceId), t('Transférer'),
  //       () => executer(() => transfererAuStock(doc.pieceId), t('Document envoyé au stock.'))) });
  // }
  // if (statut === 'COMMANDE' || statut === 'PARTIELLEMENT_RECEPTIONNE') {
  //   actions.push({ cle: 'reception', icone: PackageSearch, label: t('Réceptionner'), principal: true, faire: ouvrirReception });
  // }
  // if (statut === 'RECEPTIONNE') {
  //   actions.push({ cle: 'cloturer', icone: CheckCheck, label: t('Clôturer'), principal: true,
  //     faire: () => confirmer(t('Clôturer'), t('Clôturer {num} ? Documents et mouvements de stock sont rapprochés.', { num }), t('Clôturer'),
  //       () => executer(() => circuit('cloturer'), t('Document clôturé.'))) });
  // }

  const imprimer = async () => {
    setOccupe(true);
    try {
      await imprimerDocumentAchat({ doc, bon: null });
    } catch {
      setMessage({ ok: false, texte: t("L'impression n'a pas pu être préparée.") });
    } finally {
      setOccupe(false);
    }
  };

  const pied = (
    <div className="dac-pied">
      <button type="button" className="dac-btn" onClick={imprimer} disabled={occupe}><Printer size={15} /> {t('Imprimer')}</button>
      <span className="dac-pied-espace" />
      {mode === 'refus' && (
        <>
          <button type="button" className="dac-btn" onClick={() => setMode(null)} disabled={occupe}>{t('Annuler')}</button>
          <button type="button" className="dac-btn dac-btn--danger" disabled={occupe || !motif.trim()}
            onClick={() => executer(() => circuit('refuser', { commentaire: motif.trim() }), t('Document refusé.'))}>
            <X size={15} /> {t('Refuser')}
          </button>
        </>
      )}
      {mode === 'reception' && (
        <>
          <button type="button" className="dac-btn" onClick={() => setMode(null)} disabled={occupe}>{t('Annuler')}</button>
          <button type="button" className="dac-btn dac-btn--principal" disabled={occupe}
            onClick={() => executer(() => circuit('receptionner', {
              receptions: receptions.map((l) => ({ ligneId: l.id, qteRecue: saisies[l.id] })),
            }), t('Réception enregistrée.'))}>
            {occupe ? <Loader2 size={15} className="spinner" /> : <PackageSearch size={15} />} {t('Enregistrer la réception')}
          </button>
        </>
      )}
      {!mode && actions.map((a) => {
        const Icone = a.icone;
        return (
          <button key={a.cle} type="button" disabled={occupe} onClick={a.faire}
            className={`dac-btn ${a.principal ? 'dac-btn--principal' : ''} ${a.danger ? 'dac-btn--danger' : ''}`}>
            <Icone size={15} /> {a.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <Modale ouvert onFermer={onFermer} icone={ShoppingCart} taille="lg" surtitre={t(TYPES_PIECE[piece.codePieceType] || 'Document d’achat')}
        titre={num} pied={pied}>
        <div className="dac-fiche">
          <div className="dac-fiche-tete">
            <Badge ton={tonStatutAchat(statut)}>{libelleStatutAchat(statut, piece)}</Badge>
            {/* {piece.cubixNumPiece && <span className="dac-cubix" title={dateHeure(piece.dateTransfertCubix)}>{t('Cubix')} · {piece.cubixNumPiece}</span>} */}
            {piece.cubixNumPiece && <span className="dac-cubix" title={dateHeure(piece.dateTransfertCubix)}>{t('MEDSYS')} · {piece.cubixNumPiece}</span>}
          </div>

          {message && <p className={`dac-message ${message.ok ? 'is-ok' : 'is-erreur'}`} role="status">{message.texte}</p>}
          {refuse && <p className="dac-message is-erreur"><AlertTriangle size={14} /> {dernier.commentaire}</p>}

          <ol className="dac-circuit" aria-label={t("Circuit d'achat")}>
            {/* {ETAPES_ACHAT.map((e, i) => ( */}
            {etapes.map((e, i) => (
              <li key={e.cle} className={`${i < index ? 'is-faite' : ''} ${i === index ? 'is-actuelle' : ''}`}>
                <span className="dac-circuit-point">{i < index ? <Check size={11} strokeWidth={3} /> : i + 1}</span>
                <span className="dac-circuit-label">{libelleStatutAchat(e.cle, piece)}</span>
              </li>
            ))}
          </ol>

          <dl className="dac-infos">
            <div>
              <dt>{t('Bon')}</dt>
              <dd>{doc.bonMaintenanceId
                ? <button type="button" className="dac-lien" onClick={() => onOuvrirBon(doc.bonMaintenanceId)}><b>{doc.bonNum}</b>{doc.bonTitre ? ` · ${doc.bonTitre}` : ''}</button>
                : '—'}</dd>
            </div>
            <div><dt>{commande ? t('Fournisseur') : t('Dépôt source → destination')}</dt><dd>{tiers || '—'}</dd></div>
            <div><dt>{t('Date')}</dt><dd>{dateCourte(piece.date)}</dd></div>
            <div><dt>{t('Livraison prévue')}</dt><dd>{dateCourte(piece.dateLivraison)}</dd></div>
            <div><dt>{t('Saisi par')}</dt><dd>{piece.personnelCreationNom || '—'}</dd></div>
            <div><dt>{t('Montant TTC')}</dt><dd>{montant(piece.ttc)}{piece.devise ? ` ${piece.devise}` : ''}</dd></div>
          </dl>

          {mode === 'refus' && (
            <label className="dac-motif">
              <span>{t('Motif du refus')} <b className="cf-requis">*</b></span>
              <textarea rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} autoFocus />
            </label>
          )}

          <section>
            <h3 className="dac-titre">{mode === 'reception' ? t('Quantités reçues') : t('Articles')}</h3>
            <div className="dac-table-cadre">
              <table className="dac-table">
                <thead>
                  <tr>
                    <th>{t('Article')}</th>
                    <th className="is-num">{t('Qté')}</th>
                    <th className="is-num">{t('Reçue')}</th>
                    <th>{t('Unité')}</th>
                    {mode !== 'reception' && <th className="is-num">{t('P.U.')}</th>}
                    {mode !== 'reception' && <th className="is-num">{t('Montant HT')}</th>}
                  </tr>
                </thead>
                <tbody>
                  {(doc.lignes ?? []).map((l) => {
                    const r = recue(l);
                    return (
                      <tr key={l.id}>
                        <td>{designation(l)}</td>
                        <td className="is-num">{nb(l.qte)}</td>
                        <td className="is-num">
                          {mode === 'reception' && r ? (
                            <input type="number" min="0" max={l.qte ?? undefined} step="any" className="dac-saisie"
                              value={saisies[r.id] ?? ''} onChange={(e) => setSaisies((s) => ({ ...s, [r.id]: e.target.value }))}
                              aria-label={t('Quantité reçue')} />
                          ) : nb(r?.qteRecue ?? 0)}
                        </td>
                        <td>{l.unite || r?.unite || '—'}</td>
                        {mode !== 'reception' && <td className="is-num">{montant(l.prixUnitaire)}</td>}
                        {mode !== 'reception' && <td className="is-num">{montant(l.netHT ?? l.montantHT)}</td>}
                      </tr>
                    );
                  })}
                  {!(doc.lignes ?? []).length && <tr><td colSpan={6} className="dac-vide">{t('Aucun article.')}</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          {suivi.length > 0 && (
            <section>
              <h3 className="dac-titre">
                <button type="button" className="dac-replier" aria-expanded={suiviOuvert} onClick={() => setSuiviOuvert((o) => !o)}>
                  <History size={15} /> {t('Suivi')} <span className="dac-replier-nb">{suivi.length}</span>
                  <ChevronDown size={16} className="dac-replier-chevron" />
                </button>
              </h3>
              {suiviOuvert && <ol className="dac-suivi">
                {[...suivi].reverse().map((s, i) => (
                  <li key={i}>
                    <Badge ton={tonStatutAchat(s.statut)}>{libelleStatutAchat(s.statut, piece)}</Badge>
                    <span className="dac-suivi-quand">{dateHeure(s.date)}{s.parNom ? ` · ${s.parNom}` : ''}</span>
                    {s.commentaire && <em>{s.commentaire}</em>}
                  </li>
                ))}
              </ol>}
            </section>
          )}
        </div>
      </Modale>

      <ConfirmModal
        show={Boolean(confirmation)}
        onClose={() => setConfirmation(null)}
        onConfirm={async () => { const c = confirmation; setConfirmation(null); await c?.action(); }}
        title={confirmation?.titre}
        message={confirmation?.texte}
        confirmText={confirmation?.bouton}
        type="info"
      />
    </>
  );
}
