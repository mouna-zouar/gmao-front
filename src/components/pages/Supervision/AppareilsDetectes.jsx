import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cable, Check, EyeOff, TriangleAlert } from 'lucide-react';
import identiteAppareilService from '../../../services/identiteAppareilService';
import ChampEquipement from '../../ui/ChampEquipement/ChampEquipement';
import { Badge } from '../../commun/TableauBord';
import { ilYa } from '../../ui/Veille/Veille';
import { t } from '../../../i18n';
import { Panneau, Vide } from './Supervision';
import { SOURCES_IDENTITE, detailsAppareil, nomAppareil } from './identiteAppareil';

/** Appareils dont l'agent a relevé l'identité (USB, Modbus, SNMP) : à rattacher à un équipement et valider. */
export default function AppareilsDetectes({ rafraichir }) {
  const navigate = useNavigate();
  const [liste, setListe] = useState(null);
  const [nbValides, setNbValides] = useState(0);
  const [indisponible, setIndisponible] = useState(false);
  const [choix, setChoix] = useState({});
  const [envoi, setEnvoi] = useState(null);
  const [erreur, setErreur] = useState('');

  const charger = useCallback(() => {
    identiteAppareilService.liste({ statut: 'A_VALIDER' })
      .then((l) => { setListe(l); setIndisponible(false); })
      .catch(() => { setListe([]); setIndisponible(true); });
    identiteAppareilService.liste({ statut: 'VALIDEE' }).then((l) => setNbValides(l.length)).catch(() => setNbValides(0));
  }, []);
  useEffect(() => { charger(); }, [charger, rafraichir]);

  const agir = async (i, action) => {
    setEnvoi(i.id);
    setErreur('');
    try {
      if (action === 'valider') await identiteAppareilService.valider(i.id, choix[i.id] || i.lotArticleImmobilistationId);
      else await identiteAppareilService.ignorer(i.id);
      charger();
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Action impossible.'));
    } finally {
      setEnvoi(null);
    }
  };

  if (!liste) return null;

  return (
    <Panneau className="sv-l12" titre={t('Appareils détectés')}
      aide={t('Identité relevée automatiquement par les agents : câbles et appareils USB, identification Modbus (fonction 43), description SNMP des appareils réseau. Rattachez chaque appareil à son équipement puis validez.')}
      meta={liste.length ? t('{n} à valider', { n: liste.length }) : t('{n} validé(s)', { n: nbValides })} corpsClass="sv-sans-marge">
      {liste.length === 0 && (
        <Vide>
          {indisponible
            ? t('Liste indisponible : redémarrez le backend GMAO.')
            : t('Aucun nouvel appareil à valider. Les agents (version 0.0.3 ou plus) relèvent tout seuls l’identité des appareils USB, Modbus et réseau (SNMP).')}
        </Vide>
      )}
      <ul className="sv-identites">
        {liste.map((i) => {
          const src = SOURCES_IDENTITE[i.source] || SOURCES_IDENTITE.USB;
          const Ic = src.icone;
          const equipement = choix[i.id] || i.lotArticleImmobilistationId;
          return (
            <li key={i.id}>
              <span className="sv-identites__icone" data-ton={src.ton}><Ic size={16} aria-hidden="true" /></span>
              <div className="sv-identites__corps">
                <div className="sv-identites__tete">
                  <strong>{nomAppareil(i)}</strong>
                  <Badge ton={src.ton}>{t(src.label)}</Badge>
                  {i.precedent && <Badge ton="ambre">{t('A changé')}</Badge>}
                  <span className="sv-discret">{ilYa(i.derniereDetection)}</span>
                </div>
                <span className="sv-identites__details">{detailsAppareil(i)}</span>
                {i.precedent && (
                  <span className="sv-identites__ecart">
                    <TriangleAlert size={13} aria-hidden="true" />
                    {t('Avant : {a}', { a: [i.precedent.fabricant, i.precedent.modele, i.precedent.numeroSerie && t('n° {s}', { s: i.precedent.numeroSerie })].filter(Boolean).join(' ') || '—' })}
                  </span>
                )}
                {i.ecartFiche && (
                  <span className="sv-identites__ecart">
                    <TriangleAlert size={13} aria-hidden="true" />
                    {t('Différent de la fiche : {f}', { f: [i.ficheMarque, i.ficheModele].filter(Boolean).join(' ') })}
                  </span>
                )}
              </div>
              <div className="sv-identites__equipement">
                {i.lotArticleImmobilistationId && !choix[i.id] ? (
                  <button type="button" className="sv-identites__lien" onClick={() => navigate(`/equipement/${i.lotArticleImmobilistationId}?onglet=supervision`)}>
                    {i.equipementNom || t('Équipement n° {n}', { n: i.lotArticleImmobilistationId })}
                  </button>
                ) : (
                  <ChampEquipement value={choix[i.id] || ''} placeholder={t('Rattacher à…')}
                    onEquipementChoisi={(e) => setChoix((c) => ({ ...c, [i.id]: Number(e.id) }))} />
                )}
              </div>
              <div className="sv-identites__actions">
                {i.source === 'USB' && equipement && (
                  <button type="button" className="rv2-btn" title={t('Créer la liaison avec ce port sur la fiche de l’équipement')}
                    onClick={() => navigate(`/equipement/${equipement}?onglet=supervision&liaisonPort=${encodeURIComponent(i.port || '')}&liaisonAgent=${encodeURIComponent(i.agentNom)}`)}>
                    <Cable size={14} aria-hidden="true" /> {t('Créer la liaison')}
                  </button>
                )}
                <button type="button" className="rv2-btn sv-identites__valider" disabled={!equipement || envoi === i.id}
                  title={equipement ? t('Valider et rattacher à cet équipement') : t('Choisissez d’abord l’équipement')}
                  onClick={() => agir(i, 'valider')}>
                  <Check size={14} aria-hidden="true" /> {t('Valider')}
                </button>
                <button type="button" className="rv2-btn" disabled={envoi === i.id} onClick={() => agir(i, 'ignorer')}>
                  <EyeOff size={14} aria-hidden="true" /> {t('Ignorer')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {erreur && <p className="tb-message tb-message--erreur">{erreur}</p>}
    </Panneau>
  );
}
