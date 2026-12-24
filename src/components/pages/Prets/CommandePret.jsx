import { useCallback, useEffect, useState } from 'react';
// import { AlertTriangle, Check, CloudCheck, FileCheck, History, Loader2, PackageSearch, Send, ShoppingCart } from 'lucide-react';
// import { AlertTriangle, Check, ChevronDown, CloudCheck, FileCheck, History, Loader2, PackageSearch, Printer, Send, ShoppingCart } from 'lucide-react';
import { AlertTriangle, ArrowRight, Building2, CalendarDays, Check, ChevronDown, CloudCheck, FileCheck, History, Loader2, MessageSquareText, PackageSearch, Printer, Send, ShoppingCart } from 'lucide-react';
import Modale from '../../commun/Modale';
import { Badge } from '../../commun/TableauBord';
import depotCubixService from '../../../services/depotCubixService';
import achatService from '../../../services/Bonmaintenancedocumentachatservice';
import {
  // CODE_DEMANDE, ETAPES_ACHAT, aValiderAchat, auteurAchat, indexEtapeAchat, libelleStatutAchat, lireSuiviAchat, statutAchat, transfererAuStock, validerEtEnvoyer,
  // CODE_BESOIN, CODE_DEMANDE, ETAPES_ACHAT, aValiderAchat, auteurAchat, etapesAchat, imprimerDocumentAchat, indexEtapeAchat, libelleStatutAchat, lireSuiviAchat, statutAchat, tonStatutAchat,
  CODE_BESOIN, CODE_DEMANDE, aValiderAchat, auteurAchat, etapesAchat, imprimerDocumentAchat, indexEtapeAchat, libelleStatutAchat, lireSuiviAchat, statutAchat, tonStatutAchat,
  transfererAuStock, validerEtEnvoyer,
} from '../bonmaintenance/circuitAchat';
import { t, locale } from '../../../i18n';
import '../DocumentsAchat/DocumentsAchat.css';
import './CommandePret.css';

const nombre = (v) => (v == null ? '' : Number(v).toLocaleString(locale(), { maximumFractionDigits: 3 }));
const montant = (v) => (v == null ? '—' : Number(v).toLocaleString(locale(), { minimumFractionDigits: 3, maximumFractionDigits: 3 }));
const dateHeure = (d) => (d ? new Date(d).toLocaleString(locale()) : '—');
const dateCourte = (d) => (d ? new Date(d).toLocaleDateString(locale()) : '—');

const CONFIRMATIONS = {
  // valider: { titre: 'Valider et envoyer à Cubix', texte: 'Valider {num} et l’envoyer à Cubix ?', bouton: 'Valider' },
  valider: { titre: 'Valider et envoyer à MEDSYS', texte: 'Valider {num} et l’envoyer à MEDSYS ?', bouton: 'Valider' },
  cloturer: { titre: 'Clôturer', texte: 'Clôturer {num} ? Le bon du prêt sera terminé.', bouton: 'Clôturer' },
};

export default function CommandePret({ pret, cote: coteInitial, onFermer, onChange }) {
  const [cote, setCote] = useState(coteInitial || (pret.pieceRetourId ? 'retour' : 'aller'));
  const pieceId = cote === 'retour' && pret.pieceRetourId ? pret.pieceRetourId : pret.pieceId;
  const [piece, setPiece] = useState(null);
  const [lignes, setLignes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState(null);
  const [reception, setReception] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [suiviOuvert, setSuiviOuvert] = useState(false);
  const [depots, setDepots] = useState({});

  const charger = useCallback(() => Promise.all([achatService.piece(pieceId), achatService.lignesPiece(pieceId)])
    .then(([p, l]) => {
      setPiece(p);
      setLignes(Array.isArray(l) ? l : []);
    }), [pieceId]);

  useEffect(() => {
    let annule = false;
    Promise.all([achatService.piece(pieceId), achatService.lignesPiece(pieceId)])
      .then(([p, l]) => {
        if (annule) return;
        setPiece(p);
        setLignes(Array.isArray(l) ? l : []);
      })
      .catch(() => { if (!annule) setMessage({ ok: false, texte: t('La commande est introuvable.') }); })
      .finally(() => { if (!annule) setChargement(false); });
    return () => { annule = true; };
  }, [pieceId]);

  const depotId = piece?.depotId;
  const depotDestinationId = piece?.depotDestinationId;
  useEffect(() => {
    let annule = false;
    if (depotId == null && depotDestinationId == null) return undefined;
    depotCubixService.getAll()
      .then((l) => (Array.isArray(l) ? l : l?.content ?? []))
      .catch(() => [])
      .then((l) => { if (!annule) setDepots(Object.fromEntries(l.map((d) => [d.id, d.nom || d.codeDepots]))); });
    return () => { annule = true; };
  }, [depotId, depotDestinationId]);

  const imprimer = async () => {
    setOccupe(true);
    try {
      await imprimerDocumentAchat({
        doc: { pieceId, piece, lignes: lignes.map((l) => ({ ...l, netHT: l.montantHT })) },
        bon: { serviceNom: pret.serviceNom },
        articleSecours: (l) => ({ designation: l.designation }),
        pret: besoin ? {
          num: pret.num,
          appareil: [pret.designation, pret.numeroSerie && t('N° {n}', { n: pret.numeroSerie })].filter(Boolean).join(' · '),
          appareilPanne: pret.remplaceDesignation,
          dateSortie: pret.dateSortie,
          dateRetourPrevue: pret.dateRetourPrevue,
          preteur: pret.origine === 'EXTERNE' ? pret.preteurNom || null : null,
        } : null,
      });
    } catch {
      setMessage({ ok: false, texte: t("L'impression n'a pas pu être préparée.") });
    } finally {
      setOccupe(false);
    }
  };

  const executer = async (action) => {
    setOccupe(true);
    setMessage(null);
    try {
      const r = await action();
      await charger();
      onChange?.();
      if (r) setMessage(r);
      return true;
    } catch (e) {
      setMessage({ ok: false, texte: e?.response?.data?.message || t('L’action n’a pas pu être enregistrée.') });
      return false;
    } finally {
      setOccupe(false);
    }
  };

  const resultatCubix = (r) => ({
    ok: r?.succes === true || r?.enAttente === true,
    // texte: r?.message || t('Cubix est injoignable pour le moment.'),
    texte: r?.message || t('MEDSYS est injoignable pour le moment.'),
  });

  const confirmer = async () => {
    const action = confirmation;
    setConfirmation(null);
    if (action === 'valider') await executer(async () => resultatCubix(await validerEtEnvoyer(pieceId)));
    if (action === 'cloturer') await executer(() => achatService.workflow(pieceId, 'cloturer', auteurAchat()).then(() => null));
  };

  const enregistrerReception = async () => {
    const receptions = lignes.map((l) => ({ ligneId: l.id, qteRecue: reception[l.id] }));
    const ok = await executer(() => achatService.workflow(pieceId, 'receptionner', { ...auteurAchat(), receptions }).then(() => null));
    if (ok) setReception(null);
  };

  const statut = piece ? statutAchat(piece) : null;
  // const index = statut ? indexEtapeAchat(statut) : -1;
  const etapes = etapesAchat(piece, { sansReception: true });
  const index = statut ? indexEtapeAchat(statut, etapes) : -1;
  const suivi = lireSuiviAchat(piece);
  const num = piece?.numPiece || (cote === 'retour' ? pret.retourNum : pret.commandeNum) || `#${pieceId}`;
  const dernier = suivi[suivi.length - 1];
  const refus = statut === 'BROUILLON' && dernier?.commentaire?.startsWith('Refusé');
  const demande = piece ? piece.codePieceType === CODE_DEMANDE : pret.origine !== 'EXTERNE';
  const besoin = piece ? piece.codePieceType === CODE_BESOIN : false;

  const changerCote = (c) => {
    if (c === cote) return;
    setCote(c);
    setPiece(null);
    setLignes([]);
    setChargement(true);
    setMessage(null);
    setReception(null);
    setConfirmation(null);
    setSuiviOuvert(false);
  };

  const bouton = (Icone, texte, onClick, classe = 'dac-btn--principal') => (
    <button type="button" className={`dac-btn ${classe}`} onClick={onClick} disabled={occupe}>
      {occupe ? <Loader2 size={14} className="spinner" /> : <Icone size={14} />} {texte}
    </button>
  );

  let actions = null;
  if (piece && !confirmation && !reception) {
    // if (aValiderAchat(statut)) actions = bouton(Check, t('Valider et envoyer à Cubix'), () => setConfirmation('valider'));
    if (aValiderAchat(statut)) actions = bouton(Check, t('Valider et envoyer à MEDSYS'), () => setConfirmation('valider'));
    else if (statut === 'VALIDE' && !piece.cubixNumPiece) {
      // actions = bouton(Send, t('Réessayer l’envoi à Cubix'), () => executer(async () => resultatCubix(await transfererAuStock(pieceId))));
      actions = bouton(Send, t('Réessayer l’envoi à MEDSYS'), () => executer(async () => resultatCubix(await transfererAuStock(pieceId))));
    // } else if (statut === 'COMMANDE' || statut === 'PARTIELLEMENT_RECEPTIONNE') {
    } else if (!besoin && (statut === 'COMMANDE' || statut === 'PARTIELLEMENT_RECEPTIONNE')) {
      actions = bouton(PackageSearch, t('Réceptionner'), () => setReception(Object.fromEntries(lignes.map((l) => [l.id, String(l.qte ?? 0)]))));
    } else if (statut === 'RECEPTIONNE') actions = bouton(FileCheck, t('Clôturer'), () => setConfirmation('cloturer'));
  }

  const pied = (
    <div className="dac-pied">
      {piece && (
        <button type="button" className="dac-btn" onClick={imprimer} disabled={occupe}><Printer size={15} /> {t('Imprimer')}</button>
      )}
      <span className="dac-pied-espace" />
      {confirmation ? (
        <>
          <button type="button" className="dac-btn" onClick={() => setConfirmation(null)}>{t('Annuler')}</button>
          {bouton(Check, t(CONFIRMATIONS[confirmation].bouton), confirmer)}
        </>
      ) : reception ? (
        <>
          <button type="button" className="dac-btn" onClick={() => setReception(null)}>{t('Annuler')}</button>
          {bouton(PackageSearch, t('Enregistrer la réception'), enregistrerReception)}
        </>
      ) : (
        <>
          <button type="button" className="dac-btn" onClick={onFermer}>{t('Fermer')}</button>
          {actions}
        </>
      )}
    </div>
  );

  // const titre = cote === 'retour' ? t('Bon de retour du prêt') : demande ? t('Bon de demande du prêt') : t('Bon de commande du prêt');
  const titre = cote === 'retour' ? t('Bon de retour du prêt') : demande ? t('Bon de demande du prêt')
    : besoin ? t('Expression des besoins du prêt') : t('Bon de commande du prêt');
  const nomDepot = (id) => (id == null ? null : depots[id] || `#${id}`);
  const totalHT = lignes.reduce((s, l) => s + (Number(l.montantHT) || 0), 0);

  return (
    <Modale ouvert onFermer={onFermer} icone={ShoppingCart} taille="lg" surtitre={`${pret.num || ''} · ${num}`} titre={titre} pied={pied}>
      <div className="dac-fiche pcm2">
        <div className="dac-fiche-tete">
          {statut && <Badge ton={tonStatutAchat(statut)}>{libelleStatutAchat(statut, piece)}</Badge>}
          {piece?.cubixNumPiece && (
            <span className="dac-cubix" title={dateHeure(piece.dateTransfertCubix)}>{t('MEDSYS')} · {piece.cubixNumPiece}</span>
          )}
          {pret.pieceRetourId && (
            <div className="pcm-cotes pcm2-cotes" role="tablist" aria-label={t('Bons du prêt')}>
              {[
                { c: 'aller', l: t('Aller'), n: pret.commandeNum },
                { c: 'retour', l: t('Retour'), n: pret.retourNum },
              ].map((o) => (
                <button key={o.c} type="button" role="tab" aria-selected={cote === o.c} className={cote === o.c ? 'is-actif' : ''}
                  onClick={() => changerCote(o.c)}>
                  <strong>{o.l}</strong>{o.n && <small>{o.n}</small>}
                </button>
              ))}
            </div>
          )}
        </div>

        {chargement && <p className="pcm-vide"><Loader2 size={20} className="spinner" /></p>}

        {message && (
          <p className={`dac-message ${message.ok ? 'is-ok' : 'is-erreur'}`} role="status">
            {message.ok ? <CloudCheck size={15} /> : <AlertTriangle size={15} />} {message.texte}
          </p>
        )}

        {!chargement && piece && (
          <>
            {refus && <p className="dac-message is-erreur"><AlertTriangle size={14} /> {dernier.commentaire}</p>}

            <ol className="dac-circuit" aria-label={t("Circuit d'achat")}>
              {/* {ETAPES_ACHAT.map((e, i) => ( */}
              {etapes.map((e, i) => (
                <li key={e.cle} className={`${i < index ? 'is-faite' : ''} ${i === index ? 'is-actuelle' : ''}`}>
                  <span className="dac-circuit-point">{i < index ? <Check size={11} strokeWidth={3} /> : i + 1}</span>
                  <span className="dac-circuit-label">{libelleStatutAchat(i === index && statut === 'PARTIELLEMENT_RECEPTIONNE' ? statut : e.cle, piece)}</span>
                </li>
              ))}
            </ol>

            {/* <dl className="dac-infos">
              <div><dt>{t('Prêt')}</dt><dd><b>{pret.num || '—'}</b></dd></div>
              <div>
                <dt>{t('Appareil')}</dt>
                <dd>{[pret.designation, pret.numeroSerie && t('N° {n}', { n: pret.numeroSerie })].filter(Boolean).join(' · ') || '—'}</dd>
              </div>
              {demande ? (
                <div><dt>{cote === 'retour' ? t('Service qui rend l’appareil') : t('Service qui reçoit l’appareil')}</dt><dd>{pret.serviceNom || '—'}</dd></div>
              ) : (
                // <div><dt>{t('Fournisseur')}</dt><dd>{pret.preteurNom || (piece.cibleId ? `#${piece.cibleId}` : '—')}</dd></div>
                <div><dt>{besoin ? t('Prêté par') : t('Fournisseur')}</dt><dd>{pret.preteurNom || (piece.cibleId ? `#${piece.cibleId}` : '—')}</dd></div>
              )}
              {demande ? (
                <div>
                  <dt>{t('Dépôt source → destination')}</dt>
                  <dd>{[nomDepot(piece.depotId), nomDepot(piece.depotDestinationId)].filter(Boolean).join(' → ') || '—'}</dd>
                </div>
              ) : (
                <div><dt>{t('Dépôt')}</dt><dd>{nomDepot(piece.depotId) || '—'}</dd></div>
              )}
              <div><dt>{t('Date')}</dt><dd>{dateCourte(piece.date || piece.dateCreation)}</dd></div>
              <div><dt>{t('Montant TTC')}</dt><dd>{montant(piece.ttc)}{piece.devise ? ` ${piece.devise}` : ''}</dd></div>
            </dl>

            {piece.commentaire && (
              <dl className="dac-infos pcm2-motif">
                <div><dt>{t('Motif')}</dt><dd>{piece.commentaire}</dd></div>
              </dl>
            )}

            */}
            <div className="pcm2-hero">
              <span className="pcm2-hero__ico" aria-hidden="true"><PackageSearch size={22} /></span>
              <div className="pcm2-hero__texte">
                <small>{t('Appareil')}</small>
                <strong>{pret.designation || '—'}</strong>
                <span>{[pret.num, pret.numeroSerie && t('N° {n}', { n: pret.numeroSerie })].filter(Boolean).join(' · ')}</span>
              </div>
              <div className="pcm2-hero__montant">
                <small>{t('Montant TTC')}</small>
                <strong>{montant(piece.ttc)}{piece.devise ? <em> {piece.devise}</em> : null}</strong>
              </div>
            </div>

            <div className="pcm2-trajet">
              {demande ? (
                <>
                  <div className="pcm2-trajet__bout">
                    <small>{t('Dépôt source')}</small>
                    <strong>{nomDepot(piece.depotId) || '—'}</strong>
                  </div>
                  <span className="pcm2-trajet__fleche" aria-hidden="true"><ArrowRight size={18} /></span>
                  <div className="pcm2-trajet__bout">
                    <small>{t('Dépôt destination')}</small>
                    <strong>{nomDepot(piece.depotDestinationId) || '—'}</strong>
                  </div>
                </>
              ) : (
                <>
                  {besoin ? (
                    <div className="pcm2-trajet__bout">
                      <small>{t('Service qui reçoit l’appareil')}</small>
                      <strong>{pret.serviceNom || '—'}</strong>
                    </div>
                  ) : (
                    <div className="pcm2-trajet__bout">
                      <small>{besoin ? t('Prêté par') : t('Fournisseur')}</small>
                      <strong>{pret.preteurNom || (piece.cibleId ? `#${piece.cibleId}` : '—')}</strong>
                    </div>
                  )}
                  <span className="pcm2-trajet__fleche" aria-hidden="true"><ArrowRight size={18} /></span>
                  <div className="pcm2-trajet__bout">
                    <small>{t('Dépôt')}</small>
                    <strong>{nomDepot(piece.depotId) || '—'}</strong>
                  </div>
                </>
              )}
            </div>

            <dl className="pcm2-meta">
              {demande && (
                <div>
                  <dt><Building2 size={14} aria-hidden="true" /> {cote === 'retour' ? t('Service qui rend l’appareil') : t('Service qui reçoit l’appareil')}</dt>
                  <dd>{pret.serviceNom || '—'}</dd>
                </div>
              )}
              {besoin && pret.origine === 'EXTERNE' && (
                <div><dt><Building2 size={14} aria-hidden="true" /> {t('Prêté par')}</dt><dd>{pret.preteurNom || (piece.cibleId ? `#${piece.cibleId}` : '—')}</dd></div>
              )}
              {pret.remplaceDesignation && (
                <div><dt><PackageSearch size={14} aria-hidden="true" /> {t('Appareil en panne')}</dt><dd>{pret.remplaceDesignation}</dd></div>
              )}
              <div><dt><CalendarDays size={14} aria-hidden="true" /> {t('Date')}</dt><dd>{dateCourte(piece.date || piece.dateCreation)}</dd></div>
            </dl>

            {piece.commentaire && (
              <div className="pcm2-note">
                <MessageSquareText size={16} aria-hidden="true" />
                <div><small>{t('Motif')}</small><p>{piece.commentaire}</p></div>
              </div>
            )}

            {besoin && (piece.autresBesoins || !lignes.length) && (
              <section>
                <h3 className="dac-titre">{t('Besoin')}</h3>
                <div className="pcm2-note">
                  <MessageSquareText size={16} aria-hidden="true" />
                  <div><p>{piece.autresBesoins || piece.note || '—'}</p></div>
                </div>
              </section>
            )}
            {besoin && !lignes.length ? null : (
            <section>
              <h3 className="dac-titre">{reception ? t('Quantités reçues') : t('Articles')}</h3>
              <div className="dac-table-cadre">
                <table className="dac-table">
                  <thead>
                    <tr>
                      <th>{t('Article')}</th>
                      <th className="is-num">{t('Qté')}</th>
                      <th className="is-num">{t('Reçue')}</th>
                      <th>{t('Unité')}</th>
                      {!reception && <th className="is-num">{t('P.U.')}</th>}
                      {!reception && <th className="is-num">{t('Montant HT')}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {lignes.map((l) => (
                      <tr key={l.id}>
                        <td>{l.designation}</td>
                        <td className="is-num">{nombre(l.qte)}</td>
                        <td className="is-num">
                          {reception ? (
                            <input type="number" min="0" max={l.qte ?? undefined} step="any" className="dac-saisie"
                              value={reception[l.id] ?? ''} onChange={(e) => setReception((r) => ({ ...r, [l.id]: e.target.value }))}
                              aria-label={t('Quantité reçue')} />
                          ) : nombre(l.qteRecue ?? 0)}
                        </td>
                        <td>{l.unite || '—'}</td>
                        {!reception && <td className="is-num">{montant(l.prixUnitaire)}</td>}
                        {!reception && <td className="is-num">{montant(l.montantHT)}</td>}
                      </tr>
                    ))}
                    {!lignes.length && <tr><td colSpan={6} className="dac-vide">{t('Aucun article.')}</td></tr>}
                  </tbody>
                  {!reception && lignes.length > 1 && (
                    <tfoot>
                      <tr className="pcm2-total">
                        <td colSpan={5}>{t('Total HT')}</td>
                        <td className="is-num">{montant(totalHT)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </section>
            )}

            {confirmation && (
              <p className="pcm-confirmation" role="alert">
                <strong>{t(CONFIRMATIONS[confirmation].titre)}</strong>
                <span>{t(CONFIRMATIONS[confirmation].texte, { num })}</span>
              </p>
            )}

            {suivi.length > 0 && (
              <section>
                <h3 className="dac-titre">
                  <button type="button" className="dac-replier" aria-expanded={suiviOuvert} onClick={() => setSuiviOuvert((o) => !o)}>
                    <History size={15} /> {t('Suivi')} <span className="dac-replier-nb">{suivi.length}</span>
                    <ChevronDown size={16} className="dac-replier-chevron" />
                  </button>
                </h3>
                {suiviOuvert && (
                  <ol className="dac-suivi">
                    {[...suivi].reverse().map((s, i) => (
                      <li key={i}>
                        <Badge ton={tonStatutAchat(s.statut)}>{libelleStatutAchat(s.statut, piece)}</Badge>
                        <span className="dac-suivi-quand">{dateHeure(s.date)}{s.parNom ? ` · ${s.parNom}` : ''}</span>
                        {s.commentaire && <em>{s.commentaire}</em>}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </Modale>
  );
}
