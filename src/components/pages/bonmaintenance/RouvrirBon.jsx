import { useState } from 'react';
import { Loader2, MessageSquareWarning, RotateCcw } from 'lucide-react';
import Modale from '../../commun/Modale';
import bonMaintenanceService from '../../../services/Bonmaintenanceservice';
import authService from '../../../services/Authservice';
import { t } from '../../../i18n';

function auteur() {
  const u = authService.getCurrentUser();
  const id = u?.personnelId ?? u?.personnel?.id ?? u?.userId ?? null;
  return {
    auteurId: id != null ? Number(id) : null,
    auteurNom: u?.userNom || [u?.prenom, u?.nom].filter(Boolean).join(' ') || u?.login || null,
  };
}

export default function RouvrirBon({ ouvert, bon, reclamation, onFermer, onRouvert }) {
  const [motif, setMotif] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(null);

  if (!ouvert || !bon) return null;

  const fermer = () => {
    if (enCours) return;
    setMotif('');
    setErreur(null);
    onFermer();
  };

  const confirmer = async () => {
    if (!motif.trim()) {
      setErreur(t('Indiquez le motif de la réouverture.'));
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      const maj = await bonMaintenanceService.rouvrir(bon.id, { motif: motif.trim(), ...auteur() });
      setMotif('');
      onRouvert(maj);
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Le bon n’a pas pu être rouvert.'));
    } finally {
      setEnCours(false);
    }
  };

  return (
    <Modale ouvert onFermer={fermer} taille="sm" icone={RotateCcw} titre={t('Rouvrir le bon')}
      sousTitre={bon.num || t('Bon #{id}', { id: bon.id })}
      pied={(
        <>
          <button type="button" className="cm-btn" onClick={fermer} disabled={enCours}>{t('Annuler')}</button>
          <button type="button" className="cm-btn cm-btn--principal" onClick={confirmer} disabled={enCours || !motif.trim()}>
            {enCours ? <Loader2 size={15} className="spinner" /> : <RotateCcw size={15} />} {t('Rouvrir le bon')}
          </button>
        </>
      )}>
      <div className="rvb">
        <p className="rvb-texte">{t('Le bon repassera « En cours » : la clôture sera effacée et vous pourrez reprendre les tâches, le contrôle et la remise en service.')}</p>
        {reclamation && (
          <p className="rvb-reclamation">
            <MessageSquareWarning size={15} aria-hidden="true" />
            {t('La réclamation {num} repassera aussi « En cours ».', { num: reclamation.num || `#${reclamation.id}` })}
          </p>
        )}
        <label className="rvb-champ">
          <span>{t('Motif de la réouverture')} *</span>
          <textarea rows={3} value={motif} autoFocus onChange={(e) => setMotif(e.target.value)}
            placeholder={t('Ex. : la panne est revenue après la remise en service')} />
        </label>
        {erreur && <p className="rvb-erreur" role="alert">{erreur}</p>}
      </div>
    </Modale>
  );
}
