import api from './api';

const suggestionArticlesService = {
  async lister(bonMaintenanceId) {
    const { data } = await api.get(`/bon-maintenance/${bonMaintenanceId}/suggestions-articles`);
    return data;
  },
  async articlesEquipement(bonMaintenanceId) {
    const { data } = await api.get(`/bon-maintenance/${bonMaintenanceId}/articles-equipement`);
    return data;
  },
};

export default suggestionArticlesService;
