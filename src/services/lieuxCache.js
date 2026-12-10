import { useEffect, useState } from 'react';
import { obtenirCarteLieux, perimerReferentiel } from '../store/referentiels';
import authService from './Authservice';

export function carteLieux() {
  return obtenirCarteLieux();
}

export function oublierCarte() { perimerReferentiel('lieux'); }

export function lieuxAplatis(carte) {
  const lieux = carte?.lieux ?? [];
  const ids = new Set(lieux.map((l) => l.id));
  const enfants = new Map();
  lieux.forEach((l) => {
    const k = l.parentId != null && ids.has(l.parentId) ? l.parentId : 'racine';
    if (!enfants.has(k)) enfants.set(k, []);
    enfants.get(k).push(l);
  });
  const sortie = [];
  const parcourir = (l, niveau, avant) => {
    const chemin = [...avant, l.nom];
    sortie.push({ ...l, niveau, chemin: chemin.join(' › ') });
    (enfants.get(l.id) || []).forEach((e) => parcourir(e, niveau + 1, chemin));
  };
  (enfants.get('racine') || []).forEach((r) => parcourir(r, 0, []));
  return sortie;
}

export function lieuEtSousLieux(carte, lieuId) {
  const r = new Set();
  if (lieuId == null || lieuId === '') return r;
  const enfants = new Map();
  (carte?.lieux ?? []).forEach((l) => {
    if (l.parentId == null) return;
    if (!enfants.has(l.parentId)) enfants.set(l.parentId, []);
    enfants.get(l.parentId).push(l.id);
  });
  const pile = [Number(lieuId)];
  while (pile.length) {
    const x = pile.pop();
    if (!r.has(x)) { r.add(x); pile.push(...(enfants.get(x) || [])); }
  }
  return r;
}

export function lieuDeLigne(carte, lieuId, immoId) {
  if (lieuId != null) return Number(lieuId);
  if (immoId == null || !carte?.equipements) return null;
  const l = carte.equipements[immoId] ?? carte.equipements[String(immoId)];
  return l == null ? null : Number(l);
}

export function cheminLieu(carte, lieuId) {
  if (lieuId == null) return '';
  const parId = new Map((carte?.lieux ?? []).map((l) => [l.id, l]));
  const noms = [];
  const vus = new Set();
  for (let l = parId.get(Number(lieuId)); l && !vus.has(l.id); l = parId.get(l.parentId)) { vus.add(l.id); noms.unshift(l.nom); }
  return noms.join(' › ');
}

// Lieu du service de l'utilisateur connecté (lieu de type SERVICE de préférence), pour pré-remplir les formulaires
export function lieuDuService(carte, serviceId) {
  if (serviceId == null) return null;
  const lieux = (carte?.lieux ?? []).filter((l) => l.serviceId != null && String(l.serviceId) === String(serviceId));
  return (lieux.find((l) => l.type === 'SERVICE') || lieux[0])?.id ?? null;
}

// Hook : { pret, lieuId } — pret passe à vrai quand la carte des lieux est lue (immédiat si elle est déjà en cache)
export function useLieuUtilisateur(actif) {
  const serviceId = actif ? authService.getContexteMetier()?.serviceId ?? null : null;
  const [etat, setEtat] = useState({ pour: null, lieuId: null });
  useEffect(() => {
    if (serviceId == null || etat.pour === serviceId) return undefined;
    let annule = false;
    carteLieux()
      .then((carte) => { if (!annule) setEtat({ pour: serviceId, lieuId: lieuDuService(carte, serviceId) }); })
      .catch(() => { if (!annule) setEtat({ pour: serviceId, lieuId: null }); });
    return () => { annule = true; };
  }, [serviceId, etat.pour]);
  if (serviceId == null) return { pret: true, lieuId: null };
  return { pret: etat.pour === serviceId, lieuId: etat.pour === serviceId ? etat.lieuId : null };
}

export const champLieu = (extra = {}) => ({
  nom: 'lieuId', label: 'Lieu', type: 'recherche',
  chargerOptions: async () => lieuxAplatis(await carteLieux()).map((l) => ({ value: l.id, label: l.chemin })),
  cleOptions: () => `lieux-${Math.floor(Date.now() / 60000)}`,
  optionVide: '— Aucun —', placeholder: 'Rechercher un lieu...',
  ...extra,
});
