import { Suspense, lazy, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import { droitPage, useDroits } from '../../../constants/privileges';
import { t } from '../../../i18n';
import { Onglets } from '../../commun';
import './PageVues.css';

/**
 * Page à vues : plusieurs écrans existants réunis sous un même menu, choisis par ?vue=…
 * vues : [{ cle, label, icone, chemin (pour le droit d'accès), charger: () => import(…) }]
 */
export default function PageVues({ vues, libelle }) {
  const [params, setParams] = useSearchParams();
  const aDroit = useDroits();
  const permises = useMemo(() => vues.filter((v) => aDroit(droitPage(v.chemin))), [vues, aDroit]);
  const composants = useMemo(() => Object.fromEntries(vues.map((v) => [v.cle, lazy(v.charger)])), [vues]);
  const demandee = params.get('vue');
  const active = permises.find((v) => v.cle === demandee) || permises[0];

  if (!active) return <div className="pvues-vide">{t('Vous n’avez accès à aucune de ces pages.')}</div>;
  const Composant = composants[active.cle];

  const choisir = (cle) => {
    const suite = new URLSearchParams(params);
    suite.set('vue', cle);
    setParams(suite, { replace: true });
  };

  return (
    <div className="pvues">
      {permises.length > 1 && (
        <div className="pvues-onglets">
          <Onglets actif={active.cle} onChanger={choisir} ariaLabel={t(libelle)}
            onglets={permises.map((v) => ({ cle: v.cle, label: t(v.label), icone: v.icone }))} />
          <div className="pvues-outils" id="pvues-outils" />
        </div>
      )}
      <div className="pvues-contenu" role="tabpanel">
        <Suspense fallback={<div className="pvues-chargement"><LoaderCircle size={18} className="pvues-tourne" /> {t('Chargement…')}</div>}>
          <Composant key={active.cle} />
        </Suspense>
      </div>
    </div>
  );
}
