import api from './api';
import authService from './Authservice';

const enTeteAuteur = () => {
  const user = authService.getCurrentUser();
  const nom = user?.userNom || [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.login || '';
  return nom ? { 'X-Personnel-Nom': encodeURIComponent(nom) } : {};
};

const modeleArticlesService = {
  async liste() {
    const { data } = await api.get('/modeles-articles');
    return Array.isArray(data) ? data : [];
  },
  async enregistrer(modele) {
    const { data } = await api.put(`/modeles-articles/${modele.id}`, modele, { headers: enTeteAuteur() });
    return data;
  },
  async supprimer(id) {
    await api.delete(`/modeles-articles/${id}`);
  },
  async depuisEquipement(equipementId, libelle) {
    const { data } = await api.post(`/modeles-articles/depuis-equipement/${equipementId}`, { libelle: libelle || null }, { headers: enTeteAuteur() });
    return data;
  },
  async appliquer(id, equipementIds) {
    const { data } = await api.post(`/modeles-articles/${id}/appliquer`, { equipementIds: equipementIds.map(Number) }, { headers: enTeteAuteur() });
    return data?.resultats ?? [];
  },
};

export default modeleArticlesService;
