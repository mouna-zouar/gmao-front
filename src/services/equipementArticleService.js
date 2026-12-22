import api from './api';
import authService from './Authservice';

const enTetesAuteur = () => {
  const user = authService.getCurrentUser();
  const id = user?.personnelId ?? user?.personnel?.id ?? user?.userId;
  const nom = user?.userNom || [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.login || '';
  return {
    ...(id != null ? { 'X-Personnel-Id': String(id) } : {}),
    ...(nom ? { 'X-Personnel-Nom': encodeURIComponent(nom) } : {}),
  };
};

const equipementArticleService = {
  async lister(equipementId) {
    const { data } = await api.get(`/equipements/${equipementId}/articles-maintenance`);
    return Array.isArray(data) ? data : [];
  },

  async ajouter(equipementId, { prestataireArticlesId, quantite = 1, note = null }) {
    const { data } = await api.post(`/equipements/${equipementId}/articles-maintenance`,
      { prestataireArticlesId: Number(prestataireArticlesId), quantite, note },
      { headers: enTetesAuteur() });
    return data;
  },

  async modifier(ligneId, corps) {
    const { data } = await api.put(`/equipements/articles-maintenance/${ligneId}`, corps);
    return data;
  },

  async retirer(ligneId) {
    await api.delete(`/equipements/articles-maintenance/${ligneId}`);
  },
};

export default equipementArticleService;
