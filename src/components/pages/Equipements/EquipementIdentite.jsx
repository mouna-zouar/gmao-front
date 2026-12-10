import { useEffect, useState } from 'react';
import { Check, Fingerprint, Loader2, RotateCcw, TriangleAlert, EyeOff } from 'lucide-react';
import identiteAppareilService from '../../../services/identiteAppareilService';
import { SOURCES_IDENTITE, detailsAppareil, nomAppareil } from '../Supervision/identiteAppareil';
import { t, locale } from '../../../i18n';

const STATUTS = {
  A_VALIDER: { ton: 'attention', label: 'À valider' },
  VALIDEE: { ton: 'succes', label: 'Validée' },
  IGNOREE: { ton: 'neutre', label: 'Ignorée' },
};

const dateHeure = (v) => (v ? new Date(v).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' }) : '');

/** Fiche équipement : identité relevée par l'agent (fabricant, modèle, n° de série, version), comparée à la fiche. */
export default function EquipementIdentite({ equipementId, Bloc, Pastille }) {
  const [liste, setListe] = useState(null);
  const [envoi, setEnvoi] = useState(null);
  const [erreur, setErreur] = useState('');

  const charger = () => {
    identiteAppareilService.liste({ equipementId }).then(setListe).catch(() => setListe([]));
  };
  useEffect(charger, [equipementId]);

  const [surveillance, setSurveillance] = useState(null); // actions faites à la validation
  const agir = async (i, action) => {
    setEnvoi(i.id);
    setErreur('');
    try {
      if (action === 'valider') {
        const r = await identiteAppareilService.valider(i.id, equipementId);
        setSurveillance(r?.surveillance?.length ? r.surveillance : null);
      }
      else if (action === 'ignorer') await identiteAppareilService.ignorer(i.id);
      else await identiteAppareilService.remettre(i.id);
      charger();
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Action impossible.'));
    } finally {
      setEnvoi(null);
    }
  };

  return (
    <Bloc titre={t('Identité relevée par l’agent')} icone={Fingerprint}>
      {liste === null ? (
        <p className="eq-vide-texte"><Loader2 size={15} className="eq-tourne" /> {t('Chargement…')}</p>
      ) : liste.length === 0 ? (
        <p className="eq-vide-texte">{t('Aucune identité relevée. L’agent la lit tout seul sur les appareils USB, Modbus (fonction 43) et réseau (SNMP) reliés à cet équipement.')}</p>
      ) : (
        <ul className="eq-lia-liste">
          {liste.map((i) => {
            const st = STATUTS[i.statut] || STATUTS.A_VALIDER;
            const src = SOURCES_IDENTITE[i.source] || SOURCES_IDENTITE.USB;
            return (
              <li key={i.id} className={`eq-ton--${i.ecartFiche ? 'attention' : st.ton}`}>
                <div className="eq-lia-tete">
                  <strong>{nomAppareil(i)}</strong>
                  <Pastille ton={st.ton}>{t(st.label)}</Pastille>
                </div>
                <span className="eq-lia-detail">{[t(src.label), detailsAppareil(i)].join(' · ')}</span>
                <span className="eq-lia-etat">
                  {t('Relevée le {d}', { d: dateHeure(i.derniereDetection) })}
                  {i.decideParNom ? ` · ${t('{s} par {n}', { s: t(st.label).toLowerCase(), n: i.decideParNom })}` : ''}
                </span>
                {i.ecartFiche && (
                  <span className="eq-lia-etat eq-identite-ecart">
                    <TriangleAlert size={13} aria-hidden="true" />
                    {t('La fiche indique {f} : appareil remplacé ou fiche à corriger dans Cubix ?', { f: [i.ficheMarque, i.ficheModele].filter(Boolean).join(' ') })}
                  </span>
                )}
                {i.precedent && (
                  <span className="eq-lia-etat eq-identite-ecart">
                    <TriangleAlert size={13} aria-hidden="true" />
                    {t('Avant : {a}', { a: [i.precedent.fabricant, i.precedent.modele, i.precedent.numeroSerie && t('n° {s}', { s: i.precedent.numeroSerie })].filter(Boolean).join(' ') || '—' })}
                  </span>
                )}
                <div className="eq-lia-actions">
                  {i.statut === 'A_VALIDER' ? (
                    <>
                      <button type="button" className="eq-lien" disabled={envoi === i.id} onClick={() => agir(i, 'valider')}><Check size={14} /> {t('Valider')}</button>
                      <button type="button" className="eq-lien" disabled={envoi === i.id} onClick={() => agir(i, 'ignorer')}><EyeOff size={14} /> {t('Ignorer')}</button>
                    </>
                  ) : (
                    <button type="button" className="eq-lien" disabled={envoi === i.id} onClick={() => agir(i, 'remettre')}><RotateCcw size={14} /> {t('Remettre à valider')}</button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {erreur && <p className="eq-erreur" role="alert">{erreur}</p>}
      {surveillance && (
        <div className="eq-identite-surveillance" role="status">
          <strong>{t('Surveillance lancée :')}</strong>
          <ul>{surveillance.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      )}
    </Bloc>
  );
}
