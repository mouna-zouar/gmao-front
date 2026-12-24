import authService from '../../../services/Authservice';

export const ROLES_INTERVENANT = [
  { cle: 'TECHNICIEN', label: 'Technicien', aide: 'Tâches et pièces' },
  { cle: 'DIAGNOSTIC', label: 'Diagnostic', aide: 'Diagnostic' },
  { cle: 'CONTROLE', label: 'Contrôle', aide: 'Contrôle' },
  { cle: 'REMISE_EN_SERVICE', label: 'Remise en service', aide: 'Remise en service' },
];

export const RUBRIQUE_ROLE = {
  taches: 'TECHNICIEN',
  diagnostic: 'DIAGNOSTIC',
  controle: 'CONTROLE',
  remiseEnService: 'REMISE_EN_SERVICE',
};

export const lireRoles = (i) => (i?.roles ? String(i.roles).split(',').map((r) => r.trim()).filter(Boolean) : null);

export const ecrireRoles = (liste) => (liste && liste.length ? liste.join(',') : null);

export const libelleRole = (cle) => ROLES_INTERVENANT.find((r) => r.cle === cle)?.label || cle;

export function utilisateurCourant() {
  const u = authService.getCurrentUser() || {};
  return { admin: Boolean(u.admin), personnelId: u.personnelId ?? u.personnel?.id ?? u.userId ?? null };
}

export function peutSaisirRubrique(cle, intervenants) {
  const role = RUBRIQUE_ROLE[cle];
  if (!role) return true;
  const { admin, personnelId } = utilisateurCourant();
  if (admin) return true;
  if (personnelId == null) return false;
  return (intervenants || [])
    .filter((i) => String(i.personnelId) === String(personnelId))
    .some((i) => {
      const r = lireRoles(i);
      return r == null || r.includes(role);
    });
}
