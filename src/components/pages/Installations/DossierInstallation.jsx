import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Check, CheckCircle2, ExternalLink, Layers, Loader2, Lock, QrCode, RotateCcw, Save, SkipForward, XCircle } from 'lucide-react';
import BlocFormation from './BlocFormation';
import installationService from '../../../services/installationService';
import authService from '../../../services/Authservice';
import { ETAPES_INSTALLATION, champsDe, etapeParDefaut, pointsDe, estCoche } from './etapesInstallation';
import { t, locale } from '../../../i18n';
import './Installations.css';

const dateHeure = (iso) => (iso ? new Date(iso).toLocaleString(locale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const dateJour = (iso) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const nomUtilisateur = () => {
  const u = authService.getCurrentUser?.();
  return u?.userNom || u?.login || authService.getContexteMetier()?.user || null;
};
const messageErreur = (e) => e?.response?.data?.message || e?.response?.data?.erreur || e?.message || t('Une erreur est survenue.');

const brouillonDe = (d, cle) => {
  const e = d.etapes?.[cle] || {};
  // le fournisseur saisi à la création pré-remplit la réception
  const defauts = cle === 'reception' && d.fournisseur ? { fournisseur: d.fournisseur } : {};
  return { checklist: { ...(e.checklist || {}) }, champs: { ...defauts, ...(e.champs || {}) }, resultat: e.resultat || '', commentaire: e.commentaire || '', formationId: e.formationId ?? null };
};
// Dossier d'installation d'un nouvel équipement : 5 étapes validées dans l'ordre.
// installation : l'objet renvoyé par l'API ; onChange(installation) après chaque enregistrement.
// integre : affiché dans la page détail (en-tête et onglets des étapes fournis par la page) ; cle / onCle : étape ouverte.
export default function DossierInstallation({ installation: dossier, onChange, lectureSeule = false, integre = false, cle: cleImposee, onCle, nomEquipement }) {
  const navigate = useNavigate();
  const [cleInterne, setCleInterne] = useState(() => cleImposee || etapeParDefaut(dossier));
  const cleOuverte = cleImposee || cleInterne;
  const setCleOuverte = (c) => { setCleInterne(c); onCle?.(c); };
  const [brouillon, setBrouillon] = useState(() => brouillonDe(dossier, etapeParDefaut(dossier)));
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const [info, setInfo] = useState('');
  const lotArticleImmobilistationId = dossier.lotArticleImmobilistationId;
  const id = dossier.id;
  const [cleBrouillon, setCleBrouillon] = useState(cleOuverte);
  if (cleBrouillon !== cleOuverte) {
    // étape changée depuis l'en-tête de la page : on reprend sa saisie enregistrée
    setCleBrouillon(cleOuverte);
    setBrouillon(brouillonDe(dossier, cleOuverte));
    setErreur('');
    setInfo('');
  }

  const appliquer = (d, cle) => {
    onChange?.(d);
    const ouverte = cle || etapeParDefaut(d);
    setCleOuverte(ouverte);
    setCleBrouillon(ouverte);
    setBrouillon(brouillonDe(d, ouverte));
  };

  const etapes = dossier.etapes || {};
  const etapesVisibles = ETAPES_INSTALLATION.filter((e) => dossier.obligatoires?.[e.cle] !== false);
  const valide = (cle) => etapes[cle]?.valide === true;
  // const nbValidees = ETAPES_INSTALLATION.filter((e) => valide(e.cle)).length;
  const nbValidees = etapesVisibles.filter((e) => valide(e.cle)).length;
  // const index = ETAPES_INSTALLATION.findIndex((e) => e.cle === cleOuverte);
  const index = Math.max(0, etapesVisibles.findIndex((e) => e.cle === cleOuverte));
  // const etape = ETAPES_INSTALLATION[index];
  const etape = etapesVisibles[index];
  const donnees = etapes[etape.cle] || {};
  // const accessible = ETAPES_INSTALLATION.slice(0, index).every((e) => valide(e.cle));
  const accessible = etapesVisibles.slice(0, index).every((e) => valide(e.cle));
  // const suivanteValidee = index < ETAPES_INSTALLATION.length - 1 && valide(ETAPES_INSTALLATION[index + 1].cle);
  const suivanteValidee = index < etapesVisibles.length - 1 && valide(etapesVisibles[index + 1].cle);
  const termine = valide('mise_en_service');
  const annulee = dossier.statut === 'ANNULEE';
  const modifiable = !lectureSeule && !annulee && accessible && !valide(etape.cle);

  const ouvrir = (cle) => { setErreur(''); setInfo(''); appliquer(dossier, cle); };
  const points = pointsDe(dossier, etape.cle);
  const majCase = (p) => setBrouillon((b) => ({ ...b, checklist: { ...b.checklist, [p]: !estCoche(b.checklist, p, etape.cle) } }));
  const majChamp = (n, v) => setBrouillon((b) => ({ ...b, champs: { ...b.champs, [n]: v } }));

  // b : saisie à envoyer (par défaut le brouillon ; donnée explicitement quand on lie une formation)
  const envoyer = async (valider, b = brouillon) => {
    setOccupe(true); setErreur(''); setInfo('');
    // tous les points sont envoyés, cochés ou non : le serveur vérifie qu'ils le sont tous avant de valider
    const checklist = Object.fromEntries(points.map((p) => [p, estCoche(b.checklist, p, etape.cle)]));
    const corps = { checklist, champs: b.champs, resultat: b.resultat || null, commentaire: b.commentaire, parNom: nomUtilisateur(),
      ...(etape.cle === 'formation' ? { formationId: b.formationId ?? null } : {}) };
    try {
      // on enregistre d'abord : la saisie est gardée même si la validation est refusée (point non coché, essais non conformes…)
      let d = await installationService.enregistrerEtape(id, etape.cle, { ...corps, valider: false });
      onChange?.(d);
      if (valider) d = await installationService.enregistrerEtape(id, etape.cle, { ...corps, valider: true });
      appliquer(d, valider ? null : etape.cle);
      setInfo(valider ? t('Étape « {e} » validée.', { e: t(etape.label) }) : t('Enregistré.'));
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setOccupe(false);
    }
  };

  // étape facultative (réglage des check-lists) : passée avec un motif, elle compte comme faite
  const facultative = dossier.obligatoires?.[etape.cle] === false;
  const passee = donnees.passee === true;
  const passer = async () => {
    if (!brouillon.commentaire?.trim()) { setErreur(t('Indiquez dans le commentaire pourquoi l’étape est sans objet.')); return; }
    setOccupe(true); setErreur(''); setInfo('');
    try {
      appliquer(await installationService.passerEtape(id, etape.cle, { motif: brouillon.commentaire, parNom: nomUtilisateur() }));
      setInfo(t('Étape « {e} » passée (sans objet).', { e: t(etape.label) }));
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setOccupe(false);
    }
  };
  const lierFormation = (formationId) => {
    const b = { ...brouillon, formationId };
    setBrouillon(b);
    envoyer(false, b);
  };

  const rouvrir = async () => {
    setOccupe(true); setErreur(''); setInfo('');
    try {
      appliquer(await installationService.rouvrirEtape(id, etape.cle), etape.cle);
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setOccupe(false);
    }
  };

  const nonConforme = (cle) => etapes[cle]?.resultat === 'NON_CONFORME' && !valide(cle);
  const Icone = etape.icone;

  return (
    <div className={`ins-dossier ${integre ? 'ins-dossier--integre' : ''}`}>
      {!integre && (<>
      <div className="ins-tete">
        <div className="ins-progres">
          <strong>{t('{n} / {total} étapes validées', { n: nbValidees, total: etapesVisibles.length })}</strong>
          <span className="ins-progres__piste"><span style={{ width: `${(nbValidees / etapesVisibles.length) * 100}%` }} /></span>
        </div>
        {dossier.datePrevue && (
          <span className="ins-date-prevue">{t('Mise en service prévue le {d}', { d: dateJour(dossier.datePrevue) })}</span>
        )}
      </div>

      <ol className="ins-etapes" aria-label={t('Étapes de l’installation')}>
        {etapesVisibles.map((e, i) => {
          const IconeEtape = e.icone;
          const etat = valide(e.cle) ? 'fait' : nonConforme(e.cle) ? 'ko' : e.cle === dossier.etapeCourante ? 'courant' : 'avenir';
          return (
            <li key={e.cle} className={`ins-etape is-${etat} ${e.cle === cleOuverte ? 'is-ouverte' : ''}`}>
              <button type="button" onClick={() => ouvrir(e.cle)} aria-current={e.cle === cleOuverte ? 'step' : undefined}>
                <span className="ins-etape__rond">
                  {etat === 'fait' ? <Check size={15} /> : etat === 'ko' ? <XCircle size={15} /> : <IconeEtape size={15} />}
                </span>
                <span className="ins-etape__texte">
                  <small>{t('Étape {n}', { n: i + 1 })}</small>
                  <strong>{t(e.label)}</strong>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      </>)}

      {termine && (
        <div className="ins-termine">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div>
            <strong>{t('Équipement mis en service le {d}.', { d: dateJour(etapes.mise_en_service?.champs?.dateMiseEnService || etapes.mise_en_service?.dateValidation) })}</strong>
            <p>{lotArticleImmobilistationId
              ? t('Pensez à appliquer son modèle d’appareil : préventifs, liaisons et règles seront créés tout seuls.')
              : t('Rattachez l’équipement Cubix (bouton Modifier) dès qu’il est créé, pour accéder à sa fiche et à son étiquette QR.')}</p>
            {lotArticleImmobilistationId && (
              <div className="ins-termine__actions">
                <button type="button" className="cm-btn" onClick={() => navigate(`/equipement/${lotArticleImmobilistationId}`)}>
                  <ExternalLink size={15} /> {t('Fiche équipement')}
                </button>
                <button type="button" className="cm-btn" onClick={() => navigate(`/equipement/${lotArticleImmobilistationId}`)}>
                  <QrCode size={15} /> {t('Étiquette QR')}
                </button>
                <button type="button" className="cm-btn" onClick={() => navigate(`/equipement/${lotArticleImmobilistationId}?onglet=supervision`)}>
                  <Layers size={15} /> {t('Appliquer un modèle d’appareil')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <section className="ins-panneau">
        {!integre && (
        <header className="ins-panneau__tete">
          <span className="ins-panneau__icone"><Icone size={18} aria-hidden="true" /></span>
          <div>
            <h3>{t('Étape {n} — {e}', { n: index + 1, e: t(etape.label) })}</h3>
            <p>{t(etape.description)}</p>
          </div>
          {valide(etape.cle) && <span className="ins-badge ins-badge--ok"><Check size={13} /> {t('Validée')}</span>}
        </header>
        )}
        {/* integre && (
          <p className="ins-etape-aide">
            <Icone size={16} aria-hidden="true" /> {t(etape.description)}
            {valide(etape.cle) && (passee
              ? <span className="ins-badge ins-badge--passee"><SkipForward size={13} /> {t('Sans objet')}</span>
              : <span className="ins-badge ins-badge--ok"><Check size={13} /> {t('Validée')}</span>)}
          </p>
        ) */}

        {erreur && <p className="cm-alerte" role="alert"><AlertCircle size={16} /> {erreur}</p>}
        {info && <p className="ins-info" role="status"><Check size={15} /> {info}</p>}

        {passee && (
          <p className="ins-passee"><SkipForward size={15} /> {t('Étape passée (sans objet) : {m}', { m: donnees.commentaire || '—' })}</p>
        )}
        {facultative && !valide(etape.cle) && modifiable && (
          <p className="ins-facultative">{t('Étape facultative : si elle ne s’applique pas, écrivez la raison dans le commentaire puis « Passer l’étape ».')}</p>
        )}

        {!accessible && !valide(etape.cle) && (
          <p className="ins-verrou"><Lock size={15} /> {t('Validez d’abord l’étape « {e} ».', { e: t(etapesVisibles[etapesVisibles.findIndex((e) => !valide(e.cle))]?.label || '') })}</p>
        )}

        <fieldset className="ins-champs" disabled={!modifiable || occupe}>
          {!passee && (
          <div className="ins-checklist" role="group" aria-label={t('Points de contrôle')}>
            <span className="cf-label">
              {t('Points de contrôle')}
              {points.length > 0 && <small className="ins-compte">{t('{n} / {total} cochés', { n: points.filter((p) => estCoche(valide(etape.cle) ? donnees.checklist : brouillon.checklist, p, etape.cle)).length, total: points.length })}</small>}
            </span>
            {points.length === 0 && <p className="ins-aucun-point">{t('Aucun point de contrôle pour cette étape.')}</p>}
            {points.map((p) => {
              const coche = estCoche(valide(etape.cle) ? donnees.checklist : brouillon.checklist, p, etape.cle);
              return (
                <label key={p} className={`ins-case ${coche ? 'is-coche' : ''}`}>
                  <input type="checkbox" checked={coche} onChange={() => majCase(p)} />
                  <span>{t(p)}</span>
                </label>
              );
            })}
          </div>
          )}

          {etape.cle === 'formation' && !passee && (
            <BlocFormation dossier={dossier} nomEquipement={nomEquipement}
              formationId={valide(etape.cle) ? donnees.formationId ?? null : brouillon.formationId}
              modifiable={modifiable && !occupe} onLier={lierFormation} />
          )}

          <div className="cf-grille">
            {champsDe(dossier, etape.cle).map((ch) => {
              const valeur = (valide(etape.cle) ? donnees.champs?.[ch.nom] : brouillon.champs[ch.nom]) ?? '';
              return (
                <div key={ch.nom} className={`cf-champ ${ch.type === 'zone' ? 'cf-champ--pleine' : ''}`}>
                  <label htmlFor={`ins-${ch.nom}`} className="cf-label">{t(ch.label)}</label>
                  {ch.type === 'zone'
                    ? <textarea id={`ins-${ch.nom}`} rows={3} value={valeur} onChange={(e) => majChamp(ch.nom, e.target.value)} />
                    : <input id={`ins-${ch.nom}`} type={ch.type === 'date' ? 'date' : ch.type === 'nombre' ? 'number' : 'text'} value={valeur} onChange={(e) => majChamp(ch.nom, e.target.value)} />}
                </div>
              );
            })}
          </div>

          {etape.resultat && (
            <div className="ins-resultat" role="radiogroup" aria-label={t('Résultat')}>
              <span className="cf-label">{t('Résultat')}<span className="cf-requis" aria-hidden="true">*</span></span>
              {[['CONFORME', 'Conforme', CheckCircle2], ['NON_CONFORME', 'Non conforme', XCircle]].map(([v, l, Ic]) => {
                const actuel = valide(etape.cle) ? donnees.resultat : brouillon.resultat;
                return (
                  <label key={v} className={`ins-choix ins-choix--${v === 'CONFORME' ? 'ok' : 'ko'} ${actuel === v ? 'is-actif' : ''}`}>
                    <input type="radio" name={`ins-res-${etape.cle}`} checked={actuel === v} onChange={() => setBrouillon((b) => ({ ...b, resultat: v }))} />
                    <Ic size={15} aria-hidden="true" /> {t(l)}
                  </label>
                );
              })}
            </div>
          )}

          <div className="cf-champ cf-champ--pleine">
            <label htmlFor="ins-commentaire" className="cf-label">{t('Commentaire')}</label>
            <textarea id="ins-commentaire" rows={2} value={valide(etape.cle) ? (donnees.commentaire || '') : brouillon.commentaire}
              onChange={(e) => setBrouillon((b) => ({ ...b, commentaire: e.target.value }))}
              placeholder={etape.resultat ? t('Obligatoire si non conforme : ce qui ne va pas et ce qui est prévu.') : facultative ? t('Obligatoire pour passer l’étape : pourquoi elle est sans objet.') : ''} />
          </div>
        </fieldset>

        <footer className="ins-panneau__pied">
          {valide(etape.cle) ? (
            <>
              <span className="ins-valide-par">
                {t(passee ? 'Passée par {p} le {d}' : 'Validée par {p} le {d}', { p: donnees.validePar || '—', d: dateHeure(donnees.dateValidation) })}
              </span>
              {!lectureSeule && !annulee && (
                <button type="button" className="cm-btn" onClick={rouvrir} disabled={occupe || suivanteValidee}
                  title={suivanteValidee ? t('Rouvrez d’abord l’étape suivante.') : undefined}>
                  <RotateCcw size={15} /> {t('Rouvrir l’étape')}
                </button>
              )}
            </>
          ) : modifiable && (
            <>
              {facultative && (
                <button type="button" className="cm-btn" onClick={passer} disabled={occupe} title={t('L’étape ne s’applique pas : elle compte comme faite, avec la raison donnée en commentaire.')}>
                  <SkipForward size={15} /> {t('Passer l’étape')}
                </button>
              )}
              <button type="button" className="cm-btn" onClick={() => envoyer(false)} disabled={occupe}>
                <Save size={15} /> {t('Enregistrer')}
              </button>
              <button type="button" className="cm-btn cm-btn--principal" onClick={() => envoyer(true)} disabled={occupe}>
                {occupe ? <Loader2 size={15} className="cf-tourne" /> : <Check size={15} />} {t('Valider l’étape')}
              </button>
            </>
          )}
        </footer>
      </section>
    </div>
  );
}
