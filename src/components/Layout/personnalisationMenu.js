import { useCallback, useEffect, useState } from 'react';

const cle = (user) => `gmao-menu-perso-${user?.id ?? user?.userId ?? user?.login ?? 'anonyme'}`;

export const PREFS_VIDES = Object.freeze({ sections: [], items: {}, couleurs: {}, couleurBarre: null });

export const estCouleur = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

function lire(c) {
  try {
    const v = JSON.parse(localStorage.getItem(c) || 'null');
    return v && typeof v === 'object' ? { ...PREFS_VIDES, ...v } : PREFS_VIDES;
  } catch {
    return PREFS_VIDES;
  }
}

function ranger(liste, ordre, idDe) {
  if (!Array.isArray(ordre) || ordre.length === 0) return liste;
  const rang = new Map(ordre.map((id, i) => [id, i]));
  return [...liste].sort((a, b) => (rang.get(idDe(a)) ?? Infinity) - (rang.get(idDe(b)) ?? Infinity));
}

export function appliquerOrdre(sections, prefs) {
  return ranger(sections, prefs.sections, (s) => s.id)
    .map((s) => ({ ...s, items: ranger(s.items, prefs.items?.[s.id], (i) => i.id) }));
}

export const fondDe = (couleur) => `color-mix(in srgb, ${couleur} 12%, white)`;

const contexte = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;

export function versHex(valeur, secours = '#64748b') {
  if (!contexte || !valeur) return secours;
  contexte.fillStyle = '#000000';
  contexte.fillStyle = String(valeur).trim();
  return estCouleur(contexte.fillStyle) ? contexte.fillStyle : secours;
}

const defauts = {};
const lireVariable = (nom) => getComputedStyle(document.documentElement).getPropertyValue(nom);

export const couleurParDefaut = (id) => defauts[id] ?? versHex(lireVariable(`--color-${id}`));

export const couleurBarreParDefaut = () => versHex(lireVariable('--g-parc-600'), '#1b648f');

export function usePersonnalisationMenu(user) {
  const c = cle(user);
  const [etat, setEtat] = useState(() => ({ cle: c, prefs: lire(c) }));
  const prefs = etat.cle === c ? etat.prefs : lire(c);
  if (etat.cle !== c) setEtat({ cle: c, prefs });

  const enregistrer = useCallback((nouvelles) => {
    setEtat({ cle: c, prefs: nouvelles });
    try { localStorage.setItem(c, JSON.stringify(nouvelles)); } catch {}
  }, [c]);

  useEffect(() => {
    const racine = document.documentElement;
    const posees = Object.entries(prefs.couleurs || {}).filter(([, v]) => estCouleur(v));
    posees.forEach(([id, v]) => {
      if (!(id in defauts)) defauts[id] = versHex(lireVariable(`--color-${id}`));
      racine.style.setProperty(`--color-${id}`, v);
      racine.style.setProperty(`--color-${id}-bg`, fondDe(v));
    });
    return () => posees.forEach(([id]) => {
      racine.style.removeProperty(`--color-${id}`);
      racine.style.removeProperty(`--color-${id}-bg`);
    });
  }, [prefs.couleurs]);

  return [prefs, enregistrer];
}
