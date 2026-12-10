import { Bot } from 'lucide-react';
import { t, locale } from '../../../i18n';
import { Link } from 'react-router-dom';
import { AVIS_REMPLACEMENT, DECLENCHEURS_REMPLACEMENT, ETATS_APRES, NIVEAUX_ALERTE, estAValider, estAutomatique, libelleOrigine, lireDetection } from './detection';
import './detection.css';

/* Badge « Automatique · … » et bloc « Détection automatique » des réclamations créées par le GMAO. */

const dateHeure = (iso) => (iso
  ? new Date(iso).toLocaleString(locale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  : '');

export function BadgeAuto({ reclamation, compact = false }) {
  if (!estAutomatique(reclamation)) return null;
  const origine = libelleOrigine(reclamation);
  const n = lireDetection(reclamation)?.occurrences;
  const titre = [t('Créée automatiquement par le GMAO'), origine].filter(Boolean).join(' · ');
  return (
    <span className="rec-badge-auto" title={titre}>
      <Bot size={12} aria-hidden="true" />
      {compact ? t('Auto') : (origine ? `${t('Automatique')} · ${origine}` : t('Automatique'))}
      {n > 1 && <span className="rec-badge-auto__n">×{n}</span>}
    </span>
  );
}

export function BlocDetection({ reclamation }) {
  const d = lireDetection(reclamation);
  if (!estAutomatique(reclamation) || !d) return null;
  const details = d.details || {};
  const dernieres = Array.isArray(d.dernieres) ? [...d.dernieres].reverse() : [];
  return (
    <section className="rec-detection" aria-label={t('Détection automatique')}>
      <h4><Bot size={15} aria-hidden="true" /> {t('Détection automatique')}</h4>
      <dl>
        <div><dt>{t('Origine')}</dt><dd>{libelleOrigine(reclamation) || '—'}</dd></div>
        {details.niveau && <div><dt>{t('Niveau')}</dt><dd>{t(NIVEAUX_ALERTE[details.niveau] || details.niveau)}</dd></div>}
        {details.code && <div><dt>{t('Code')}</dt><dd>{details.code}</dd></div>}
        {details.regle && <div><dt>{t('Règle')}</dt><dd>{details.regle}</dd></div>}
        {details.declencheur && <div><dt>{t('Déclenché par')}</dt><dd>{t(DECLENCHEURS_REMPLACEMENT[details.declencheur] || details.declencheur)}</dd></div>}
        {details.etatApres != null && <div><dt>{t('Décision')}</dt><dd>{t(ETATS_APRES[details.etatApres] || String(details.etatApres))}</dd></div>}
        {details.bonNum && (
          <div><dt>{t('Bon')}</dt><dd>{details.bonId ? <Link to={`/bons-maintenance?id=${details.bonId}`}>{details.bonNum}</Link> : details.bonNum}</dd></div>
        )}
        {details.avis && (
          <div>
            <dt>{t('Avis réparer ou remplacer')}</dt>
            <dd>{t(AVIS_REMPLACEMENT[details.avis] || details.avis)}{details.anneeConseillee ? ` (${details.anneeConseillee})` : ''}</dd>
          </div>
        )}
        {details.observations && <div className="rec-detection__large"><dt>{t('Observation')}</dt><dd dir="auto">{details.observations}</dd></div>}
        {details.codeCubix != null && (
          <div><dt>{t('État Cubix (EtatFonc)')}</dt><dd>{details.ancienCodeCubix != null ? `${details.ancienCodeCubix} → ${details.codeCubix}` : details.codeCubix}</dd></div>
        )}
        <div><dt>{t('Occurrences')}</dt><dd>{d.occurrences || 1}</dd></div>
        {d.premiere && <div><dt>{t('Première détection')}</dt><dd>{dateHeure(d.premiere)}</dd></div>}
        {d.derniere && d.derniere !== d.premiere && <div><dt>{t('Dernière détection')}</dt><dd>{dateHeure(d.derniere)}</dd></div>}
      </dl>
      {dernieres.length > 1 && (
        <details>
          <summary>{t('Dernières occurrences ({n})', { n: dernieres.length })}</summary>
          <ul>
            {dernieres.map((o, i) => (
              <li key={`${o.date}-${i}`}><span>{dateHeure(o.date)}</span> <span dir="auto">{o.texte}</span></li>
            ))}
          </ul>
        </details>
      )}
      {estAValider(reclamation) && (
        <p className="rec-detection__aide">
          {t('À valider : « Prendre en charge » crée le bon de maintenance ; « Annuler » la rejette (fausse alerte).')}
        </p>
      )}
    </section>
  );
}
