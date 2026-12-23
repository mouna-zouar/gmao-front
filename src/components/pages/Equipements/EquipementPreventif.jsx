import { useEffect, useState } from 'react';
import { CalendarClock, Link2, Loader2, Plus, Unlink } from 'lucide-react';
import equipementMaintenanceService from '../../../services/equipementMaintenanceService';
import { obtenirGammes } from '../../../store/referentiels';
import { Badge, ConfirmModal, Modale } from '../../commun';
import { dateCourte } from './equipementLibelles';
import { t } from '../../../i18n';
import './EquipementPreventif.css';
import './EquipementArticles.css';

const URGENCES = { 1: 'Faible', 2: 'Normale', 3: 'Haute', 4: 'Critique' };

const ciblesDe = (type) => {
  const ids = new Set((type?.lotArticleImmobilistationIds || []).map(Number));
  if (type?.lotArticleImmobilistationId != null) ids.add(Number(type.lotArticleImmobilistationId));
  return ids;
};

const listeGammes = (r) => (Array.isArray(r) ? r : (r?.content ?? []));

function FenetreAjout({ equipementId, types, onFermer, onFait }) {
  const existants = types.filter((ty) => ty.actif !== false && ciblesDe(ty).size > 0 && !ciblesDe(ty).has(Number(equipementId)));
  const [mode, setMode] = useState('nouveau');
  const [form, setForm] = useState({ code: '', libelle: '', intervalleJours: '', seuilAlerteJours: '', urgenceBon: '', gammeId: '' });
  const [choisi, setChoisi] = useState('');
  const [gammes, setGammes] = useState([]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    let actif = true;
    obtenirGammes().then((g) => { if (actif) setGammes(listeGammes(g).filter((x) => x.statut == null || x.statut === 'VALIDEE' || x.valide !== false)); }).catch(() => {});
    return () => { actif = false; };
  }, []);

  const maj = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const intervalle = parseInt(form.intervalleJours, 10);
  const marge = form.seuilAlerteJours === '' ? null : parseInt(form.seuilAlerteJours, 10);
  const erreurMarge = marge != null && Number.isFinite(intervalle) && marge >= intervalle
    ? t("La marge d'alerte doit être inférieure à l'intervalle ({n} j), sinon l'alerte reste allumée en permanence.", { n: intervalle })
    : null;
  const bloque = envoi || (mode === 'nouveau'
    ? (!form.code.trim() || !form.libelle.trim() || !(intervalle > 0) || !!erreurMarge)
    : !choisi);

  const valider = async () => {
    if (bloque) return;
    setEnvoi(true);
    setErreur(null);
    try {
      if (mode === 'nouveau') {
        await equipementMaintenanceService.createType({
          code: form.code.trim().toUpperCase(),
          libelle: form.libelle.trim(),
          intervalleJours: intervalle,
          seuilAlerteJours: marge,
          urgenceBon: form.urgenceBon ? Number(form.urgenceBon) : null,
          gammeId: form.gammeId ? Number(form.gammeId) : null,
          baseRecalcul: 0,
          actif: true,
          lotArticleImmobilistationIds: [Number(equipementId)],
        });
      } else {
        const type = types.find((ty) => String(ty.id) === String(choisi));
        await equipementMaintenanceService.updateType(type.id, {
          ...type,
          lotArticleImmobilistationIds: [...ciblesDe(type), Number(equipementId)],
        });
      }
      onFait();
    } catch (err) {
      setErreur(err?.response?.data?.message || t('L’enregistrement a échoué.'));
      setEnvoi(false);
    }
  };

  return (
    <Modale ouvert onFermer={onFermer} icone={CalendarClock} taille="md" titre={t('Ajouter une maintenance préventive')}
      infoPied={erreur ? <span className="eqp-erreur" role="alert">{erreur}</span> : null}
      pied={(<>
        <button type="button" className="cm-btn" onClick={onFermer}>{t('Annuler')}</button>
        <button type="button" className="cm-btn cm-btn--principal" disabled={bloque} onClick={valider}>
          {envoi ? <Loader2 size={16} className="cf-tourne" /> : (mode === 'nouveau' ? <Plus size={16} /> : <Link2 size={16} />)}
          {mode === 'nouveau' ? t('Créer le préventif') : t('Rattacher')}
        </button>
      </>)}>
      <div className="eqp-modes" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'nouveau'} className={mode === 'nouveau' ? 'is-actif' : ''} onClick={() => setMode('nouveau')}>
          <Plus size={15} /> {t('Nouveau préventif')}
        </button>
        <button type="button" role="tab" aria-selected={mode === 'existant'} className={mode === 'existant' ? 'is-actif' : ''} onClick={() => setMode('existant')}>
          <Link2 size={15} /> {t('Rattacher un existant')}
        </button>
      </div>
      {mode === 'nouveau' ? (
        <div className="cf-grille">
          <div className="cf-champ">
            <label className="cf-label" htmlFor="eqp-code">{t('Code')} <span className="cf-requis">*</span></label>
            <input id="eqp-code" value={form.code} maxLength={50} placeholder="PREV-DEFIB" onChange={maj('code')} />
          </div>
          <div className="cf-champ">
            <label className="cf-label" htmlFor="eqp-libelle">{t('Libellé')} <span className="cf-requis">*</span></label>
            <input id="eqp-libelle" value={form.libelle} maxLength={255} placeholder={t('Ex. Contrôle trimestriel des défibrillateurs.')} onChange={maj('libelle')} />
          </div>
          <div className="cf-champ">
            <label className="cf-label" htmlFor="eqp-intervalle">{t('Intervalle')} ({t('jours')}) <span className="cf-requis">*</span></label>
            <input id="eqp-intervalle" type="number" min="1" value={form.intervalleJours} onChange={maj('intervalleJours')} />
          </div>
          <div className="cf-champ">
            <label className="cf-label" htmlFor="eqp-marge">{t("Marge d'alerte")} ({t('jours')})</label>
            <input id="eqp-marge" type="number" min="0" value={form.seuilAlerteJours} onChange={maj('seuilAlerteJours')} />
            {erreurMarge && <small className="eqp-erreur-champ">{erreurMarge}</small>}
          </div>
          <div className="cf-champ">
            <label className="cf-label" htmlFor="eqp-urgence">{t('Urgence du bon')}</label>
            <select id="eqp-urgence" value={form.urgenceBon} onChange={maj('urgenceBon')}>
              <option value="">—</option>
              {Object.entries(URGENCES).map(([v, l]) => <option key={v} value={v}>{`${v} · ${t(l)}`}</option>)}
            </select>
          </div>
          <div className="cf-champ">
            <label className="cf-label" htmlFor="eqp-gamme">{t('Gamme')}</label>
            <select id="eqp-gamme" value={form.gammeId} onChange={maj('gammeId')}>
              <option value="">{t('Aucune')}</option>
              {gammes.map((g) => <option key={g.id} value={g.id}>{[g.code, g.libelle].filter(Boolean).join(' · ')}</option>)}
            </select>
          </div>
          <p className="cf-aide cf-champ--pleine">{t('Le préventif est créé pour cet équipement seulement. Vous pourrez y ajouter d’autres équipements dans Paramètres › Maintenance préventive.')}</p>
        </div>
      ) : (
        <div className="cf-grille">
          {existants.length === 0 ? (
            <p className="cf-aide cf-champ--pleine">{t('Aucun autre préventif ciblant des équipements précis. Les préventifs par lieu ou pour tout le parc s’appliquent déjà tout seuls.')}</p>
          ) : (
            <div className="cf-champ cf-champ--pleine">
              <label className="cf-label" htmlFor="eqp-existant">{t('Préventif')} <span className="cf-requis">*</span></label>
              <select id="eqp-existant" value={choisi} onChange={(e) => setChoisi(e.target.value)}>
                <option value="">{t('Choisir un préventif…')}</option>
                {existants.map((ty) => (
                  <option key={ty.id} value={ty.id}>
                    {`${ty.libelle || ty.code} · ${t('Tous les {n} jours', { n: ty.intervalleJours })} · ${t('{n} équipement(s)', { n: ciblesDe(ty).size })}`}
                  </option>
                ))}
              </select>
              <small className="cf-aide">{t('Cet équipement est ajouté aux équipements ciblés par ce préventif.')}</small>
            </div>
          )}
        </div>
      )}
    </Modale>
  );
}

export default function EquipementPreventif({ equipementId, peutModifier = true, onChange, Bloc }) {
  const [statuts, setStatuts] = useState(null);
  const [types, setTypes] = useState([]);
  const [ajout, setAjout] = useState(false);
  const [aRetirer, setARetirer] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let actif = true;
    Promise.all([
      equipementMaintenanceService.getStatuts(equipementId),
      equipementMaintenanceService.getTypes().catch(() => []),
    ]).then(([s, ty]) => {
      if (!actif) return;
      setStatuts(Array.isArray(s) ? s : []);
      setTypes(Array.isArray(ty) ? ty : []);
    }).catch(() => {
      if (!actif) return;
      setStatuts([]);
      setErreur(t('Les maintenances préventives n’ont pas pu être chargées.'));
    });
    return () => { actif = false; };
  }, [equipementId, version]);

  const recharger = () => { setVersion((v) => v + 1); onChange?.(); };
  const typeDe = (id) => types.find((ty) => String(ty.id) === String(id));

  const portee = (type) => {
    if (!type) return null;
    const cibles = ciblesDe(type);
    if (cibles.size > 0) return cibles.has(Number(equipementId)) ? { direct: true, seul: cibles.size === 1 } : null;
    if (type.lieuId != null) return { texte: t('Par lieu') };
    if (type.categorieImmobilisation != null) return { texte: t('Par catégorie') };
    return { texte: t('Tout le parc') };
  };

  const retirer = async () => {
    const type = aRetirer;
    setEnvoi(true);
    setErreur(null);
    try {
      const cibles = ciblesDe(type);
      if (cibles.size <= 1) {
        await equipementMaintenanceService.removeType(type.id);
      } else {
        cibles.delete(Number(equipementId));
        await equipementMaintenanceService.updateType(type.id, {
          ...type,
          lotArticleImmobilistationId: Number(type.lotArticleImmobilistationId) === Number(equipementId) ? null : type.lotArticleImmobilistationId,
          lotArticleImmobilistationIds: [...cibles],
        });
      }
      setARetirer(null);
      recharger();
    } catch (err) {
      setErreur(err?.response?.data?.message || t('Le préventif n’a pas pu être retiré.'));
    } finally {
      setEnvoi(false);
    }
  };

  const action = peutModifier ? (
    // <button type="button" className="eq-lien" onClick={() => setAjout(true)}>
    //   <Plus size={15} /> {t('Ajouter une maintenance préventive')}
    // </button>
    <button type="button" className="eqa-btn eqa-btn--plein" onClick={() => setAjout(true)}>
      <Plus size={16} aria-hidden="true" /> {t('Ajouter une maintenance préventive')}
    </button>
  ) : null;

  return (
    <Bloc titre={t('Maintenance préventive')} icone={CalendarClock} action={action}>
      {erreur && <p className="eqp-erreur" role="alert">{erreur}</p>}
      {statuts == null ? (
        <p className="eq-vide-texte"><Loader2 size={15} className="eq-tourne" /> {t('Chargement…')}</p>
      ) : statuts.length === 0 ? (
        <p className="eq-vide-texte">{t('Aucune maintenance préventive prévue pour ce type d’appareil.')}</p>
      ) : (
        <div className="eqf-table-cadre">
          <table className="cl-table eqf-table">
            <thead>
              <tr>
                <th>{t('Maintenance')}</th><th>{t('Fréquence')}</th><th>{t('Prochaine échéance')}</th><th>{t('Portée')}</th>
                {peutModifier && <th aria-label={t('Actions')} />}
              </tr>
            </thead>
            <tbody>
              {statuts.map((p) => {
                const retard = p.joursRestants != null && p.joursRestants < 0;
                const proche = !retard && p.joursRestants != null && p.joursRestants <= 15;
                const type = typeDe(p.typeId);
                const po = portee(type);
                return (
                  <tr key={p.typeId}>
                    <td><strong>{p.typeLibelle || p.typeCode}</strong></td>
                    <td>{p.intervalleJours ? t('Tous les {n} jours', { n: p.intervalleJours }) : '—'}</td>
                    <td><Badge ton={retard ? 'rouge' : proche ? 'ambre' : 'bleu'}>{p.prochaineEcheance ? dateCourte(p.prochaineEcheance) : '—'}</Badge></td>
                    <td>{po?.direct ? <Badge ton="teal">{t('Cet équipement')}</Badge> : <span className="eqp-portee">{po?.texte || '—'}</span>}</td>
                    {peutModifier && (
                      <td className="eqp-actions">
                        {po?.direct && (
                          <button type="button" className="eq-lien" onClick={() => setARetirer(type)}>
                            <Unlink size={14} /> {t('Retirer')}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {ajout && (
        <FenetreAjout equipementId={equipementId} types={types} onFermer={() => setAjout(false)}
          onFait={() => { setAjout(false); recharger(); }} />
      )}
      <ConfirmModal
        show={!!aRetirer}
        onClose={() => setARetirer(null)}
        onConfirm={retirer}
        confirming={envoi}
        title={t('Retirer le préventif')}
        message={aRetirer ? (ciblesDe(aRetirer).size <= 1
          ? t('« {nom} » ne vise que cet équipement : il sera désactivé.', { nom: aRetirer.libelle || aRetirer.code })
          : t('Retirer cet équipement de « {nom} » ? Le préventif continue pour les autres équipements.', { nom: aRetirer.libelle || aRetirer.code })) : ''}
        confirmText={t('Retirer')}
        type="warning"
      />
    </Bloc>
  );
}
