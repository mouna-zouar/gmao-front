import { useState } from 'react';
import { Users, Loader2 } from 'lucide-react';
import { Modale } from '../../commun';
import bonMaintenanceTacheService from '../../../services/Bonmaintenancetacheservice';
// import bonMaintenanceIntervenantService from '../../../services/bonMaintenanceIntervenantService';
// import { commePage, obtenirPersonnelsMaintenance } from '../../../store/referentiels';
// import { nomIntervenantAffiche, nomPersonnel } from './BmdCommun';
import { nomIntervenantAffiche } from './BmdCommun';
import { t, tp } from '../../../i18n';
import './AffecterTachesGamme.css';

const payloadTache = (tache, bonMaintenanceId, intervenantId) => ({
  bonMaintenanceId,
  designation: tache.designation,
  nom: tache.nom ?? null,
  ordre: tache.ordre ?? null,
  etat: tache.etat ?? null,
  dateDebut: tache.dateDebut ?? null,
  dateFin: tache.dateFin ?? null,
  dateDebutIntervention: tache.dateDebutIntervention ?? null,
  dateFinIntervention: tache.dateFinIntervention ?? null,
  intervenantId,
  sousTraitantId: null,
  prestataireArticlesId: tache.prestataireArticlesId ?? null,
  qte: tache.qte ?? null,
  pieces: tache.pieces ?? null,
});

export default function AffecterTachesGamme({ ouvert, bonMaintenanceId, taches, intervenants, onFermer, onEnregistre }) {
  // const [personnels, setPersonnels] = useState([]);
  const [choix, setChoix] = useState({});
  const [tous, setTous] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');

  // useEffect(() => {
  //   if (!ouvert) return;
  //   obtenirPersonnelsMaintenance().then(commePage).then((p) => setPersonnels(p.content ?? [])).catch(() => setPersonnels([]));
  // }, [ouvert]);

  // const dejaIntervenants = new Set((intervenants || []).map((i) => String(i.personnelId)));
  // const autres = personnels.filter((p) => !dejaIntervenants.has(String(p.id)));
  const techniciensDuBon = (intervenants || []).filter((i) => i.sousTraitantId == null);

  const options = (
    <>
      <option value="">{t('— Non affectée —')}</option>
      {techniciensDuBon.length > 0 && (
        <optgroup label={t('Intervenants du bon')}>
          {techniciensDuBon.map((i) => <option key={`i${i.id}`} value={`i:${i.id}`}>{nomIntervenantAffiche(i)}</option>)}
        </optgroup>
      )}
      {/* {autres.length > 0 && (
        <optgroup label={t('Techniciens de l’équipe (ajoutés au bon)')}>
          {autres.map((p) => <option key={`p${p.id}`} value={`p:${p.id}`}>{nomPersonnel(p)}</option>)}
        </optgroup>
      )} */}
    </>
  );

  const appliquerATous = (v) => {
    setTous(v);
    setChoix(Object.fromEntries((taches || []).map((x) => [x.id, v])));
  };

  const enregistrer = async () => {
    const aFaire = (taches || []).filter((x) => choix[x.id]);
    if (!aFaire.length) { onFermer(); return; }
    setEnvoi(true);
    setErreur('');
    // const crees = {};
    let echecs = 0;
    for (const tache of aFaire) {
      try {
        const [, id] = choix[tache.id].split(':');
        const intervenantId = Number(id);
        // if (type === 'p') {
        //   if (!crees[id]) {
        //     const p = personnels.find((x) => String(x.id) === id);
        //     const cree = await bonMaintenanceIntervenantService.create({
        //       bonMaintenanceId, personnelId: Number(id), intervenantNom: p ? nomPersonnel(p) : null, etat: 0,
        //     });
        //     crees[id] = cree?.id;
        //   }
        //   intervenantId = crees[id];
        // }
        await bonMaintenanceTacheService.update(tache.id, payloadTache(tache, bonMaintenanceId, intervenantId));
      } catch (err) {
        console.error('[GMAO gamme] Affectation de la tâche :', err);
        echecs += 1;
      }
    }
    setEnvoi(false);
    if (echecs) {
      setErreur(tp('tâche n’a pas pu être affectée', echecs));
      onEnregistre?.(false);
      return;
    }
    onEnregistre?.(true);
  };

  return (
    <Modale ouvert={ouvert} onFermer={envoi ? undefined : onFermer} icone={Users} taille="lg" titre={t('Affecter les tâches de la gamme')}
      pied={(
        <>
          <button type="button" className="cm-btn" onClick={onFermer} disabled={envoi}>{t('Plus tard')}</button>
          <button type="button" className="cm-btn cm-btn--principal" onClick={enregistrer} disabled={envoi}>
            {envoi && <Loader2 size={14} className="atg-tourne" aria-hidden="true" />} {t('Enregistrer')}
          </button>
        </>
      )}>
      <p className="atg-intro">{t('Choisissez le technicien de chaque tâche ajoutée par la gamme.')}</p>
      {erreur && <p className="atg-erreur" role="alert">{erreur}</p>}
      {techniciensDuBon.length === 0 && <p className="atg-erreur" role="status">{t('Ajoutez d’abord des intervenants au bon')}</p>}
      <label className="atg-tous">
        <span>{t('Le même pour toutes')}</span>
        <select value={tous} onChange={(e) => appliquerATous(e.target.value)} disabled={envoi}>{options}</select>
      </label>
      <ul className="atg-liste">
        {(taches || []).map((x, n) => (
          <li key={x.id}>
            <span className="atg-num">{x.ordre ?? n + 1}</span>
            <span className="atg-nom">{x.designation || x.nom}</span>
            <select value={choix[x.id] || ''} onChange={(e) => setChoix((c) => ({ ...c, [x.id]: e.target.value }))} disabled={envoi}
              aria-label={t('Technicien de « {nom} »', { nom: x.designation || x.nom || '' })}>
              {options}
            </select>
          </li>
        ))}
      </ul>
    </Modale>
  );
}
