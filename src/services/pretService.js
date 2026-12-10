import api from './api';

// Appareils de prêt : prêt d'un appareil de remplacement à un service, puis retour
const pretService = {
  async lister() {
    const { data } = await api.get('/prets');
    return Array.isArray(data) ? data : [];
  },
  async creer(infos) {
    const { data } = await api.post('/prets', infos);
    return data;
  },
  async modifier(id, infos) {
    const { data } = await api.put(`/prets/${id}`, infos);
    return data;
  },
  async retour(id, retour) {
    const { data } = await api.post(`/prets/${id}/retour`, retour);
    return data;
  },
  // prêt proposé automatiquement (statut PROPOSE)
  async valider(id) {
    const { data } = await api.post(`/prets/${id}/valider`);
    return data;
  },
  async refuser(id) {
    const { data } = await api.post(`/prets/${id}/refuser`);
    return data;
  },
  async annuler(id) {
    const { data } = await api.post(`/prets/${id}/annuler`);
    return data;
  },
};

export default pretService;
