import bonMaintenanceService from './Bonmaintenanceservice';
import bonMaintenanceTacheService from './Bonmaintenancetacheservice';
import bonMaintenanceIntervenantService from './bonMaintenanceIntervenantService';
import bonMaintenanceCommentaireService from './Bonmaintenancecommentaireservice';
import bonMaintenanceDocumentAchatService from './Bonmaintenancedocumentachatservice';

const bonMaintenanceFullService = {

  async createFull(bonPayload, children = {}) {
    const {
      taches = [],
      intervenants = [],
      commentaires = [],
      documents = []
    } = children;

    const bonMaintenance = await bonMaintenanceService.create(bonPayload);
    const bonMaintenanceId = bonMaintenance.id;

    const errors = [];

    const createAll = async (items, createFn, label, aligne = null) => {
      const results = await Promise.allSettled(
        items.map((item) =>
          createFn({
            ...item,
            bonMaintenanceId
          })
        )
      );

      results.forEach((r, idx) => {
        if (aligne) aligne[idx] = r.status === 'fulfilled' ? r.value : null;
        if (r.status === 'rejected') {
          console.error(
            `Erreur création ${label} #${idx}:`,
            r.reason
          );

          errors.push({
            type: label,
            index: idx,
            error: r.reason
          });
        }
      });

      return results
        .filter((r) => r.status === 'fulfilled')
        .map((r) => r.value);
    };

    const intervenantsParIndex = [];
    const createdIntervenants = await createAll(
      intervenants,
      bonMaintenanceIntervenantService.create,
      'intervenant',
      intervenantsParIndex
    );

    const createdTaches = await createAll(
      taches.map(({ intervenantIndex, ...tache }) => ({
        ...tache,
        intervenantId: intervenantIndex != null ? (intervenantsParIndex[intervenantIndex]?.id ?? null) : (tache.intervenantId ?? null),
      })),
      bonMaintenanceTacheService.create,
      'tâche'
    );

    const createdCommentaires = await createAll(
      commentaires,
      bonMaintenanceCommentaireService.create,
      'commentaire'
    );

    const createdDocuments = await createAll(
      documents,
      bonMaintenanceDocumentAchatService.create,
      'document'
    );

    return {
      bonMaintenance,
      taches: createdTaches,
      intervenants: createdIntervenants,
      commentaires: createdCommentaires,
      documents: createdDocuments,
      errors
    };
  },

  async deleteFull(bonMaintenanceId) {

  if (!bonMaintenanceId) {
    throw new Error('bonMaintenanceId est obligatoire');
  }

  const errors = [];

  const deleteAll = async (items, deleteFn, label) => {

    const results = await Promise.allSettled(
      (items ?? []).map((item) => {
        const id = typeof item === 'object'
          ? item.id
          : item;

        return deleteFn(id);
      })
    );

    results.forEach((r, idx) => {
      if (r.status === 'rejected') {
        console.error(
          `Erreur suppression ${label} #${idx + 1}:`,
          r.reason
        );

        errors.push({
          type: label,
          index: idx,
          error: r.reason
        });
      }
    });

    return results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => r.value);
  };

  let taches = [];
  let intervenants = [];
  let commentaires = [];
  let documents = [];

  try {
    taches = await bonMaintenanceTacheService
      .getByBonMaintenance(bonMaintenanceId);
  } catch (error) {
    console.error('Erreur récupération tâches:', error);

    errors.push({
      type: 'tâches',
      action: 'chargement',
      error
    });
  }

  try {
    intervenants = await bonMaintenanceIntervenantService
      .getByBonMaintenance(bonMaintenanceId);
  } catch (error) {
    console.error('Erreur récupération intervenants:', error);

    errors.push({
      type: 'intervenants',
      action: 'chargement',
      error
    });
  }

  try {
    commentaires = await bonMaintenanceCommentaireService
      .getByBonMaintenance(bonMaintenanceId);
  } catch (error) {
    console.error('Erreur récupération commentaires:', error);

    errors.push({
      type: 'commentaires',
      action: 'chargement',
      error
    });
  }

  try {
    documents = await bonMaintenanceDocumentAchatService
      .findByBonMaintenanceId(bonMaintenanceId);
  } catch (error) {
    console.error('Erreur récupération documents:', error);

    errors.push({
      type: 'documents',
      action: 'chargement',
      error
    });
  }

  const [
    deletedTaches,
    deletedIntervenants,
    deletedCommentaires,
    deletedDocuments
  ] = await Promise.all([

    deleteAll(
      taches,
      bonMaintenanceTacheService.remove,
      'tâche'
    ),

    deleteAll(
      intervenants,
      bonMaintenanceIntervenantService.remove,
      'intervenant'
    ),

    deleteAll(
      commentaires,
      bonMaintenanceCommentaireService.remove,
      'commentaire'
    ),

    deleteAll(
      documents,
      bonMaintenanceDocumentAchatService.remove,
      'document'
    )
  ]);

  let bonMaintenanceDeleted = null;

  if (errors.length === 0) {

    try {

      bonMaintenanceDeleted =
        await bonMaintenanceService.remove(bonMaintenanceId);

    } catch (error) {

      console.error(
        'Erreur suppression BonMaintenance:',
        error
      );

      errors.push({
        type: 'bonMaintenance',
        action: 'suppression',
        error
      });
    }
  }

  return {
    bonMaintenanceId,
    bonMaintenanceDeleted,
    taches: deletedTaches,
    intervenants: deletedIntervenants,
    commentaires: deletedCommentaires,
    documents: deletedDocuments,
    errors
  };
}
};

export default bonMaintenanceFullService;