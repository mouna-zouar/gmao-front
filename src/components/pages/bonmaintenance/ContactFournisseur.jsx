import { useEffect, useState } from 'react';
import { Building2, Copy, Check, Mail, Phone, Loader2 } from 'lucide-react';
import Modale from '../../commun/Modale';
import api from '../../../services/api';
import { t } from '../../../i18n';
import './ContactFournisseur.css';

export default function ContactFournisseur({ ouvert, fournisseurId, fournisseurNom, bon, onFermer }) {
  const [etat, setEtat] = useState({ id: null, donnees: null, erreur: false });
  const [copie, setCopie] = useState(false);

  useEffect(() => {
    if (!ouvert || !fournisseurId) return undefined;
    let annule = false;
    api.get(`/gmao-cubix/prestataires/${fournisseurId}`)
      .then(({ data }) => { if (!annule) setEtat({ id: fournisseurId, donnees: data, erreur: false }); })
      .catch(() => { if (!annule) setEtat({ id: fournisseurId, donnees: null, erreur: true }); });
    return () => { annule = true; };
  }, [ouvert, fournisseurId]);

  const chargement = ouvert && fournisseurId && etat.id !== fournisseurId;
  const f = etat.id === fournisseurId ? etat.donnees : null;
  const nom = f?.raisonSociale || [f?.nom, f?.prenom].filter(Boolean).join(' ') || fournisseurNom || t('Fournisseur');
  const telephone = f?.telephone?.trim() || '';
  const email = f?.email?.trim() || '';
  const reference = bon?.num || (bon?.id ? `#${bon.id}` : '');
  const objet = t('Bon de maintenance {num} — {equipement}', { num: reference, equipement: bon?.equipementDesignation || bon?.immobilisation || '' });
  const texte = [nom, telephone && `${t('Téléphone')} : ${telephone}`, email && `${t('E-mail')} : ${email}`].filter(Boolean).join('\n');

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
      setTimeout(() => setCopie(false), 1800);
    } catch {
      setCopie(false);
    }
  };

  return (
    <Modale ouvert={ouvert} onFermer={onFermer} taille="sm" icone={Building2} titre={t('Contacter le fournisseur')}>
      {chargement ? (
        <p className="cfo-info"><Loader2 size={16} className="cfo-tourne" /> {t('Chargement…')}</p>
      ) : (
        <div className="cfo">
          <div className="cfo-entete">
            <span className="cfo-avatar"><Building2 size={20} aria-hidden="true" /></span>
            <div>
              <strong>{nom}</strong>
              <small>{t('Fournisseur de l’équipement')}{bon?.equipementDesignation ? ` · ${bon.equipementDesignation}` : ''}</small>
            </div>
          </div>
          {etat.erreur && <p className="cfo-alerte">{t('Les coordonnées n’ont pas pu être lues dans Cubix.')}</p>}

          <div className="cfo-ligne">
            <Phone size={16} aria-hidden="true" />
            <span className="cfo-valeur">{telephone || <em>{t('Téléphone non renseigné')}</em>}</span>
            {telephone && <a className="cfo-btn cfo-btn--plein" href={`tel:${telephone.replace(/[^\d+]/g, '')}`}><Phone size={15} /> {t('Appeler')}</a>}
          </div>
          <div className="cfo-ligne">
            <Mail size={16} aria-hidden="true" />
            <span className="cfo-valeur">{email || <em>{t('E-mail non renseigné')}</em>}</span>
            {email && <a className="cfo-btn" href={`mailto:${email}?subject=${encodeURIComponent(objet)}`}><Mail size={15} /> {t('Écrire')}</a>}
          </div>

          {(telephone || email) && (
            <button type="button" className="cfo-copier" onClick={copier}>
              {copie ? <Check size={15} /> : <Copy size={15} />} {copie ? t('Copié') : t('Copier les coordonnées')}
            </button>
          )}
        </div>
      )}
    </Modale>
  );
}
