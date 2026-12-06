import api from './api';

const preferenceService = {
  async lire(cle, login) {
    const reponse = await api.get(`/preferences/${cle}`, { params: { login } });
    return reponse.status === 204 || reponse.data === '' ? null : reponse.data;
  },

  async enregistrer(cle, login, valeur) {
    await api.put(`/preferences/${cle}`, valeur, { params: { login }, headers: { 'Content-Type': 'application/json' }, silencieux: true });
  },

  async supprimer(cle, login) {
    await api.delete(`/preferences/${cle}`, { params: { login }, silencieux: true });
  },
};

export default preferenceService;
