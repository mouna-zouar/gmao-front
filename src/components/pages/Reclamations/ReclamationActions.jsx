import { useEffect, useState } from 'react';
import { Loader2, UserCheck, XCircle, RotateCcw, CheckCircle2, X, User, Users, Sparkles, FilePlus } from 'lucide-react';
import reclamationService from '../../../services/Reclamationservice';
import reclamationBonMaintenanceService from '../../../services/Reclamationbonmaintenanceservice';
import AlerteFormation from '../Formations/AlerteFormation';
import AssistantIntervenants from '../Formations/AssistantIntervenants';
import authService from '../../../services/Authservice';
import SearchableSelect from '../../commun/ListeRecherche';
import Modale from '../../commun/Modale';
import Onglets from '../../commun/Onglets';
import { t } from '../../../i18n';
import { DROITS_ACTIONS_RECLAMATION } from '../../../constants/privileges';
import './ReclamationActions.css';
import { commePage, obtenirPersonnelsMaintenance } from '../../../store/referentiels';
import { useExecuter } from '../../../store/hooks';
import { reclamations as moduleReclamations } from '../../../store/modules/reclamations';

export const ETAT_REC = { NOUVEAU: 0, EN_COURS: 1, CLOTUREE: 2, RESOLUE: 3, ANNULEE: 4, EN_FILE: 5 };

export const reclamationVerrouillee = (r) => [ETAT_REC.RESOLUE, ETAT_REC.CLOTUREE, ETAT_REC.ANNULEE].includes(Number(r?.etat));

export function actionsPossibles(reclamation, aDroit = () => true) {
  if (!reclamation) return {};
  const e = reclamation.etat ?? ETAT_REC.NOUVEAU;
  const active = e === ETAT_REC.NOUVEAU || e === ETAT_REC.EN_FILE || e === ETAT_REC.EN_COURS;
  const possibles = {
    // affecter: !reclamationVerrouillee(reclamation),
    affecter: false,
    prendre: e === ETAT_REC.NOUVEAU || e === ETAT_REC.EN_FILE,
    resoudre: active,
    cloturer: e === ETAT_REC.RESOLUE,
    // rouvrir: e === ETAT_REC.RESOLUE,
    rouvrir: e === ETAT_REC.RESOLUE || e === ETAT_REC.CLOTUREE,
    annuler: e === ETAT_REC.NOUVEAU || e === ETAT_REC.EN_FILE,
  };
  return Object.fromEntries(Object.entries(possibles).map(([cle, oui]) => [cle, oui && aDroit(DROITS_ACTIONS_RECLAMATION[cle])]));
}

export const membresGroupe = (r) => (Array.isArray(r?.groupePersonnels) ? r.groupePersonnels : []);

export const estAffectee = (r) => r?.groupeId != null || r?.personnelAffecteId != null || membresGroupe(r).length > 0;

export const nomTechnicien = (r) => (r?.personnelAffecte
  ? `${r.personnelAffecte.nom ?? ''} ${r.personnelAffecte.prenom ?? ''}`.trim()
  : '') || r?.personnelAffecteNom || '';

export const nomGroupe = (r) => r?.groupeNom || '';

function auteur() {
  const u = authService.getCurrentUser();
  const id = u?.personnelId ?? u?.personnel?.id ?? u?.userId ?? null;
  return {
    auteurId: id != null ? Number(id) : null,
    auteurNom: u?.userNom || [u?.prenom, u?.nom].filter(Boolean).join(' ') || u?.login || null,
  };
}

const nomPersonnel = (p) => `${p.nom || ''} ${p.prenom || ''}`.trim() + (p.matricule ? ` (${p.matricule})` : '');

const nomCourt = (p) => `${p.nom || ''} ${p.prenom || ''}`.trim() || `#${p.id}`;
const cleGroupe = (membres) => membres.map((m) => String(m.id)).sort().join(',');

function FenetreAffecter({ reclamation, onClose, onValider }) {
  const [membres, setMembres] = useState(membresGroupe(reclamation));
  const [ajout, setAjout] = useState('');
  const [technicienId, setTechnicienId] = useState(reclamation.personnelAffecteId != null ? String(reclamation.personnelAffecteId) : '');
  const [mode, setMode] = useState(membresGroupe(reclamation).length > 0 && reclamation.personnelAffecteId == null ? 'GROUPE' : 'TECHNICIEN');
  const [commentaire, setCommentaire] = useState('');
  const [techniciens, setTechniciens] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);
  const reaffecter = estAffectee(reclamation);
  // affectation automatique « Proposée » ou « Automatique » : technicien conseillé pré-sélectionné
  const [conseil, setConseil] = useState(null);
  useEffect(() => {
    if (reaffecter || !reclamation.id) return undefined;
    let annule = false;
    reclamationService.technicienConseille(reclamation.id)
      .then((d) => {
        if (annule || !d || d.mode === 'DESACTIVE' || !d.choix) return;
        setConseil(d.choix);
        if (d.choix.personnelId != null) setTechnicienId((v) => v || String(d.choix.personnelId));
      })
      .catch(() => {});
    return () => { annule = true; };
  }, [reclamation.id, reaffecter]);

  useEffect(() => {
    let annule = false;
    obtenirPersonnelsMaintenance().then(commePage)
      .then((p) => { if (!annule) setTechniciens(p?.content ?? []); })
      .catch(() => { if (!annule) setTechniciens([]); })
      .finally(() => { if (!annule) setChargement(false); });
    return () => { annule = true; };
  }, []);

  const groupeChoisi = mode === 'GROUPE' ? membres : [];
  const technicienChoisi = mode === 'TECHNICIEN' ? technicienId : '';
  const inchange = cleGroupe(groupeChoisi) === cleGroupe(membresGroupe(reclamation))
    && String(reclamation.personnelAffecteId ?? '') === technicienChoisi
    && (groupeChoisi.length > 0 || reclamation.groupeId == null);
  const vide = mode === 'GROUPE' ? membres.length === 0 : !technicienId;
  const ajouterMembre = (id) => {
    const p = techniciens.find((x) => String(x.id) === String(id));
    if (p && !membres.some((m) => String(m.id) === String(p.id))) setMembres((l) => [...l, { id: Number(p.id), nom: nomCourt(p) }]);
    setAjout('');
  };

  const valider = async () => {
    if (vide || inchange || envoi) return;
    setEnvoi(true);
    setErreur(null);
    const technicien = techniciens.find((p) => String(p.id) === technicienChoisi);
    try {
      await onValider({
        groupeId: null,
        groupeNom: null,
        groupePersonnels: groupeChoisi,
        personnelAffecteId: technicienChoisi ? Number(technicienChoisi) : null,
        personnelAffecteNom: technicien ? `${technicien.nom || ''} ${technicien.prenom || ''}`.trim() : (technicienChoisi ? reclamation.personnelAffecteNom : null),
        motif: commentaire.trim() || null,
      });
    } catch (err) {
      setErreur(err.response?.data?.message || t('L’affectation n’a pas pu être enregistrée.'));
      setEnvoi(false);
    }
  };

  return (
    <Modale
      ouvert
      onFermer={onClose}
      icone={UserCheck}
      surtitre={reclamation.num || t('Réclamation')}
      titre={reaffecter ? t('Réaffecter la réclamation') : t('Affecter la réclamation')}
      taille="md"
      className="rec-affecter-modale"
      infoPied={erreur ? <span className="rec-affecter-erreur" role="alert">{erreur}</span> : null}
      pied={(
        <>
          <button type="button" className="cm-btn" onClick={onClose}>{t('Annuler')}</button>
          <button type="button" className="cm-btn cm-btn--principal" onClick={valider} disabled={vide || inchange || envoi}>
            {envoi ? <Loader2 size={16} className="cf-tourne" /> : <UserCheck size={16} />}
            {reaffecter ? t('Réaffecter') : t('Affecter')}
          </button>
        </>
      )}
    >
      <div className="cf-grille">
        <div className="cf-champ cf-champ--pleine">
          <Onglets actif={mode} onChanger={setMode} ariaLabel={t('Affecter à')} className="rec-affecter-mode"
            onglets={[
              { cle: 'TECHNICIEN', label: t('Technicien'), icone: User },
              { cle: 'GROUPE', label: t('Groupe'), icone: Users },
            ]} />
        </div>
        {mode === 'GROUPE' && (
          <div className="cf-champ cf-champ--pleine">
            <label htmlFor="rec-groupe" className="cf-label">{t('Groupe')}</label>
            <SearchableSelect
              id="rec-groupe"
              name="groupePersonnels"
              value={ajout}
              onChange={(e) => ajouterMembre(e.target.value)}
              options={techniciens.filter((p) => !membres.some((m) => String(m.id) === String(p.id)))}
              loading={chargement}
              placeholder={t('Ajouter un personnel de maintenance...')}
              emptyMessage={t('Aucun personnel ne correspond')}
              getValue={(p) => p.id}
              getLabel={nomPersonnel}
              getOptionHint={(p) => (p.fonction || null)}
            />
            {membres.length > 0 && (
              <ul className="rec-groupe-membres">
                {membres.map((m) => (
                  <li key={m.id}>
                    <span>{m.nom}</span>
                    <button type="button" onClick={() => setMembres((l) => l.filter((x) => x.id !== m.id))}
                      aria-label={t('Retirer {nom}', { nom: m.nom })} title={t('Retirer {nom}', { nom: m.nom })}>
                      <X size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {mode === 'TECHNICIEN' && (
          <>
            <div className="cf-champ cf-champ--pleine">
              <label htmlFor="rec-technicien" className="cf-label">{t('Technicien')}</label>
              <SearchableSelect
                id="rec-technicien"
                name="personnelAffecteId"
                value={technicienId}
                onChange={(e) => setTechnicienId(e.target.value)}
                options={techniciens}
                loading={chargement}
                placeholder={t('Rechercher un technicien...')}
                emptyMessage={t('Aucun personnel ne correspond')}
                getValue={(p) => p.id}
                getLabel={nomPersonnel}
                getOptionHint={(p) => (p.fonction || null)}
              />
              {conseil && (conseil.personnelId != null ? (
                <p className="rec-affecter-conseil">
                  <Sparkles size={14} aria-hidden="true" />
                  <span><strong>{t('Conseillé : {nom}', { nom: conseil.nom })}</strong>{conseil.raisons?.length ? ` — ${conseil.raisons.join(', ')}` : ''}</span>
                </p>
              ) : (
                <p className="rec-affecter-conseil rec-affecter-conseil--aucun">
                  <Sparkles size={14} aria-hidden="true" />
                  <span>{t('Aucun technicien disponible')}{conseil.raisonRefus ? ` : ${conseil.raisonRefus}` : ''}</span>
                </p>
              ))}
              <AlerteFormation personnelId={technicienId} lotArticleImmobilistationId={reclamation.lotArticleImmobilistationId} />
            </div>
            <div className="cf-champ cf-champ--pleine">
              <AssistantIntervenants lotArticleImmobilistationId={reclamation.lotArticleImmobilistationId} choisi={technicienId} personnels={techniciens}
                onChoisir={(id) => setTechnicienId(String(id))} />
            </div>
          </>
        )}
        <div className="cf-champ cf-champ--pleine">
          <label htmlFor="rec-affecter-commentaire" className="cf-label">{t('Commentaire')}</label>
          <textarea
            id="rec-affecter-commentaire"
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            rows={2}
          />
        </div>
      </div>
    </Modale>
  );
}

const FENETRES_MOTIF = {
  annuler: {
    Icone: XCircle, ton: 'danger', titre: 'Annuler la réclamation', bouton: 'Annuler la réclamation',
    texte: 'Indiquez pourquoi la réclamation est annulée. Le demandeur sera prévenu.', placeholder: "Motif d'annulation...", obligatoire: true,
  },
  rouvrir: {
    Icone: RotateCcw, ton: 'warning', titre: 'Rouvrir la réclamation', bouton: 'Rouvrir',
    texte: 'Le problème n’est pas réglé : la réclamation repasse « En cours ». Indiquez pourquoi.', placeholder: 'Motif de réouverture...', obligatoire: true,
  },
  // resoudre: {
  //   Icone: CheckCircle2, ton: 'success', titre: 'Marquer la réclamation résolue', bouton: 'Marquer résolue',
  //   texte: 'Le problème est réglé. La réclamation attendra ensuite sa clôture.', placeholder: 'Ce qui a été fait (facultatif)...', obligatoire: false,
  // },
  resoudre: {
    Icone: CheckCircle2, ton: 'success', titre: 'Clôturer la réclamation', bouton: 'Clôturer',
    texte: 'Le problème est réglé : la réclamation est clôturée.', placeholder: 'Ce qui a été fait (facultatif)...', obligatoire: false,
  },
};

const BON_ANNULE = 10;
const BON_EFFECTUE = 4;

function FenetreRouvrir({ reclamation, onClose, onValider }) {
  const [bon, setBon] = useState(undefined);
  const [suite, setSuite] = useState(null);
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    let actif = true;
    reclamationBonMaintenanceService.getBonMaintenancesByReclamation(reclamation.id)
      .then((liste) => {
        if (!actif) return;
        const dernier = (Array.isArray(liste) ? liste : []).reduce((a, b) => (!a || (b?.id ?? 0) > a.id ? b : a), null);
        setBon(dernier);
        setSuite(dernier && Number(dernier.etat) !== BON_ANNULE ? 'BON' : 'NOUVEAU_BON');
      })
      .catch(() => {
        if (!actif) return;
        setBon(null);
        setSuite('NOUVEAU_BON');
      });
    return () => { actif = false; };
  }, [reclamation.id]);

  const bonRouvrable = !!bon && Number(bon.etat) !== BON_ANNULE;
  const numBon = bon ? (bon.num || `#${bon.id}`) : '';
  const bloque = !motif.trim() || !suite || envoi;

  const valider = async () => {
    if (bloque) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await onValider({ motif: motif.trim(), suite });
    } catch (err) {
      setErreur(err.response?.data?.message || t('L’action n’a pas pu être enregistrée.'));
      setEnvoi(false);
    }
  };

  let aideBon = t('Aucun bon de maintenance n’est lié à cette réclamation.');
  if (bon && !bonRouvrable) aideBon = t('Le bon {num} est annulé : il ne peut pas être rouvert.', { num: numBon });
  else if (bon && Number(bon.etat) === BON_EFFECTUE) aideBon = t('Le bon repasse « En cours » et l’équipe reprend la même intervention.');
  else if (bon) aideBon = t('Le bon est encore ouvert : la réclamation y reste rattachée.');

  const choix = [
    { cle: 'BON', titre: bon ? t('Rouvrir le bon {num}', { num: numBon }) : t('Rouvrir le bon lié'), aide: aideBon, Icone: RotateCcw, actif: bonRouvrable },
    { cle: 'NOUVEAU_BON', titre: t('Créer un nouveau bon de maintenance'), aide: t('Un nouveau bon est créé pour cette réclamation et s’ouvre aussitôt.'), Icone: FilePlus, actif: true },
  ];

  return (
    <Modale
      ouvert
      onFermer={onClose}
      icone={RotateCcw}
      surtitre={reclamation.num || t('Réclamation')}
      titre={t('Rouvrir la réclamation')}
      taille="md"
      className="rec-affecter-modale rec-rouvrir"
      infoPied={erreur ? <span className="rec-affecter-erreur" role="alert">{erreur}</span> : null}
      pied={(
        <>
          <button type="button" className="cm-btn" onClick={onClose}>{t('Annuler')}</button>
          <button type="button" className="cm-btn cm-btn--principal" onClick={valider} disabled={bloque}>
            {envoi ? <Loader2 size={16} className="cf-tourne" /> : <RotateCcw size={16} />}
            {t('Rouvrir')}
          </button>
        </>
      )}
    >
      <div className="cf-grille">
        <p className="cf-aide cf-champ--pleine">{t('Le problème n’est pas réglé : la réclamation repasse « En cours ». Choisissez la suite et indiquez pourquoi.')}</p>
        <div className="cf-champ cf-champ--pleine">
          <span className="cf-label">{t('Suite de la réouverture')} <span className="cf-requis">*</span></span>
          {bon === undefined ? (
            <p className="rec-rouvrir__charge"><Loader2 size={15} className="cf-tourne" /> {t('Chargement…')}</p>
          ) : (
            <div className="rec-rouvrir__choix" role="radiogroup" aria-label={t('Suite de la réouverture')}>
              {choix.map((c) => (
                <button
                  key={c.cle}
                  type="button"
                  role="radio"
                  aria-checked={suite === c.cle}
                  disabled={!c.actif}
                  className={`rec-rouvrir__option ${suite === c.cle ? 'is-choisi' : ''}`}
                  onClick={() => setSuite(c.cle)}
                >
                  <span className="rec-rouvrir__icone"><c.Icone size={18} aria-hidden="true" /></span>
                  <span className="rec-rouvrir__textes">
                    <strong>{c.titre}</strong>
                    <small>{c.aide}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="cf-champ cf-champ--pleine">
          <label htmlFor="rec-rouvrir-motif" className="cf-label">{t('Motif de réouverture')} <span className="cf-requis">*</span></label>
          <textarea
            id="rec-rouvrir-motif"
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            placeholder={t('Motif de réouverture...')}
            rows={3}
            aria-required
          />
        </div>
      </div>
    </Modale>
  );
}

function FenetreMotif({ type, onClose, onValider }) {
  const def = FENETRES_MOTIF[type];
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);
  const bloque = (def.obligatoire && !motif.trim()) || envoi;
  const valider = async () => {
    if (bloque) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await onValider({ motif: motif.trim() || null });
    } catch (err) {
      setErreur(err.response?.data?.message || t('L’action n’a pas pu être enregistrée.'));
      setEnvoi(false);
    }
  };
  const Icone = def.Icone;
  return (
    <div className="modal-overlay confirm-overlay" onClick={onClose}>
      <div className="confirm-modal-container rec-fenetre" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="rec-motif-titre">
        <div className="confirm-modal-content">
          <div className="confirm-modal-icon-wrapper">
            <Icone className={`modal-confirm-icon ${def.ton}`} size={44} strokeWidth={2} />
          </div>
          <div className="confirm-modal-text">
            <h3 id="rec-motif-titre">{t(def.titre)}</h3>
            <p>{t(def.texte)}</p>
            <textarea
              className="confirm-modal-input"
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              placeholder={t(def.placeholder)}
              rows={3}
              autoFocus
              aria-required={def.obligatoire}
            />
            {erreur && <p className="rec-affecter-erreur" role="alert">{erreur}</p>}
          </div>
        </div>
        <div className="confirm-modal-footer">
          <button type="button" className={`confirm-btn primary ${def.ton === 'danger' ? 'danger' : ''}`} onClick={valider} disabled={bloque}>
            {envoi && <Loader2 size={15} className="rcx-tourne" />}
            {t(def.bouton)}
          </button>
          <button type="button" className="confirm-btn secondary" onClick={onClose}>{t('Fermer')}</button>
        </div>
      </div>
    </div>
  );
}

export function useActionsReclamation(apresAction) {
  const [fenetre, setFenetre] = useState(null);
  const [enCours, setEnCours] = useState(false);

  const lancerAction = useExecuter();

  const executer = async (nom, reclamation, corps = {}) => {
    const operation = {
      affecter: 'affecter', prendre: 'prendreEnCharge', resoudre: 'resoudre',
      cloturer: 'cloturer', rouvrir: 'rouvrir', annuler: 'annuler',
    }[nom];
    const { resultat } = await lancerAction(moduleReclamations.actions[operation]({ id: reclamation.id, args: [{ ...corps, ...auteur() }] }));
    setFenetre(null);
    await apresAction?.(resultat, nom, corps);
    return resultat;
  };

  const directe = async (nom, reclamation) => {
    if (enCours) return;
    setEnCours(true);
    try {
      await executer(nom, reclamation);
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || t('L’action n’a pas pu être enregistrée.'));
    } finally {
      setEnCours(false);
    }
  };

  const lancer = (nom, reclamation) => {
    if (!reclamation) return;
    if (nom === 'prendre' || nom === 'cloturer') directe(nom, reclamation);
    else setFenetre({ type: nom, reclamation });
  };

  const fermer = () => setFenetre(null);
  let fenetres = null;
  if (fenetre?.type === 'affecter') {
    fenetres = <FenetreAffecter reclamation={fenetre.reclamation} onClose={fermer} onValider={(c) => executer('affecter', fenetre.reclamation, c)} />;
  } else if (fenetre?.type === 'rouvrir') {
    fenetres = <FenetreRouvrir reclamation={fenetre.reclamation} onClose={fermer} onValider={(c) => executer('rouvrir', fenetre.reclamation, c)} />;
  } else if (fenetre && FENETRES_MOTIF[fenetre.type]) {
    fenetres = <FenetreMotif type={fenetre.type} onClose={fermer} onValider={(c) => executer(fenetre.type, fenetre.reclamation, c)} />;
  }

  return { lancer, fenetres, enCours };
}

export const TYPES_HISTORIQUE = {
  CREATION: 'Réclamation créée',
  AFFECTATION: 'Affectée',
  REAFFECTATION: 'Réaffectée',
  DESAFFECTATION: 'Affectation retirée',
  PRISE_EN_CHARGE: 'Prise en charge',
  RESOLUTION: 'Résolue',
  CLOTURE: 'Clôturée',
  REOUVERTURE: 'Rouverte',
  ANNULATION: 'Annulée',
  OCCURRENCE: 'Détectée à nouveau',
  LECTURE: 'Lue par le technicien',
};
