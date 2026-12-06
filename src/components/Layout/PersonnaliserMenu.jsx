import { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Palette, RotateCcw } from 'lucide-react';
import { Modale } from '../commun';
import { t } from '../../i18n';
import { PREFS_VIDES, couleurBarreParDefaut, couleurParDefaut, estCouleur } from './personnalisationMenu';
import './PersonnaliserMenu.css';

const NUANCIER = [
  '#1b648f', '#0f766e', '#0ca678', '#3b5bdb', '#6741d9', '#9c36b5',
  '#e03131', '#e67700', '#f59f00', '#475569', '#1e293b', '#0794a4',
];

const deplacer = (liste, de, vers) => {
  if (vers < 0 || vers >= liste.length || de === vers) return liste;
  const copie = [...liste];
  const [x] = copie.splice(de, 1);
  copie.splice(vers, 0, x);
  return copie;
};

function ChoixCouleur({ valeur, defaut, onChange, libelle }) {
  const actuelle = valeur || defaut;
  return (
    <div className="pm-couleur">
      <input type="color" value={actuelle} onChange={(e) => onChange(e.target.value)} aria-label={libelle} title={libelle} />
      <div className="pm-nuancier" role="group" aria-label={libelle}>
        {NUANCIER.map((c) => (
          <button key={c} type="button" className={`pm-pastille ${actuelle.toLowerCase() === c ? 'is-active' : ''}`}
            style={{ background: c }} onClick={() => onChange(c)} aria-label={c} title={c} />
        ))}
      </div>
      {valeur && (
        <button type="button" className="pm-defaut" onClick={() => onChange(null)} title={t('Couleur par défaut')}>
          <RotateCcw size={13} aria-hidden="true" /> {t('Défaut')}
        </button>
      )}
    </div>
  );
}

export default function PersonnaliserMenu({ ouvert, onFermer, sections, prefs, onEnregistrer }) {
  const [brouillon, setBrouillon] = useState(() => ({
    sections: sections.map((s) => s.id),
    items: Object.fromEntries(sections.map((s) => [s.id, s.items.map((i) => i.id)])),
    couleurs: { ...(prefs.couleurs || {}) },
    couleurBarre: prefs.couleurBarre || null,
  }));
  const [glisse, setGlisse] = useState(null);
  const [ouverte, setOuverte] = useState(null);

  const parId = Object.fromEntries(sections.map((s) => [s.id, s]));
  const itemDe = (sid, id) => parId[sid]?.items.find((i) => i.id === id);

  const deplacerSection = (de, vers) => setBrouillon((b) => ({ ...b, sections: deplacer(b.sections, de, vers) }));
  const deplacerItem = (sid, de, vers) => setBrouillon((b) => ({ ...b, items: { ...b.items, [sid]: deplacer(b.items[sid], de, vers) } }));
  const changerCouleur = (id, c) => setBrouillon((b) => {
    const couleurs = { ...b.couleurs };
    if (estCouleur(c)) couleurs[id] = c; else delete couleurs[id];
    return { ...b, couleurs };
  });

  const deposer = (sid, cible) => {
    if (!glisse || glisse.sid !== sid) return;
    const liste = brouillon.items[sid];
    deplacerItem(sid, liste.indexOf(glisse.id), liste.indexOf(cible));
    setGlisse(null);
  };

  const enregistrer = () => {
    onEnregistrer({
      sections: brouillon.sections,
      items: brouillon.items,
      couleurs: brouillon.couleurs,
      couleurBarre: estCouleur(brouillon.couleurBarre) ? brouillon.couleurBarre : null,
    });
    onFermer();
  };

  const reinitialiser = () => {
    onEnregistrer(PREFS_VIDES);
    onFermer();
  };

  return (
    <Modale
      ouvert={ouvert}
      onFermer={onFermer}
      icone={Palette}
      titre={t('Personnaliser le menu')}
      sousTitre={t('Changez l’ordre des modules et leurs couleurs. Ces réglages ne concernent que vous.')}
      taille="md"
      className="pm-modale"
      pied={(
        <div className="pm-pied">
          <button type="button" className="pm-lien" onClick={reinitialiser}>
            <RotateCcw size={14} aria-hidden="true" /> {t('Tout réinitialiser')}
          </button>
          <span className="pm-pied__espace" />
          <button type="button" className="cm-btn" onClick={onFermer}>{t('Annuler')}</button>
          <button type="button" className="cm-btn cm-btn--principal" onClick={enregistrer}>{t('Enregistrer')}</button>
        </div>
      )}
    >
      <section className="pm-bloc">
        <h3 className="pm-titre">{t('Couleur de la barre')}</h3>
        <div className="pm-barre">
          <span className="pm-apercu" style={{ background: brouillon.couleurBarre || couleurBarreParDefaut() }} aria-hidden="true" />
          <ChoixCouleur
            valeur={brouillon.couleurBarre}
            defaut={couleurBarreParDefaut()}
            onChange={(c) => setBrouillon((b) => ({ ...b, couleurBarre: c }))}
            libelle={t('Couleur de la barre')}
          />
        </div>
      </section>

      {brouillon.sections.map((sid, si) => (
        <section key={sid} className="pm-bloc">
          <div className="pm-section">
            <h3 className="pm-titre">{t(parId[sid]?.label || sid)}</h3>
            {brouillon.sections.length > 1 && (
              <span className="pm-fleches">
                <button type="button" onClick={() => deplacerSection(si, si - 1)} disabled={si === 0}
                  aria-label={t('Monter la section {nom}', { nom: t(parId[sid]?.label || sid) })}><ArrowUp size={14} /></button>
                <button type="button" onClick={() => deplacerSection(si, si + 1)} disabled={si === brouillon.sections.length - 1}
                  aria-label={t('Descendre la section {nom}', { nom: t(parId[sid]?.label || sid) })}><ArrowDown size={14} /></button>
              </span>
            )}
          </div>
          <ul className="pm-liste">
            {brouillon.items[sid].map((id, ii) => {
              const item = itemDe(sid, id);
              if (!item) return null;
              const couleur = brouillon.couleurs[id];
              const defaut = couleurParDefaut(id);
              const nom = t(item.label);
              return (
                <li
                  key={id}
                  className={`pm-item ${glisse?.id === id ? 'is-glisse' : ''}`}
                  draggable
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setGlisse({ sid, id }); }}
                  onDragOver={(e) => { if (glisse?.sid === sid) e.preventDefault(); }}
                  onDrop={(e) => { e.preventDefault(); deposer(sid, id); }}
                  onDragEnd={() => setGlisse(null)}
                >
                  <div className="pm-item__ligne">
                    <GripVertical size={16} className="pm-item__poignee" aria-hidden="true" />
                    <span className="pm-item__icone" style={{ color: couleur || defaut, background: `color-mix(in srgb, ${couleur || defaut} 12%, white)` }}>
                      {item.icon}
                    </span>
                    <span className="pm-item__nom">{nom}</span>
                    <button type="button" className="pm-item__teinte" style={{ background: couleur || defaut }}
                      onClick={() => setOuverte(ouverte === id ? null : id)} aria-expanded={ouverte === id}
                      aria-label={t('Changer la couleur de {nom}', { nom })} title={t('Changer la couleur')} />
                    <span className="pm-fleches">
                      <button type="button" onClick={() => deplacerItem(sid, ii, ii - 1)} disabled={ii === 0}
                        aria-label={t('Monter {nom}', { nom })}><ArrowUp size={14} /></button>
                      <button type="button" onClick={() => deplacerItem(sid, ii, ii + 1)} disabled={ii === brouillon.items[sid].length - 1}
                        aria-label={t('Descendre {nom}', { nom })}><ArrowDown size={14} /></button>
                    </span>
                  </div>
                  {ouverte === id && (
                    <ChoixCouleur valeur={couleur} defaut={defaut} onChange={(c) => changerCouleur(id, c)}
                      libelle={t('Couleur de {nom}', { nom })} />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Modale>
  );
}
