import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
// import { FileText, Loader2, Maximize2, Pencil, ShieldCheck, Sparkles } from 'lucide-react';
import { ChevronRight, FileText, Loader2, Pencil, Printer, ShieldCheck, Sparkles } from 'lucide-react';
import Modale from '../../commun/Modale';
import bonMaintenanceRapportService from '../../../services/bonMaintenanceRapportService';
import { confirmer } from '../../ui/modals/confirmer';
import { texteSeulHtml } from './editeurHtml';
import { t, locale } from '../../../i18n';
import './RapportLibre.css';

const BmdRapport = lazy(() => import('./BmdRapport'));
const RapportLibre = lazy(() => import('./RapportLibre'));

const ETAT_EFFECTUE = 4;
const ETAT_ANNULE = 10;

const dateHeure = (v) => (v ? new Date(v).toLocaleString(locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

// function CarteRapport({ icone: Icone, titre, badge, ton, date, apercu, vide, onOuvrir, libelleBouton }) {
//   return (
//     <article className="rl-carte">
//       <header className="rl-carte-tete">
//         <span className="rl-carte-icone"><Icone size={20} /></span>
//         <div className="rl-carte-titres">
//           <h3>{titre}</h3>
//           {date && <small>{date}</small>}
//         </div>
//         <span className={`rl-carte-badge rl-carte-badge--${ton}`}>{badge}</span>
//       </header>
//       {apercu ? <p className="rl-carte-apercu">{apercu}</p> : <p className="rl-carte-apercu is-vide">{vide}</p>}
//       <span role="button" tabIndex={0} className="rl-btn rl-btn--principal rl-carte-ouvrir" onClick={onOuvrir}
//         onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOuvrir(); } }}>
//         <Maximize2 size={15} /> {libelleBouton}
//       </span>
//     </article>
//   );
// }

const clavier = (action) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); action(); } };

function LigneRapport({ icone: Icone, titre, badge, ton, meta, apercu, vide, onOuvrir, libelleBouton, onImprimer }) {
  return (
    <li className="rl-ligne">
      <span className={`rl-ligne-icone rl-ligne-icone--${ton}`}><Icone size={18} aria-hidden="true" /></span>
      <div className="rl-ligne-corps">
        <div className="rl-ligne-haut">
          <h3>{titre}</h3>
          <span className={`rl-carte-badge rl-carte-badge--${ton}`}>{badge}</span>
        </div>
        {meta && <small className="rl-ligne-meta">{meta}</small>}
        {apercu ? <p className="rl-ligne-apercu">{apercu}</p> : <p className="rl-ligne-apercu is-vide">{vide}</p>}
      </div>
      <div className="rl-ligne-actions">
        {onImprimer && (
          <span role="button" tabIndex={0} className="rl-btn rl-ligne-btn" onClick={onImprimer} onKeyDown={clavier(onImprimer)}>
            <Printer size={15} aria-hidden="true" /> {t('Imprimer')}
          </span>
        )}
        <span role="button" tabIndex={0} className="rl-btn rl-btn--principal rl-ligne-btn" onClick={onOuvrir} onKeyDown={clavier(onOuvrir)}>
          {libelleBouton} <ChevronRight size={15} aria-hidden="true" />
        </span>
      </div>
    </li>
  );
}

export default function RapportDuBon({ bon, equipementNom, rapportIA, onChange, onBonModifie }) {
  const [ouvert, setOuvert] = useState(null);
  const [imprimerAuChargement, setImprimerAuChargement] = useState(false);
  const [ia, setIa] = useState(rapportIA || null);
  const [libre, setLibre] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [libreSale, setLibreSale] = useState(false);
  const lectureSeule = bon?.etat === ETAT_ANNULE || bon?.validationStatut === 'VALIDE';
  const bonId = bon?.id;

  const recharger = useCallback(() => Promise.all([
    bonMaintenanceRapportService.get(bonId).catch(() => null),
    bonMaintenanceRapportService.rapportLibre(bonId).catch(() => null),
  ]).then(([r, l]) => {
    setIa(r);
    setLibre(l);
    onChange?.(r);
  }), [bonId, onChange]);

  useEffect(() => {
    let annule = false;
    Promise.all([
      bonMaintenanceRapportService.get(bonId).catch(() => null),
      bonMaintenanceRapportService.rapportLibre(bonId).catch(() => null),
    ]).then(([r, l]) => {
      if (annule) return;
      setIa(r);
      setLibre(l);
      onChange?.(r);
    }).finally(() => { if (!annule) setChargement(false); });
    return () => { annule = true; };
  }, [bonId, onChange]);

  const fermer = async () => {
    if (ouvert === 'libre' && libreSale && !(await confirmer(t('Les modifications du rapport libre ne sont pas enregistrées. Fermer quand même ?'),
      { titre: t('Modifications non enregistrées'), confirmText: t('Fermer sans enregistrer'), cancelText: t('Continuer à écrire') }))) return;
    setOuvert(null);
    setImprimerAuChargement(false);
    setLibreSale(false);
    recharger();
  };

  const contenuIa = ia?.contenu || {};
  const iaValide = ia?.statut === 1;
  const texteLibre = texteSeulHtml(libre?.html || '');

  let badgeIa = t('Pas encore généré');
  let tonIa = 'gris';
  if (ia) {
    badgeIa = iaValide ? t('Validé') : t('Brouillon');
    tonIa = iaValide ? 'vert' : 'orange';
  }
  let videIa = t("Le rapport n'a pas encore été généré.");
  if (bon?.etat === ETAT_ANNULE) videIa = t('Ce bon est annulé : il n’a pas de rapport d’intervention.');
  else if (bon?.etat !== ETAT_EFFECTUE && !ia) videIa = t('Disponible quand le bon est effectué.');

  // const titreModale = ouvert === 'ia' ? t('Rapport structuré (IA)') : t('Rapport libre (Word)');
  const titreModale = ouvert === 'ia' ? t('Rapport de l’assistant') : t('Rapport libre (Word)');

  return (
    <div className="rl-onglet">
      {chargement ? (
        <div className="rl-chargement-onglet"><Loader2 size={20} className="spinner" /></div>
      ) : (
        <>
        {/* <div className="rl-cartes"> */}
        {/* <CarteRapport */}
        {/* icone={Sparkles} */}
        {/* titre={t('Rapport structuré (IA)')} */}
        {/* titre={t('Rapport de l’assistant')} */}
        {/* badge={iaValide ? <><ShieldCheck size={13} /> {badgeIa}</> : ia ? <><Pencil size={13} /> {badgeIa}</> : badgeIa} */}
        {/* ton={tonIa} */}
        {/* date={ia ? t('Modifié le {date}', { date: dateHeure(ia.modifieLe || ia.genereLe) }) : null} */}
        {/* apercu={contenuIa.resume || contenuIa.panneConstatee || ''} */}
        {/* vide={videIa} */}
        {/* libelleBouton={ia ? t('Ouvrir') : t('Ouvrir pour générer')} */}
        {/* onOuvrir={() => setOuvert('ia')} */}
        {/* /> */}
        {/* <CarteRapport */}
        {/* icone={FileText} */}
        {/* titre={t('Rapport libre (Word)')} */}
        {/* badge={texteLibre ? t('Rédigé') : t('Vide')} */}
        {/* ton={texteLibre ? 'bleu' : 'gris'} */}
        {/* date={libre?.modifieLe ? t('Modifié le {date}{par}', { date: dateHeure(libre.modifieLe), par: libre.parNom ? ` · ${libre.parNom}` : '' }) : null} */}
        {/* apercu={texteLibre} */}
        {/* vide={t('Rédigez le rapport comme dans Word, puis imprimez-le ou téléchargez-le.')} */}
        {/* libelleBouton={texteLibre || lectureSeule ? t('Ouvrir') : t('Rédiger')} */}
        {/* onOuvrir={() => setOuvert('libre')} */}
        {/* /> */}
        {/* </div> */}
        <section className="rl-liste" aria-label={t('Rapports du bon')}>
          <h3 className="rl-liste-titre">{t('Rapports du bon')}</h3>
          <ul>
            {(bon?.etat === ETAT_EFFECTUE || ia) && (
            <LigneRapport
              icone={Sparkles}
              titre={t('Rapport de l’assistant')}
              badge={iaValide ? <><ShieldCheck size={13} /> {badgeIa}</> : ia ? <><Pencil size={13} /> {badgeIa}</> : badgeIa}
              ton={tonIa}
              meta={ia ? t('Modifié le {date}', { date: dateHeure(ia.modifieLe || ia.genereLe) }) : null}
              apercu={contenuIa.resume || contenuIa.panneConstatee || ''}
              vide={videIa}
              libelleBouton={ia ? t('Ouvrir') : t('Ouvrir pour générer')}
              onOuvrir={() => { setImprimerAuChargement(false); setOuvert('ia'); }}
              onImprimer={ia ? () => { setImprimerAuChargement(true); setOuvert('ia'); } : null}
            />
            )}
            <LigneRapport
              icone={FileText}
              titre={t('Rapport libre (Word)')}
              badge={texteLibre ? t('Rédigé') : t('Vide')}
              ton={texteLibre ? 'bleu' : 'gris'}
              meta={libre?.modifieLe ? t('Modifié le {date}{par}', { date: dateHeure(libre.modifieLe), par: libre.parNom ? ` · ${libre.parNom}` : '' }) : null}
              apercu={texteLibre}
              vide={t('Rédigez le rapport comme dans Word, puis imprimez-le ou téléchargez-le.')}
              libelleBouton={texteLibre || lectureSeule ? t('Ouvrir') : t('Rédiger')}
              onOuvrir={() => { setImprimerAuChargement(false); setOuvert('libre'); }}
              onImprimer={texteLibre ? () => { setImprimerAuChargement(true); setOuvert('libre'); } : null}
            />
          </ul>
        </section>
        </>
      )}

      {ouvert && (
        <Modale ouvert onFermer={fermer} icone={ouvert === 'ia' ? Sparkles : FileText} taille="xl"
          surtitre={[bon?.num, equipementNom].filter(Boolean).join(' · ')} titre={titreModale} className="rl-modale" fermerSurFond={false}>
          <fieldset className="bmz-verrou rl-modale-verrou" disabled={ouvert === 'ia' && lectureSeule}>
            <Suspense fallback={<div className="rl-chargement-onglet"><Loader2 size={20} className="spinner" /></div>}>
              {ouvert === 'ia' ? (
                <BmdRapport bon={bon} equipementNom={equipementNom} onChange={(r) => { setIa(r); onChange?.(r); }} onBonModifie={onBonModifie} imprimerAuChargement={imprimerAuChargement} />
              ) : (
                <RapportLibre bon={bon} equipementNom={equipementNom} rapportIA={ia} lectureSeule={lectureSeule} onSaleChange={setLibreSale} imprimerAuChargement={imprimerAuChargement} />
              )}
            </Suspense>
          </fieldset>
        </Modale>
      )}
    </div>
  );
}
