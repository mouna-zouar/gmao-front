import api from './api';
import authService from './Authservice';

const enTeteAuteur = () => {
  const user = authService.getCurrentUser();
  const nom = user?.userNom || [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.login || '';
  return nom ? { 'X-Personnel-Nom': encodeURIComponent(nom) } : {};
};

/** Modèles d'appareils (liaisons, règles, préventifs appliqués en masse) et assistant de mise en route. */
const modeleAppareilService = {
  async liste() {
    const { data } = await api.get('/modeles-appareils');
    return data ?? [];
  },
  async enregistrer(modele) {
    const { data } = modele.id
      ? await api.put(`/modeles-appareils/${modele.id}`, modele, { headers: enTeteAuteur() })
      : await api.post('/modeles-appareils', modele, { headers: enTeteAuteur() });
    return data;
  },
  async supprimer(id) {
    await api.delete(`/modeles-appareils/${id}`);
  },
  async depuisEquipement(equipementId, libelle) {
    const { data } = await api.post(`/modeles-appareils/depuis-equipement/${equipementId}`, { libelle: libelle || null }, { headers: enTeteAuteur() });
    return data;
  },
  async candidats(id) {
    const { data } = await api.get(`/modeles-appareils/${id}/candidats`);
    return data ?? [];
  },
  async candidat(equipementId) {
    const { data } = await api.get(`/modeles-appareils/candidat/${equipementId}`);
    return data;
  },
  async appliquer(id, cibles) {
    const { data } = await api.post(`/modeles-appareils/${id}/appliquer`, cibles, { headers: enTeteAuteur() });
    return data ?? [];
  },
  async miseEnRoute() {
    const { data } = await api.get('/mise-en-route');
    return data;
  },
  async inviterAgent(nom) {
    const { data } = await api.post('/machines/agents/invitations', { nom });
    return data;
  },
  async annulerInvitation(id) {
    await api.delete(`/machines/agents/${id}/invitation`);
  },
};

export default modeleAppareilService;
