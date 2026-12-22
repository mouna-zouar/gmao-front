import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, MessageSquareWarning, UserRound, Wrench } from 'lucide-react';
import { Carte, Liste, Vide } from '../../commun/TableauBord';
import Modale from '../../commun/Modale';
import PastillesStats from '../../commun/PastillesStats';
import { formatTemps } from '../bonmaintenance/BmdCommun';
import { lireRequete } from '../../../store/referentiels';
import { t, locale } from '../../../i18n';
import './ActiviteTechniciens.css';

const NB_VISIBLES = 8;

const ETATS_RECLAMATION = {
  0: { label: 'Nouveau', ton: 'bleu' },
  5: { label: 'En file', ton: 'ambre' },
  1: { label: 'En cours', ton: 'vert' },
  3: { label: 'Résolue', ton: 'teal' },
  2: { label: 'Clôturée', ton: 'gris' },
};
const ETATS_BON = {
  1: { label: 'Nouveau', ton: 'bleu' },
  2: { label: 'Suspendu', ton: 'ambre' },
  3: { label: 'En cours', ton: 'vert' },
  4: { label: 'Effectué', ton: 'gris' },
};
const FILTRES = [
  { cle: 'tous', label: 'Tous', ton: 'teal', garder: () => true },
  { cle: 'enCours', label: 'En cours', ton: 'orange', garder: (x) => !x.termine },
  { cle: 'termines', label: 'Terminés', ton: 'vert', garder: (x) => x.termine },
];

const nb = (v) => (v == null || Number.isNaN(Number(v)) ? '—' : Number(v).toLocaleString(locale()));
const date = (iso) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' }) : null);
const initiales = (nom) => String(nom || '?').trim().split(/\s+/).slice(0, 2).map((m) => m[0]?.toUpperCase() || '').join('') || '?';
const court = (texte, n = 90) => {
  const s = String(texte || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};

function Compteur({ icone: Icone, ton, valeur, label, enCours, termines }) {
  return (
    <span className={`atc-compteur atc-compteur--${ton}`}>
      <Icone size={15} aria-hidden="true" />
      <b>{nb(valeur)}</b>
      <span className="atc-compteur-texte">
        <span>{label}</span>
        <small>{t('{a} en cours · {b} terminé(s)', { a: nb(enCours), b: nb(termines) })}</small>
      </span>
    </span>
  );
}

function DetailTechnicien({ technicien, jours, libellePeriode, onFermer, onOuvrirBon, onOuvrirReclamation }) {
  const [section, setSection] = useState(technicien.nbReclamations || !technicien.nbBons ? 'reclamations' : 'bons');
  const [filtre, setFiltre] = useState('tous');
  const [detail, setDetail] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    let annule = false;
    lireRequete('detailTechnicien', { personnelId: technicien.personnelId, jours })
      .then((d) => { if (!annule) setDetail(d); })
      .catch(() => { if (!annule) setErreur(t('Le détail du technicien n’a pas pu être chargé.')); });
    return () => { annule = true; };
  }, [technicien.personnelId, jours]);

  const elements = section === 'reclamations' ? detail?.reclamations ?? [] : detail?.bons ?? [];
  const garder = FILTRES.find((f) => f.cle === filtre)?.garder ?? (() => true);
  const visibles = elements.filter(garder);

  const lignes = visibles.map((x) => {
    if (section === 'reclamations') {
      const e = ETATS_RECLAMATION[x.etat];
      return {
        cle: x.id, ton: e?.ton || 'gris', badge: t(e?.label || '—'),
        titre: `${x.num || `#${x.id}`} · ${court(x.description) || t('Sans description')}`,
        sous: [x.serviceNom, date(x.date) && t('reçue le {d}', { d: date(x.date) }),
          x.dateResolution && t('résolue le {d}', { d: date(x.dateResolution) })].filter(Boolean).join(' · '),
        onOuvrir: () => onOuvrirReclamation(x.id),
      };
    }
    const e = ETATS_BON[x.etat];
    return {
      cle: x.id, ton: e?.ton || 'gris', badge: t(e?.label || '—'),
      titre: `${x.num || `#${x.id}`} · ${x.titre || t('Sans titre')}`,
      sous: [x.equipement, date(x.dateCreation) && t('créé le {d}', { d: date(x.dateCreation) }),
        x.tempsPasseSecondes > 0 && t('temps passé {d}', { d: formatTemps(x.tempsPasseSecondes) })].filter(Boolean).join(' · '),
      onOuvrir: () => onOuvrirBon(x.id),
    };
  });

  const sections = [
    { cle: 'reclamations', label: t('Réclamations'), icone: MessageSquareWarning, badge: detail ? detail.reclamations.length : technicien.nbReclamations },
    { cle: 'bons', label: t('Bons de maintenance'), icone: Wrench, badge: detail ? detail.bons.length : technicien.nbBons },
  ];

  return (
    <Modale ouvert onFermer={onFermer} taille="lg" icone={UserRound}
      surtitre={t('Activité du technicien')} titre={technicien.nom}
      sousTitre={t('Période : {p}', { p: libellePeriode })}
      sections={sections} sectionActive={section} onSection={(s) => { setSection(s); setFiltre('tous'); }}>
      <div className="atc-detail">
        <PastillesStats className="atc-filtres" ariaLabel={t('Filtrer par état')}
          stats={FILTRES.map((f) => ({
            cle: f.cle, label: t(f.label), ton: f.ton, valeur: nb(elements.filter(f.garder).length),
            actif: filtre === f.cle, onClick: () => setFiltre(f.cle),
          }))} />
        {erreur ? <p className="tb-message tb-message--attention">{erreur}</p>
          : !detail ? <Vide>{t('Chargement…')}</Vide>
            : lignes.length === 0 ? (
              <Vide>{section === 'reclamations' ? t('Aucune réclamation pour ce filtre.') : t('Aucun bon pour ce filtre.')}</Vide>
            ) : <Liste lignes={lignes} />}
      </div>
    </Modale>
  );
}

export default function ActiviteTechniciens({ jours, libellePeriode, onOuvrirBon, onOuvrirReclamation }) {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [tout, setTout] = useState(false);
  const [choisi, setChoisi] = useState(null);

  useEffect(() => {
    let annule = false;
    lireRequete('activiteTechniciens', { jours })
      .then((d) => { if (!annule) { setErreur(null); setDonnees(d); } })
      .catch(() => { if (!annule) setErreur(t('L’activité des techniciens n’a pas pu être chargée.')); });
    return () => { annule = true; };
  }, [jours]);

  const techniciens = useMemo(() => donnees?.techniciens ?? [], [donnees]);
  const visibles = tout ? techniciens : techniciens.slice(0, NB_VISIBLES);

  return (
    <Carte className="tb-carte--liste atc-section" titre={t('Activité des techniciens')}
      pastille={donnees ? t('{n} technicien(s)', { n: techniciens.length }) : null}>
      {erreur && <p className="tb-message tb-message--attention">{erreur}</p>}
      {donnees && techniciens.length > 0 && (
        <p className="atc-totaux">
          <ClipboardList size={14} aria-hidden="true" />
          {t('{r} réclamation(s) et {b} bon(s) traités sur la période', { r: nb(donnees.totalReclamations), b: nb(donnees.totalBons) })}
        </p>
      )}
      {!donnees && !erreur ? <Vide>{t('Chargement…')}</Vide> : techniciens.length === 0 ? (
        <Vide>{t('Aucune réclamation ni aucun bon traité sur la période.')}</Vide>
      ) : (
        <>
          <ul className="atc-liste" aria-label={t('Activité par technicien')}>
            {visibles.map((x) => (
              <li key={x.personnelId}>
                <button type="button" className="atc-ligne" onClick={() => setChoisi(x)}
                  title={t('Voir le détail de {n}', { n: x.nom })}>
                  <span className="atc-avatar" aria-hidden="true">{initiales(x.nom)}</span>
                  <span className="atc-nom" dir="auto">{x.nom}</span>
                  <span className="atc-compteurs">
                    <Compteur icone={MessageSquareWarning} ton="teal" valeur={x.nbReclamations} label={t('Réclamations')}
                      enCours={x.nbReclamationsEnCours} termines={x.nbReclamationsTerminees} />
                    <Compteur icone={Wrench} ton="bleu" valeur={x.nbBons} label={t('Bons')}
                      enCours={x.nbBonsEnCours} termines={x.nbBonsTermines} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {techniciens.length > NB_VISIBLES && (
            <button type="button" className="pfe-lien pfe-voir-tout" onClick={() => setTout((v) => !v)}>
              {tout ? t('Afficher les {n} premiers', { n: NB_VISIBLES }) : t('Afficher les {n} techniciens', { n: techniciens.length })}
            </button>
          )}
        </>
      )}
      {choisi && (
        <DetailTechnicien technicien={choisi} jours={jours} libellePeriode={libellePeriode} onFermer={() => setChoisi(null)}
          onOuvrirBon={(id) => { setChoisi(null); onOuvrirBon(id); }}
          onOuvrirReclamation={(id) => { setChoisi(null); onOuvrirReclamation(id); }} />
      )}
    </Carte>
  );
}
