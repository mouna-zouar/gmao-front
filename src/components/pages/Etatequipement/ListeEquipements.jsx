import { useCallback, useEffect, useMemo, useState } from 'react';
import { DROITS, useDroits } from '../../../constants/privileges';
import { useNavigate } from 'react-router-dom';
import {
  CircleCheck, CirclePause, CircleX, Gauge, LoaderCircle, Printer, QrCode, RefreshCw, Settings, Wrench, X,
} from 'lucide-react';
import { PageListe, Badge } from '../../commun';
import MenuPlus from '../../commun/MenuPlus';
import equipementService from '../../../services/equipementService';
import etatEquipementService from '../../../services/Etatequipementservice';
// import { commePage, lireRequete, obtenirEquipements, obtenirReferentiel, obtenirServices } from '../../../store/referentiels';
import { commePage, obtenirEquipements, obtenirReferentiel, obtenirServices } from '../../../store/referentiels';
import { CRITICITE_DEFAUT, CRITICITE_LABELS, criticiteHex } from '../../../constants/Criticite';
import ScannerQR from '../Equipements/ScannerQR';
import { etatConnexion } from '../Equipements/etatConnexion';
import liaisonAgentService from '../../../services/liaisonAgentService';
import { imprimerEtiquettes } from '../Equipements/qrEtiquettes';
import FiltreFamilleArbre, { filtrerParFamille } from './FiltreFamilleArbre';
import { t, tp, locale } from '../../../i18n';
import './ListeEquipements.css';

const ETATS = {
  EN_SERVICE: { label: 'En service', ton: 'vert', icone: CircleCheck },
  EN_PANNE: { label: 'En panne', ton: 'rouge', icone: CircleX },
  EN_REPARATION: { label: 'En réparation', ton: 'bleu', icone: Wrench },
  HORS_SERVICE: { label: 'Hors service', ton: 'orange', icone: CirclePause },
};
// const RISQUES = {
  // CRITIQUE: { label: 'Critique', ton: 'rouge' },
  // ELEVE: { label: 'Élevé', ton: 'orange' },
  // MODERE: { label: 'Modéré', ton: 'ambre' },
  // FAIBLE: { label: 'Faible', ton: 'vert' },
// };
// const dispoTon = (v) => (v == null ? 'gris' : v >= 95 ? 'vert' : v >= 80 ? 'ambre' : 'rouge');
const joursDepuis = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000)) : null;
};
const parId = (liste) => Object.fromEntries((liste ?? []).map((x) => [x.lotArticleImmobilistationId, x]));

function finGarantie(e) {
  const annees = Number(e.garantieAnnee) || 0;
  const mois = Number(e.garantieMois) || 0;
  if (!e.dateExploitation || (annees <= 0 && mois <= 0)) return null;
  const d = new Date(e.dateExploitation);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getFullYear() + annees, d.getMonth() + mois, d.getDate());
}

export default function ListeEquipements({ onPreventifs, vues }) {
  const aDroit = useDroits();
  const peutEtiquettes = aDroit(DROITS.EQUIPEMENT_ETIQUETTES);
  const peutModifier = aDroit(DROITS.EQUIPEMENT_MODIFIER);
  const navigate = useNavigate();
  const [etats, setEtats] = useState([]);
  // const [dispos, setDispos] = useState({});
  // const [risques, setRisques] = useState({});
  const [connexions, setConnexions] = useState({});
  const [liaisons, setLiaisons] = useState({});
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [message, setMessage] = useState(null);
  const [recalcul, setRecalcul] = useState(false);
  const [filtreEtat] = useState('TOUS');
  const [filtreFamille, setFiltreFamille] = useState(null);
  const [filtreIp, setFiltreIp] = useState('TOUS');
  const [filtreService, setFiltreService] = useState('');
  const [serviceDe, setServiceDe] = useState({});
  const [nomsServices, setNomsServices] = useState({});
  const [infos, setInfos] = useState({});
  useEffect(() => {
    let annule = false;
    Promise.all([
      obtenirEquipements().catch(() => []),
      obtenirServices().then(commePage).then((d) => d?.content ?? d ?? []).catch(() => []),
    ]).then(([equipements, services]) => {
      if (annule) return;
      setServiceDe(Object.fromEntries((equipements || []).filter((e) => e.serviceId != null).map((e) => [String(e.id), String(e.serviceId)])));
      setInfos(Object.fromEntries((equipements || []).map((e) => [String(e.id), {
        marqueModele: [e.marque, e.modele].filter(Boolean).join(' '),
        numPiece: e.numPiece || '',
        emplacement: e.emplacement || '',
        finGarantie: finGarantie(e),
      }])));
      setNomsServices(Object.fromEntries((services || []).map((s) => [String(s.id), s.description || s.code || t('Service #{id}', { id: s.id })])));
    });
    return () => { annule = true; };
  }, []);
  const [etiquettes, setEtiquettes] = useState(() => new Map());
  const [impression, setImpression] = useState(false);
  const [scanner, setScanner] = useState(false);
  const [enregistrement] = useState(null); // setEnregistrement : voir la criticité en commentaire plus bas

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      setEtats((await obtenirReferentiel('etatsEquipements')) ?? []);
    } catch (err) {
      console.error('[GMAO équipements] Chargement des états :', err);
      setErreur(t('Impossible de charger les états.'));
    } finally {
      setChargement(false);
    }
    // lireRequete('disponibilites', {}).then((d) => setDispos(parId(d))).catch((e) => console.error('[GMAO équipements] Disponibilité :', e));
    // lireRequete('risques', { limite: 1000 }).then((d) => setRisques(parId(d))).catch((e) => console.error('[GMAO équipements] Risques :', e));
    obtenirReferentiel('connexionsEquipements').then((d) => setConnexions(parId(d))).catch((e) => console.error('[GMAO équipements] Adresses IP :', e));
    // liaisons d'agent, regroupées par équipement (colonne « Connexion »)
    liaisonAgentService.liste().then((liste) => {
      const m = {};
      (liste || []).forEach((l) => { (m[l.lotArticleImmobilistationId] ||= []).push(l); });
      setLiaisons(m);
    }).catch((e) => console.error('[GMAO équipements] Liaisons agent :', e));
  }, []);
  useEffect(() => { charger(); }, [charger]);

  const recalculerTout = async () => {
    setRecalcul(true);
    setMessage(null);
    try {
      await etatEquipementService.recalculerTout();
      setMessage({ ton: 'ok', texte: t("États recalculés à partir de l'historique des bons de maintenance.") });
      await charger();
    } catch (err) {
      console.error('[GMAO équipements] Recalcul :', err);
      setMessage({ ton: 'erreur', texte: t('Échec du recalcul. Réessaie plus tard.') });
    } finally {
      setRecalcul(false);
    }
  };

  // Criticité : modifiée depuis la fiche de l'équipement (la liste est en lecture seule)
  // const changerCriticite = async (id, criticite) => {
  //   setEnregistrement(id);
  //   try {
  //     const maj = await etatEquipementService.definirCriticite(id, criticite);
  //     setEtats((p) => (p.some((e) => e.lotArticleImmobilistationId === id)
  //       ? p.map((e) => (e.lotArticleImmobilistationId === id ? maj : e)) : [...p, maj]));
  //   } catch (err) {
  //     console.error('[GMAO équipements] Criticité :', err);
  //     setMessage({ ton: 'erreur', texte: t("Échec de l'enregistrement de la criticité. Réessaie plus tard.") });
  //   } finally {
  //     setEnregistrement(null);
  //   }
  // };

  const basculerEtiquette = (e) => setEtiquettes((s) => {
    const n = new Map(s);
    if (n.has(e.lotArticleImmobilistationId)) n.delete(e.lotArticleImmobilistationId);
    else n.set(e.lotArticleImmobilistationId, e.cibleNom);
    return n;
  });

  const imprimer = async () => {
    setImpression(true);
    try {
      const lignes = await Promise.all([...etiquettes.entries()].map(async ([id, nom]) => {
        try {
          const f = await equipementService.getFiche(id);
          const i = f?.identite || {};
          return { id, designation: i.designation || nom, marque: i.marque, modele: i.modele, numPiece: i.numPiece, codeBarre: i.codeBarre };
        } catch {
          return { id, designation: nom };
        }
      }));
      await imprimerEtiquettes(lignes);
    } finally {
      setImpression(false);
    }
  };

  const uniques = useMemo(() => {
    const m = new Map();
    etats.forEach((e) => {
      const d = m.get(e.lotArticleImmobilistationId);
      if (!d || String(e.derniereMiseAJour || '') > String(d.derniereMiseAJour || '')) m.set(e.lotArticleImmobilistationId, e);
    });
    return [...m.values()];
  }, [etats]);

  const serviceId = (e) => serviceDe[String(e.lotArticleImmobilistationId)] ?? null;
  const nomService = (e) => { const s = serviceId(e); return s == null ? '' : (nomsServices[s] || t('Service #{id}', { id: s })); };
  const services = useMemo(() => {
    const m = new Map();
    let sans = 0;
    uniques.forEach((e) => {
      const s = serviceDe[String(e.lotArticleImmobilistationId)];
      if (s == null) { sans += 1; return; }
      const f = m.get(s) || { id: s, nom: nomsServices[s] || t('Service #{id}', { id: s }), n: 0 };
      f.n += 1;
      m.set(s, f);
    });
    return { liste: [...m.values()].sort((a, b) => a.nom.localeCompare(b.nom, locale())), sans };
  }, [uniques, serviceDe, nomsServices]);

  const aIp = (e) => !!connexions[e.lotArticleImmobilistationId];
  const horsLigne = (e) => !!connexions[e.lotArticleImmobilistationId]?.horsLigneDepuis;
  const nbIp = uniques.filter(aIp).length;
  const nbHorsLigne = uniques.filter(horsLigne).length;

  const lignes = uniques
    .filter((e) => filtreEtat === 'TOUS' || e.etatActuel === filtreEtat)
    .filter((e) => filtrerParFamille(filtreFamille, e))
    .filter((e) => !filtreService || (filtreService === 'AUCUN' ? serviceId(e) == null : serviceId(e) === filtreService))
    .filter((e) => filtreIp === 'TOUS' || (filtreIp === 'AVEC' && aIp(e)) || (filtreIp === 'SANS' && !aIp(e)) || (filtreIp === 'HORS_LIGNE' && horsLigne(e)));

  const total = uniques.length;

  const info = (e) => infos[String(e.lotArticleImmobilistationId)] || {};
  const colonnes = useMemo(() => [
    {
      cle: 'etiquette', label: 'Étiquette', triable: false, recherche: false, largeur: 64,
      valeur: (e) => (etiquettes.has(e.lotArticleImmobilistationId) ? t('Oui') : ''),
      rendu: (e) => (
        <label className="leq-case" onClick={(ev) => ev.stopPropagation()} onDoubleClick={(ev) => ev.stopPropagation()}>
          <input type="checkbox" checked={etiquettes.has(e.lotArticleImmobilistationId)} onChange={() => basculerEtiquette(e)}
            aria-label={t('Ajouter {nom} aux étiquettes', { nom: e.cibleNom || `#${e.lotArticleImmobilistationId}` })} />
        </label>
      ),
    },
    {
      cle: 'nom', label: 'Équipement', filtre: 'texte', valeur: (e) => e.cibleNom || `#${e.lotArticleImmobilistationId}`,
      rendu: (e) => (
        <button type="button" className="leq-nom leq-nom--lien" title={t('Ouvrir la fiche')}
          onClick={(ev) => { ev.stopPropagation(); navigate(`/equipement/${e.lotArticleImmobilistationId}`); }}>
          {e.cibleNom || t('Sans nom')}<small>#{e.lotArticleImmobilistationId}</small>
        </button>
      ),
    },
    {
      cle: 'etat', label: 'État', filtre: 'liste', valeur: (e) => t(ETATS[e.etatActuel]?.label || e.etatActuel || ''),
      rendu: (e) => {
        const d = ETATS[e.etatActuel];
        if (!d) return <span className="cl-tiret">—</span>;
        const I = d.icone;
        return <Badge ton={d.ton}><I size={12} aria-hidden="true" />{t(d.label)}</Badge>;
      },
    },
    {
      cle: 'depuis', label: 'Depuis', valeur: (e) => joursDepuis(e.depuisLe), texte: (e) => (joursDepuis(e.depuisLe) == null ? '' : t('{n} j', { n: joursDepuis(e.depuisLe) })),
      rendu: (e) => (joursDepuis(e.depuisLe) == null ? <span className="cl-tiret">—</span> : <span className="leq-doux">{t('{n} j', { n: joursDepuis(e.depuisLe) })}</span>),
    },
    {
      cle: 'famille', label: 'Famille', filtre: 'liste', valeur: (e) => e.familleNom || '',
      rendu: (e) => (e.familleNom ? <Badge ton="gris">{e.familleNom}</Badge> : <span className="cl-tiret">—</span>),
    },
    {
      cle: 'service', label: 'Service', filtre: 'liste', valeur: (e) => nomService(e),
      rendu: (e) => (nomService(e) ? <span className="leq-doux">{nomService(e)}</span> : <span className="cl-tiret">—</span>),
    },
    {
      cle: 'emplacement', label: 'Emplacement', filtre: 'texte', valeur: (e) => info(e).emplacement || '',
      rendu: (e) => (info(e).emplacement ? <span className="leq-doux">{info(e).emplacement}</span> : <span className="cl-tiret">—</span>),
    },
    {
      cle: 'connexion', label: 'Connexion', filtre: 'liste',
      valeur: (e) => etatConnexion(connexions[e.lotArticleImmobilistationId], liaisons[e.lotArticleImmobilistationId]).label,
      rendu: (e) => {
        const c = etatConnexion(connexions[e.lotArticleImmobilistationId], liaisons[e.lotArticleImmobilistationId]);
        if (c.cle === 'AUCUNE') return <span className="leq-doux">{c.label}</span>;
        return <span title={c.detail || undefined}><Badge ton={c.ton}>{c.label}</Badge></span>;
      },
    },
    // {
      // cle: 'dispo', label: 'Disponibilité', valeur: (e) => dispos[e.lotArticleImmobilistationId]?.tauxDisponibilitePct ?? null,
      // texte: (e) => { const v = dispos[e.lotArticleImmobilistationId]?.tauxDisponibilitePct; return v == null ? '' : `${v.toFixed(1)} %`; },
      // rendu: (e) => {
        // const v = dispos[e.lotArticleImmobilistationId]?.tauxDisponibilitePct;
        // if (v == null) return <span className="cl-tiret">—</span>;
        // return (
          // <span className={`leq-dispo leq-ton--${dispoTon(v)}`} title={t('Taux de disponibilité sur les 12 derniers mois')}>
            // <b>{v.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %</b>
            // <span className="leq-jauge"><span style={{ width: `${Math.max(0, Math.min(100, v))}%` }} /></span>
          // </span>
        // );
      // },
    // },
    // {
      // cle: 'risque', label: 'Risque', valeur: (e) => risques[e.lotArticleImmobilistationId]?.scoreRisque ?? null,
      // texte: (e) => { const r = risques[e.lotArticleImmobilistationId]; return r ? `${r.scoreRisque} · ${t(RISQUES[r.niveauRisque]?.label || r.niveauRisque)}` : ''; },
      // rendu: (e) => {
        // const r = risques[e.lotArticleImmobilistationId];
        // if (!r) return <span className="cl-tiret">—</span>;
        // const d = RISQUES[r.niveauRisque] || { label: r.niveauRisque, ton: 'gris' };
        // return <Badge ton={d.ton}><b>{r.scoreRisque}</b> · {t(d.label)}</Badge>;
      // },
    // },
    {
      cle: 'criticite', label: 'Criticité', filtre: 'liste', valeur: (e) => t(CRITICITE_LABELS[e.criticite || CRITICITE_DEFAUT]),
      // lecture seule dans la liste : la criticité se modifie dans la fiche de l'équipement
      rendu: (e) => (
        <span className="leq-criticite leq-criticite--lecture">
          <span className="leq-criticite__point" style={{ background: criticiteHex(e.criticite) }} aria-hidden="true" />
          {t(CRITICITE_LABELS[e.criticite || CRITICITE_DEFAUT])}
        </span>
      ),
    },
    {
      cle: 'bon', label: 'Dernier bon', filtre: 'texte', visible: false, valeur: (e) => e.bonMaintenanceReferenceNum || '',
    },
    {
      cle: 'marque', label: 'Marque et modèle', filtre: 'texte', visible: false, valeur: (e) => info(e).marqueModele || '',
      rendu: (e) => (info(e).marqueModele ? <span className="leq-doux">{info(e).marqueModele}</span> : <span className="cl-tiret">—</span>),
    },
    {
      cle: 'numPiece', label: 'N° de pièce', filtre: 'texte', visible: false, valeur: (e) => info(e).numPiece || '',
    },
    {
      cle: 'garantie', label: 'Fin de garantie', visible: false,
      valeur: (e) => info(e).finGarantie?.getTime() ?? null,
      texte: (e) => (info(e).finGarantie ? info(e).finGarantie.toLocaleDateString(locale()) : ''),
      rendu: (e) => {
        const fin = info(e).finGarantie;
        if (!fin) return <span className="cl-tiret">—</span>;
        const jours = Math.round((fin.getTime() - Date.now()) / 86400000);
        const ton = jours < 0 ? 'gris' : (jours <= 90 ? 'orange' : 'vert');
        const titre = jours < 0 ? t('Garantie expirée') : t('Encore {n} j de garantie', { n: jours });
        return <span title={titre}><Badge ton={ton}>{fin.toLocaleDateString(locale())}</Badge></span>;
      },
    },
  // ], [etiquettes, connexions, liaisons, dispos, risques, enregistrement, serviceDe, nomsServices, peutModifier, infos, navigate]);
  ], [etiquettes, connexions, liaisons, enregistrement, serviceDe, nomsServices, peutModifier, infos, navigate]); 
  const colonnesPermises = peutEtiquettes ? colonnes : colonnes.filter((c) => c.cle !== 'etiquette');


  return (
    <PageListe
      finActions={(
        <div className="leq-fin">
          {peutModifier && (
            <MenuPlus texte={t('Plus')} libelle={t('Autres actions')} elements={[
              { cle: 'recalculer', label: t('Recalculer l’état de tous les équipements'), icone: RefreshCw, desactive: recalcul, onClick: recalculerTout },
            ]} />
          )}
          {vues}
        </div>
      )}
      classe="leq-page"
      icone={Gauge}
      titre={t('Équipements')}
      sansEntete
      colonnes={colonnesPermises}
      lignes={lignes}
      cleLigne="lotArticleImmobilistationId"
      chargement={chargement}
      erreur={erreur}
      onOuvrir={(e) => navigate(`/equipement/${e.lotArticleImmobilistationId}`)}
      actions={[
        // { label: t('Fiche'), … } : le nom de l'équipement ouvre la fiche
        { label: t('Scanner un QR code'), icone: QrCode, classe: 'cl-action--teal', onClick: () => setScanner(true) },
        ...(!peutEtiquettes ? [] : [{
          label: etiquettes.size ? tp('étiquette à imprimer', etiquettes.size) : t('Imprimer les étiquettes'),
          icone: impression ? LoaderCircle : Printer, classe: 'cl-action--bleu', desactive: !etiquettes.size || impression,
          aide: etiquettes.size ? undefined : t('Cochez des équipements dans la colonne « Étiquette »'), onClick: imprimer,
        }]),
        ...(etiquettes.size ? [{ label: t('Vider les étiquettes'), icone: X, classe: 'cl-action--gris', onClick: () => setEtiquettes(new Map()) }] : []),
        ...(onPreventifs && aDroit(DROITS.EQUIPEMENT_PREVENTIF) ? [{ label: t('Paramètres préventifs'), icone: Settings, classe: 'cl-action--violet', onClick: onPreventifs }] : []),
        ...(peutModifier && recalcul ? [{ label: t('Recalcul en cours'), icone: LoaderCircle, classe: 'cl-action--orange', desactive: true, onClick: () => {} }] : []),
      ]}
      filtres={(
        <>
          <FiltreFamilleArbre equipements={uniques} valeur={filtreFamille} onChange={setFiltreFamille} />
          {(services.liste.length > 0 || filtreService) && (
            <select value={filtreService} onChange={(ev) => setFiltreService(ev.target.value)} aria-label={t('Filtrer par service')}
              className={filtreService ? 'leq-filtre-actif' : undefined}>
              <option value="">{t('Tous les services')} ({total})</option>
              {services.liste.map((s) => <option key={s.id} value={s.id}>{s.nom} ({s.n})</option>)}
              {services.sans > 0 && <option value="AUCUN">{t('Sans service')} ({services.sans})</option>}
            </select>
          )}
          <select value={filtreIp} onChange={(ev) => setFiltreIp(ev.target.value)} aria-label={t('Filtrer par adresse IP')}>
            <option value="TOUS">{t('Adresse IP : toutes')}</option>
            <option value="AVEC">{t('Avec adresse IP')} ({nbIp})</option>
            <option value="SANS">{t('Sans adresse IP')} ({total - nbIp})</option>
            {(nbHorsLigne > 0 || filtreIp === 'HORS_LIGNE') && <option value="HORS_LIGNE">{t('Hors ligne')} ({nbHorsLigne})</option>}
          </select>
        </>
      )}
      avantTableau={message && (
        <p className={`leq-message leq-message--${message.ton}`} role="status">
          {message.texte}
          <button type="button" onClick={() => setMessage(null)} aria-label={t('Fermer')}><X size={14} /></button>
        </p>
      )}
      recherchePlaceholder={t('Rechercher un équipement...')}
      cleStockage="equipements"
      nomExport="equipements"
      triInitial={{ cle: 'nom', sens: 'asc' }}
      filtresImpression={[
        { label: t('État'), valeur: filtreEtat === 'TOUS' ? '' : t(ETATS[filtreEtat].label) },
        {
          label: t('Service'),
          valeur: !filtreService ? '' : filtreService === 'AUCUN' ? t('Sans service') : (nomsServices[filtreService] || `#${filtreService}`),
        },
        {
          label: filtreFamille?.type === 'article' ? t('Article') : t('Famille'),
          valeur: !filtreFamille ? '' : filtreFamille.type === 'aucune' ? t('Sans famille') : (filtreFamille.nom || `#${filtreFamille.id}`),
        },
      ]}
      vide={{
        aucun: t('Aucun état calculé pour le moment : utilisez « Plus › Recalculer l’état de tous les équipements ».'),
        aucunFiltre: t('Aucun équipement ne correspond à ce filtre.'),
      }}
    >
      {scanner && <ScannerQR onClose={() => setScanner(false)} />}
    </PageListe>
  );
}
