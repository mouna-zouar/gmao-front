import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, GraduationCap, Link2, Loader2, Pencil, Plus, Unlink } from 'lucide-react';
import { Badge } from '../../commun';
import formationService from '../../../services/formationService';
import { RESULTATS_FORMATION, STATUTS_FORMATION, periodeFormation } from '../Formations/formationLibelles';
import { t } from '../../../i18n';

const FormulaireFormation = lazy(() => import('../Formations/Formations').then((m) => ({ default: m.FormulaireFormation })));
const aujourdhui = () => new Date().toISOString().slice(0, 10);

// Étape « Formation » : formation des utilisateurs gérée dans le module Formations (participants, statut, résultats).
// formationId : formation liée ; onLier(id | null) enregistre le lien dans l'étape.
export default function BlocFormation({ dossier, nomEquipement, formationId, modifiable, onLier }) {
  const navigate = useNavigate();
  const [formations, setFormations] = useState(null);
  const [fenetre, setFenetre] = useState(null); // { objet } ; objet null = création
  const [choix, setChoix] = useState('');

  useEffect(() => {
    let annule = false;
    formationService.getAll().then((l) => { if (!annule) setFormations(l || []); }).catch(() => { if (!annule) setFormations([]); });
    return () => { annule = true; };
  }, []);

  const liee = formationId != null ? (formations || []).find((f) => String(f.id) === String(formationId)) : null;
  const eqId = dossier.lotArticleImmobilistationId;
  const vise = (f) => (eqId != null && (f.equipements || []).some((c) => c.id === eqId))
    || (dossier.familleId != null && (f.familles || []).some((c) => c.id === dossier.familleId));
  const disponibles = (formations || []).filter((f) => f.statut !== 'ANNULEE');
  const suggerees = disponibles.filter(vise);
  const autres = disponibles.filter((f) => !vise(f));

  const initiales = {
    intitule: t('Formation à l’utilisation — {e}', { e: nomEquipement || dossier.designation || '' }),
    type: 'INTERNE',
    statut: 'PLANIFIEE',
    dateDebut: aujourdhui(),
    equipements: eqId != null ? [{ id: eqId, nom: nomEquipement || dossier.designation || null }] : [],
    familles: eqId == null && dossier.familleId != null ? [{ id: dossier.familleId, nom: dossier.familleNom || null }] : [],
  };

  const apresEnregistrement = (f) => {
    setFenetre(null);
    if (!f?.id) return;
    setFormations((l) => (l?.some((x) => x.id === f.id) ? l.map((x) => (x.id === f.id ? f : x)) : [f, ...(l || [])]));
    if (String(f.id) !== String(formationId)) onLier(f.id);
  };

  return (
    <div className="ins-formation" role="group" aria-label={t('Formation des utilisateurs')}>
      <span className="cf-label">{t('Formation des utilisateurs')}</span>
      {formations === null ? (
        <p className="ins-aucun-point"><Loader2 size={14} className="cf-tourne" /> {t('Chargement…')}</p>
      ) : liee ? (
        <div className="ins-formation__carte">
          <span className="ins-formation__icone"><GraduationCap size={18} aria-hidden="true" /></span>
          <div className="ins-formation__texte">
            <strong>{liee.intitule}</strong>
            <span>
              {STATUTS_FORMATION[liee.statut] && <Badge ton={STATUTS_FORMATION[liee.statut].ton}>{t(STATUTS_FORMATION[liee.statut].label)}</Badge>}
              {periodeFormation(liee) && <small>{periodeFormation(liee)}</small>}
              {liee.organisme && <small>{liee.organisme}</small>}
              {liee.formateur && <small>{t('Formateur : {nom}', { nom: liee.formateur })}</small>}
            </span>
            {(liee.participants || []).length > 0 ? (
              <ul className="ins-formation__participants">
                {liee.participants.map((p) => (
                  <li key={p.id ?? p.personnelId}>
                    {p.personnelNom || `#${p.personnelId}`}
                    {RESULTATS_FORMATION[p.resultat] && <Badge ton={RESULTATS_FORMATION[p.resultat].ton}>{t(RESULTATS_FORMATION[p.resultat].label)}</Badge>}
                  </li>
                ))}
              </ul>
            ) : <small className="ins-formation__vide">{t('Aucun participant inscrit.')}</small>}
            {liee.statut !== 'REALISEE' && modifiable && (
              <small className="ins-formation__aide">{t('Passez la formation à « Réalisée » (bouton Modifier) pour pouvoir valider l’étape.')}</small>
            )}
          </div>
          <div className="ins-formation__actions">
            {modifiable && (
              <button type="button" className="cm-btn" onClick={() => setFenetre({ objet: liee })}><Pencil size={14} /> {t('Modifier')}</button>
            )}
            <button type="button" className="cm-btn" onClick={() => navigate('/formations')}><ExternalLink size={14} /> {t('Module Formations')}</button>
            {modifiable && (
              <button type="button" className="cm-btn" onClick={() => onLier(null)}><Unlink size={14} /> {t('Délier')}</button>
            )}
          </div>
        </div>
      ) : (
        <div className="ins-formation__vide-bloc">
          <p>{formationId != null ? t('La formation liée n’existe plus : liez-en une autre.') : t('Aucune formation liée. Créez la formation des utilisateurs ou liez une formation existante du module Formations.')}</p>
          {modifiable && (
            <div className="ins-formation__lier">
              <button type="button" className="cm-btn cm-btn--principal" onClick={() => setFenetre({ objet: null })}>
                <Plus size={15} /> {t('Créer la formation')}
              </button>
              {disponibles.length > 0 && (
                <>
                  <select value={choix} onChange={(e) => setChoix(e.target.value)} aria-label={t('Lier une formation existante')}>
                    <option value="">{t('— Lier une formation existante —')}</option>
                    {suggerees.length > 0 && (
                      <optgroup label={t('Pour cet équipement')}>
                        {suggerees.map((f) => <option key={f.id} value={f.id}>{[f.intitule, periodeFormation(f)].filter(Boolean).join(' · ')}</option>)}
                      </optgroup>
                    )}
                    {autres.length > 0 && (
                      <optgroup label={t('Autres formations')}>
                        {autres.map((f) => <option key={f.id} value={f.id}>{[f.intitule, periodeFormation(f)].filter(Boolean).join(' · ')}</option>)}
                      </optgroup>
                    )}
                  </select>
                  <button type="button" className="cm-btn" disabled={!choix} onClick={() => { onLier(Number(choix)); setChoix(''); }}>
                    <Link2 size={15} /> {t('Lier')}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
      <small className="ins-formation__aide">{t('Pour valider l’étape, la formation liée doit être « Réalisée ».')}</small>
      {fenetre && (
        <Suspense fallback={null}>
          <FormulaireFormation objet={fenetre.objet} initiales={fenetre.objet ? undefined : initiales}
            onFermer={() => setFenetre(null)} onEnregistre={apresEnregistrement} />
        </Suspense>
      )}
    </div>
  );
}
