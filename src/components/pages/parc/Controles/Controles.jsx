import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Eye, Printer, RefreshCw } from 'lucide-react';
import { DROITS, useDroits } from '../../../../constants/privileges';
import PageListe from '../../../commun/PageListe';
import Modale from '../../../commun/Modale';
import { Badge } from '../../../commun/TableauBord';
import vehiculeControleService from '../../../../services/vehiculeControleService';
import { commePage, obtenirPersonnels, obtenirVehicules } from '../../../../store/referentiels';
import { imprimerFiche } from '../../../../utils/imprimerListe';
import ControleVehiculeModal from './ControleVehiculeModal';
import {
  RESULTATS, TYPES_CONTROLE, TYPE_QUOTIDIEN, libelleCarburant, libelleType, lireJson,
} from './checklist';
import { t, locale } from '../../../../i18n';
import './Controles.css';

const dateHeure = (d) => (d ? new Date(d).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) : '');
const km = (v) => (v == null ? '' : `${Number(v).toLocaleString(locale(), { maximumFractionDigits: 0 })} km`);
const nomPersonne = (p) => (p ? `${p.nom || ''} ${p.prenom || ''}`.trim() : '');
const statutPoint = { OK: 'OK', DEFAUT: 'Défaut', NA: 'N/A' };

function imprimerControle(c, vehicule, conducteur) {
  const points = lireJson(c.points);
  const dommages = lireJson(c.dommages);
  imprimerFiche({
    titre: libelleType(c.type),
    sousTitre: [vehicule?.matricule, vehicule?.marque].filter(Boolean).join(' · '),
    reference: dateHeure(c.dateControle),
    statut: t(RESULTATS[c.resultat]?.label || ''),
    sections: [
      {
        titre: t('Informations'),
        champs: [
          { label: t('Véhicule'), valeur: vehicule?.matricule },
          { label: t('Conducteur'), valeur: nomPersonne(conducteur) },
          { label: t('Kilométrage'), valeur: km(c.kilometrage) },
          { label: t('Carburant'), valeur: libelleCarburant(c.niveauCarburant) },
          { label: t('Bon de maintenance'), valeur: c.bonMaintenanceNum },
          { label: t('Contrôlé par'), valeur: c.personnelCreationNom },
        ],
      },
      {
        titre: t('Check-list'),
        colonnes: [t('Groupe'), t('Point'), t('Résultat'), t('Précision')],
        lignes: points.map((p) => [t(p.groupe || ''), t(p.libelle || p.cle), t(statutPoint[p.statut] || p.statut), p.commentaire || '']),
        vide: t('Aucun point.'),
      },
      {
        titre: t('Dommages'),
        colonnes: [t('Zone'), t('Description'), t('Nouveau')],
        lignes: dommages.map((d) => [t(d.zone || ''), d.description || '', d.nouveau === false ? t('Non') : t('Oui')]),
        vide: t('Aucun dommage.'),
      },
      { titre: t('Observations'), texte: c.observations || '' },
    ],
    signatures: [t('Conducteur'), t('Responsable parc')],
  });
}

function FicheControle({ controle: c, vehicule, conducteur, onFermer }) {
  const points = lireJson(c.points);
  const defauts = points.filter((p) => p.statut === 'DEFAUT');
  const dommages = lireJson(c.dommages);
  const meta = RESULTATS[c.resultat] || RESULTATS[0];
  return (
    <Modale ouvert onFermer={onFermer} icone={ClipboardCheck} taille="md" titre={libelleType(c.type)}
      sousTitre={[vehicule?.matricule, dateHeure(c.dateControle)].filter(Boolean).join(' · ')}
      pied={(
        <div className="vct-pied">
          <span className="vct-pied-espace" />
          <button type="button" className="vct-btn" onClick={() => imprimerControle(c, vehicule, conducteur)}><Printer size={15} /> {t('Imprimer')}</button>
          <button type="button" className="vct-btn vct-btn--principal" onClick={onFermer}>{t('Fermer')}</button>
        </div>
      )}>
      <div className="vct-verif">
        <div className={`vct-verdict vct-verdict--${meta.ton}`}>
          <Badge ton={meta.ton}>{t(meta.label)}</Badge>
          {c.immobilise && <span>{t('Véhicule immobilisé')}</span>}
        </div>
        <dl className="vct-recap">
          <div><dt>{t('Véhicule')}</dt><dd>{[vehicule?.matricule, vehicule?.marque].filter(Boolean).join(' · ') || `#${c.vehiculeId}`}</dd></div>
          {conducteur && <div><dt>{t('Conducteur')}</dt><dd>{nomPersonne(conducteur)}</dd></div>}
          <div><dt>{t('Kilométrage')}</dt><dd>{km(c.kilometrage) || '—'}</dd></div>
          <div><dt>{t('Carburant')}</dt><dd>{libelleCarburant(c.niveauCarburant)}</dd></div>
          <div><dt>{t('Défauts')}</dt><dd>{defauts.length === 0 ? t('Aucun') : (
            <ul>{defauts.map((p) => <li key={p.cle}>{p.critique && <span className="vct-critique">{t('Bloquant')}</span>} {t(p.libelle)}{p.commentaire ? ` : ${p.commentaire}` : ''}</li>)}</ul>
          )}</dd></div>
          <div><dt>{t('Dommages')}</dt><dd>{dommages.length === 0 ? t('Aucun') : (
            <ul>{dommages.map((d, i) => <li key={i}>{t(d.zone)} : {d.description}{d.nouveau === false ? ` (${t('déjà connu')})` : ''}</li>)}</ul>
          )}</dd></div>
          {c.bonMaintenanceNum && (
            <div><dt>{t('Bon de maintenance')}</dt><dd><Link to={`/bons-maintenance?id=${c.bonMaintenanceId}`}>{c.bonMaintenanceNum}</Link></dd></div>
          )}
          {c.observations && <div><dt>{t('Observations')}</dt><dd>{c.observations}</dd></div>}
          {c.personnelCreationNom && <div><dt>{t('Contrôlé par')}</dt><dd>{c.personnelCreationNom}</dd></div>}
        </dl>
      </div>
    </Modale>
  );
}

export default function Controles() {
  const aDroit = useDroits();
  const peutControler = aDroit(DROITS.MISSIONS);
  const [controles, setControles] = useState([]);
  const [vehicules, setVehicules] = useState({});
  const [personnels, setPersonnels] = useState({});
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');
  const [selection, setSelection] = useState(null);
  const [fiche, setFiche] = useState(null);
  const [nouveau, setNouveau] = useState(false);
  const [filtreType, setFiltreType] = useState('all');
  const [filtreResultat, setFiltreResultat] = useState('all');
  const [filtreVehicule, setFiltreVehicule] = useState('all');

  const charger = useCallback(async () => {
    setErreur('');
    try {
      const [liste, veh, pers] = await Promise.all([
        vehiculeControleService.getAll(),
        obtenirVehicules({ forcer: true }).then(commePage),
        obtenirPersonnels().then(commePage).catch(() => ({ content: [] })),
      ]);
      setControles(liste || []);
      setVehicules(Object.fromEntries((veh.content ?? []).map((v) => [v.id, v])));
      setPersonnels(Object.fromEntries((pers.content ?? []).map((p) => [p.id, p])));
    } catch {
      setErreur(t('Impossible de charger les contrôles. Vérifie que le serveur est bien lancé.'));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    let annule = false;
    Promise.resolve().then(() => { if (!annule) charger(); });
    return () => { annule = true; };
  }, [charger]);

  const lignes = controles.filter((c) => (filtreType === 'all' || String(c.type) === filtreType)
    && (filtreResultat === 'all' || String(c.resultat) === filtreResultat)
    && (filtreVehicule === 'all' || String(c.vehiculeId) === filtreVehicule));

  const colonnes = useMemo(() => [
    { cle: 'date', label: 'Date', valeur: (c) => c.dateControle || '', texte: (c) => dateHeure(c.dateControle), rendu: (c) => <span className="vct-nowrap">{dateHeure(c.dateControle)}</span> },
    {
      cle: 'vehicule', label: 'Véhicule', valeur: (c) => vehicules[c.vehiculeId]?.matricule || '',
      texte: (c) => { const v = vehicules[c.vehiculeId]; return [v?.matricule, v?.marque].filter(Boolean).join(' '); },
      rendu: (c) => { const v = vehicules[c.vehiculeId]; return (
        <span className="vct-cell-vehicule"><bdi dir="ltr">{v?.matricule || t('Véhicule #{id}', { id: c.vehiculeId })}</bdi>{v?.marque && <small>{v.marque}</small>}</span>
      ); },
    },
    { cle: 'type', label: 'Type', valeur: (c) => libelleType(c.type) },
    { cle: 'conducteur', label: 'Conducteur', valeur: (c) => nomPersonne(personnels[c.conducteurId]) },
    { cle: 'kilometrage', label: 'Kilométrage', valeur: (c) => c.kilometrage ?? null, texte: (c) => km(c.kilometrage), rendu: (c) => km(c.kilometrage) || '—' },
    { cle: 'carburant', label: 'Carburant', valeur: (c) => c.niveauCarburant ?? null, texte: (c) => libelleCarburant(c.niveauCarburant), rendu: (c) => libelleCarburant(c.niveauCarburant) },
    {
      cle: 'resultat', label: 'Résultat', valeur: (c) => c.resultat, texte: (c) => t(RESULTATS[c.resultat]?.label || ''),
      rendu: (c) => <Badge ton={RESULTATS[c.resultat]?.ton || 'gris'}>{t(RESULTATS[c.resultat]?.label || '—')}</Badge>,
    },
    {
      cle: 'bon', label: 'Bon', valeur: (c) => c.bonMaintenanceNum || '',
      rendu: (c) => (c.bonMaintenanceNum ? <Link className="vct-lien-bon" to={`/bons-maintenance?id=${c.bonMaintenanceId}`} onClick={(e) => e.stopPropagation()}>{c.bonMaintenanceNum}</Link> : '—'),
    },
    { cle: 'auteur', label: 'Contrôlé par', valeur: (c) => c.personnelCreationNom || '', visible: false },
  ], [vehicules, personnels]);

  const sel = selection ? controles.find((c) => c.id === selection.id) || selection : null;
  const actions = [
    { label: t('Détails'), icone: Eye, classe: 'cl-action--teal', besoinSelection: true, onClick: () => setFiche(sel) },
    { label: t('Imprimer'), icone: Printer, classe: 'cl-action--gris', besoinSelection: true,
      onClick: () => imprimerControle(sel, vehicules[sel.vehiculeId], personnels[sel.conducteurId]) },
    { label: t('Actualiser'), icone: RefreshCw, classe: 'cl-action--gris', onClick: () => charger() },
  ];

  const vehiculesFiltre = Object.values(vehicules).sort((a, b) => String(a.matricule || '').localeCompare(String(b.matricule || '')));

  return (
    <>
      <PageListe
        sansEntete
        titre={t('Contrôles véhicules')}
        colonnes={colonnes}
        lignes={lignes}
        chargement={chargement}
        erreur={erreur}
        selection={sel}
        onSelection={setSelection}
        onOuvrir={(c) => { setSelection(c); setFiche(c); }}
        actions={actions}
        triInitial={{ cle: 'date', sens: 'desc' }}
        onAjouter={peutControler ? () => setNouveau(true) : undefined}
        libelleAjouter={t('Nouveau contrôle')}
        recherchePlaceholder={t('Véhicule, type, conducteur…')}
        cleStockage="vehicule-controles"
        nomExport="controles-vehicules"
        vide={{ aucun: t('Aucun contrôle pour l’instant.'), aucunFiltre: t('Aucun contrôle ne correspond à ces filtres.') }}
        filtres={(
          <>
            <select value={filtreType} onChange={(e) => setFiltreType(e.target.value)} aria-label={t('Type')}>
              <option value="all">{t('Tous les types')}</option>
              {Object.entries(TYPES_CONTROLE).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
            </select>
            <select value={filtreResultat} onChange={(e) => setFiltreResultat(e.target.value)} aria-label={t('Résultat')}>
              <option value="all">{t('Tous les résultats')}</option>
              {Object.entries(RESULTATS).map(([v, r]) => <option key={v} value={v}>{t(r.label)}</option>)}
            </select>
            <select value={filtreVehicule} onChange={(e) => setFiltreVehicule(e.target.value)} aria-label={t('Véhicule')}>
              <option value="all">{t('Tous les véhicules')}</option>
              {vehiculesFiltre.map((v) => <option key={v.id} value={v.id}>{v.matricule || `#${v.id}`}</option>)}
            </select>
          </>
        )}
      />

      {fiche && (
        <FicheControle controle={fiche} vehicule={vehicules[fiche.vehiculeId]} conducteur={personnels[fiche.conducteurId]} onFermer={() => setFiche(null)} />
      )}
      {nouveau && (
        <ControleVehiculeModal
          type={TYPE_QUOTIDIEN}
          vehicules={vehicules}
          onFermer={() => setNouveau(false)}
          onTermine={() => { setNouveau(false); charger(); }}
        />
      )}
    </>
  );
}
