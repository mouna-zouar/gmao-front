import { useState } from 'react';
import EditeurRiche from './EditeurRiche';
import { nettoyerHtml } from './editeurHtml';
import { estHtml, versHtml } from './observationsHtml';
import { TexteOuVide } from './BmdCommun';
import { t } from '../../../i18n';

export function AffichageObservations({ texte, vide = 'Aucune observation saisie.' }) {
  if (!texte || !estHtml(texte)) return <TexteOuVide texte={texte} vide={vide} />;
  return <div className="bmd-detail-text bmd-texte-riche" dangerouslySetInnerHTML={{ __html: nettoyerHtml(texte) }} />;
}

export function ValeurObservations({ texte }) {
  if (!estHtml(texte)) return texte || null;
  return <div className="bmd-texte-riche" dangerouslySetInnerHTML={{ __html: nettoyerHtml(texte) }} />;
}

export default function ChampObservations({ valeur, onChange, label = 'Observations' }) {
  const [initiale] = useState(() => versHtml(valeur));
  return (
    <div className="diag-obs-riche">
      <EditeurRiche variante="bloc" valeurInitiale={initiale} label={t(label)} onModifie={onChange} />
    </div>
  );
}
