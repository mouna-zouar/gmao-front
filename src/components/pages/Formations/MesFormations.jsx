import { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import Pagination from '../../commun/Pagination';
import { Badge } from '../../commun';
import { RESULTATS_FORMATION, STATUTS_FORMATION, TYPES_FORMATION, libelleCibles, periodeFormation } from './formationLibelles';
import { t, locale } from '../../../i18n';
import './Formations.css';

export default function MesFormations({ liste = [], chargement = false }) {
  const [page, setPage] = useState(0);
  const [taille, setTaille] = useState(10);
  if (chargement) return <div className="ep-empty"><span>{t('Chargement…')}</span></div>;
  if (!liste.length) {
    return <div className="ep-empty"><GraduationCap size={18} /><span>{t('Aucune formation enregistrée pour vous.')}</span></div>;
  }
  const badge = (dico, cle) => (dico[cle] ? <Badge ton={dico[cle].ton}>{t(dico[cle].label)}</Badge> : <span className="cl-tiret">—</span>);
  const pageEff = Math.min(page, Math.max(1, Math.ceil(liste.length / taille)) - 1);
  const lignesPage = liste.slice(pageEff * taille, (pageEff + 1) * taille);
  return (
    <div className="fo-mes">
      <table className="fo-mes-table">
        <thead>
          <tr>
            <th>{t('Formation')}</th><th>{t('Type')}</th><th>{t('Familles et équipements')}</th><th>{t('Dates')}</th>
            <th>{t('Durée')}</th><th>{t('Statut')}</th><th>{t('Résultat')}</th>
          </tr>
        </thead>
        <tbody>
          {lignesPage.map(({ formation: f, resultat }) => (
            <tr key={f.id}>
              {/* <td><strong>{f.intitule}</strong>{f.organisme && <small>{f.organisme}</small>}</td> */}
              <td>
                <strong>{f.intitule}</strong>
                {(f.organisme || f.formateur) && <small>{[f.organisme, f.formateur].filter(Boolean).join(' · ')}</small>}
              </td>
              <td>{badge(TYPES_FORMATION, f.type)}</td>
              <td>{libelleCibles(f)}</td>
              <td>{periodeFormation(f) || '—'}</td>
              <td>{f.dureeHeures == null ? '—' : `${Number(f.dureeHeures).toLocaleString(locale(), { maximumFractionDigits: 1 })} h`}</td>
              <td>{badge(STATUTS_FORMATION, f.statut)}</td>
              <td>{badge(RESULTATS_FORMATION, resultat)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination page={pageEff} taille={taille} total={liste.length} onPage={setPage}
        onTaille={(n) => { setTaille(n); setPage(0); }} tailles={[10, 25, 50]} masquerSiUnePage={liste.length <= 10} className="ept-pagination" />
    </div>
  );
}
