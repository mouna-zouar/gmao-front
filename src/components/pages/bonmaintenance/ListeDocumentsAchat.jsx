import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, ClipboardList, CloudCheck, Loader2, PackageSearch, ShoppingCart } from 'lucide-react';
import { Modale } from '../../commun';
import bonMaintenanceDocumentAchatService from '../../../services/Bonmaintenancedocumentachatservice';
import prestataireArticleService from '../../../services/prestataireArticleService';
import authService from '../../../services/Authservice';
import { t, tp } from '../../../i18n';
import { htmlUtile, nettoyerHtml } from './editeurHtml';
import './ListeDocumentsAchat.css';

// const CODES = { DEMANDE: '.D_Fourniture', COMMANDE: '.COMMANDE_FOURNISSEUR' };
const CODES = { DEMANDE: '.D_Fourniture', COMMANDE: '.COMMANDE_FOURNISSEUR', BESOIN: '.EXP_BESOIN_ACHAT' };
const LIBELLES = {
  BROUILLON: 'Demande', EN_ATTENTE_VALIDATION: 'En attente de validation', VALIDE: 'Validé',
  // COMMANDE: 'Envoyé à Cubix', PARTIELLEMENT_RECEPTIONNE: 'Partiellement réceptionné', RECEPTIONNE: 'Réceptionné', CLOTURE: 'Clôturé',
  COMMANDE: 'Envoyé à MEDSYS', PARTIELLEMENT_RECEPTIONNE: 'Partiellement réceptionné', RECEPTIONNE: 'Réceptionné', CLOTURE: 'Clôturé',
};
const statutDe = (p) => p?.statutAchat || (p?.cubixPieceId != null ? 'COMMANDE' : 'BROUILLON');
// circuit court : « Envoyé à Cubix » pour les demandes comme pour les commandes (avant : « Transmis » pour une demande)
const libelleStatut = (s) => t(LIBELLES[s] || s);
const acceptable = (p) => !p?.cubixNumPiece && ['BROUILLON', 'EN_ATTENTE_VALIDATION', 'VALIDE'].includes(statutDe(p));
const dateCourte = (d) => (d ? new Date(d).toLocaleDateString() : '—');

export default function ListeDocumentsAchat({ ouvert, type, bonMaintenance, onFermer, onChange, enfants }) {
  const demande = type === 'DEMANDE';
  const besoin = type === 'BESOIN';
  const bonNom = bonMaintenance?.num || bonMaintenance?.titre || `#${bonMaintenance?.id}`;
  const [documents, setDocuments] = useState([]);
  const [articles, setArticles] = useState({});
  const [chargement, setChargement] = useState(false);
  const [occupe, setOccupe] = useState(null);
  const [message, setMessage] = useState(null);

  const charger = useCallback(async () => {
    if (!bonMaintenance?.id) return;
    setChargement(true);
    try {
      const tous = await bonMaintenanceDocumentAchatService.findByBonMaintenanceId(bonMaintenance.id);
      const liste = (tous ?? []).filter((d) => d.piece?.codePieceType === CODES[type]);
      setDocuments(liste);
      const ids = liste.flatMap((d) => (d.lignes ?? []).map((l) => l.prestataireArticlesId));
      prestataireArticleService.getParIds(ids).then(setArticles).catch(() => {});
    } catch {
      setMessage({ ok: false, texte: t('Impossible de charger les documents d’achat.') });
    } finally {
      setChargement(false);
    }
  }, [bonMaintenance?.id, type]);

  useEffect(() => { if (ouvert) { setMessage(null); charger(); } }, [ouvert, charger]);

  const accepter = async (d) => {
    setOccupe(d.id);
    setMessage(null);
    const u = authService.getCurrentUser() || {};
    const r = await bonMaintenanceDocumentAchatService.accepter(d.pieceId, {
      id: u.personnelId ?? u.userId ?? null, nom: u.userNom || u.login || null,
    });
    setOccupe(null);
    // setMessage({ ok: r?.succes === true || r?.enAttente === true, texte: r?.message || t('Cubix est injoignable pour le moment.') });
    setMessage({ ok: r?.succes === true || r?.enAttente === true, texte: r?.message || t('MEDSYS est injoignable pour le moment.') });
    await charger();
    onChange?.();
  };

  const nomLigne = (l) => articles[String(l.prestataireArticlesId)]?.designation || l.nomTech
    || t('Article #{id}', { id: l.prestataireArticlesId });

  return (
    <Modale ouvert={ouvert} onFermer={() => { if (!occupe) onFermer(); }} icone={besoin ? ClipboardList : demande ? PackageSearch : ShoppingCart} taille="xl"
      titre={besoin
        ? t('Expressions des besoins — {bon}', { bon: bonNom })
        : demande
          ? t('Demandes — {bon}', { bon: bonNom })
          : t('Commandes — {bon}', { bon: bonNom })}>
      {message && (
        <p className={`lda-message ${message.ok ? 'is-ok' : 'is-erreur'}`}>
          {message.ok ? <CloudCheck size={16} /> : <AlertTriangle size={16} />} {message.texte}
        </p>
      )}
      {chargement && documents.length === 0 ? (
        <p className="lda-vide"><Loader2 size={20} className="lda-tourne" /> {t('Chargement…')}</p>
      ) : documents.length === 0 ? (
        <p className="lda-vide">{besoin ? t('Aucune expression des besoins pour ce bon.') : demande ? t('Aucune demande de fourniture pour ce bon.') : t('Aucune commande fournisseur pour ce bon.')}</p>
      ) : (
        <div className="lda-table-wrap">
          <table className="lda-table">
            <thead>
              <tr>
                <th>{t('N°')}</th>
                <th>{t('Date')}</th>
                <th>{t('Articles')}</th>
                <th>{t('État')}</th>
                <th aria-label={t('Actions')} />
              </tr>
            </thead>
            <tbody>
              {documents.map((d) => {
                const s = statutDe(d.piece);
                return (
                  <tr key={d.id}>
                    <td className="lda-num">{d.piece?.numPiece || `#${d.pieceId}`}</td>
                    <td>{dateCourte(d.piece?.date || d.piece?.dateCreation)}</td>
                    <td>
                      <ul className="lda-lignes">
                        {(d.lignes ?? []).map((l) => (
                          <li key={l.id}><span>{nomLigne(l)}</span> <strong>× {l.qte ?? '—'}</strong></li>
                        ))}
                      </ul>
                      {besoin && htmlUtile(d.piece?.autresBesoins) && (
                        <div className="lda-autres">
                          <span className="lda-autres__titre">{t('Autres besoins')}</span>
                          <div className="rl-contenu" dangerouslySetInnerHTML={{ __html: nettoyerHtml(d.piece.autresBesoins) }} />
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`lda-statut lda-statut--${s.toLowerCase()}`}>{libelleStatut(s)}</span>
                      {d.piece?.cubixNumPiece && <span className="lda-cubix"><CloudCheck size={12} /> {d.piece.cubixNumPiece}</span>}
                    </td>
                    <td className="lda-actions">
                      {acceptable(d.piece) && (
                        <button type="button" className="cm-btn cm-btn--principal" onClick={() => accepter(d)} disabled={occupe != null}>
                          {/* {occupe === d.id ? <Loader2 size={15} className="lda-tourne" /> : <Check size={15} />} {t('Valider et envoyer à Cubix')} */}
                          {occupe === d.id ? <Loader2 size={15} className="lda-tourne" /> : <Check size={15} />} {t('Valider et envoyer à MEDSYS')}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {/* <p className="lda-compte">{tp(demande ? 'demande' : 'commande', documents.length)}</p> */}
          <p className="lda-compte">{besoin ? t('{n} expression(s) des besoins', { n: documents.length }) : tp(demande ? 'demande' : 'commande', documents.length)}</p>
        </div>
      )}
      {enfants}
    </Modale>
  );
}
