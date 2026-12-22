const dateRecente = (i) => [i.dateFinIntervention, i.enCoursDepuis, i.dateDebutIntervention]
  .filter(Boolean).map(String).sort().pop() || '';

export function techniciensDuBon(intervenants) {
  const vus = new Set();
  return [...(intervenants || [])]
    .filter((i) => i && (i.personnelId != null || i.intervenantNom))
    .sort((a, b) => dateRecente(b).localeCompare(dateRecente(a)))
    .filter((i) => {
      const cle = i.personnelId != null ? `p${i.personnelId}` : `n${i.intervenantNom}`;
      if (vus.has(cle)) return false;
      vus.add(cle);
      return true;
    })
    .map((i) => ({ personnelId: i.personnelId ?? null, nom: i.intervenantNom || null }));
}

export const dernierTechnicien = (intervenants) => techniciensDuBon(intervenants).find((x) => x.personnelId != null) || null;
