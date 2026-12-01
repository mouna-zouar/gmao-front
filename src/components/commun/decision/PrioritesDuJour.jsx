import { useId, useState } from 'react';
import { ChevronRight, ListChecks, MessageSquareWarning, RefreshCw, Target, Wrench } from 'lucide-react';
import { useRequete } from '../../../store/hooks';
import { t } from '../../../i18n';
import { phraseRaison, tonRaison } from './phrasesDecision';
import TeteDecision from './TeteDecision';
import './Decision.css';

const TYPES = {
  BON: { label: 'Bon', icone: Wrench },
  TACHE: { label: 'Tâche', icone: ListChecks },
  RECLAMATION: { label: 'Réclamation', icone: MessageSquareWarning },
};

/** Ligne commune : les bons de la vue générale prennent la forme des éléments personnels. */
const versElement = (b) => (b.type ? b : {
  type: 'BON', id: b.id, bonId: b.id, num: b.num, titre: b.titre, score: b.score, raisons: b.raisons,
  sousTitre: [b.equipementNom, b.serviceNom].filter(Boolean).join(' · '),
});

/**
 * « Que faire en premier aujourd'hui ? ».
 * Sans personnelId : les bons ouverts de tout le service. Avec personnelId (« Mon espace ») :
 * les bons, tâches et réclamations de cette personne seulement, classés ensemble. onOuvrir reçoit l'élément.
 */
export default function PrioritesDuJour({ onOuvrir, limite = 5, personnelId = null, sousTitre, source = 'bons' }) {
  const [ouvert, setOuvert] = useState(false);
  const idContenu = useId();
  const personnel = personnelId != null && personnelId !== '';
  const reclamations = !personnel && source === 'reclamations';
  const { donnees, chargement, recharger } = useRequete(
    personnel ? 'prioritesPersonnel' : (reclamations ? 'prioritesReclamations' : 'prioritesDuJour'),
    personnel ? { limite, personnelId: Number(personnelId) } : { limite },
    { intervalleMs: 5 * 60 * 1000 },
  );
  const liste = (donnees || []).map(versElement);
  if (!chargement && !liste.length) return null;

  return (
    <section className="dec-top" aria-label={t('Que faire en premier aujourd’hui ?')}>
      <TeteDecision icone={Target} titre={t('Que faire en premier aujourd’hui ?')}
        sousTitre={sousTitre || (reclamations
          ? t('Classement selon la prise en charge, la lecture, la criticité, l’urgence et l’ancienneté')
          : t('Classement selon la priorité, les délais SLA, la criticité et l’état des équipements'))}
        ouvert={ouvert} onBasculer={() => setOuvert((o) => !o)} idContenu={idContenu}
        compteur={liste.length ? t('{n} à traiter', { n: liste.length }) : null} tonCompteur="marque">
        <button type="button" className="dec-top__btn" onClick={() => recharger(true)} title={t('Actualiser')} aria-label={t('Actualiser')}>
          <RefreshCw size={15} className={chargement ? 'dec-tourne' : ''} aria-hidden="true" />
        </button>
      </TeteDecision>

      {ouvert && (
        <ol className="dec-top__liste" id={idContenu}>
          {!liste.length && [0, 1, 2].map((i) => <li key={i} className="dec-top__fantome" aria-hidden="true" />)}
          {liste.map((b, i) => {
            const type = TYPES[b.type] || TYPES.BON;
            const Icone = type.icone;
            return (
            <li key={`${b.type}-${b.id}`}>
              <button type="button" className="dec-top__ligne" onClick={() => onOuvrir?.(b)}>
                <span className={`dec-top__rang ${i === 0 ? 'is-premier' : ''}`}>{i + 1}</span>
                <span className="dec-top__texte">
                  <strong dir="auto">
                    {personnel && <span className={`dec-type dec-type--${b.type.toLowerCase()}`}><Icone size={12} aria-hidden="true" />{t(type.label)}</span>}
                    {[b.num, b.titre].filter(Boolean).join(' · ')}
                  </strong>
                  {b.sousTitre && <small dir="auto">{b.sousTitre}</small>}
                  <span className="dec-top__raisons">
                    {b.raisons.slice(0, 3).map((r) => (
                      <span key={r.code} className={`dec-puce dec-puce--${tonRaison(r.code)}`}>{phraseRaison(r)}</span>
                    ))}
                  </span>
                </span>
                <ChevronRight size={18} className="dec-top__fleche rtl-miroir" aria-hidden="true" />
              </button>
            </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
