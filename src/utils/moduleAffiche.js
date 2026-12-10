import { useSyncExternalStore } from 'react';

// Module (GMAO ou PARC) choisi dans la barre du haut, partagé avec les pages qui en dépendent (accueil).
let courant = null;
const abonnes = new Set();

export function publierModule(id) {
  if (id === courant) return;
  courant = id;
  abonnes.forEach((f) => f());
}

const abonner = (f) => { abonnes.add(f); return () => abonnes.delete(f); };
const lire = () => courant;

export function useModuleAffiche() {
  return useSyncExternalStore(abonner, lire, lire);
}
