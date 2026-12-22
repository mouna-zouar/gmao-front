import { useState } from 'react';
import { CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';
import Modale from '../../commun/Modale';
import bonMaintenanceService from '../../../services/Bonmaintenanceservice';
import { ETAT_IMMOBILISATION_OPTIONS } from './BmdCommun';
import { t } from '../../../i18n';
import './ClotureBon.css';

const messageServeur = (err) => err?.response?.data?.message || err?.response?.data?.error || null;

export default function ClotureBon({ ouvert, bon, controle, remise, onFermer, onCloture }) {
  const [motif, setMotif] = useState('');
  const [etat, setEtat] = useState('2');
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');

  const avecEquipement = Boolean(bon?.lotArticleImmobilistationId);
  const remiseConforme = remise?.conforme === true;
  const sansRemisePossible = remise?.conforme === false && [3, 4].includes(remise?.etatApres);
  const normale = !avecEquipement || remiseConforme || sansRemisePossible;

  const raisons = [];
  if (avecEquipement && !remiseConforme) {
    if (!controle) raisons.push(t('Aucun contrôle de l’équipement n’a été fait.'));
    else if (controle.conforme === false) raisons.push(t('Le dernier contrôle n’est pas conforme.'));
    if (!remise) raisons.push(t('Aucune décision de remise en service n’a été enregistrée.'));
    else if (remise.conforme == null) raisons.push(t('La remise en service est demandée mais pas encore confirmée.'));
    else if (remise.conforme === false && !sansRemisePossible) raisons.push(t('La remise en service a été refusée.'));
  }

  const fermer = () => {
    if (occupe) return;
    setErreur('');
    onFermer?.();
  };

  const valider = async () => {
    if (!normale && !motif.trim()) { setErreur(t('Indiquez pourquoi vous clôturez ce bon.')); return; }
    setOccupe(true);
    setErreur('');
    try {
      if (normale && !motif.trim()) await bonMaintenanceService.marquerEffectue(bon.id);
      else await bonMaintenanceService.cloturerForce(bon.id, motif.trim(), normale ? null : Number(etat));
      setMotif('');
      onCloture?.();
      onFermer?.();
    } catch (err) {
      setErreur(messageServeur(err) || t("Le bon n'a pas pu être clôturé."));
    } finally {
      setOccupe(false);
    }
  };

  return (
    <Modale ouvert={ouvert} onFermer={fermer} taille="md" icone={CheckCircle} titre={t('Clôturer le bon')}
      pied={(
        <>
          <button type="button" className="cm-btn" onClick={fermer} disabled={occupe}>{t('Annuler')}</button>
          <button type="button" className={`cm-btn ${normale ? 'cm-btn--principal' : 'cm-btn--danger'}`} onClick={valider} disabled={occupe}>
            {occupe ? <Loader2 size={15} className="clb-tourne" /> : <CheckCircle size={15} />}
            {normale ? t('Clôturer le bon') : t('Clôturer quand même')}
          </button>
        </>
      )}>
      <div className="clb">
        {normale ? (
          <p className="clb-ok">{t('Le bon {num} peut être clôturé. Il passera à « Effectué ».', { num: bon?.num || `#${bon?.id}` })}</p>
        ) : (
          <div className="clb-alerte" role="alert">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
              <strong>{t('La remise en service n’est pas autorisée.')}</strong>
              <ul>{raisons.map((r) => <li key={r}>{r}</li>)}</ul>
              <span>{t('Vous pouvez clôturer quand même : le motif est noté dans l’historique et l’état choisi est envoyé à Cubix.')}</span>
            </div>
          </div>
        )}

        {!normale && (
          <label className="clb-champ">
            <span>{t('État de l’équipement')}</span>
            <select value={etat} onChange={(e) => setEtat(e.target.value)}>
              {ETAT_IMMOBILISATION_OPTIONS.map((o) => <option key={o.value} value={String(o.value)}>{t(o.label)}</option>)}
            </select>
          </label>
        )}

        <label className="clb-champ">
          <span>{normale ? t('Commentaire (facultatif)') : t('Motif de la clôture')}{!normale && <b aria-hidden="true"> *</b>}</span>
          <textarea rows={3} value={motif} onChange={(e) => setMotif(e.target.value)}
            placeholder={normale ? '' : t('Ex. équipement renvoyé au fournisseur, réparation impossible sur place…')} />
        </label>

        {erreur && <p className="clb-erreur" role="alert">{erreur}</p>}
      </div>
    </Modale>
  );
}
