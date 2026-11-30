import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Edit, Printer, Navigation, Car, Calendar, Gauge, Fuel,
  Receipt, FileText, Play, Flag, Loader2, AlertCircle,
  AlertTriangle, Info, ClipboardCheck, Route as RouteIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Onglets } from '../../../commun';
import {
  FicheBloc, FicheContenu, FicheEntete, FicheGrille, FicheLigne, FicheLignes, FichePage,
} from '../../../commun/FicheDetail';
import vehiculeControleService from '../../../../services/vehiculeControleService';
import { RESULTATS as RESULTATS_CONTROLE, libelleCarburant, libelleType as libelleControle } from '../Controles/checklist';
import vehiculeBonCarburantService from '../../../../services/vehiculeBonCarburantService';
import vehiculeAmendeService from '../../../../services/Vehiculeamendeservice';
import { carburantTypeLabel } from '../../../../constants/carburantType';
import { TYPES_INFRACTION, STATUTS as STATUTS_AMENDE, ltr } from '../../../../constants/Amendelibelles';
import { imprimerFiche } from '../../../../utils/imprimerListe';
import { t, locale } from '../../../../i18n';
import '../../Reclamations/Reclamationdetails.css';
import './VehiculeMissionDetails.css';

const ETAT_EN_CLAIR = {
  0: { texte: 'Planifiée', ton: 'bleu' },
  1: { texte: 'En cours', ton: 'ambre' },
  2: { texte: 'Terminée', ton: 'vert' },
  3: { texte: 'Annulée', ton: 'rouge' },
};
const STATUT_AMENDE_TON = { 0: 'ambre', 1: 'bleu', 2: 'vert', 3: 'gris' };

const nombre = (v, dec = 0) =>
  v == null || v === '' || isNaN(Number(v)) ? '—' : Number(v).toLocaleString(locale(), { minimumFractionDigits: dec, maximumFractionDigits: dec });
const dateHeure = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d.getTime()) ? '—' : d.toLocaleString(locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const dateSeule = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' });
};
function duree(debut, fin) {
  if (!debut || !fin) return null;
  const ms = new Date(fin) - new Date(debut);
  if (!(ms > 0)) return null;
  const h = ms / 3600000;
  return h < 24 ? t('{n} h', { n: h.toFixed(1) }) : t('{n} j', { n: (h / 24).toFixed(1) });
}
const nomPersonne = (p) => (p ? `${p.nom || ''} ${p.prenom || ''}`.trim() : null);

export default function VehiculeMissionDetails({
  mission, vehicule, conducteur, source, destination, version = 0,
  onBack, onModifier, onDemarrer, onTerminer, onTracage,
}) {
  const [bons, setBons] = useState([]);
  const [amendes, setAmendes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [controles, setControles] = useState([]);
  const [onglet, setOnglet] = useState('infos');
  const titreRef = useRef(null);

  useEffect(() => {
    if (!mission?.id) return;
    let annule = false;
    setChargement(true);
    setErreur(null);
    Promise.allSettled([
      vehiculeBonCarburantService.getByMission(mission.id),
      vehiculeAmendeService.getByMission(mission.id),
      vehiculeControleService.getByMission(mission.id),
    ]).then(([b, a, c]) => {
      if (annule) return;
      setBons(b.status === 'fulfilled' ? b.value : []);
      setAmendes(a.status === 'fulfilled' ? a.value : []);
      setControles(c.status === 'fulfilled' ? c.value || [] : []);
      if (b.status === 'rejected' || a.status === 'rejected') setErreur(t('Une partie des informations n’a pas pu être chargée.'));
    }).finally(() => { if (!annule) setChargement(false); });
    return () => { annule = true; };
  }, [mission?.id, version]);

  useEffect(() => { titreRef.current?.focus(); }, [mission?.id]);

  const totaux = useMemo(() => ({
    litres: bons.reduce((s, b) => s + (Number(b.litres) || 0), 0),
    carburant: bons.reduce((s, b) => s + (Number(b.montant) || 0), 0),
    montantAmendes: amendes.reduce((s, a) => s + (Number(a.montant) || 0), 0),
    aRegler: amendes.filter((a) => a.statut === 0 || a.statut === 1).length,
  }), [bons, amendes]);

  if (!mission) {
    return (
      <div className="rcx-page">
        <div className="rcx-erreur">
          <AlertCircle size={36} />
          <p>{t('Cette mission est introuvable. Elle a peut-être été supprimée.')}</p>
          <button type="button" className="rcx-btn rcx-btn--clair" onClick={onBack}>
            <ArrowLeft size={18} /> {t('Revenir à la liste')}
          </button>
        </div>
      </div>
    );
  }

  const etat = ETAT_EN_CLAIR[mission.etat] || { texte: 'Inconnu', ton: 'neutre' };
  const ref = mission.num || t('Mission #{id}', { id: mission.id });
  const titre = mission.description || t('Mission {num}', { num: ref });
  const parcouru = mission.kilometrageParcouru
    ?? (mission.kilometrageRetour != null && mission.kilometrageDepart != null ? mission.kilometrageRetour - mission.kilometrageDepart : null);
  const conso = parcouru > 0 && totaux.litres > 0 ? (totaux.litres / parcouru) * 100 : null;
  const debut = mission.dateDebutReel || mission.dateDebut;
  const fin = mission.dateFinReel || mission.dateFin;
  const nomConducteur = nomPersonne(conducteur) || mission.conducteurNom || null;
  const nomVehicule = vehicule ? [vehicule.matricule, vehicule.marque, vehicule.modele].filter(Boolean).join(' · ') : null;
  const onglets = [
    { cle: 'infos', label: t('Informations'), icone: Info },
    { cle: 'pleins', label: t('Bons de carburant'), icone: Fuel, n: bons.length },
    { cle: 'amendes', label: t('Amendes'), icone: Receipt, n: amendes.length, ton: totaux.aRegler ? 'rouge' : undefined },
    { cle: 'controles', label: t('États des lieux'), icone: ClipboardCheck, n: controles.length },
  ];

  const imprimer = () => {
    imprimerFiche({
      titre,
      sousTitre: t('Mission véhicule'),
      reference: ref,
      statut: t(etat.texte),
      sections: [
        {
          titre: t('Informations générales'),
          champs: [
            { label: t('Véhicule'), valeur: nomVehicule },
            { label: t('Conducteur'), valeur: nomConducteur },
            { label: t('Emplacement de départ'), valeur: source?.nom },
            { label: t('Emplacement de destination'), valeur: destination?.nom },
            { label: t('Départ prévu'), valeur: dateHeure(mission.dateDebut) },
            { label: t('Retour prévu'), valeur: dateHeure(mission.dateFin) },
            { label: t('Départ réel'), valeur: mission.dateDebutReel ? dateHeure(mission.dateDebutReel) : null },
            { label: t('Retour réel'), valeur: mission.dateFinReel ? dateHeure(mission.dateFinReel) : null },
            { label: t('Kilométrage'), valeur: mission.kilometrageDepart != null ? `${nombre(mission.kilometrageDepart)} → ${nombre(mission.kilometrageRetour)} ${t('km')}` : null },
            { label: t('Distance parcourue'), valeur: parcouru != null ? `${nombre(parcouru)} ${t('km')}` : null },
            { label: t('Consommation'), valeur: conso != null ? `${nombre(conso, 1)} ${t('L/100 km')}` : null },
          ],
        },
        { titre: t('Observations'), texte: mission.commentaire || '' },
        {
          titre: t('Bons de carburant'),
          colonnes: [t('Date'), t('Station'), t('Carburant'), { label: t('Litres'), align: 'end' }, { label: t('Kilométrage'), align: 'end' }, { label: t('Montant'), align: 'end' }],
          lignes: [
            ...bons.map((b) => [dateHeure(b.date), b.station || '', b.typeCarburant != null ? t(carburantTypeLabel(b.typeCarburant)) : '', b.litres != null ? nombre(b.litres, 2) : '', b.kilometrage != null ? nombre(b.kilometrage) : '', `${nombre(b.montant, 2)} ${t('DT')}`]),
            ...(bons.length ? [[t('Total'), '', '', nombre(totaux.litres, 2), '', `${nombre(totaux.carburant, 2)} ${t('DT')}`]] : []),
          ],
          vide: t('Aucun plein pour cette mission.'),
        },
        {
          titre: t('Amendes'),
          colonnes: [t('N°'), t("Date de l'infraction"), t('Type'), t('Lieu'), t('Statut'), { label: t('Montant'), align: 'end' }],
          lignes: [
            ...amendes.map((a) => [a.num || '', dateHeure(a.dateInfraction), t(TYPES_INFRACTION[a.type] ?? ''), a.lieu || '', t(STATUTS_AMENDE[a.statut] ?? ''), `${nombre(a.montant, 3)} ${t('DT')}`]),
            ...(amendes.length ? [[t('Total'), '', '', '', '', `${nombre(totaux.montantAmendes, 3)} ${t('DT')}`]] : []),
          ],
          vide: t('Aucune amende pour cette mission.'),
        },
      ],
      signatures: [t('Conducteur'), t('Responsable du parc')],
    });
  };

  const chargementBloc = <p className="fd-vide"><Loader2 size={16} className="rcx-tourne" /> {t('Chargement...')}</p>;

  return (
    <FichePage className="vmd-page">
      <FicheEntete
        icone={RouteIcon}
        titre={<span tabIndex={-1} ref={titreRef} className="vmd-titre">{titre}</span>}
        sousTitre={<>{ltr(ref)} · {source?.nom || '—'} → {destination?.nom || '—'}</>}
        badges={(
          <>
            <Badge ton={etat.ton}>{t(etat.texte)}</Badge>
            <Badge ton="gris">{dateHeure(debut)} → {dateHeure(fin)}</Badge>
            {parcouru != null && <Badge ton="teal">{nombre(parcouru)} {t('km')}</Badge>}
            {totaux.aRegler > 0 && <Badge ton="rouge">{t('{n} amende(s) à régler', { n: totaux.aRegler })}</Badge>}
          </>
        )}
        onRetour={onBack}
        libelleRetour={t('Toutes les missions')}
        actions={(
          <>
            {mission.etat === 0 && onDemarrer && (
              <button type="button" className="cl-action cl-action--vert" onClick={onDemarrer}><Play size={18} /> <span>{t('Démarrer')}</span></button>
            )}
            {mission.etat === 1 && onTerminer && (
              <button type="button" className="cl-action cl-action--violet" onClick={onTerminer}><Flag size={18} /> <span>{t('Terminer')}</span></button>
            )}
            {onModifier && (
              <button type="button" className="cl-action cl-action--bleu" onClick={onModifier}><Edit size={18} /> <span>{t('Modifier')}</span></button>
            )}
            {onTracage && (
              <button type="button" className="cl-action cl-action--teal" onClick={onTracage}><Navigation size={18} /> <span>{t('Traçage')}</span></button>
            )}
            <button type="button" className="cl-action cl-action--gris" onClick={imprimer} disabled={chargement}><Printer size={18} /> <span>{t('Imprimer')}</span></button>
          </>
        )}
      />

      {erreur && <p className="vmd-erreur"><AlertTriangle size={16} /> {erreur}</p>}

      <Onglets onglets={onglets} actif={onglet} onChanger={setOnglet} ariaLabel={t('Rubriques de la mission')} />

      <FicheContenu>
        {onglet === 'infos' && (
          <FicheGrille colonnes={2}>
            <FicheBloc titre={t('Mission')} icone={FileText}>
              <FicheLignes>
                <FicheLigne label={t('Numéro')} mono>{ltr(ref)}</FicheLigne>
                <FicheLigne label={t('État')}><Badge ton={etat.ton}>{t(etat.texte)}</Badge></FicheLigne>
                <FicheLigne label={t('Départ')}>{source?.nom || '—'}</FicheLigne>
                <FicheLigne label={t('Destination')}>{destination?.nom || '—'}</FicheLigne>
                <FicheLigne label={t('Créée le')}>{dateSeule(mission.dateCreation)}{mission.personnelCreationNom ? ` · ${mission.personnelCreationNom}` : ''}</FicheLigne>
                {mission.motif && <FicheLigne label={t('Motif')}>{mission.motif}</FicheLigne>}
                {mission.motifExecution && <FicheLigne label={t("Motif d'exécution")}>{mission.motifExecution}</FicheLigne>}
                {mission.commentaire && <FicheLigne label={t('Observations')}>{mission.commentaire}</FicheLigne>}
              </FicheLignes>
            </FicheBloc>
            <FicheBloc titre={t('Véhicule et conducteur')} icone={Car}>
              <FicheLignes>
                <FicheLigne label={t('Véhicule')}>{vehicule?.matricule ? <bdi dir="ltr">{vehicule.matricule}</bdi> : '—'}</FicheLigne>
                <FicheLigne label={t('Marque')}>{vehicule?.marque || '—'}</FicheLigne>
                <FicheLigne label={t('Conducteur')}>{nomConducteur || '—'}</FicheLigne>
                <FicheLigne label={t('Matricule conducteur')} mono>{conducteur?.matricule || '—'}</FicheLigne>
              </FicheLignes>
            </FicheBloc>
            <FicheBloc titre={t('Période et kilométrage')} icone={Calendar}>
              <FicheLignes>
                <FicheLigne label={t('Départ prévu')}>{dateHeure(mission.dateDebut)}</FicheLigne>
                <FicheLigne label={t('Retour prévu')}>{dateHeure(mission.dateFin)}</FicheLigne>
                <FicheLigne label={t('Départ réel')}>{dateHeure(mission.dateDebutReel)}</FicheLigne>
                <FicheLigne label={t('Retour réel')}>{dateHeure(mission.dateFinReel)}</FicheLigne>
                <FicheLigne label={t('Kilométrage départ')}>{mission.kilometrageDepart != null ? `${nombre(mission.kilometrageDepart)} ${t('km')}` : '—'}</FicheLigne>
                <FicheLigne label={t('Kilométrage retour')}>{mission.kilometrageRetour != null ? `${nombre(mission.kilometrageRetour)} ${t('km')}` : '—'}</FicheLigne>
              </FicheLignes>
            </FicheBloc>
            <FicheBloc titre={t('Bilan')} icone={Gauge}>
              <FicheLignes>
                <FicheLigne label={t('Durée')}>{duree(debut, fin) || '—'}</FicheLigne>
                <FicheLigne label={t('Distance parcourue')}>{parcouru != null ? `${nombre(parcouru)} ${t('km')}` : '—'}</FicheLigne>
                <FicheLigne label={t('Carburant')}>{`${nombre(totaux.carburant, 2)} ${t('DT')}`}{totaux.litres ? ` · ${nombre(totaux.litres, 2)} L` : ''}</FicheLigne>
                <FicheLigne label={t('Consommation')}>{conso != null ? `${nombre(conso, 1)} ${t('L/100 km')}` : '—'}</FicheLigne>
                <FicheLigne label={t('Amendes')}>
                  {amendes.length ? <Badge ton={totaux.aRegler ? 'rouge' : 'vert'}>{`${nombre(totaux.montantAmendes, 3)} ${t('DT')}`}</Badge> : t('Aucune')}
                </FicheLigne>
              </FicheLignes>
            </FicheBloc>
          </FicheGrille>
        )}

        {onglet === 'pleins' && (
          <FicheBloc titre={t('Bons de carburant')} icone={Fuel}
            action={onModifier ? <button type="button" className="cl-action" onClick={onModifier}><Edit size={16} /> <span>{t('Gérer les pleins')}</span></button> : null}>
            {chargement ? chargementBloc : bons.length === 0 ? <p className="fd-vide">{t('Aucun plein pour cette mission.')}</p> : (
              <div className="eqf-table-cadre">
                <table className="eqf-table">
                  <thead>
                    <tr>
                      <th>{t('Date')}</th><th>{t('Station')}</th><th>{t('Carburant')}</th>
                      <th className="vmd-num">{t('Litres')}</th><th className="vmd-num">{t('Kilométrage')}</th><th className="vmd-num">{t('Montant')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bons.map((b) => (
                      <tr key={b.id}>
                        <td>{dateHeure(b.date)}</td>
                        <td>{b.station || '—'}</td>
                        <td>{b.typeCarburant != null ? t(carburantTypeLabel(b.typeCarburant)) : '—'}</td>
                        <td className="vmd-num">{b.litres != null ? nombre(b.litres, 2) : '—'}</td>
                        <td className="vmd-num">{b.kilometrage != null ? nombre(b.kilometrage) : '—'}</td>
                        <td className="vmd-num"><strong>{nombre(b.montant, 2)} {t('DT')}</strong></td>
                      </tr>
                    ))}
                    <tr className="vmd-total">
                      <td colSpan={3}>{t('Total')}</td>
                      <td className="vmd-num">{nombre(totaux.litres, 2)}</td>
                      <td />
                      <td className="vmd-num">{nombre(totaux.carburant, 2)} {t('DT')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </FicheBloc>
        )}

        {onglet === 'amendes' && (
          <FicheBloc titre={t('Amendes')} icone={Receipt}
            action={onModifier ? <button type="button" className="cl-action" onClick={onModifier}><Edit size={16} /> <span>{t('Gérer les amendes')}</span></button> : null}>
            {chargement ? chargementBloc : amendes.length === 0 ? <p className="fd-vide">{t('Aucune amende pour cette mission.')}</p> : (
              <div className="eqf-table-cadre">
                <table className="eqf-table">
                  <thead>
                    <tr>
                      <th>{t('N°')}</th><th>{t("Date de l'infraction")}</th><th>{t('Type')}</th><th>{t('Lieu')}</th>
                      <th>{t('Statut')}</th><th>{t('Date limite')}</th><th className="vmd-num">{t('Montant')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {amendes.map((a) => (
                      <tr key={a.id}>
                        <td><strong>{ltr(a.num) || '—'}</strong>{a.referencePv && <small className="vmd-sous vmd-bloc">{t('PV')} {ltr(a.referencePv)}</small>}</td>
                        <td>{dateHeure(a.dateInfraction)}</td>
                        <td>{t(TYPES_INFRACTION[a.type] ?? '—')}</td>
                        <td>{a.lieu || '—'}</td>
                        <td>
                          <Badge ton={STATUT_AMENDE_TON[a.statut] ?? 'gris'}>{t(STATUTS_AMENDE[a.statut] ?? '—')}</Badge>
                          {a.enRetard && <> <Badge ton="rouge">{t('En retard')}</Badge></>}
                        </td>
                        <td>{dateSeule(a.dateLimitePaiement)}</td>
                        <td className="vmd-num"><strong>{nombre(a.montant, 3)} {t('DT')}</strong></td>
                      </tr>
                    ))}
                    <tr className="vmd-total">
                      <td colSpan={6}>{t('Total')}</td>
                      <td className="vmd-num">{nombre(totaux.montantAmendes, 3)} {t('DT')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </FicheBloc>
        )}

        {onglet === 'controles' && (
          <FicheBloc titre={t('États des lieux')} icone={ClipboardCheck}>
            {chargement ? chargementBloc : controles.length === 0 ? <p className="fd-vide">{t('Aucun état des lieux pour cette mission.')}</p> : (
              <div className="eqf-table-cadre">
                <table className="eqf-table">
                  <thead>
                    <tr><th>{t('Date')}</th><th>{t('Type')}</th><th className="vmd-num">{t('Kilométrage')}</th><th>{t('Carburant')}</th><th>{t('Résultat')}</th><th>{t('Bon')}</th></tr>
                  </thead>
                  <tbody>
                    {controles.map((c) => (
                      <tr key={c.id}>
                        <td>{dateHeure(c.dateControle)}</td>
                        <td>{libelleControle(c.type)}</td>
                        <td className="vmd-num">{c.kilometrage != null ? `${nombre(c.kilometrage)} ${t('km')}` : '—'}</td>
                        <td>{libelleCarburant(c.niveauCarburant)}</td>
                        <td><Badge ton={RESULTATS_CONTROLE[c.resultat]?.ton || 'gris'}>{t(RESULTATS_CONTROLE[c.resultat]?.label || '—')}</Badge></td>
                        <td>{c.bonMaintenanceNum ? <Link to={`/bons-maintenance?id=${c.bonMaintenanceId}`}>{c.bonMaintenanceNum}</Link> : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </FicheBloc>
        )}
      </FicheContenu>
    </FichePage>
  );
}
