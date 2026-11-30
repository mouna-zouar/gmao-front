import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Car, Check, ClipboardCheck, Fuel, Gauge, Loader2, Plus, ShieldAlert, Trash2, Wrench,
} from 'lucide-react';
import Modale from '../../../commun/Modale';
import { Badge } from '../../../commun/TableauBord';
import vehiculeControleService from '../../../../services/vehiculeControleService';
import {
  CHECKLIST, RESULTATS, TYPE_DEPART, TYPE_QUOTIDIEN, TYPE_RETOUR, ZONES_DOMMAGE,
  auteurControle, evaluer, libelleCarburant, libelleType, lireJson, pointsInitiaux,
} from './checklist';
import { t, locale } from '../../../../i18n';
import './Controles.css';

const ETAPES = ['checklist', 'releves', 'dommages', 'verification'];
const nombre = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString(locale(), { maximumFractionDigits: 0 }));
const ETAT_VENDU = 6;

export default function ControleVehiculeModal({
  type = TYPE_QUOTIDIEN, vehicule: vehiculeFixe = null, vehicules = {}, mission = null, onFermer, onTermine,
}) {
  const [vehiculeId, setVehiculeId] = useState(vehiculeFixe?.id ?? mission?.vehiculeId ?? '');
  const vehicule = vehiculeFixe || vehicules[vehiculeId] || null;
  const [etape, setEtape] = useState('checklist');
  const [points, setPoints] = useState(pointsInitiaux);
  const [kilometrage, setKilometrage] = useState(vehicule?.kilometrage != null ? String(vehicule.kilometrage) : '');
  const [carburant, setCarburant] = useState(null);
  const [motifExecution, setMotifExecution] = useState('');
  const [observations, setObservations] = useState('');
  const [existants, setExistants] = useState([]);
  const [nouveaux, setNouveaux] = useState([]);
  const [zone, setZone] = useState(ZONES_DOMMAGE[0]);
  const [descDommage, setDescDommage] = useState('');
  const [duJour, setDuJour] = useState(undefined);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [resultat, setResultat] = useState(null);

  useEffect(() => {
    if (!vehiculeId) return undefined;
    let annule = false;
    Promise.all([
      vehiculeControleService.getAll(vehiculeId).catch(() => []),
      type === TYPE_QUOTIDIEN ? Promise.resolve(null) : vehiculeControleService.controleDuJour(vehiculeId).catch(() => null),
    ]).then(([liste, jour]) => {
      if (annule) return;
      const dernier = (liste || [])[0];
      setExistants(dernier ? lireJson(dernier.dommages).map((d) => ({ zone: d.zone, description: d.description, nouveau: false })) : []);
      setDuJour(jour);
    });
    return () => { annule = true; };
  }, [vehiculeId, type]);

  const choisirVehicule = (id) => {
    setVehiculeId(id);
    const v = vehicules[id];
    setKilometrage(v?.kilometrage != null ? String(v.kilometrage) : '');
  };

  const dommages = useMemo(() => [...existants, ...nouveaux], [existants, nouveaux]);
  const niveau = evaluer(points, nouveaux);
  const defauts = points.filter((p) => p.statut === 'DEFAUT');
  const kmMin = Number(vehicule?.kilometrage ?? 0);
  const kmValide = kilometrage !== '' && Number(kilometrage) >= kmMin;
  const relevesValides = Boolean(vehiculeId) && kmValide && carburant != null;
  const index = ETAPES.indexOf(etape);

  const changerPoint = (cle, modif) => setPoints((liste) => liste.map((p) => (p.cle === cle ? { ...p, ...modif } : p)));
  const toutOk = (groupe) => setPoints((liste) => liste.map((p) => (p.groupe === groupe ? { ...p, statut: 'OK', commentaire: '' } : p)));
  const ajouterDommage = () => {
    if (!descDommage.trim()) return;
    setNouveaux((l) => [...l, { zone, description: descDommage.trim(), nouveau: true }]);
    setDescDommage('');
  };

  const accessible = (cle) => {
    const i = ETAPES.indexOf(cle);
    if (i <= 1) return Boolean(vehiculeId);
    return relevesValides;
  };
  const sections = [
    { cle: 'checklist', label: t('Check-list'), icone: ClipboardCheck },
    { cle: 'releves', label: t('Kilométrage et carburant'), icone: Gauge },
    { cle: 'dommages', label: t('Dommages'), icone: Car },
    { cle: 'verification', label: t('Vérification'), icone: Check },
  ].map((s) => ({ ...s, accessible: accessible(s.cle), fait: ETAPES.indexOf(s.cle) < index }));

  const valider = async () => {
    setEnvoi(true);
    setErreur('');
    try {
      const r = await vehiculeControleService.create({
        vehiculeId: Number(vehiculeId),
        type,
        missionId: mission?.id ?? null,
        conducteurId: mission?.conducteurId ?? null,
        kilometrage: Number(kilometrage),
        niveauCarburant: carburant,
        points: JSON.stringify(points.map(({ cle, groupe, libelle, critique, statut, commentaire }) => ({
          cle, groupe, libelle, critique, statut, commentaire: commentaire?.trim() || undefined,
        }))),
        dommages: JSON.stringify(dommages),
        observations: observations.trim() || null,
        motifExecution: type === TYPE_RETOUR ? (motifExecution.trim() || null) : null,
        ...auteurControle(),
      });
      setResultat(r);
    } catch (err) {
      setErreur(err?.response?.data?.message || t('Le contrôle n’a pas pu être enregistré.'));
    } finally {
      setEnvoi(false);
    }
  };

  const fermer = () => { if (resultat) onTermine?.(resultat); else onFermer?.(); };
  const titre = libelleType(type);
  const sousTitre = [vehicule?.matricule, mission?.num].filter(Boolean).join(' · ');

  if (resultat) {
    const meta = RESULTATS[resultat.resultat] || RESULTATS[0];
    return (
      <Modale ouvert onFermer={fermer} icone={ClipboardCheck} taille="md" titre={titre} sousTitre={sousTitre}
        pied={<div className="vct-pied"><span className="vct-pied-espace" /><button type="button" className="vct-btn vct-btn--principal" onClick={fermer} data-autofocus>{t('Fermer')}</button></div>}>
        <div className={`vct-fin vct-fin--${meta.ton}`} role="status">
          <span className="vct-fin-icone">{resultat.resultat === 2 ? <ShieldAlert size={26} /> : <Check size={26} />}</span>
          <div>
            <strong>{t('Contrôle enregistré')} · <Badge ton={meta.ton}>{t(meta.label)}</Badge></strong>
            {type === TYPE_DEPART && mission && (
              <p>{resultat.resultat === 2 ? t('La mission n’a pas démarré à cause du défaut bloquant.') : t('La mission {num} a démarré.', { num: mission.num || `#${mission.id}` })}</p>
            )}
            {type === TYPE_RETOUR && mission && <p>{t('La mission {num} est terminée.', { num: mission.num || `#${mission.id}` })}</p>}
            {resultat.bonMaintenanceNum && (
              <p><Wrench size={14} /> {t('Bon de maintenance {num} créé.', { num: resultat.bonMaintenanceNum })}</p>
            )}
            {resultat.immobilise && <p><ShieldAlert size={14} /> {t('Le véhicule est immobilisé.')}</p>}
          </div>
        </div>
      </Modale>
    );
  }

  const pied = (
    <div className="vct-pied">
      {erreur && <span className="vct-erreur" role="alert">{erreur}</span>}
      <span className="vct-pied-espace" />
      {index > 0 && <button type="button" className="vct-btn" onClick={() => setEtape(ETAPES[index - 1])} disabled={envoi}>{t('Précédent')}</button>}
      {index < ETAPES.length - 1 ? (
        <button type="button" className="vct-btn vct-btn--principal" disabled={!accessible(ETAPES[index + 1])} onClick={() => setEtape(ETAPES[index + 1])}>
          {t('Suivant')}
        </button>
      ) : (
        <button type="button" className={`vct-btn ${niveau === 2 ? 'vct-btn--danger' : 'vct-btn--principal'}`} disabled={envoi || !relevesValides} onClick={valider}>
          {envoi ? <Loader2 size={15} className="vct-tourne" /> : <Check size={15} />}
          {type === TYPE_DEPART && mission ? t('Valider et démarrer') : type === TYPE_RETOUR && mission ? t('Valider et terminer') : t('Valider le contrôle')}
        </button>
      )}
    </div>
  );

  return (
    <Modale ouvert onFermer={onFermer} icone={ClipboardCheck} taille="lg" titre={titre} sousTitre={sousTitre}
      sections={sections} sectionActive={etape} onSection={setEtape} etapes pied={pied}>
      {type === TYPE_DEPART && duJour !== undefined && (!duJour || duJour.resultat === 2) && (
        <p className="vct-alerte" role="status">
          <AlertTriangle size={16} />
          {!duJour ? t('Aucun contrôle quotidien aujourd’hui pour ce véhicule.') : t('Le contrôle quotidien du jour signale un défaut bloquant.')}
        </p>
      )}

      {etape === 'checklist' && (
        <div className="vct-checklist">
          {!vehiculeFixe && !mission && (
            <label className="vct-champ">
              {t('Véhicule')}
              <select value={vehiculeId} onChange={(e) => choisirVehicule(e.target.value)} data-autofocus>
                <option value="">{t('— Choisir —')}</option>
                {Object.values(vehicules).filter((v) => v.etat !== ETAT_VENDU)
                  .sort((a, b) => String(a.matricule || '').localeCompare(String(b.matricule || '')))
                  .map((v) => <option key={v.id} value={v.id}>{[v.matricule, v.marque].filter(Boolean).join(' · ')}</option>)}
              </select>
            </label>
          )}
          {CHECKLIST.map((g) => (
            <fieldset key={g.groupe} className="vct-groupe">
              <legend>
                {t(g.groupe)}
                <button type="button" className="vct-lien" onClick={() => toutOk(g.groupe)}>{t('Tout conforme')}</button>
              </legend>
              {points.filter((p) => p.groupe === g.groupe).map((p) => (
                <div key={p.cle} className={`vct-point ${p.statut === 'DEFAUT' ? 'est-defaut' : ''}`}>
                  <span className="vct-point-libelle">
                    {t(p.libelle)}
                    {p.critique && <span className="vct-critique" title={t('Un défaut sur ce point bloque le véhicule')}>{t('Bloquant')}</span>}
                  </span>
                  <div className="vct-choix" role="radiogroup" aria-label={t(p.libelle)}>
                    {[['OK', t('OK')], ['DEFAUT', t('Défaut')], ['NA', t('N/A')]].map(([v, l]) => (
                      <button key={v} type="button" role="radio" aria-checked={p.statut === v}
                        className={`vct-choix-btn vct-choix-btn--${v.toLowerCase()} ${p.statut === v ? 'est-actif' : ''}`}
                        onClick={() => changerPoint(p.cle, { statut: v })}>{l}</button>
                    ))}
                  </div>
                  {p.statut === 'DEFAUT' && (
                    <input className="vct-point-comment" value={p.commentaire} placeholder={t('Précision')}
                      onChange={(e) => changerPoint(p.cle, { commentaire: e.target.value })} aria-label={t('Précision sur {point}', { point: t(p.libelle) })} />
                  )}
                </div>
              ))}
            </fieldset>
          ))}
        </div>
      )}

      {etape === 'releves' && (
        <div className="vct-releves">
          <label className="vct-champ">
            {t('Kilométrage')} *
            <input type="number" min={kmMin} step="1" value={kilometrage} onChange={(e) => setKilometrage(e.target.value)} data-autofocus />
            {kilometrage !== '' && !kmValide && <span className="vct-champ-erreur">{t('Minimum {km} km (dernier relevé).', { km: nombre(kmMin) })}</span>}
          </label>
          <div className="vct-champ">
            <span><Fuel size={14} /> {t('Niveau de carburant')} *</span>
            <div className="vct-jauge" role="radiogroup" aria-label={t('Niveau de carburant')}>
              {Array.from({ length: 9 }, (_, n) => (
                <button key={n} type="button" role="radio" aria-checked={carburant === n}
                  className={`vct-jauge-btn ${carburant != null && n <= carburant ? 'est-rempli' : ''} ${carburant === n ? 'est-actif' : ''}`}
                  onClick={() => setCarburant(n)} title={libelleCarburant(n)}>
                  {n === 0 ? 'V' : n === 8 ? 'P' : n}
                </button>
              ))}
            </div>
            <span className="vct-aide">{carburant == null ? t('V = vide, P = plein') : libelleCarburant(carburant)}</span>
          </div>
          {type === TYPE_RETOUR && mission && (
            <label className="vct-champ vct-champ--large">
              {t('Motif d’exécution')}
              <textarea rows={2} value={motifExecution} onChange={(e) => setMotifExecution(e.target.value)} />
            </label>
          )}
          <label className="vct-champ vct-champ--large">
            {t('Observations')}
            <textarea rows={2} value={observations} onChange={(e) => setObservations(e.target.value)} />
          </label>
        </div>
      )}

      {etape === 'dommages' && (
        <div className="vct-dommages">
          {existants.length > 0 && (
            <>
              <h3 className="vct-sous-titre">{t('Dommages déjà connus')}</h3>
              <ul className="vct-liste-dommages">
                {existants.map((d, i) => (
                  <li key={`e${i}`} className="est-existant"><strong>{t(d.zone)}</strong> {d.description}</li>
                ))}
              </ul>
            </>
          )}
          <h3 className="vct-sous-titre">{t('Nouveaux dommages')}</h3>
          <div className="vct-ajout-dommage">
            <select value={zone} onChange={(e) => setZone(e.target.value)} aria-label={t('Zone')}>
              {ZONES_DOMMAGE.map((z) => <option key={z} value={z}>{t(z)}</option>)}
            </select>
            <input value={descDommage} onChange={(e) => setDescDommage(e.target.value)} placeholder={t('Description')}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ajouterDommage(); } }} aria-label={t('Description du dommage')} />
            <button type="button" className="vct-btn" onClick={ajouterDommage} disabled={!descDommage.trim()}><Plus size={15} /> {t('Ajouter')}</button>
          </div>
          {nouveaux.length === 0 ? <p className="vct-vide">{t('Aucun nouveau dommage.')}</p> : (
            <ul className="vct-liste-dommages">
              {nouveaux.map((d, i) => (
                <li key={`n${i}`}>
                  <strong>{t(d.zone)}</strong> {d.description}
                  <button type="button" className="vct-ico" onClick={() => setNouveaux((l) => l.filter((_, j) => j !== i))} aria-label={t('Retirer')}><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {etape === 'verification' && (
        <div className="vct-verif">
          <div className={`vct-verdict vct-verdict--${RESULTATS[niveau].ton}`}>
            <Badge ton={RESULTATS[niveau].ton}>{t(RESULTATS[niveau].label)}</Badge>
            {niveau === 2 && <span>{t('Un bon de maintenance sera créé et le véhicule immobilisé.')}{type === TYPE_DEPART && mission ? ` ${t('La mission ne démarrera pas.')}` : ''}</span>}
          </div>
          <dl className="vct-recap">
            <div><dt>{t('Véhicule')}</dt><dd>{[vehicule?.matricule, vehicule?.marque].filter(Boolean).join(' · ') || '—'}</dd></div>
            {mission && <div><dt>{t('Mission')}</dt><dd>{mission.num || `#${mission.id}`}</dd></div>}
            <div><dt>{t('Kilométrage')}</dt><dd>{nombre(kilometrage)} km</dd></div>
            <div><dt>{t('Carburant')}</dt><dd>{libelleCarburant(carburant)}</dd></div>
            <div><dt>{t('Défauts')}</dt><dd>{defauts.length === 0 ? t('Aucun') : (
              <ul>{defauts.map((p) => <li key={p.cle}>{p.critique && <span className="vct-critique">{t('Bloquant')}</span>} {t(p.libelle)}{p.commentaire ? ` : ${p.commentaire}` : ''}</li>)}</ul>
            )}</dd></div>
            <div><dt>{t('Nouveaux dommages')}</dt><dd>{nouveaux.length === 0 ? t('Aucun') : nouveaux.map((d) => `${t(d.zone)} : ${d.description}`).join(' · ')}</dd></div>
          </dl>
        </div>
      )}
    </Modale>
  );
}
