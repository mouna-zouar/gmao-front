import { useEffect, useMemo, useState } from 'react';
import { Loader2, Inbox, Search } from 'lucide-react';
import bonMaintenanceHistoriqueService from '../../../../services/Bonmaintenancehistoriqueservice';
import { formatDateTime } from '../BmdCommun';
import Pagination from '../../../commun/Pagination';
import { t } from '../../../../i18n';

const TAILLE_PAGE = 10;

export function HistoriqueTab({ bonMaintenanceId }) {
  const [historique, setHistorique] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [filtre, setFiltre] = useState('');
  const [page, setPage] = useState(1);
  const visibles = useMemo(() => {
    const q = filtre.trim().toLowerCase();
    if (!q) return historique;
    return historique.filter((h) => [h.action, h.personnelCreationNom, formatDateTime(h.date)]
      .some((v) => String(v || '').toLowerCase().includes(q)));
  }, [historique, filtre]);
  const nbPages = Math.max(1, Math.ceil(visibles.length / TAILLE_PAGE));
  const pageCourante = Math.min(page, nbPages);
  const pageVisibles = visibles.slice((pageCourante - 1) * TAILLE_PAGE, pageCourante * TAILLE_PAGE);

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await bonMaintenanceHistoriqueService.findByBonMaintenanceId(bonMaintenanceId);
      setHistorique(data ?? []);
    } catch (err) {
      console.error(err);
      setLoadError(err.response?.data?.message || err.message || 'Erreur de chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [bonMaintenanceId]);

  return (
    <div>
      <div className="bmd-panel-header">
        <div className="bmd-panel-title">
          <h3>{t("Historique")}</h3>
          <span className="bmd-panel-count">{historique.length}</span>
        </div>
      </div>

      {loading ? (
        <p className="bmd-empty"><Loader2 size={24} className="spinner" /> {t("Chargement...")}</p>
      ) : loadError ? (
        <p className="bmd-empty" style={{ color: '#c0392b' }}>
          {t("Impossible de charger l'historique :")} {loadError}
        </p>
      ) : historique.length === 0 ? (
        <p className="bmd-empty">
          <Inbox size={24} className="empty-icon" /> {t("Aucun historique pour l'instant.")}
        </p>
      ) : (
        // <ul className="bmd-history-list">
        //   {historique.map((h) => (
        //     <li key={h.id} className="bmd-history-row">
        //       <span className="bmd-history-action">{h.action}</span>
        //       <span className="bmd-history-date">{formatDateTime(h.date)}</span>
        //       <span className="bmd-history-author">{h.personnelCreationNom || '—'}</span>
        //     </li>
        //   ))}
        // </ul>
        <div className="bmd-table-wrap">
          <div className="bmd-table-toolbar">
            <label className="bmd-table-search">
              <Search size={14} aria-hidden="true" />
              <input type="search" value={filtre} onChange={(e) => { setFiltre(e.target.value); setPage(1); }}
                placeholder={t('Filtrer...')} aria-label={t('Filtrer l’historique')} />
            </label>
            <span className="bmd-table-count" dir="ltr">{visibles.length} / {historique.length}</span>
          </div>
          <div className="bmd-table-scroll">
            <table className="bmd-table bmd-table--lecture">
              <thead>
                <tr>
                  <th style={{ width: 170 }}>{t('Date')}</th>
                  <th>{t('Action')}</th>
                  <th style={{ width: 200 }}>{t('Par')}</th>
                </tr>
              </thead>
              <tbody>
                {visibles.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="bmd-table-empty">{t('Aucun résultat pour « {q} »', { q: filtre })}</td>
                  </tr>
                // ) : visibles.map((h) => (
                ) : pageVisibles.map((h) => (
                  <tr key={h.id}>
                    <td className="bmd-history-date">{formatDateTime(h.date)}</td>
                    <td className="bmd-history-action">{h.action}</td>
                    <td className="bmd-history-author">{h.personnelCreationNom || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination base={1} page={pageCourante} taille={TAILLE_PAGE} total={visibles.length} onPage={setPage} masquerSiUnePage />
        </div>
      )}
    </div>
  );
}
