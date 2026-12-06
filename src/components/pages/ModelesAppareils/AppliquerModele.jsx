import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Layers, Loader2, Plus, X } from 'lucide-react';
import modeleAppareilService from '../../../services/modeleAppareilService';
import alerteMachineService from '../../../services/alerteMachineService';
import ChampEquipement from '../../ui/ChampEquipement/ChampEquipement';
import { Modale } from '../../commun';
import { Badge } from '../../commun/TableauBord';
import { t } from '../../../i18n';
import { besoinsModele, nomModele } from './modeleAppareil';
import './ModelesAppareils.css';

const ligne = (c, coche = true) => ({
  equipementId: c.id, designation: c.designation, numPiece: c.numPiece, existantes: c.liaisonsExistantes || 0,
  coche, agentNom: c.agentNom || '', hote: c.adresseIp || '', port: c.port || '', esclave: '', zigbeeNom: '',
});

/** Applique un modèle à plusieurs équipements : un tableau pour l'agent et l'adresse de chacun (à monter à l'ouverture). */
export default function AppliquerModele({ ouvert, modele, equipementIds = [], onFermer, onApplique }) {
  const [lignes, setLignes] = useState([]);
  const [agents, setAgents] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [resultats, setResultats] = useState(null);
  const [erreur, setErreur] = useState('');
  const besoins = useMemo(() => besoinsModele(modele), [modele]);
  const cleIds = equipementIds.join(',');

  useEffect(() => {
    if (!ouvert || !modele) return undefined;
    let actif = true;
    const ids = cleIds ? cleIds.split(',').map(Number) : [];
    Promise.all([
      modeleAppareilService.candidats(modele.id).catch(() => []),
      Promise.all(ids.map((id) => modeleAppareilService.candidat(id).catch(() => null))),
      alerteMachineService.agents().catch(() => []),
    ]).then(([cands, choisis, ags]) => {
      if (!actif) return;
      const vus = new Set();
      const l = [];
      choisis.filter(Boolean).forEach((c) => { vus.add(c.id); l.push(ligne(c, true)); });
      cands.forEach((c) => { if (!vus.has(c.id)) { vus.add(c.id); l.push(ligne(c, ids.length === 0 && c.liaisonsExistantes === 0)); } });
      setLignes(l);
      setAgents(ags);
    }).finally(() => { if (actif) setChargement(false); });
    return () => { actif = false; };
  }, [ouvert, modele, cleIds]);

  const maj = (i, k, v) => setLignes((ls) => ls.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const cochees = lignes.filter((l) => l.coche);
  const agentPourTous = (nom) => setLignes((ls) => ls.map((x) => (x.coche ? { ...x, agentNom: nom } : x)));

  const ajouter = async (e) => {
    if (!e?.id || lignes.some((l) => l.equipementId === Number(e.id))) return;
    try {
      const c = await modeleAppareilService.candidat(Number(e.id));
      setLignes((ls) => [...ls, ligne(c, true)]);
    } catch (err) {
      setErreur(err?.response?.data?.message || t('Équipement introuvable.'));
    }
  };

  const appliquer = async () => {
    setErreur('');
    if (!cochees.length) { setErreur(t('Cochez au moins un équipement.')); return; }
    if ((modele.liaisons || []).length && cochees.some((l) => !l.agentNom)) { setErreur(t('Choisissez l’agent de chaque équipement coché.')); return; }
    setEnvoi(true);
    try {
      const r = await modeleAppareilService.appliquer(modele.id, cochees.map((l) => ({
        equipementId: l.equipementId, agentNom: l.agentNom || null, hote: l.hote || null, port: l.port || null,
        esclave: l.esclave === '' ? null : Number(l.esclave), zigbeeNom: l.zigbeeNom || null,
      })));
      setResultats(Object.fromEntries(r.map((x) => [x.equipementId, x])));
      onApplique?.(r);
    } catch (err) {
      setErreur(err?.response?.data?.message || t('L’application du modèle a échoué.'));
    } finally {
      setEnvoi(false);
    }
  };

  const resume = (r) => {
    if (r.erreur) return <span className="ma-resultat-ko" title={r.erreur}><Badge ton="rouge">{r.erreur}</Badge></span>;
    const p = [];
    if (r.liaisons) p.push(t('{n} liaison(s)', { n: r.liaisons }));
    if (r.regles) p.push(t('{n} règle(s)', { n: r.regles }));
    if (r.preventifs) p.push(t('{n} préventif(s)', { n: r.preventifs }));
    return <Badge ton="vert">{p.length ? p.join(' · ') : t('Déjà configuré')}</Badge>;
  };

  return (
    <Modale ouvert={ouvert} onFermer={onFermer} icone={Layers} taille="xl"
      titre={t('Appliquer « {m} »', { m: nomModele(modele) })}
      sousTitre={t('{l} liaison(s) · {r} règle(s) · {p} préventif(s)', { l: modele?.liaisons?.length || 0, r: modele?.regles?.length || 0, p: modele?.preventifs?.length || 0 })}
      pied={(<>
        <span className="ma-pied-info">{t('{n} équipement(s) coché(s)', { n: cochees.length })}</span>
        <button type="button" className="cm-btn" onClick={onFermer}>{resultats ? t('Fermer') : t('Annuler')}</button>
        <button type="button" className="cm-btn cm-btn--principal" disabled={envoi || chargement || !cochees.length} onClick={appliquer}>
          {envoi ? <Loader2 size={14} className="ma-tourne" /> : <CheckCircle2 size={15} />} {t('Appliquer')}
        </button>
      </>)}>
      {erreur && <p className="ma-erreur" role="alert">{erreur}</p>}
      <div className="ma-barre">
        <label>
          <span>{t('Agent pour les équipements cochés')}</span>
          <select value="" onChange={(e) => e.target.value && agentPourTous(e.target.value)}>
            <option value="">{t('— Choisir —')}</option>
            {agents.map((a) => <option key={a.id} value={a.nom}>{a.nom}</option>)}
          </select>
        </label>
        <div className="ma-ajout">
          <Plus size={14} aria-hidden="true" />
          <ChampEquipement value="" placeholder={t('Ajouter un autre équipement…')} onEquipementChoisi={ajouter} />
        </div>
      </div>
      {chargement ? (
        <p className="ma-vide"><Loader2 size={15} className="ma-tourne" /> {t('Recherche des équipements de ce modèle…')}</p>
      ) : lignes.length === 0 ? (
        <p className="ma-vide">{t('Aucun équipement de cette marque et de ce modèle. Ajoutez-en un avec le champ ci-dessus.')}</p>
      ) : (
        <table className="ma-table">
          <thead>
            <tr>
              <th className="ma-col-coche">
                <input type="checkbox" checked={cochees.length === lignes.length} aria-label={t('Tout cocher')}
                  onChange={(e) => setLignes((ls) => ls.map((x) => ({ ...x, coche: e.target.checked })))} />
              </th>
              <th>{t('Équipement')}</th>
              <th>{t('Agent')}</th>
              {besoins.hote && <th>{t('Adresse IP')}</th>}
              {besoins.port && <th className="ma-col-court">{t('Port COM')}</th>}
              {besoins.esclave && <th className="ma-col-court">{t('Esclave Modbus')}</th>}
              {besoins.zigbee && <th>{t('Nom Zigbee')}</th>}
              <th>{t('Résultat')}</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l, i) => (
              <tr key={l.equipementId} className={l.coche ? '' : 'is-off'}>
                <td className="ma-col-coche"><input type="checkbox" checked={l.coche} onChange={(e) => maj(i, 'coche', e.target.checked)} aria-label={l.designation} /></td>
                <td>
                  <strong>{l.designation || `#${l.equipementId}`}</strong>
                  <small>{[l.numPiece, l.existantes ? t('{n} liaison(s) déjà', { n: l.existantes }) : null].filter(Boolean).join(' · ')}</small>
                </td>
                <td>
                  <select value={l.agentNom} onChange={(e) => maj(i, 'agentNom', e.target.value)} aria-label={t('Agent')}>
                    <option value="">—</option>
                    {l.agentNom && !agents.some((a) => a.nom === l.agentNom) && <option value={l.agentNom}>{l.agentNom}</option>}
                    {agents.map((a) => <option key={a.id} value={a.nom}>{a.nom}</option>)}
                  </select>
                </td>
                {besoins.hote && <td><input value={l.hote} onChange={(e) => maj(i, 'hote', e.target.value)} placeholder="192.168.1.20" aria-label={t('Adresse IP')} /></td>}
                {besoins.port && <td className="ma-col-court"><input value={l.port} onChange={(e) => maj(i, 'port', e.target.value.toUpperCase())} placeholder="COM4" aria-label={t('Port COM')} /></td>}
                {besoins.esclave && <td className="ma-col-court"><input type="number" min="0" max="255" value={l.esclave} onChange={(e) => maj(i, 'esclave', e.target.value)} placeholder={t('du modèle')} aria-label={t('Esclave Modbus')} /></td>}
                {besoins.zigbee && <td><input value={l.zigbeeNom} onChange={(e) => maj(i, 'zigbeeNom', e.target.value)} aria-label={t('Nom Zigbee')} /></td>}
                <td>{resultats?.[l.equipementId] ? resume(resultats[l.equipementId]) : <span className="ma-discret">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {resultats && (
        <button type="button" className="ma-lien" onClick={() => setResultats(null)}><X size={13} aria-hidden="true" /> {t('Masquer les résultats')}</button>
      )}
    </Modale>
  );
}
