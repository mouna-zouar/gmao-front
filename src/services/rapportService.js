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

/** Générateur de rapports libre et rapports enregistrés. */
const rapportService = {
  async catalogue() {
    const { data } = await api.get('/rapports/catalogue');
    return data ?? [];
  },
  async executer(demande) {
    const { data } = await api.post('/rapports/executer', demande);
    return data;
  },
  async valeurs(dimension, demande) {
    const { data } = await api.post(`/rapports/valeurs/${encodeURIComponent(dimension)}`, demande);
    return data ?? [];
  },
  async enregistres() {
    const { data } = await api.get('/rapports', { headers: enTetesAuteur() });
    return data ?? [];
  },
  async enregistrer(rapport) {
    const { data } = rapport.id
      ? await api.put(`/rapports/${rapport.id}`, rapport, { headers: enTetesAuteur() })
      : await api.post('/rapports', rapport, { headers: enTetesAuteur() });
    return data;
  },
  async supprimer(id) {
    await api.delete(`/rapports/${id}`, { headers: enTetesAuteur() });
  },
};

export default rapportService;
