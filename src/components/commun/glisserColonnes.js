import { useState } from 'react';

// Ordre des colonnes d'un tableau : glisser-déposer natif du navigateur (aucune bibliothèque),
// ordre gardé dans le navigateur pour chaque liste.

/** Déplace l'élément de clé « de » à la place de l'élément de clé « vers » (avant s'il remonte, après s'il descend). */
export function deplacerDans(liste, de, vers, cleDe = (x) => x) {
  const i = liste.findIndex((x) => cleDe(x) === de);
  const j = liste.findIndex((x) => cleDe(x) === vers);
  if (i < 0 || j < 0 || i === j) return liste;
  const n = [...liste];
  const [el] = n.splice(i, 1);
  n.splice(j, 0, el);
  return n;
}

/** Monte (sens -1) ou descend (sens 1) l'élément de clé « cle » d'une place. */
export function decaler(liste, cle, sens, cleDe = (x) => x) {
  const i = liste.findIndex((x) => cleDe(x) === cle);
  const j = i + sens;
  if (i < 0 || j < 0 || j >= liste.length) return liste;
  return deplacerDans(liste, cle, cleDe(liste[j]), cleDe);
}

/** Trie la liste selon un ordre de clés enregistré ; les éléments absents de l'ordre gardent leur place à la fin. */
export function ordonnerSelon(liste, ordre, cleDe = (x) => x) {
  if (!Array.isArray(ordre) || ordre.length === 0) return liste;
  const rang = new Map(ordre.map((k, i) => [k, i]));
  return liste
    .map((x, i) => ({ x, r: rang.has(cleDe(x)) ? rang.get(cleDe(x)) : ordre.length + i }))
    .sort((a, b) => a.r - b.r)
    .map((o) => o.x);
}

export function lireOrdre(cle) {
  try { const v = JSON.parse(localStorage.getItem(cle) || 'null'); return Array.isArray(v) ? v : null; } catch { return null; }
}

export function ecrireOrdre(cle, ordre) {
  try {
    if (ordre) localStorage.setItem(cle, JSON.stringify(ordre));
    else localStorage.removeItem(cle);
  } catch { /* stockage indisponible : l'ordre vaut pour la session */ }
}

/**
 * Rend une fonction qui donne les propriétés à poser sur un en-tête (th) ou une ligne pour le glisser-déposer.
 * onDeplacer(de, vers) est appelé au dépôt. data-glisse / data-cible permettent le style pendant le geste.
 */
export function useGlisserColonnes(onDeplacer) {
  const [glisse, setGlisse] = useState(null);
  const [cible, setCible] = useState(null);
  const fin = () => { setGlisse(null); setCible(null); };
  return (cle) => ({
    draggable: true,
    onDragStart: (e) => {
      setGlisse(cle);
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', String(cle)); } catch { /* navigateur ancien */ }
    },
    onDragOver: (e) => {
      if (glisse == null || glisse === cle) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (cible !== cle) setCible(cle);
    },
    onDragLeave: () => { if (cible === cle) setCible(null); },
    onDrop: (e) => {
      e.preventDefault();
      if (glisse != null && glisse !== cle) onDeplacer(glisse, cle);
      fin();
    },
    onDragEnd: fin,
    'data-glisse': glisse === cle ? 'oui' : undefined,
    'data-cible': cible === cle ? 'oui' : undefined,
  });
}
