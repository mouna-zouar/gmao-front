import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Eye, FileSpreadsheet, FileText, Image as IconeImage, Loader2, Paperclip, Trash2, UploadCloud, X } from 'lucide-react';
import bonPiecesJointesService from '../../../../services/bonPiecesJointesService';
import { confirmer } from '../../../ui/modals/confirmer';
import { t, locale } from '../../../../i18n';
import './PiecesJointesTab.css';

const CATEGORIES_PIECE_JOINTE = {
  PHOTO: 'Photo',
  RAPPORT: 'Rapport',
  DEVIS: 'Devis',
  BON_LIVRAISON: 'Bon de livraison',
  FACTURE: 'Facture',
  CERTIFICAT: 'Certificat',
  AUTRE: 'Autre',
};

const TYPES_ACCEPTES = [
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
];
const TAILLE_MAX = 20 * 1024 * 1024;

const taille = (n) => {
  if (n == null) return '';
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} Ko`;
  return `${(n / 1024 / 1024).toLocaleString(locale(), { maximumFractionDigits: 1 })} Mo`;
};
const dateHeure = (v) => (v ? new Date(v).toLocaleString(locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const sansExtension = (nom) => String(nom || '').replace(/\.[^.]+$/, '');

const iconeDe = (type) => {
  if (type?.startsWith('image/')) return IconeImage;
  if (type?.includes('sheet') || type?.includes('excel')) return FileSpreadsheet;
  return FileText;
};

let compteurLocal = 0;

export function PiecesJointesTab({ bonMaintenanceId, lectureSeule = false, onNombreChange }) {
  const [documents, setDocuments] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [attente, setAttente] = useState([]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [survol, setSurvol] = useState(false);
  const champFichier = useRef(null);

  const recharger = useCallback(() => bonPiecesJointesService.lister(bonMaintenanceId)
    .then((l) => { setDocuments(l); onNombreChange?.(l.length); })
    .catch(() => setErreur(t('Les pièces jointes n’ont pas pu être chargées.'))), [bonMaintenanceId, onNombreChange]);

  useEffect(() => {
    let annule = false;
    bonPiecesJointesService.lister(bonMaintenanceId)
      .then((l) => { if (!annule) { setDocuments(l); onNombreChange?.(l.length); } })
      .catch(() => { if (!annule) setErreur(t('Les pièces jointes n’ont pas pu être chargées.')); })
      .finally(() => { if (!annule) setChargement(false); });
    return () => { annule = true; };
  }, [bonMaintenanceId, onNombreChange]);

  const ajouterFichiers = (liste) => {
    const refuses = [];
    const nouveaux = [];
    [...(liste || [])].forEach((f) => {
      if (!TYPES_ACCEPTES.includes(f.type)) refuses.push(t('« {nom} » : type non accepté (PDF, image, Word, Excel ou texte).', { nom: f.name }));
      else if (f.size > TAILLE_MAX) refuses.push(t('« {nom} » : dépasse 20 Mo.', { nom: f.name }));
      else {
        compteurLocal += 1;
        nouveaux.push({ cle: compteurLocal, fichier: f, titre: sansExtension(f.name), categorie: f.type.startsWith('image/') ? 'PHOTO' : 'AUTRE' });
      }
    });
    setErreur(refuses.length ? refuses.join(' ') : null);
    if (nouveaux.length) setAttente((a) => [...a, ...nouveaux]);
  };

  const changerAttente = (cle, champ, valeur) => setAttente((a) => a.map((x) => (x.cle === cle ? { ...x, [champ]: valeur } : x)));

  const envoyer = async () => {
    setEnvoi(true);
    setErreur(null);
    const echecs = [];
    for (const x of attente) {
      try {
        await bonPiecesJointesService.ajouter(bonMaintenanceId, x.fichier, { titre: x.titre.trim() || x.fichier.name, categorie: x.categorie });
      } catch (e) {
        echecs.push({ ...x, message: e?.response?.data?.message || t('Envoi impossible.') });
      }
    }
    setAttente(echecs.map((x) => ({ cle: x.cle, fichier: x.fichier, titre: x.titre, categorie: x.categorie })));
    if (echecs.length) setErreur(echecs.map((x) => `« ${x.fichier.name} » : ${x.message}`).join(' '));
    await recharger();
    setEnvoi(false);
  };

  const supprimer = async (d) => {
    const ok = await confirmer(t('Supprimer la pièce jointe « {nom} » ? Le fichier sera effacé du serveur.', { nom: d.titre }),
      { titre: t('Supprimer la pièce jointe'), confirmText: t('Supprimer'), cancelText: t('Annuler') });
    if (!ok) return;
    try {
      await bonPiecesJointesService.supprimer(d.id);
      await recharger();
    } catch {
      setErreur(t('La pièce jointe n’a pas pu être supprimée.'));
    }
  };

  return (
    <div className="pj">
      <div className="bmd-panel-header">
        <div className="bmd-panel-title">
          <h3>{t('Pièces jointes')}</h3>
          <span className="bmd-panel-count">{documents.length}</span>
        </div>
      </div>

      {!lectureSeule && (
        <div
          className={`pj-depot${survol ? ' is-survol' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setSurvol(true); }}
          onDragLeave={() => setSurvol(false)}
          onDrop={(e) => { e.preventDefault(); setSurvol(false); ajouterFichiers(e.dataTransfer.files); }}
        >
          <UploadCloud size={26} aria-hidden="true" />
          <p><strong>{t('Glissez vos fichiers ici')}</strong> {t('ou')}{' '}
            <button type="button" className="pj-lien" onClick={() => champFichier.current?.click()}>{t('parcourez votre ordinateur')}</button>
          </p>
          <small>{t('PDF, image, Word, Excel ou texte · 20 Mo maximum par fichier')}</small>
          <input ref={champFichier} type="file" multiple hidden accept={TYPES_ACCEPTES.join(',')}
            onChange={(e) => { ajouterFichiers(e.target.files); e.target.value = ''; }} />
        </div>
      )}

      {erreur && <p className="pj-erreur" role="alert">{erreur}</p>}

      {attente.length > 0 && (
        <div className="pj-attente">
          <h4>{t('À envoyer ({n})', { n: attente.length })}</h4>
          <ul>
            {attente.map((x) => (
              <li key={x.cle}>
                <span className="pj-icone">{(() => { const I = iconeDe(x.fichier.type); return <I size={17} />; })()}</span>
                <label className="pj-champ pj-champ--titre">
                  <span>{t('Titre')}</span>
                  <input type="text" value={x.titre} maxLength={250} onChange={(e) => changerAttente(x.cle, 'titre', e.target.value)} />
                  <small>{x.fichier.name} · {taille(x.fichier.size)}</small>
                </label>
                <label className="pj-champ">
                  <span>{t('Catégorie')}</span>
                  <select value={x.categorie} onChange={(e) => changerAttente(x.cle, 'categorie', e.target.value)}>
                    {Object.entries(CATEGORIES_PIECE_JOINTE).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
                  </select>
                </label>
                <button type="button" className="pj-retirer" onClick={() => setAttente((a) => a.filter((y) => y.cle !== x.cle))}
                  aria-label={t('Retirer « {nom} »', { nom: x.fichier.name })} title={t('Retirer')} disabled={envoi}>
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
          <div className="pj-attente-actions">
            <button type="button" className="pj-btn" onClick={() => setAttente([])} disabled={envoi}>{t('Annuler')}</button>
            <button type="button" className="pj-btn pj-btn--principal" onClick={envoyer} disabled={envoi}>
              {envoi ? <Loader2 size={15} className="spinner" /> : <Paperclip size={15} />} {t('Joindre ({n})', { n: attente.length })}
            </button>
          </div>
        </div>
      )}

      {chargement ? (
        <div className="pj-vide"><Loader2 size={20} className="spinner" /></div>
      ) : documents.length === 0 ? (
        <p className="bmd-flow-empty pj-vide"><Paperclip size={18} /> {t('Aucune pièce jointe pour ce bon.')}</p>
      ) : (
        <ul className="pj-liste">
          {documents.map((d) => {
            const Icone = iconeDe(d.typeMime);
            const affichable = d.typeMime?.startsWith('image/') || d.typeMime === 'application/pdf';
            return (
              <li key={d.id}>
                {d.typeMime?.startsWith('image/') ? (
                  <a className="pj-vignette" href={bonPiecesJointesService.url(d.id)} target="_blank" rel="noopener noreferrer">
                    <img src={bonPiecesJointesService.url(d.id)} alt={d.titre} loading="lazy" />
                  </a>
                ) : (
                  <span className="pj-icone pj-icone--grande"><Icone size={20} /></span>
                )}
                <div className="pj-texte">
                  <strong>{d.titre}</strong>
                  <span>{[t(CATEGORIES_PIECE_JOINTE[d.categorie] || 'Autre'), taille(d.taille), dateHeure(d.dateAjout), d.ajouteParNom].filter(Boolean).join(' · ')}</span>
                </div>
                <div className="pj-actions">
                  <a className="pj-ico" href={bonPiecesJointesService.url(d.id)} target="_blank" rel="noopener noreferrer"
                    title={affichable ? t('Ouvrir') : t('Télécharger')} aria-label={affichable ? t('Ouvrir « {nom} »', { nom: d.titre }) : t('Télécharger « {nom} »', { nom: d.titre })}>
                    {affichable ? <Eye size={16} /> : <Download size={16} />}
                  </a>
                  {!lectureSeule && (
                    <button type="button" className="pj-ico pj-ico--alerte" onClick={() => supprimer(d)}
                      title={t('Supprimer')} aria-label={t('Supprimer « {nom} »', { nom: d.titre })}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
