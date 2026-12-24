import api from './api';

// Installation de nouveaux équipements : dossiers autonomes (sans bon de maintenance)
const installationService = {
  async lister() {
    const { data } = await api.get('/installations');
    return Array.isArray(data) ? data : [];
  },
  async lire(id) {
    const { data } = await api.get(`/installations/${id}`);
    return data;
  },
  async creer(infos) {
    const { data } = await api.post('/installations', infos);
    return data;
  },
  async modifier(id, infos) {
    const { data } = await api.put(`/installations/${id}`, infos);
    return data;
  },
  async supprimer(id) {
    await api.delete(`/installations/${id}`);
  },
  async annuler(id) {
    const { data } = await api.post(`/installations/${id}/annuler`);
    return data;
  },
  async enregistrerEtape(id, cle, donnees) {
    const { data } = await api.put(`/installations/${id}/etapes/${cle}`, donnees);
    return data;
  },
  // check-lists des étapes : réglages par défaut, par famille (id) et par équipement (eq-<id>)
  async checklists() {
    const { data } = await api.get('/installations/checklists');
    return Array.isArray(data) ? data : [];
  },
  async enregistrerChecklist(cible, nom, etapes, obligatoires, champs) {
    const { data } = await api.put(`/installations/checklists/${cible}`, { nom, etapes, obligatoires, champs });
    return data;
  },
  // étape facultative passée (sans objet) : { motif, parNom }
  async passerEtape(id, cle, corps) {
    const { data } = await api.post(`/installations/${id}/etapes/${cle}/passer`, corps);
    return data;
  },
  async rouvrirEtape(id, cle) {
    const { data } = await api.post(`/installations/${id}/etapes/${cle}/rouvrir`);
    return data;
  },
};

export default installationService;
