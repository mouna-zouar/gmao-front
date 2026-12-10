import { useState } from 'react';
import { Loader2, XCircle } from 'lucide-react';
import { t } from '../../../i18n';

/** Rejet en lot des réclamations automatiques (fausse alerte) : motif obligatoire, comme « Annuler la réclamation ». */
export default function RejetLotModal({ nombre, onClose, onValider }) {
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);
  const bloque = !motif.trim() || envoi;
  const valider = async () => {
    if (bloque) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await onValider(motif.trim());
    } catch (err) {
      setErreur(err.response?.data?.message || t('L’action n’a pas pu être enregistrée.'));
      setEnvoi(false);
    }
  };
  return (
    <div className="modal-overlay confirm-overlay" onClick={onClose}>
      <div className="confirm-modal-container rec-fenetre" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="rec-rejet-lot-titre">
        <div className="confirm-modal-content">
          <div className="confirm-modal-icon-wrapper">
            <XCircle className="modal-confirm-icon danger" size={44} strokeWidth={2} />
          </div>
          <div className="confirm-modal-text">
            <h3 id="rec-rejet-lot-titre">{t('Rejeter les réclamations automatiques')}</h3>
            <p>{t('Fausse alerte : les réclamations sélectionnées sont annulées, sans bon de maintenance.')} ({nombre})</p>
            <textarea
              className="confirm-modal-input"
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              placeholder={t('Motif du rejet...')}
              rows={3}
              autoFocus
              aria-required="true"
            />
            {erreur && <p className="rec-affecter-erreur" role="alert">{erreur}</p>}
          </div>
        </div>
        <div className="confirm-modal-footer">
          <button type="button" className="confirm-btn primary danger" onClick={valider} disabled={bloque}>
            {envoi && <Loader2 size={15} className="rcx-tourne" />}
            {t('Rejeter')}
          </button>
          <button type="button" className="confirm-btn secondary" onClick={onClose}>{t('Fermer')}</button>
        </div>
      </div>
    </div>
  );
}
