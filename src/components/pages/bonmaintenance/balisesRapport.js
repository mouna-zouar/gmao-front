import { t, locale } from '../../../i18n';
import { echapperHtml } from './editeurHtml';

export const GROUPES_BALISES = [
  {
    titre: 'Bon',
    balises: [
      { cle: 'bonNum', label: 'N° du bon' },
      { cle: 'bonTitre', label: 'Titre du bon' },
      { cle: 'service', label: 'Service' },
      { cle: 'demandeur', label: 'Demandeur' },
      { cle: 'dateSignalement', label: 'Date de signalement', format: 'date' },
      { cle: 'dateIntervention', label: "Date d'intervention", format: 'date' },
      { cle: 'dateCloture', label: 'Date de clôture', format: 'date' },
    ],
  },
  {
    titre: 'Équipement',
    balises: [
      { cle: 'equipement', label: 'Équipement' },
      { cle: 'marque', label: 'Marque' },
      { cle: 'modele', label: 'Modèle' },
      { cle: 'numPiece', label: 'N° de pièce' },
    ],
  },
  {
    titre: 'Intervention',
    balises: [
      { cle: 'panne', label: 'Panne constatée' },
      { cle: 'cause', label: 'Cause' },
      { cle: 'remede', label: 'Remède' },
      { cle: 'intervenants', label: 'Intervenants' },
      { cle: 'duree', label: 'Durée', format: 'heures' },
      { cle: 'cout', label: 'Coût', format: 'montant' },
      { cle: 'taches', label: 'Tâches réalisées (liste)', bloc: true },
      { cle: 'pieces', label: 'Pièces (tableau)', bloc: true },
    ],
  },
  {
    titre: 'Blocs',
    balises: [
      { cle: 'blocEntete', label: 'En-tête du bon (tableau)', bloc: true },
      { cle: 'blocDiagnostic', label: 'Diagnostic (panne, cause, remède)', bloc: true },
      { cle: 'blocIntervenants', label: 'Intervenants, durée et coût', bloc: true },
      { cle: 'blocSignatures', label: 'Signatures', bloc: true },
    ],
  },
  {
    titre: 'Autres',
    balises: [
      { cle: 'aujourdhui', label: 'Date du jour', format: 'date' },
      { cle: 'utilisateur', label: 'Utilisateur connecté' },
    ],
  },
];

const PAR_CLE = Object.fromEntries(GROUPES_BALISES.flatMap((g) => g.balises).map((b) => [b.cle, b]));

export const baliseHtml = (cle) => {
  const b = PAR_CLE[cle];
  if (!b) return '';
  const label = echapperHtml(t(b.label));
  return b.bloc
    ? `<div class="rl-balise rl-balise--bloc" data-balise="${cle}" contenteditable="false">{${label}}</div><p><br></p>`
    : `<span class="rl-balise" data-balise="${cle}" contenteditable="false">{${label}}</span>&nbsp;`;
};

const date = (v) => (v ? new Date(v).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const nombre = (v, n = 2) => (v == null ? '' : Number(v).toLocaleString(locale(), { maximumFractionDigits: n }));

const duree = (s) => {
  if (!s) return '';
  const m = Math.round(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
};

function valeurTexte(b, v) {
  if (v == null || v === '') return '';
  if (b.format === 'date') return date(v);
  if (b.format === 'heures') return t('{n} h', { n: nombre(v) });
  if (b.format === 'montant') return `${Number(v).toLocaleString(locale(), { minimumFractionDigits: 3, maximumFractionDigits: 3 })} ${t('DT')}`;
  return String(v);
}

function htmlTaches(taches) {
  if (!taches?.length) return `<p>${echapperHtml(t('Aucune tâche effectuée.'))}</p>`;
  return `<ul>${taches.map((x) => {
    const details = [x.intervenant, x.dateFin ? date(x.dateFin) : '', duree(x.tempsPasseSecondes)].filter(Boolean).join(' · ');
    return `<li>${echapperHtml(x.designation)}${details ? ` <span style="color:#64748b">(${echapperHtml(details)})</span>` : ''}</li>`;
  }).join('')}</ul>`;
}

function htmlPieces(pieces) {
  if (!pieces?.length) return `<p>${echapperHtml(t('Aucun article demandé ou commandé.'))}</p>`;
  const th = (x, d = '') => `<th style="border:1px solid #94a3b8;padding:5px 8px;background:#f1f5f9;text-align:start;${d}">${echapperHtml(x)}</th>`;
  const td = (x, d = '') => `<td style="border:1px solid #94a3b8;padding:5px 8px;vertical-align:top;${d}">${echapperHtml(x)}</td>`;
  return `<table style="border-collapse:collapse;width:100%;"><thead><tr>${th(t('Désignation'))}${th(t('Qté'), 'text-align:end;')}${th(t('Unité'))}${th(t('Document'))}</tr></thead><tbody>${
    pieces.map((x) => `<tr>${td([x.designation, x.code ? `(${x.code})` : ''].filter(Boolean).join(' '))}${td(x.quantite != null ? nombre(x.quantite, 3) : '', 'text-align:end;')}${td(x.unite || '')}${td([x.type ? t(x.type) : '', x.document || '', x.dateDocument ? date(x.dateDocument) : ''].filter(Boolean).join(' · '))}</tr>`).join('')
  }</tbody></table>`;
}

const STYLE_TH = 'border:1px solid #94a3b8;padding:5px 8px;background:#f1f5f9;text-align:start;width:32%;font-weight:600;';
const STYLE_TD = 'border:1px solid #94a3b8;padding:5px 8px;vertical-align:top;';

function tableauCles(lignes) {
  const remplies = lignes.filter(([, v]) => v);
  if (!remplies.length) return '';
  return `<table style="border-collapse:collapse;width:100%;"><tbody>${
    remplies.map(([l, v]) => `<tr><th style="${STYLE_TH}">${echapperHtml(l)}</th><td style="${STYLE_TD}">${echapperHtml(v).replace(/\n/g, '<br>')}</td></tr>`).join('')
  }</tbody></table>`;
}

const valeurDe = (cle, valeurs) => valeurTexte(PAR_CLE[cle], valeurs?.[cle]);

function htmlEntete(valeurs) {
  return `<h2>${echapperHtml(t("Rapport d'intervention"))}</h2>${tableauCles([
    [t('N° du bon'), valeurDe('bonNum', valeurs)],
    [t('Titre du bon'), valeurDe('bonTitre', valeurs)],
    [t('Équipement'), valeurDe('equipement', valeurs)],
    [t('Marque'), valeurDe('marque', valeurs)],
    [t('Modèle'), valeurDe('modele', valeurs)],
    [t('N° de pièce'), valeurDe('numPiece', valeurs)],
    [t('Service'), valeurDe('service', valeurs)],
    [t('Demandeur'), valeurDe('demandeur', valeurs)],
    [t('Date de signalement'), valeurDe('dateSignalement', valeurs)],
    [t("Date d'intervention"), valeurDe('dateIntervention', valeurs)],
    [t('Date de clôture'), valeurDe('dateCloture', valeurs)],
  ])}`;
}

function htmlDiagnostic(valeurs) {
  const tableau = tableauCles([
    [t('Panne constatée'), valeurDe('panne', valeurs)],
    [t('Cause'), valeurDe('cause', valeurs)],
    [t('Remède'), valeurDe('remede', valeurs)],
  ]);
  return `<h3>${echapperHtml(t('Diagnostic'))}</h3>${tableau || `<p>${echapperHtml(t('Non renseigné'))}</p>`}`;
}

function htmlIntervenants(valeurs) {
  const tableau = tableauCles([
    [t('Intervenants'), valeurDe('intervenants', valeurs)],
    [t('Durée'), valeurDe('duree', valeurs)],
    [t('Coût'), valeurDe('cout', valeurs)],
  ]);
  return `<h3>${echapperHtml(t('Intervention'))}</h3>${tableau || `<p>${echapperHtml(t('Non renseigné'))}</p>`}`;
}

function htmlSignatures() {
  const cellule = (x) => `<td style="border:1px solid #94a3b8;padding:6px 8px 48px;vertical-align:top;width:50%;color:#475569;">${echapperHtml(x)}</td>`;
  return `<table style="border-collapse:collapse;width:100%;margin-top:16px;"><tbody><tr>${cellule(t('Technicien'))}${cellule(t('Responsable maintenance'))}</tr></tbody></table>`;
}

const RENDU_BLOCS = {
  taches: (v) => htmlTaches(v?.taches),
  pieces: (v) => htmlPieces(v?.pieces),
  blocEntete: htmlEntete,
  blocDiagnostic: htmlDiagnostic,
  blocIntervenants: htmlIntervenants,
  blocSignatures: htmlSignatures,
};

export function resoudreBalises(html, valeurs) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const racine = doc.body.firstElementChild;
  racine.querySelectorAll('[data-balise]').forEach((n) => {
    const cle = n.getAttribute('data-balise');
    const b = PAR_CLE[cle];
    if (!b) { n.remove(); return; }
    // if (cle === 'taches' || cle === 'pieces') {
    //   const tmp = doc.createElement('div');
    //   tmp.innerHTML = cle === 'taches' ? htmlTaches(valeurs?.taches) : htmlPieces(valeurs?.pieces);
    //   n.replaceWith(...tmp.childNodes);
    //   return;
    // }
    if (RENDU_BLOCS[cle]) {
      const tmp = doc.createElement('div');
      tmp.innerHTML = RENDU_BLOCS[cle](valeurs);
      n.replaceWith(...tmp.childNodes);
      return;
    }
    const texte = valeurTexte(b, valeurs?.[cle]);
    n.replaceWith(doc.createTextNode(texte || '—'));
  });
  return racine.innerHTML;
}
