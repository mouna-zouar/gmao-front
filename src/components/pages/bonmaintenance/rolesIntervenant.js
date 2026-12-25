import authService from '../../../services/Authservice';

export const ROLES_INTERVENANT = [
  { cle: 'TECHNICIEN', label: 'Technicien', aide: 'Tâches et pièces' },
  { cle: 'DIAGNOSTIC', label: 'Diagnostic', aide: 'Diagnostic' },
  { cle: 'CONTROLE', label: 'Contrôle', aide: 'Contrôle' },
  { cle: 'REMISE_EN_SERVICE', label: 'Remise en service', aide: 'Remise en service' },
  { cle: 'RESPONSABLE', label: 'Responsable', aide: 'Affecte les intervenants' },
];

export const ROLES_PAR_DEFAUT = ROLES_INTERVENANT.filter((r) => r.cle !== 'RESPONSABLE').map((r) => r.cle);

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

export const premierIntervenant = (intervenants) => (intervenants || [])
  .filter((i) => i.personnelId != null)
  .reduce((a, i) => (a == null || Number(i.id) < Number(a.id) ? i : a), null);

export function rolesDe(i, intervenants) {
  const r = lireRoles(i) ?? ROLES_PAR_DEFAUT;
  const p = premierIntervenant(intervenants);
  return p && String(p.id) === String(i.id) && !r.includes('RESPONSABLE') ? [...r, 'RESPONSABLE'] : r;
}

export function peutAffecterIntervenants(intervenants) {
  const { admin, personnelId } = utilisateurCourant();
  if (admin) return true;
  // const responsables = (intervenants || []).filter((i) => (lireRoles(i) || []).includes('RESPONSABLE'));
  const responsables = (intervenants || []).filter((i) => rolesDe(i, intervenants).includes('RESPONSABLE'));
  if (!responsables.length) return true;
  return personnelId != null && responsables.some((i) => String(i.personnelId) === String(personnelId));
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
