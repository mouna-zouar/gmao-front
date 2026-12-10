import lotArticleImmobilistationService from '../../../services/Lotarticleimmobilistationservice';

// La liste des équipements chargée en mémoire est limitée (5 000) : un équipement absent est
// chargé à part pour afficher son nom au lieu de « #id ».
const enCours = new Map();

const chargerUn = (id) => {
  const cle = String(id);
  if (!enCours.has(cle)) {
    enCours.set(cle, lotArticleImmobilistationService.getById(id).catch(() => {
      enCours.delete(cle);
      return null;
    }));
  }
  return enCours.get(cle);
};

/** Renvoie la liste complétée des équipements de `ids` qui n'y sont pas. */
export async function equipementsAvec(liste, ids) {
  const base = Array.isArray(liste) ? liste : [];
  const manquants = [...new Set((ids || []).filter((id) => id != null && id !== '').map(String))]
    .filter((id) => !base.some((i) => String(i.id) === id));
  if (manquants.length === 0) return base;
  const extra = (await Promise.all(manquants.map(chargerUn))).filter(Boolean);
  return extra.length ? [...base, ...extra] : base;
}
