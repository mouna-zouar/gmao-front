import api from './api';
import authService from './Authservice';
import { corpsBase64 } from './fichierBase64';

const enTetesAuteur = () => {
  const user = authService.getCurrentUser();
  const id = user?.personnelId ?? user?.personnel?.id ?? user?.userId;
  const nom = user?.userNom || [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.login || '';
  return {
    ...(id != null ? { 'X-Personnel-Id': String(id) } : {}),
    ...(nom ? { 'X-Personnel-Nom': encodeURIComponent(nom) } : {}),
  };
};

const bonPiecesJointesService = {
  async lister(bonId) {
    const { data } = await api.get(`/bon-maintenance/${bonId}/pieces-jointes`);
    return Array.isArray(data) ? data : [];
  },

  async nombre(bonId) {
    const { data } = await api.get(`/bon-maintenance/${bonId}/pieces-jointes/nombre`);
    return data?.nombre ?? 0;
  },

  async ajouter(bonId, fichier, { titre, categorie } = {}) {
    // const form = new FormData();
    // form.append('fichier', fichier);
    // if (titre) form.append('titre', titre);
    // if (categorie) form.append('categorie', categorie);
    // const { data } = await api.post(`/bon-maintenance/${bonId}/pieces-jointes`, form, {
    //   headers: { 'Content-Type': 'multipart/form-data', ...enTetesAuteur() },
    // });
    const corps = await corpsBase64(fichier, { titre, categorie });
    const { data } = await api.post(`/bon-maintenance/${bonId}/pieces-jointes`, corps, {
      headers: { 'Content-Type': 'application/json', ...enTetesAuteur() },
    });
    return data;
  },

  async supprimer(documentId) {
    await api.delete(`/equipements/documents/${documentId}`);
  },

  url(documentId) {
    return `${api.defaults.baseURL.replace(/\/$/, '')}/equipements/documents/${documentId}/fichier`;
  },
};

export default bonPiecesJointesService;
