import api from './api';
import authService from './Authservice';

const enTeteAuteur = () => {
  const user = authService.getCurrentUser();
  const nom = user?.userNom || [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.login || '';
  return nom ? { 'X-Personnel-Nom': encodeURIComponent(nom) } : {};
};

/** Identités d'appareils relevées par les agents (USB, Modbus, SNMP), à valider. */
const identiteAppareilService = {
  // recherche des appareils par les agents : intervalle (minutes) et « Rechercher maintenant »
  async reglageRecherche() {
    const { data } = await api.get('/machines/agents/recherche-appareils');
    return data;
  },
  async modifierIntervalle(minutes) {
    const { data } = await api.put('/machines/agents/recherche-appareils', { minutes });
    return data;
  },
  async rechercherSurAgent(agentId) {
    const { data } = await api.post(`/machines/agents/${agentId}/recherche-appareils`);
    return data;
  },
  async rechercherMaintenant() {
    const { data } = await api.post('/machines/agents/recherche-appareils');
    return data;
  },
  async liste({ statut, equipementId } = {}) {
    const { data } = await api.get('/identites-appareils', { params: { statut: statut || undefined, equipementId: equipementId || undefined } });
    return data ?? [];
  },

  async valider(id, equipementId) {
    const { data } = await api.put(`/identites-appareils/${id}/valider`, { equipementId: equipementId || null }, { headers: enTeteAuteur() });
    return data;
  },

  async ignorer(id) {
    const { data } = await api.put(`/identites-appareils/${id}/ignorer`, null, { headers: enTeteAuteur() });
    return data;
  },

  async remettre(id) {
    const { data } = await api.put(`/identites-appareils/${id}/remettre`);
    return data;
  },
};

export default identiteAppareilService;
