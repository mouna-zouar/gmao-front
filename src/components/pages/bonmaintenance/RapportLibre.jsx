import { useCallback, useEffect, useRef, useState } from 'react';
// import { Braces, ChevronRight, Download, Eye, EyeOff, FileText, LayoutTemplate, Loader2, Printer, Save, Sparkles } from 'lucide-react';
import { Braces, ChevronRight, Download, Eye, EyeOff, FileText, Image as ImageIcon, LayoutTemplate, Loader2, Paperclip, Plus, Printer, Save, Sparkles } from 'lucide-react';
import bonMaintenanceRapportService from '../../../services/bonMaintenanceRapportService';
import bonPiecesJointesService from '../../../services/bonPiecesJointesService';
import authService from '../../../services/Authservice';
import { imprimerHtml } from '../../../utils/imprimerListe';
import { enteteImpression } from './circuitAchat';
import { t, locale } from '../../../i18n';
import { confirmer } from '../../ui/modals/confirmer';
import EditeurRiche from './EditeurRiche';
import { TYPE_HTML_GLISSE, echapperHtml as echapper, htmlUtile, nettoyerHtml as nettoyer, texteSeulHtml as texteSeul } from './editeurHtml';
import { GROUPES_BALISES, baliseHtml, resoudreBalises } from './balisesRapport';
import './RapportLibre.css';


const dateHeure = (v) => (v ? new Date(v).toLocaleString(locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

const liste = (l) => (Array.isArray(l) && l.length ? `<ul>${l.map((x) => `<li>${echapper(x)}</li>`).join('')}</ul>` : '<p><br></p>');
const para = (s) => (s ? `<p>${echapper(s).replace(/\n/g, '<br>')}</p>` : '<p><br></p>');

function Lien({ icone: Icone, onClick, children }) {
  return (
    <span role="button" tabIndex={0} className="rl-btn" onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}>
      <Icone size={15} /> {children}
    </span>
  );
}

// function PanneauBalises({ ouvert, onBasculer, actif, onInserer }) {
//   if (!ouvert) {
//     return (
//       <button type="button" className="rl-balises-replie" onClick={onBasculer} title={t('Afficher les balises')} aria-label={t('Afficher les balises')}>
//         <Braces size={16} /> <span>{t('Balises')}</span>
//       </button>
//     );
//   }
//   return (
//     <aside className="rl-balises" aria-label={t('Balises')}>
//       <div className="rl-balises-tete">
//         <strong><Braces size={15} /> {t('Balises')}</strong>
//         <button type="button" className="rl-outil" onClick={onBasculer} title={t('Masquer les balises')} aria-label={t('Masquer les balises')}>
//           <ChevronRight size={16} />
//         </button>
//       </div>
//       <p className="rl-balises-aide">{t('Glissez une balise dans le texte, ou cliquez dessus pour l’insérer au curseur. Elle sera remplacée par la valeur du bon à l’impression et dans Word.')}</p>
//       {GROUPES_BALISES.map((g) => (
//         <section key={g.titre} className="rl-balises-groupe">
//           <h4>{t(g.titre)}</h4>
//           <div className="rl-balises-liste">
//             {g.balises.map((b) => (
//               <span key={b.cle} role="button" tabIndex={actif ? 0 : -1} aria-disabled={!actif}
//                 className={`rl-balise-source${b.bloc ? ' rl-balise-source--bloc' : ''}${actif ? '' : ' is-inactif'}`}
//                 draggable={actif}
//                 onDragStart={(e) => {
//                   e.dataTransfer.setData(TYPE_HTML_GLISSE, baliseHtml(b.cle));
//                   e.dataTransfer.setData('text/plain', `{${t(b.label)}}`);
//                   e.dataTransfer.effectAllowed = 'copy';
//                 }}
//                 onMouseDown={(e) => e.preventDefault()}
//                 onClick={() => { if (actif) onInserer(baliseHtml(b.cle)); }}
//                 onKeyDown={(e) => { if (actif && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onInserer(baliseHtml(b.cle)); } }}>
//                 {t(b.label)}
//               </span>
//             ))}
//           </div>
//         </section>
//       ))}
//     </aside>
//   );
// }

const TAILLE_MAX_PJ = 20 * 1024 * 1024;

const htmlPieceJointe = (d) => {
  const url = echapper(bonPiecesJointesService.url(d.id));
  const titre = echapper(d.titre || t('Pièce jointe'));
  return d.typeMime?.startsWith('image/')
    ? `<p><img src="${url}" alt="${titre}" style="max-width:100%;height:auto;"></p>`
    : `<p><a href="${url}" target="_blank" rel="noopener noreferrer">📎 ${titre}</a></p>`;
};

function Glissable({ actif, html, texte, className, onInserer, children, title }) {
  return (
    <span role="button" tabIndex={actif ? 0 : -1} aria-disabled={!actif} title={title}
      className={`${className}${actif ? '' : ' is-inactif'}`}
      draggable={actif}
      onDragStart={(e) => {
        e.dataTransfer.setData(TYPE_HTML_GLISSE, html);
        e.dataTransfer.setData('text/plain', texte);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => { if (actif) onInserer(html); }}
      onKeyDown={(e) => { if (actif && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onInserer(html); } }}>
      {children}
    </span>
  );
}

function PanneauBalises({ ouvert, onBasculer, actif, onInserer, piecesJointes, onAjouterFichiers, envoiPj }) {
  const [onglet, setOnglet] = useState('balises');
  const fichier = useRef(null);
  if (!ouvert) {
    return (
      <button type="button" className="rl-balises-replie" onClick={onBasculer} title={t('Afficher les balises')} aria-label={t('Afficher les balises')}>
        <Braces size={16} /> <span>{t('Balises')}</span>
      </button>
    );
  }
  return (
    <aside className="rl-balises" aria-label={t('Balises')}>
      <div className="rl-balises-tete">
        <div className="rl-panneau-onglets" role="tablist">
          <button type="button" role="tab" aria-selected={onglet === 'balises'} className={onglet === 'balises' ? 'is-actif' : ''} onClick={() => setOnglet('balises')}>
            <Braces size={14} /> {t('Balises')}
          </button>
          <button type="button" role="tab" aria-selected={onglet === 'pj'} className={onglet === 'pj' ? 'is-actif' : ''} onClick={() => setOnglet('pj')}>
            <Paperclip size={14} /> {t('Pièces jointes')} {piecesJointes.length > 0 && <span className="rl-panneau-nb">{piecesJointes.length}</span>}
          </button>
        </div>
        <button type="button" className="rl-outil" onClick={onBasculer} title={t('Masquer les balises')} aria-label={t('Masquer les balises')}>
          <ChevronRight size={16} />
        </button>
      </div>
      {onglet === 'balises' ? (
        <>
          <p className="rl-balises-aide">{t('Glissez une balise dans le texte, ou cliquez dessus pour l’insérer au curseur. Elle sera remplacée par la valeur du bon à l’impression et dans Word.')}</p>
          {GROUPES_BALISES.map((g) => (
            <section key={g.titre} className="rl-balises-groupe">
              <h4>{t(g.titre)}</h4>
              <div className="rl-balises-liste">
                {g.balises.map((b) => (
                  <Glissable key={b.cle} actif={actif} html={baliseHtml(b.cle)} texte={`{${t(b.label)}}`} onInserer={onInserer}
                    className={`rl-balise-source${b.bloc ? ' rl-balise-source--bloc' : ''}`}>
                    {t(b.label)}
                  </Glissable>
                ))}
              </div>
            </section>
          ))}
        </>
      ) : (
        <>
          <p className="rl-balises-aide">{t('Glissez un fichier dans le texte : une image s’affiche, un autre fichier devient un lien. Vous pouvez aussi déposer un fichier de l’ordinateur directement dans le texte.')}</p>
          <button type="button" className="rl-btn rl-pj-ajouter" onClick={() => fichier.current?.click()} disabled={!actif || envoiPj}>
            {envoiPj ? <Loader2 size={15} className="spinner" /> : <Plus size={15} />} {t('Ajouter un fichier')}
          </button>
          <input ref={fichier} type="file" multiple hidden onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) onAjouterFichiers(f); }} />
          {piecesJointes.length === 0 ? <p className="rl-pj-vide">{t('Aucune pièce jointe pour ce bon.')}</p> : (
            <div className="rl-pj-liste">
              {piecesJointes.map((d) => {
                const image = d.typeMime?.startsWith('image/');
                return (
                  <Glissable key={d.id} actif={actif} html={htmlPieceJointe(d)} texte={d.titre || ''} onInserer={onInserer}
                    className="rl-pj" title={image ? t('Glisser pour afficher l’image') : t('Glisser pour insérer un lien')}>
                    {image
                      ? <img src={bonPiecesJointesService.url(d.id)} alt="" loading="lazy" className="rl-pj-vignette" />
                      : <span className="rl-pj-icone"><FileText size={16} /></span>}
                    <span className="rl-pj-nom">{d.titre}</span>
                    {image ? <ImageIcon size={13} className="rl-pj-type" aria-hidden="true" /> : <Paperclip size={13} className="rl-pj-type" aria-hidden="true" />}
                  </Glissable>
                );
              })}
            </div>
          )}
        </>
      )}
    </aside>
  );
}

// export default function RapportLibre({ bon, equipementNom, rapportIA, lectureSeule = false, onSaleChange }) {
export default function RapportLibre({ bon, equipementNom, rapportIA, lectureSeule = false, onSaleChange, imprimerAuChargement = false }) {
  const editeur = useRef(null);
  const inserer = useRef(null);
  const [valeurs, setValeurs] = useState({});
  const [apercu, setApercu] = useState(null);
  const [panneau, setPanneau] = useState(true);
  const [chargement, setChargement] = useState(true);
  const [occupe, setOccupe] = useState(false);
  const [sale, setSale] = useState(false);
  const [message, setMessage] = useState(null);
  const [infos, setInfos] = useState({ modifieLe: null, parNom: null });
  const [mots, setMots] = useState(0);
  const [valeursPretes, setValeursPretes] = useState(false);
  const [piecesJointes, setPiecesJointes] = useState([]);
  const [envoiPj, setEnvoiPj] = useState(false);
  const impressionLancee = useRef(false);

  const compter = useCallback(() => {
    const txt = editeur.current?.innerText || '';
    setMots(txt.trim() ? txt.trim().split(/\s+/).length : 0);
  }, []);

  useEffect(() => {
    let annule = false;
    bonMaintenanceRapportService.rapportLibre(bon.id)
      .then((r) => {
        if (annule) return;
        if (editeur.current) editeur.current.innerHTML = nettoyer(r?.html) || '<p><br></p>';
        setInfos({ modifieLe: r?.modifieLe, parNom: r?.parNom });
        compter();
      })
      .catch(() => { if (!annule) setMessage({ ok: false, texte: t("Le rapport n'a pas pu être chargé.") }); })
      .finally(() => { if (!annule) setChargement(false); });
    return () => { annule = true; };
  }, [bon.id, compter]);

  useEffect(() => {
    let annule = false;
    bonPiecesJointesService.lister(bon.id)
      .then((l) => { if (!annule) setPiecesJointes(l); })
      .catch(() => {});
    return () => { annule = true; };
  }, [bon.id]);

  const ajouterFichiers = async (fichiers) => {
    const trop = fichiers.filter((f) => f.size > TAILLE_MAX_PJ);
    const aEnvoyer = fichiers.filter((f) => f.size <= TAILLE_MAX_PJ);
    if (trop.length) setMessage({ ok: false, texte: t('Fichier trop lourd (20 Mo au maximum) : {noms}', { noms: trop.map((f) => f.name).join(', ') }) });
    if (!aEnvoyer.length) return [];
    setEnvoiPj(true);
    const ajoutes = [];
    try {
      for (const f of aEnvoyer) {
        try {
          ajoutes.push(await bonPiecesJointesService.ajouter(bon.id, f, {
            titre: f.name.replace(/\.[^.]+$/, '') || f.name,
            categorie: f.type.startsWith('image/') ? 'PHOTO' : 'AUTRE',
          }));
        } catch (e) {
          setMessage({ ok: false, texte: e?.response?.data?.message || t('« {nom} » n’a pas pu être ajouté.', { nom: f.name }) });
        }
      }
      setPiecesJointes(await bonPiecesJointesService.lister(bon.id).catch(() => piecesJointes));
    } finally {
      setEnvoiPj(false);
    }
    return ajoutes.filter(Boolean);
  };

  const deposerFichiers = async (fichiers) => {
    const docs = await ajouterFichiers(fichiers);
    return docs.map(htmlPieceJointe).join('');
  };

  useEffect(() => {
    let annule = false;
    bonMaintenanceRapportService.valeursBalises(bon.id)
      .then((v) => { if (!annule) setValeurs(v || {}); })
      .catch(() => {})
      .finally(() => { if (!annule) setValeursPretes(true); });
    return () => { annule = true; };
  }, [bon.id]);

  const valeursCompletes = () => {
    const user = authService.getCurrentUser?.() ?? {};
    return { ...valeurs, aujourdhui: new Date().toISOString(), utilisateur: user.userNom || user.login || '' };
  };

  const basculerApercu = () => setApercu((a) => (a == null ? resoudreBalises(nettoyer(editeur.current?.innerHTML || ''), valeursCompletes()) : null));

  useEffect(() => {
    if (!sale) return undefined;
    const avant = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', avant);
    return () => window.removeEventListener('beforeunload', avant);
  }, [sale]);

  useEffect(() => { onSaleChange?.(sale); }, [sale, onSaleChange]);

  const modifie = () => {
    setSale(true);
    setMessage(null);
    compter();
  };


  const modele = () => [
    `<h1>${echapper(t("Rapport d'intervention"))}</h1>`,
    `<p><strong>${echapper(t('Bon de maintenance'))} :</strong> ${baliseHtml('bonNum')} — ${baliseHtml('bonTitre')}</p>`,
    `<p><strong>${echapper(t('Équipement'))} :</strong> ${baliseHtml('equipement')}</p>`,
    `<p><strong>${echapper(t('Service'))} :</strong> ${baliseHtml('service')}</p>`,
    `<p><strong>${echapper(t('Intervenants'))} :</strong> ${baliseHtml('intervenants')}</p>`,
    `<h2>${echapper(t('Panne constatée'))}</h2><p>${baliseHtml('panne')}</p>`,
    `<h2>${echapper(t('Cause identifiée'))}</h2><p>${baliseHtml('cause')}</p>`,
    `<h2>${echapper(t('Travaux réalisés'))}</h2>${baliseHtml('taches')}`,
    `<h2>${echapper(t('Pièces'))}</h2>${baliseHtml('pieces')}`,
    `<h2>${echapper(t('Contrôles et remise en service'))}</h2><p><br></p>`,
    `<h2>${echapper(t('Recommandations'))}</h2><p><br></p>`,
  ].join('');

  const depuisIA = () => {
    const c = rapportIA?.contenu || {};
    return [
      `<h1>${echapper(t("Rapport d'intervention"))}</h1>`,
      `<p><strong>${echapper(t('Bon de maintenance'))} :</strong> ${echapper(bon.num || `#${bon.id}`)}${bon.titre ? ` — ${echapper(bon.titre)}` : ''}</p>`,
      equipementNom ? `<p><strong>${echapper(t('Équipement'))} :</strong> ${echapper(equipementNom)}</p>` : '',
      `<h2>${echapper(t('Résumé'))}</h2>${para(c.resume)}`,
      `<h2>${echapper(t('Panne constatée'))}</h2>${para(c.panneConstatee)}`,
      `<h2>${echapper(t('Cause identifiée'))}</h2>${para(c.causeIdentifiee)}`,
      `<h2>${echapper(t('Remède'))}</h2>${para(c.remede)}`,
      `<h2>${echapper(t('Travaux réalisés'))}</h2>${liste(c.travauxRealises)}`,
      `<h2>${echapper(t('Pièces remplacées'))}</h2>${liste(c.piecesRemplacees)}`,
      `<h2>${echapper(t('Contrôles et remise en service'))}</h2>${para(c.controlesEtRemiseEnService)}`,
      `<h2>${echapper(t('Observations'))}</h2>${nettoyer(c.observations) || '<p><br></p>'}`,
      `<h2>${echapper(t('Recommandations'))}</h2>${liste(c.recommandations)}`,
    ].join('');
  };

  const remplacerTout = async (html) => {
    if (lectureSeule || !editeur.current) return;
    if (texteSeul(editeur.current.innerHTML) && !(await confirmer(t('Le texte actuel du rapport sera remplacé.'),
      { titre: t('Remplacer le texte ?'), confirmText: t('Remplacer'), cancelText: t('Annuler') }))) return;
    editeur.current.innerHTML = html;
    modifie();
  };

  const enregistrer = async () => {
    if (lectureSeule || !editeur.current) return;
    setOccupe(true);
    setMessage(null);
    try {
      const user = authService.getCurrentUser?.() ?? {};
      const html = htmlUtile(editeur.current.innerHTML);
      const r = await bonMaintenanceRapportService.enregistrerRapportLibre(bon.id, { html, parNom: user.userNom || user.login || null });
      setInfos({ modifieLe: r?.modifieLe, parNom: r?.parNom });
      setSale(false);
      setMessage({ ok: true, texte: t('Rapport enregistré.') });
    } catch (e) {
      setMessage({ ok: false, texte: e?.response?.data?.message || t("Le rapport n'a pas pu être enregistré.") });
    } finally {
      setOccupe(false);
    }
  };

  const clavier = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      enregistrer();
    }
  };

  const titreDoc = t("Rapport d'intervention");
  const contenuExport = () => resoudreBalises(nettoyer(editeur.current?.innerHTML || ''), valeursCompletes());

  const styleDoc = `
    body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #111827; line-height: 1.45; }
    h1 { font-size: 18pt; margin: 0 0 8pt; } h2 { font-size: 14pt; margin: 14pt 0 6pt; } h3 { font-size: 12pt; margin: 12pt 0 4pt; }
    p { margin: 0 0 6pt; } blockquote { margin: 6pt 0 6pt 18pt; padding-left: 8pt; border-left: 3px solid #cbd5e1; color: #475569; }
    table { border-collapse: collapse; width: 100%; } th, td { border: 1px solid #94a3b8; padding: 4pt 6pt; vertical-align: top; }
    img { max-width: 100%; }`;

  const telechargerWord = () => {
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${echapper(titreDoc)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>@page { size: 21cm 29.7cm; margin: 2cm; } ${styleDoc}</style></head>
<body dir="auto">${contenuExport()}</body></html>`;
    const blob = new Blob(['﻿', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rapport-${String(bon.num || bon.id).replace(/[^\w.-]+/g, '_')}.doc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const imprimer = async () => {
    const societe = await enteteImpression().catch(() => null);
    const lignesSociete = [societe?.adresse, [societe?.codePostal, societe?.ville].filter(Boolean).join(' '), societe?.telephone].filter(Boolean);
    imprimerHtml(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${echapper(titreDoc)} — ${echapper(bon.num || '')}</title>
<style>@page { size: A4; margin: 16mm; } ${styleDoc}
  .entete { display: flex; justify-content: space-between; gap: 16px; padding-bottom: 8pt; margin-bottom: 14pt; border-bottom: 2px solid #0e7490; font-size: 9.5pt; color: #475569; }
  .entete strong { display: block; font-size: 12pt; color: #0f172a; }
  .ref { text-align: end; }
  .signatures { display: flex; gap: 24px; margin-top: 28pt; page-break-inside: avoid; }
  .signatures div { flex: 1; border-top: 1px solid #94a3b8; padding-top: 4pt; font-size: 9.5pt; color: #475569; min-height: 50pt; }
</style></head><body dir="auto">
<div class="entete"><div><strong>${echapper(societe?.nom || '')}</strong>${lignesSociete.map(echapper).join('<br>')}</div>
<div class="ref"><strong>${echapper(titreDoc)}</strong>${echapper(bon.num || `#${bon.id}`)}${equipementNom ? `<br>${echapper(equipementNom)}` : ''}<br>${echapper(new Date().toLocaleDateString(locale()))}</div></div>
${contenuExport()}
<div class="signatures"><div>${echapper(t('Technicien'))}</div><div>${echapper(t('Responsable maintenance'))}</div></div>
</body></html>`);
  };

  useEffect(() => {
    if (!imprimerAuChargement || chargement || !valeursPretes || impressionLancee.current) return;
    impressionLancee.current = true;
    imprimer();
  }, [imprimerAuChargement, chargement, valeursPretes]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="rl" aria-label={t('Rapport libre')}>
      <div className="rl-entete">
        <div className="rl-titre">
          <span className="rl-titre-icone"><FileText size={20} /></span>
          <div>
            <h2>{t('Rapport libre')}</h2>
            <p>
              {infos.modifieLe
                ? t('Modifié le {date}{par}', { date: dateHeure(infos.modifieLe), par: infos.parNom ? ` · ${infos.parNom}` : '' })
                : t('Rédigez le rapport comme dans Word, puis imprimez-le ou téléchargez-le.')}
            </p>
          </div>
        </div>
        <div className="rl-actions">
          <Lien icone={apercu == null ? Eye : EyeOff} onClick={basculerApercu}>{apercu == null ? t('Aperçu des valeurs') : t('Retour à l’édition')}</Lien>
          <Lien icone={Printer} onClick={imprimer}>{t('Imprimer / PDF')}</Lien>
          <Lien icone={Download} onClick={telechargerWord}>{t('Télécharger Word')}</Lien>
          {!lectureSeule && (
            <button type="button" className="rl-btn rl-btn--principal" onClick={enregistrer} disabled={occupe || chargement || !sale}>
              {occupe ? <Loader2 size={15} className="spinner" /> : <Save size={15} />} {t('Enregistrer')}
            </button>
          )}
        </div>
      </div>

      {message && <p className={`rl-message ${message.ok ? 'is-ok' : 'is-erreur'}`} role="status">{message.texte}</p>}

      <div className={`rl-corps${panneau && !lectureSeule ? ' avec-balises' : ''}`}>
        <div className="rl-corps-page">
          {apercu != null && (
            <div className="rl-apercu">
              <p className="rl-apercu-bandeau"><Eye size={14} /> {t('Aperçu avec les valeurs du bon — cliquez sur « Retour à l’édition » pour modifier.')}</p>
              <div className="rl-page-cadre">
                <div className="rl-page rl-contenu" dir="auto" dangerouslySetInnerHTML={{ __html: apercu }} />
              </div>
            </div>
          )}
          <div hidden={apercu != null}>
            <EditeurRiche
              editeurRef={editeur}
              insererRef={inserer}
              lectureSeule={lectureSeule}
              chargement={chargement}
              label={t('Texte du rapport')}
              onModifie={modifie}
              onErreur={(texte) => setMessage({ ok: false, texte })}
              onKeyDown={clavier}
              onDeposerFichiers={lectureSeule ? null : deposerFichiers}
              barreFin={(
                <>
                  <button type="button" className="rl-btn rl-btn--leger" onClick={() => remplacerTout(modele())}>
                    <LayoutTemplate size={15} /> {t('Modèle')}
                  </button>
                  {rapportIA?.contenu && (
                    <button type="button" className="rl-btn rl-btn--leger" onClick={() => remplacerTout(depuisIA())}>
                      {/* <Sparkles size={15} /> {t('Reprendre le rapport IA')} */}
                      <Sparkles size={15} /> {t('Reprendre le rapport de l’assistant')}
                    </button>
                  )}
                </>
              )}
            />
          </div>
        </div>
        {!lectureSeule && (
          <PanneauBalises ouvert={panneau} onBasculer={() => setPanneau((o) => !o)} actif={apercu == null && !chargement}
            onInserer={(html) => inserer.current?.(html)}
            piecesJointes={piecesJointes} envoiPj={envoiPj} onAjouterFichiers={ajouterFichiers} />
        )}
      </div>

      <div className="rl-statut">
        <span>{t('{n} mot(s)', { n: mots })}</span>
        {lectureSeule ? <span>{t('Lecture seule')}</span> : sale ? <span className="rl-non-enregistre">{t('Modifications non enregistrées')}</span> : null}
      </div>
    </section>
  );
}
