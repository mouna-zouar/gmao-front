import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import modeleAppareilService from '../../../services/modeleAppareilService';
import { obtenirServices } from '../../../store/referentiels';
import AppliquerModele from '../ModelesAppareils/AppliquerModele';
import { t } from '../../../i18n';
import { Badge } from '../../commun/TableauBord';
import { Pagination } from '../../commun';
import { Panneau, Vide } from './Supervision';

const POINTS_MISE_EN_ROUTE = [
  { cle: 'relie', label: 'Relié', aide: 'Adresse IP surveillée ou liaison avec un agent' },
  { cle: 'suivi', label: 'Suivi', aide: 'Lu ou testé par un agent en marche' },
  { cle: 'seuil', label: 'Seuil', aide: 'Limite, règle conditionnelle ou mots déclencheurs' },
  { cle: 'preventif', label: 'Préventif', aide: 'Au moins une maintenance préventive' },
  { cle: 'gamme', label: 'Gamme', aide: 'Gamme d’intervention proposée pour ce type d’appareil' },
];

const LIEN = {
  relie: (id) => `/equipement/${id}?onglet=supervision`,
  suivi: (id) => `/equipement/${id}?onglet=supervision`,
  seuil: (id) => `/equipement/${id}?onglet=supervision`,
  preventif: () => '/parametres-systeme?r=preventif',
  gamme: () => '/parametres-systeme?r=gammes',
};
const ACTION = { relie: 'Relier', suivi: 'Vérifier la liaison', seuil: 'Ajouter un seuil', preventif: 'Prévoir un préventif', gamme: 'Créer une gamme' };

/** Assistant de mise en route : ce qui reste à configurer, par service et par équipement. */
export default function MiseEnRoute({ rafraichir }) {
  const navigate = useNavigate();
  const [donnees, setDonnees] = useState(null);
  const [services, setServices] = useState({});
  const [modeles, setModeles] = useState([]);
  const [filtre, setFiltre] = useState(null);
  const [page, setPage] = useState(0);
  const [taille, setTaille] = useState(10);
  const [pageServices, setPageServices] = useState(0);
  const tailleServices = 10;
  const [application, setApplication] = useState(null);

  const charger = useCallback(() => {
    modeleAppareilService.miseEnRoute().then(setDonnees).catch(() => setDonnees(null));
    modeleAppareilService.liste().then(setModeles).catch(() => setModeles([]));
  }, []);
  useEffect(() => { charger(); }, [charger, rafraichir]);
  useEffect(() => {
    obtenirServices().then((l) => {
      const m = {};
      (l?.content ?? l ?? []).forEach((s) => { m[s.id] = s.description || s.code || `#${s.id}`; });
      setServices(m);
    }).catch(() => setServices({}));
  }, []);

  const lignes = useMemo(() => (donnees?.lignes || [])
    .filter((l) => (filtre ? !l.points[filtre] : l.faits < POINTS_MISE_EN_ROUTE.length)), [donnees, filtre]);

  if (!donnees || !donnees.equipements) return null;
  const nbPages = Math.max(1, Math.ceil(lignes.length / taille));
  const pageE = Math.min(page, nbPages - 1);
  const visibles = lignes.slice(pageE * taille, (pageE + 1) * taille);
  const nbPagesServices = Math.max(1, Math.ceil(donnees.services.length / tailleServices));
  const pageS = Math.min(pageServices, nbPagesServices - 1);
  const servicesVisibles = donnees.services.slice(pageS * tailleServices, (pageS + 1) * tailleServices);
  const nomService = (id) => (id == null ? t('Sans service') : services[id] || t('Service n° {n}', { n: id }));

  return (
    <>
      <Panneau className="sv-l4" titre={t('Mise en route par service')}
        aide={t('Part de ce qui est configuré pour chaque équipement : relié, suivi par un agent en marche, seuil, préventif et gamme.')}
        meta={t('{p} % configuré', { p: donnees.scorePct })}>
        <ol className="sv-classement">
          {servicesVisibles.map((s) => (
            <li key={s.serviceId ?? 'aucun'}>
              <div className="sv-classement__ligne" title={nomService(s.serviceId)}>
                <span className="sv-classement__nom">{nomService(s.serviceId)}</span>
                <span className="sv-classement__n">
                  {s.scorePct} %<small> · {t('{n} équip.', { n: s.equipements })}</small>
                </span>
                <span className="sv-classement__piste" aria-hidden="true"><span style={{ width: `${s.scorePct}%` }} /></span>
              </div>
            </li>
          ))}
        </ol>
        <Pagination page={pageS} taille={tailleServices} total={donnees.services.length} onPage={setPageServices}
          masquerSiUnePage className="sv-mer__pagination" />
      </Panneau>

      <Panneau className="sv-l8" titre={t('Équipements à compléter')}
        aide={t('Équipements auxquels il manque au moins un point de configuration. Cliquez sur une ligne pour ouvrir la fiche.')}
        meta={t('{c} complet(s) sur {n}', { c: donnees.complets, n: donnees.equipements })} corpsClass="sv-sans-marge sv-mer__corps">
        <nav className="sv-mer__onglets" role="tablist" aria-label={t('Filtrer par point manquant')}>
          <button type="button" role="tab" aria-selected={!filtre} className={`rv2-onglet ${!filtre ? 'is-actif' : ''}`} onClick={() => { setFiltre(null); setPage(0); }}>
            {t('Tous')}
          </button>
          {POINTS_MISE_EN_ROUTE.map((p) => (
            <button key={p.cle} type="button" role="tab" aria-selected={filtre === p.cle} title={t(p.aide)}
              className={`rv2-onglet ${filtre === p.cle ? 'is-actif' : ''}`} onClick={() => { setFiltre((f) => (f === p.cle ? null : p.cle)); setPage(0); }}>
              {t(p.label)}{donnees.manques[p.cle] ? <span className="sv-mer__compte">{donnees.manques[p.cle]}</span> : null}
            </button>
          ))}
        </nav>
        {lignes.length === 0 ? <Vide>{t('Rien à compléter.')}</Vide> : (
          <div className="sv-mer__defile">
          <table className="sv-table">
            <thead>
              <tr>
                <th>{t('Équipement')}</th>
                {POINTS_MISE_EN_ROUTE.map((p) => <th key={p.cle} title={t(p.aide)}>{t(p.label)}</th>)}
                <th>{t('À faire')}</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((l) => {
                const manque = POINTS_MISE_EN_ROUTE.find((p) => !l.points[p.cle]);
                const modele = l.modeleId ? modeles.find((m) => m.id === l.modeleId) : null;
                const ouvrir = () => navigate(`/equipement/${l.id}`);
                return (
                  <tr key={l.id} onClick={ouvrir} tabIndex={0} onKeyDown={(ev) => ev.key === 'Enter' && ouvrir()}>
                    <td className="sv-table__nom">
                      {l.designation || `#${l.id}`}
                      <small>{[l.marque, l.modele, l.serviceId != null ? services[l.serviceId] : null].filter(Boolean).join(' · ')}</small>
                    </td>
                    {POINTS_MISE_EN_ROUTE.map((p) => (
                      <td key={p.cle}>
                        {l.points[p.cle] ? <Badge ton="vert">{t('Fait')}</Badge> : <Badge ton="gris">{t('À faire')}</Badge>}
                      </td>
                    ))}
                    <td>
                      <span className="sv-mer__actions">
                        {modele && (!l.points.relie || !l.points.seuil) && (
                          <button type="button" className="sv-agents__lien" onClick={(ev) => { ev.stopPropagation(); setApplication({ modele, id: l.id }); }}>
                            {t('Appliquer « {m} »', { m: l.modeleLibelle })}
                          </button>
                        )}
                        {manque && (
                          <button type="button" className="sv-agents__lien" onClick={(ev) => { ev.stopPropagation(); navigate(LIEN[manque.cle](l.id)); }}>
                            {t(ACTION[manque.cle])}
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}
        <Pagination page={pageE} taille={taille} total={lignes.length} onPage={setPage}
          onTaille={(n) => { setTaille(n); setPage(0); }} className="sv-mer__pagination sv-mer__pagination--bas" />
      </Panneau>
      {application && (
        <AppliquerModele key={`${application.modele.id}-${application.id}`} ouvert modele={application.modele} equipementIds={[application.id]}
          onFermer={() => setApplication(null)} onApplique={charger} />
      )}
    </>
  );
}
