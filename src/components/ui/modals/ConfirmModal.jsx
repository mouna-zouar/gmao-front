import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Info, TriangleAlert } from 'lucide-react';
import './ConfirmModal.css';
import { enregistrerConfirmation } from './confirmer';

const ConfirmModal = ({
    show,
    onClose,
    onConfirm,
    title = 'Confirmation',
    message = 'Êtes-vous sûr de vouloir effectuer cette action ?',
    confirmText = 'Confirmer',
    cancelText = 'Annuler',
    type = 'warning',
    error = null,
    confirming = false,
    children,
}) => {
    if (!show) return null;

    const getIcon = () => {
        switch (type) {
            case 'success':
                return (
                    <Check className="modal-confirm-icon success" aria-hidden="true" />
                );
            case 'danger':
                return (
                    <TriangleAlert className="modal-confirm-icon danger" aria-hidden="true" />
                );
            case 'info':
                return (
                    <Info className="modal-confirm-icon info" aria-hidden="true" />
                );
            default:
                return (
                    <TriangleAlert className="modal-confirm-icon warning" aria-hidden="true" />
                );
        }
    };

    // Portail vers <body> : la fenêtre reste centrée sur l'écran même si un parent
    // crée un bloc conteneur (transform, filter, animation…).
    return createPortal(
        <div className="modal-overlay confirm-overlay" onClick={onClose}>
            <div className="confirm-modal-container" onClick={(e) => e.stopPropagation()}>
                <div className="confirm-modal-content">
                    <div className="confirm-modal-icon-wrapper">
                        {getIcon()}
                    </div>
                    <div className="confirm-modal-text">
                        <h3>{title}</h3>
                        <p>{message}</p>
                    </div>
                </div>

                {children}

                {error && (
                    <div className="confirm-modal-error">
                        <TriangleAlert size={16} strokeWidth={2} aria-hidden="true" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="confirm-modal-footer">
                    {cancelText && (
                        <button type="button" className="confirm-btn secondary" onClick={onClose} disabled={confirming}>
                            {cancelText}
                        </button>
                    )}
                    <button type="button" className={`confirm-btn primary ${type}`} onClick={onConfirm} disabled={confirming}>
                        {confirming ? 'Patientez...' : confirmText}
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
};

const estEchec = (m) => /^(échec|impossible|erreur)/i.test(m) || /ne peut plus|refus|interdit/i.test(m);

export function AvertissementGlobal() {
    const [file, setFile] = useState([]);

    useEffect(() => {
        const alerteNavigateur = window.alert;
        window.alert = (message, options = {}) => setFile((f) => [...f, { message: String(message ?? ''), ...options }]);
        // confirmer() (confirmer.js) : même file, avec Annuler et une réponse oui / non
        const retirer = enregistrerConfirmation((demande) => setFile((f) => [...f, { ...demande, confirmation: true }]));
        return () => { window.alert = alerteNavigateur; retirer(); };
    }, []);

    const courant = file[0];
    if (!courant) return null;
    const fermer = (reponse) => {
        courant.resolve?.(reponse);
        setFile((f) => f.slice(1));
    };
    const echec = estEchec(courant.message);

    if (courant.confirmation) {
        return (
            <ConfirmModal
                show
                onClose={() => fermer(false)}
                onConfirm={() => fermer(true)}
                type={courant.type || 'warning'}
                title={courant.titre || 'Confirmation'}
                message={courant.message}
                confirmText={courant.confirmText || 'Confirmer'}
                cancelText={courant.cancelText || 'Annuler'}
            />
        );
    }

    return (
        <ConfirmModal
            show
            onClose={() => fermer()}
            onConfirm={() => fermer()}
            type={courant.type || (echec ? 'danger' : 'warning')}
            title={courant.titre || (echec ? 'Action impossible' : 'Attention')}
            message={courant.message}
            confirmText="OK"
            cancelText={null}
        />
    );
}

export default ConfirmModal;