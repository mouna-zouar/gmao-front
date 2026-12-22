import store from './index';
import { trouver } from './registre';
import { cleParametres } from './fabriques/communs';
import { prechargerVue } from '../services/api';

const cloner = (v) => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));

export const obtenirReferentiel = (nom, options) => store.dispatch(trouver(nom).actions.charger(options)).unwrap().then(cloner);
export const perimerReferentiel = (nom) => store.dispatch(trouver(nom).actions.perimer());

export async function lireRequete(nom, params = {}, { forcer = false } = {}) {
  const req = trouver(nom);
  await store.dispatch(req.actions.executer({ params, forcer })).unwrap().catch((m) => {
    const erreur = new Error(typeof m === 'string' ? m : m?.message || 'Erreur');
    erreur.response = { data: { message: erreur.message } };
    throw erreur;
  });
  return cloner(req.selecteurs.entree(params)(store.getState()).donnees);
}

/** Vrai si la donnée du store (référentiel, module ou requête) est chargée et encore valide : inutile de la redemander. */
export function estAJour(nom, params) {
  const element = trouver(nom);
  const etat = store.getState()[element.nom];
  const frais = (chargeLe) => element.validiteMs == null || Date.now() - chargeLe < element.validiteMs;
  if (element.type === 'requete') {
    const entree = element.selecteurs.entree(params ?? {})(store.getState());
    return entree.statut === 'pret' && frais(entree.chargeLe);
  }
  if (element.type === 'module') return etat.statut === 'pret' && etat.cle === cleParametres(params) && frais(etat.chargeLe);
  return etat.statut === 'pret' && frais(etat.chargeLe);
}

/**
 * Demande en un seul appel les parties d'une vue groupée qui ne sont pas déjà à jour dans le store.
 * parties : [{ nom, url, params, store: [nomStore, paramsStore] }].
 */
export function prechargerParties(urlVue, parties, paramsVue = {}) {
  const manquantes = parties.filter((p) => !p.store || !estAJour(...p.store));
  return prechargerVue(urlVue, manquantes.map((p) => [p.nom, p.url, p.params]), paramsVue);
}

export function lireRequeteEnCache(nom, params = {}) {
  const donnees = trouver(nom).selecteurs.entree(params)(store.getState()).donnees;
  return donnees == null ? null : cloner(donnees);
}

export const obtenirDepots = (options) => obtenirReferentiel('depots', options);
export const obtenirPrestataires = (options) => obtenirReferentiel('prestataires', options);
export const obtenirArticles = (options) => obtenirReferentiel('articles', options);
export const depotMaintenance = () => obtenirReferentiel('parametres')
  .then((params) => Number((params || []).find((p) => p.cle === 'cubix.depot_maintenance')?.valeur) || 0)
  .catch(() => 0);
const cacheArticlesDepot = new Map();
const articlesDuDepot = (depotId, forcer) => {
  const entree = cacheArticlesDepot.get(depotId);
  if (!forcer && entree && Date.now() - entree.date < 2 * 60 * 1000) return entree.promesse;
  const promesse = import('../services/prestataireArticleService')
    // .then((m) => m.default.getMaintenance({ categorie: 0, depotId }))
    .then((m) => m.default.getMaintenance({ categorie: 15, depotId }))
    .catch((e) => { cacheArticlesDepot.delete(depotId); throw e; });
  cacheArticlesDepot.set(depotId, { date: Date.now(), promesse });
  return promesse;
};
export const obtenirArticlesMaintenance = (options) => depotMaintenance()
  .then((depotId) => {
    console.info('[Articles dépôt] dépôt de maintenance =', depotId || 'aucun (tous les dépôts)', '— catégorie 15');
    const charge = depotId > 0
      ? articlesDuDepot(depotId, options?.forcer)
      : obtenirArticles(options).then((articles) => (Array.isArray(articles) ? articles : (articles?.content ?? [])));
    return charge
      .then((liste) => {
        console.info(`[Articles dépôt] ${liste?.length ?? 0} article(s) reçu(s)`, (liste || []).slice(0, 5));
        return liste;
      });
  })
  .catch((e) => {
    console.error('[Articles dépôt] échec du chargement', e?.response?.status, e?.response?.data || e?.message);
    throw e;
  })
  .then(cloner);
export const obtenirVehicules = (options) => obtenirReferentiel('vehicules', options);
export const obtenirEquipements = (options) => obtenirReferentiel('equipements', options);
export const obtenirEmplacements = (options) => obtenirReferentiel('emplacements', options);

export const obtenirPersonnels = (options) => obtenirReferentiel('personnels', options);
export const obtenirPersonnelsMaintenance = (options) => obtenirReferentiel('personnelsMaintenance', options);
export const obtenirServices = (options) => obtenirReferentiel('services', options);
export const obtenirFamilles = (options) => obtenirReferentiel('familles', options);
export const obtenirCodesPanne = (options) => obtenirReferentiel('codesPanne', options);
export const obtenirGammes = (options) => obtenirReferentiel('gammes', options);
export const obtenirCliniques = (options) => obtenirReferentiel('cliniques', options);
export const obtenirCalendriers = (options) => obtenirReferentiel('calendriers', options);
export const obtenirCarteLieux = (options) => obtenirReferentiel('lieux', options);

export const commePage = (liste) => ({ content: liste, totalElements: liste.length, totalPages: 1, number: 0 });
