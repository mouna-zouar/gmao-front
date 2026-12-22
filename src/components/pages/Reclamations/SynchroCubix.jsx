import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import reclamationService from '../../../services/Reclamationservice';
import { t } from '../../../i18n';

const depuis = (date, maintenant) => {
  if (!date) return null;
  const minutes = Math.max(0, Math.round((maintenant - new Date(date).getTime()) / 60000));
  if (minutes < 1) return t('à l’instant');
  if (minutes < 60) return t('il y a {n} min', { n: minutes });
  const heures = Math.round(minutes / 60);
  if (heures < 24) return t('il y a {n} h', { n: heures });
  return t('il y a {n} j', { n: Math.round(heures / 24) });
};

const resume = (b) => {
  if (!b) return null;
  // if (b.erreur) return t('Cubix : {erreur}', { erreur: b.erreur });
  if (b.erreur) return t('MEDSYS : {erreur}', { erreur: b.erreur });
  const parts = [];
  if (b.importees) parts.push(t('{n} importée(s)', { n: b.importees }));
  if (b.envoyees) parts.push(t('{n} envoyée(s)', { n: b.envoyees }));
  if (b.etats) parts.push(t('{n} état(s) envoyé(s)', { n: b.etats }));
  // return parts.length ? t('Cubix : {detail}', { detail: parts.join(', ') }) : t('Cubix : rien de nouveau');
  return parts.length ? t('MEDSYS : {detail}', { detail: parts.join(', ') }) : t('MEDSYS : rien de nouveau');
};

export default function SynchroCubix({ onFini }) {
  const [etat, setEtat] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState(null);
  const [maintenant, setMaintenant] = useState(() => Date.now());

  const charger = useCallback(() => reclamationService.cubixEtat().then(setEtat).catch(() => setEtat(null)), []);

  useEffect(() => {
    charger();
    const minuterie = setInterval(() => { setMaintenant(Date.now()); charger(); }, 60000);
    return () => clearInterval(minuterie);
  }, [charger]);

  useEffect(() => {
    if (!message) return undefined;
    const fin = setTimeout(() => setMessage(null), 8000);
    return () => clearTimeout(fin);
  }, [message]);

  if (!etat?.actif || !etat?.configure) return null;

  const synchroniser = async () => {
    setEnvoi(true);
    try {
      const bilan = await reclamationService.cubixSynchroniser();
      setMessage({ texte: resume(bilan), erreur: !!bilan?.erreur });
      setMaintenant(Date.now());
      await charger();
      onFini?.();
    } catch (err) {
      // setMessage({ texte: err?.response?.data?.message || t('La synchronisation avec Cubix a échoué.'), erreur: true });
      setMessage({ texte: err?.response?.data?.message || t('La synchronisation avec MEDSYS a échoué.'), erreur: true });
    } finally {
      setEnvoi(false);
    }
  };

  const derniere = depuis(etat?.dernier?.date, maintenant);

  return (
    <div className="rec-synchro-cubix">
      <button type="button" className="reclamations-action-btn synchro-cubix" onClick={synchroniser} disabled={envoi}
        title={[
          t('Synchronisation automatique toutes les {n} min', { n: etat.intervalleMinutes }),
          // etat.envoi === false ? t("Réception seule (rien n'est envoyé à Cubix)") : null,
          etat.envoi === false ? t("Réception seule (rien n'est envoyé à MEDSYS)") : null,
        ].filter(Boolean).join('\n')}>
        <RefreshCw size={18} className={envoi ? 'rec-synchro-cubix__tourne' : undefined} aria-hidden="true" />
        {/* <span>{envoi ? t('Synchronisation…') : t('Synchroniser avec Cubix')}</span> */}
        <span>{envoi ? t('Synchronisation…') : t('Synchroniser avec MEDSYS')}</span>
      </button>
      {message ? (
        <span className={`rec-synchro-cubix__info${message.erreur ? ' rec-synchro-cubix__info--erreur' : ''}`} role="status">{message.texte}</span>
      ) : derniere && (
        <span className="rec-synchro-cubix__info">{t('Dernière synchro : {quand}', { quand: derniere })}</span>
      )}
    </div>
  );
}
