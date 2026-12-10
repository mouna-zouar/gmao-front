// Confirmation dans la fenêtre de la GMAO (au premier plan) au lieu de window.confirm du navigateur.
// AvertissementGlobal (ConfirmModal.jsx) enregistre l'affichage ; sans lui, on retombe sur window.confirm.
let afficher = null;

export const enregistrerConfirmation = (f) => {
  afficher = f;
  return () => { if (afficher === f) afficher = null; };
};

/** Renvoie une promesse : true si l'utilisateur confirme, false s'il annule ou ferme. */
export const confirmer = (message, options = {}) => (afficher
  ? new Promise((resolve) => afficher({ message: String(message ?? ''), ...options, resolve }))
  : Promise.resolve(window.confirm(message)));
