import { useState } from 'react';
import { Copy, KeyRound, Loader2 } from 'lucide-react';
import modeleAppareilService from '../../../services/modeleAppareilService';
import { Modale } from '../../commun';
import { t, locale } from '../../../i18n';

/** Ajouter un agent : un code d'enrôlement à usage unique (24 h) à saisir dans l'installateur. */
export default function InviterAgent({ ouvert, onFermer, onInvite }) {
  const [nom, setNom] = useState('');
  const [resultat, setResultat] = useState(null);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [copie, setCopie] = useState(false);

  const inviter = async () => {
    setErreur('');
    setEnvoi(true);
    try {
      const r = await modeleAppareilService.inviterAgent(nom.trim());
      setResultat(r);
      onInvite?.(r);
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Création du code impossible.'));
    } finally {
      setEnvoi(false);
    }
  };

  const copier = () => {
    navigator.clipboard?.writeText(resultat.code).then(() => setCopie(true)).catch(() => {});
  };

  return (
    <Modale ouvert={ouvert} onFermer={onFermer} icone={KeyRound} taille="md" titre={t('Ajouter un agent')}
      pied={resultat ? (
        <button type="button" className="cm-btn cm-btn--principal" onClick={onFermer}>{t('Fermer')}</button>
      ) : (<>
        <button type="button" className="cm-btn" onClick={onFermer}>{t('Annuler')}</button>
        <button type="button" className="cm-btn cm-btn--principal" disabled={envoi || !nom.trim()} onClick={inviter}>
          {envoi && <Loader2 size={14} className="sv-tourne" />} {t('Créer le code')}
        </button>
      </>)}>
      {erreur && <p className="tb-message tb-message--erreur" role="alert">{erreur}</p>}
      {resultat ? (
        <div className="sv-invit">
          <span className="sv-invit__nom">{resultat.nom}</span>
          <div className="sv-invit__code">
            <strong>{resultat.code}</strong>
            <button type="button" className="rv2-btn" onClick={copier}><Copy size={14} aria-hidden="true" /> {copie ? t('Copié') : t('Copier')}</button>
          </div>
          <span className="sv-discret">{t('Valable jusqu’au {d}, une seule fois.', { d: new Date(resultat.expireLe).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) })}</span>
          <ol className="sv-invit__etapes">
            <li>{t('Lancez Setup-AgentGMAO sur le PC qui sera relié aux appareils.')}</li>
            <li>{t('Saisissez l’adresse de la GMAO et ce code.')}</li>
            <li>{t('L’agent apparaît « En ligne » ici dès son premier signal.')}</li>
          </ol>
        </div>
      ) : (
        <label className="sv-invit__champ">
          <span>{t('Nom de l’agent')}</span>
          <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="agent-reanimation" maxLength={120}
            onKeyDown={(e) => { if (e.key === 'Enter' && nom.trim()) inviter(); }} />
        </label>
      )}
    </Modale>
  );
}
