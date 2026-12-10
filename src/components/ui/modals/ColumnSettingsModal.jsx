import './ColumnSettingsModal.css';
import Toggle from '../Toggle';
import { ArrowDown, ArrowUp, GripVertical, RotateCcw, Settings } from 'lucide-react';
import { useGlisserColonnes } from '../../commun/glisserColonnes';
import { t } from '../../../i18n';

// onMove(cle, cleCible) et onMoveStep(cle, sens) : déplacement des colonnes (facultatifs) ; onResetOrder : ordre d'origine.
const ColumnSettingsModal = ({ show, onClose, columns, onToggleVisibility, onToggleSearch, type, onMove, onMoveStep, onResetOrder }) => {
    const glisser = useGlisserColonnes((de, vers) => onMove?.(de, vers));
    if (!show) return null;
    const deplacable = typeof onMove === 'function';

    const getTitle = () => {
        switch (type) {
            case 'regime':   return 'Colonnes - Régimes Horaires';
            case 'prime':    return 'Colonnes - Primes Globales';
            case 'fonction': return 'Colonnes - Fonctions';
            case 'service':  return 'Colonnes - Services';
            case 'vehicule': return 'Colonnes - Véhicules';
            case 'bonCarburant': return 'Colonnes - Bons carburant';
            case 'incident': return 'Colonnes - Incidents véhicule';
            case 'amende':   return 'Colonnes - Amendes véhicule';
            case 'mission':  return 'Colonnes - Missions véhicules';
            case 'reservation': return 'Colonnes - Réservations véhicule';
            case 'projet':   return 'Colonnes - Projets';
            case 'emplacement': return 'Colonnes - Emplacements';
            case 'permis':   return 'Colonnes - Permis de conduire';
            case 'vehiculeConducteur': return 'Colonnes - Véhicules / Conducteurs';
            case 'reclamation': return 'Colonnes - Réclamations';
            case 'bon':      return 'Colonnes - Bons de maintenance';
            default:         return 'Gestion des colonnes';
        }
    };

    return (
        <div className="settings-modal-overlay" onClick={onClose}>
            <div className="settings-modal-container" onClick={e => e.stopPropagation()}>
                <div className="settings-modal-header">
                    <div className="header-title">
                        <Settings size={20} strokeWidth={2} aria-hidden="true" />
                        <h2>{getTitle()}</h2>
                    </div>
                    <button className="close-btn" onClick={onClose}>×</button>
                </div>
                <div className="settings-modal-body">
                    {deplacable && (
                        <p className="settings-aide">{t('Glissez une ligne (ou utilisez les flèches) pour changer l’ordre des colonnes. Vous pouvez aussi glisser les en-têtes directement dans le tableau.')}</p>
                    )}
                    <div className="settings-grid-header">
                        <span>Champ</span>
                        <span className="center">Affichage</span>
                        <span className="center">Recherche</span>
                    </div>
                    <div className="settings-items-list">
                        {columns.map((col, i) => (
                            <div key={col.key} className={`settings-row ${deplacable ? 'settings-row--deplacable' : ''}`} {...(deplacable ? glisser(col.key) : {})}>
                                <span className="col-name">
                                    {deplacable && (
                                        <span className="settings-ordre">
                                            <GripVertical size={14} className="settings-poignee" aria-hidden="true" />
                                            <button type="button" onClick={() => onMoveStep?.(col.key, -1)} disabled={i === 0}
                                                aria-label={t('Monter')} title={t('Monter')}><ArrowUp size={12} /></button>
                                            <button type="button" onClick={() => onMoveStep?.(col.key, 1)} disabled={i === columns.length - 1}
                                                aria-label={t('Descendre')} title={t('Descendre')}><ArrowDown size={12} /></button>
                                        </span>
                                    )}
                                    {col.label}
                                </span>
                                <div className="toggle-group center">
                                    <Toggle
                                        checked={col.visible}
                                        onChange={() => onToggleVisibility(col.key)}
                                    />
                                </div>
                                <div className="toggle-group center">
                                    <Toggle
                                        checked={col.searchable}
                                        onChange={() => onToggleSearch(col.key)}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="settings-modal-footer">
                    {typeof onResetOrder === 'function' && (
                        <button type="button" className="settings-reset-ordre" onClick={onResetOrder}>
                            <RotateCcw size={14} aria-hidden="true" /> {t('Ordre d’origine')}
                        </button>
                    )}
                    <button className="done-btn" onClick={onClose}>Terminer</button>
                </div>
            </div>
        </div>
    );
};

export default ColumnSettingsModal;