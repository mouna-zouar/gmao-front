import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Columns3, Eraser, Highlighter, Image as ImageIcon,
  IndentDecrease, IndentIncrease, Italic, List, ListOrdered, Loader2, Minus, Palette, Redo2, Rows3,
  Strikethrough, Table, Underline, Undo2,
} from 'lucide-react';
import { t } from '../../../i18n';
import { TYPE_HTML_GLISSE, echapperHtml, nettoyerHtml } from './editeurHtml';
import './RapportLibre.css';

const IMAGE_MAX = 2 * 1024 * 1024;

const STYLE_TABLE = 'border-collapse:collapse;width:100%;';
const STYLE_CELLULE = 'border:1px solid #94a3b8;padding:6px 8px;vertical-align:top;';

const BLOCS = [
  { v: 'P', l: 'Paragraphe' },
  { v: 'H1', l: 'Titre 1' },
  { v: 'H2', l: 'Titre 2' },
  { v: 'H3', l: 'Titre 3' },
  { v: 'BLOCKQUOTE', l: 'Citation' },
];
const TAILLES = [
  { v: '2', l: 'Petit' },
  { v: '3', l: 'Normal' },
  { v: '4', l: 'Moyen' },
  { v: '5', l: 'Grand' },
  { v: '6', l: 'Très grand' },
];

function etatSelection(el) {
  if (!el) return null;
  const sel = window.getSelection();
  if (!sel?.rangeCount || !el.contains(sel.anchorNode)) return null;
  const q = (c) => { try { return document.queryCommandState(c); } catch { return false; } };
  let b = '';
  try { b = String(document.queryCommandValue('formatBlock') || '').toUpperCase(); } catch { b = ''; }
  const noeud = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
  return {
    etat: {
      bold: q('bold'), italic: q('italic'), underline: q('underline'), strikeThrough: q('strikeThrough'),
      insertUnorderedList: q('insertUnorderedList'), insertOrderedList: q('insertOrderedList'),
      justifyLeft: q('justifyLeft'), justifyCenter: q('justifyCenter'), justifyRight: q('justifyRight'), justifyFull: q('justifyFull'),
    },
    bloc: BLOCS.some((x) => x.v === b) ? b : 'P',
    dansTable: !!noeud?.closest('td,th'),
  };
}

function Bouton({ icone: Icone, titre, actif, onClick, desactive }) {
  return (
    <button type="button" className={`rl-outil ${actif ? 'is-actif' : ''}`} title={titre} aria-label={titre} aria-pressed={actif || undefined}
      disabled={desactive} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      <Icone size={16} />
    </button>
  );
}

export default function EditeurRiche({
  editeurRef, insererRef, valeurInitiale, lectureSeule = false, chargement = false, onModifie, onErreur, onKeyDown,
  barreFin = null, label, dir = 'auto', variante = 'page', onDeposerFichiers = null,
}) {
  const interne = useRef(null);
  const editeur = editeurRef || interne;
  const fichierImage = useRef(null);
  const [etat, setEtat] = useState({});
  const [bloc, setBloc] = useState('P');
  const [tableOuverte, setTableOuverte] = useState(false);
  const [dimTable, setDimTable] = useState({ lignes: 3, colonnes: 3 });
  const [dansTable, setDansTable] = useState(false);

  useEffect(() => {
    if (valeurInitiale === undefined || !editeur.current) return;
    editeur.current.innerHTML = nettoyerHtml(valeurInitiale) || '<p><br></p>';
  }, [valeurInitiale, editeur]);

  const appliquerEtat = (r) => {
    if (!r) return;
    setEtat(r.etat);
    setBloc(r.bloc);
    setDansTable(r.dansTable);
  };
  const majEtat = () => appliquerEtat(etatSelection(editeur.current));

  const derniereSelection = useRef(null);
  useEffect(() => {
    const ecouter = () => {
      const sel = window.getSelection();
      if (sel?.rangeCount && editeur.current?.contains(sel.anchorNode)) derniereSelection.current = sel.getRangeAt(0).cloneRange();
      const r = etatSelection(editeur.current);
      if (!r) return;
      setEtat(r.etat);
      setBloc(r.bloc);
      setDansTable(r.dansTable);
    };
    document.addEventListener('selectionchange', ecouter);
    return () => document.removeEventListener('selectionchange', ecouter);
  }, [editeur]);

  const modifie = () => onModifie?.(editeur.current?.innerHTML || '');

  const cmd = (commande, valeur = null) => {
    if (lectureSeule) return;
    editeur.current?.focus();
    document.execCommand('styleWithCSS', false, commande === 'hiliteColor' || commande === 'foreColor');
    document.execCommand(commande, false, valeur);
    modifie();
    majEtat();
  };

  const inserer = (html) => cmd('insertHTML', html);

  const insererAuCurseur = (html) => {
    const el = editeur.current;
    if (lectureSeule || !el) return;
    el.focus();
    const sel = window.getSelection();
    const memorisee = derniereSelection.current;
    if ((!sel.rangeCount || !el.contains(sel.anchorNode)) && memorisee && el.contains(memorisee.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(memorisee);
    }
    if (!sel.rangeCount || !el.contains(sel.anchorNode)) {
      const fin = document.createRange();
      fin.selectNodeContents(el);
      fin.collapse(false);
      sel.removeAllRanges();
      sel.addRange(fin);
    }
    const range = sel.getRangeAt(0);
    range.deleteContents();
    const modeleHtml = document.createElement('template');
    modeleHtml.innerHTML = html;
    const fragment = modeleHtml.content;
    const noeuds = [...fragment.childNodes];
    if (!noeuds.length) return;
    const bloc = noeuds.some((n) => n.nodeType === 1 && /^(DIV|P|TABLE|UL|OL|H[1-6]|BLOCKQUOTE)$/.test(n.tagName));
    if (bloc) {
      let parent = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
      while (parent && parent.parentElement !== el && parent !== el) parent = parent.parentElement;
      if (parent && parent !== el) parent.after(fragment);
      else range.insertNode(fragment);
    } else {
      range.insertNode(fragment);
    }
    const dernier = noeuds[noeuds.length - 1];
    const apres = document.createRange();
    if (dernier.nodeType === 1 && /^(P|DIV)$/.test(dernier.tagName) && !dernier.classList.contains('rl-balise')) {
      apres.selectNodeContents(dernier);
      apres.collapse(true);
    } else {
      apres.setStartAfter(dernier);
      apres.collapse(true);
    }
    sel.removeAllRanges();
    sel.addRange(apres);
    modifie();
    majEtat();
  };

  useEffect(() => {
    if (insererRef) insererRef.current = insererAuCurseur;
  });

  // const survol = (e) => {
  //   if (lectureSeule || !e.dataTransfer?.types?.includes(TYPE_HTML_GLISSE)) return;
  //   e.preventDefault();
  //   e.dataTransfer.dropEffect = 'copy';
  // };
  const survol = (e) => {
    const types = e.dataTransfer?.types || [];
    if (lectureSeule || !(types.includes(TYPE_HTML_GLISSE) || (onDeposerFichiers && types.includes('Files')))) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const placerAuPoint = (e) => {
    let r = null;
    if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(e.clientX, e.clientY);
    else if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(e.clientX, e.clientY);
      if (p) {
        r = document.createRange();
        r.setStart(p.offsetNode, p.offset);
        r.collapse(true);
      }
    }
    return r && editeur.current?.contains(r.startContainer) ? r : null;
  };

  const deposerFichiers = async (e) => {
    e.preventDefault();
    const fichiers = [...e.dataTransfer.files];
    const r = placerAuPoint(e);
    const html = await onDeposerFichiers(fichiers);
    if (!html) return;
    editeur.current?.focus();
    if (r) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    }
    insererAuCurseur(html);
  };

  const deposer = (e) => {
    if (!lectureSeule && onDeposerFichiers && e.dataTransfer?.files?.length && !e.dataTransfer.types.includes(TYPE_HTML_GLISSE)) {
      deposerFichiers(e);
      return;
    }
    const html = e.dataTransfer?.getData(TYPE_HTML_GLISSE);
    if (lectureSeule || !html) return;
    e.preventDefault();
    let r = null;
    if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(e.clientX, e.clientY);
    else if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(e.clientX, e.clientY);
      if (p) {
        r = document.createRange();
        r.setStart(p.offsetNode, p.offset);
        r.collapse(true);
      }
    }
    editeur.current?.focus();
    if (r && editeur.current?.contains(r.startContainer)) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    }
    insererAuCurseur(html);
  };

  const insererTable = () => {
    const nl = Math.min(Math.max(Number(dimTable.lignes) || 1, 1), 30);
    const nc = Math.min(Math.max(Number(dimTable.colonnes) || 1, 1), 10);
    const entete = `<tr>${Array.from({ length: nc }, () => `<th style="${STYLE_CELLULE}background:#f1f5f9;"><br></th>`).join('')}</tr>`;
    const corps = Array.from({ length: nl - 1 }, () => `<tr>${Array.from({ length: nc }, () => `<td style="${STYLE_CELLULE}"><br></td>`).join('')}</tr>`).join('');
    inserer(`<table data-rl-nouveau="1" style="${STYLE_TABLE}"><tbody>${entete}${corps}</tbody></table><p><br></p>`);
    const table = editeur.current?.querySelector('table[data-rl-nouveau]');
    if (table) {
      table.removeAttribute('data-rl-nouveau');
      const r = document.createRange();
      r.selectNodeContents(table.querySelector('th,td'));
      r.collapse(true);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    }
    setTableOuverte(false);
  };

  const celluleCourante = () => {
    const sel = window.getSelection();
    if (!sel?.rangeCount) return null;
    const n = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
    const c = n?.closest('td,th');
    return c && editeur.current?.contains(c) ? c : null;
  };

  const ajouterLigne = () => {
    const c = celluleCourante();
    if (!c) return;
    const tr = c.parentElement;
    const nouvelle = document.createElement('tr');
    [...tr.children].forEach(() => {
      const td = document.createElement('td');
      td.setAttribute('style', STYLE_CELLULE);
      td.innerHTML = '<br>';
      nouvelle.appendChild(td);
    });
    tr.after(nouvelle);
    modifie();
  };

  const ajouterColonne = () => {
    const c = celluleCourante();
    if (!c) return;
    const index = [...c.parentElement.children].indexOf(c);
    c.closest('table').querySelectorAll('tr').forEach((tr) => {
      const ref = tr.children[index];
      const nouvelle = document.createElement(ref?.tagName === 'TH' ? 'th' : 'td');
      nouvelle.setAttribute('style', ref?.getAttribute('style') || STYLE_CELLULE);
      nouvelle.innerHTML = '<br>';
      if (ref) ref.after(nouvelle); else tr.appendChild(nouvelle);
    });
    modifie();
  };

  const choisirImage = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { onErreur?.(t('Choisissez une image.')); return; }
    if (f.size > IMAGE_MAX) { onErreur?.(t('Image trop lourde (2 Mo au maximum).')); return; }
    const lecteur = new FileReader();
    lecteur.onload = () => inserer(`<img src="${lecteur.result}" alt="${echapperHtml(f.name)}" style="max-width:100%;height:auto;">`);
    lecteur.readAsDataURL(f);
  };

  return (
    <div className={`rl-editeur rl-editeur--${variante}`}>
      {!lectureSeule && (
        <div className="rl-barre" role="toolbar" aria-label={t('Mise en forme')}>
          <div className="rl-groupe">
            <Bouton icone={Undo2} titre={t('Annuler')} onClick={() => cmd('undo')} />
            <Bouton icone={Redo2} titre={t('Rétablir')} onClick={() => cmd('redo')} />
          </div>
          <div className="rl-groupe">
            <select className="rl-select" value={bloc} aria-label={t('Style du paragraphe')}
              onChange={(e) => cmd('formatBlock', e.target.value)}>
              {BLOCS.map((b) => <option key={b.v} value={b.v}>{t(b.l)}</option>)}
            </select>
            <select className="rl-select rl-select--court" defaultValue="" aria-label={t('Taille du texte')}
              onChange={(e) => { if (e.target.value) cmd('fontSize', e.target.value); e.target.value = ''; }}>
              <option value="" disabled>{t('Taille')}</option>
              {TAILLES.map((x) => <option key={x.v} value={x.v}>{t(x.l)}</option>)}
            </select>
          </div>
          <div className="rl-groupe">
            <Bouton icone={Bold} titre={t('Gras')} actif={etat.bold} onClick={() => cmd('bold')} />
            <Bouton icone={Italic} titre={t('Italique')} actif={etat.italic} onClick={() => cmd('italic')} />
            <Bouton icone={Underline} titre={t('Souligné')} actif={etat.underline} onClick={() => cmd('underline')} />
            <Bouton icone={Strikethrough} titre={t('Barré')} actif={etat.strikeThrough} onClick={() => cmd('strikeThrough')} />
            <label className="rl-outil rl-couleur" title={t('Couleur du texte')} onMouseDown={(e) => e.preventDefault()}>
              <Palette size={16} />
              <input type="color" aria-label={t('Couleur du texte')} defaultValue="#c2410c" onChange={(e) => cmd('foreColor', e.target.value)} />
            </label>
            <label className="rl-outil rl-couleur" title={t('Surligner')} onMouseDown={(e) => e.preventDefault()}>
              <Highlighter size={16} />
              <input type="color" aria-label={t('Surligner')} defaultValue="#fef08a" onChange={(e) => cmd('hiliteColor', e.target.value)} />
            </label>
            <Bouton icone={Eraser} titre={t('Effacer la mise en forme')} onClick={() => cmd('removeFormat')} />
          </div>
          <div className="rl-groupe">
            <Bouton icone={List} titre={t('Liste à puces')} actif={etat.insertUnorderedList} onClick={() => cmd('insertUnorderedList')} />
            <Bouton icone={ListOrdered} titre={t('Liste numérotée')} actif={etat.insertOrderedList} onClick={() => cmd('insertOrderedList')} />
            <Bouton icone={IndentDecrease} titre={t('Diminuer le retrait')} onClick={() => cmd('outdent')} />
            <Bouton icone={IndentIncrease} titre={t('Augmenter le retrait')} onClick={() => cmd('indent')} />
          </div>
          <div className="rl-groupe">
            <Bouton icone={AlignLeft} titre={t('Aligner à gauche')} actif={etat.justifyLeft} onClick={() => cmd('justifyLeft')} />
            <Bouton icone={AlignCenter} titre={t('Centrer')} actif={etat.justifyCenter} onClick={() => cmd('justifyCenter')} />
            <Bouton icone={AlignRight} titre={t('Aligner à droite')} actif={etat.justifyRight} onClick={() => cmd('justifyRight')} />
            <Bouton icone={AlignJustify} titre={t('Justifier')} actif={etat.justifyFull} onClick={() => cmd('justifyFull')} />
          </div>
          <div className="rl-groupe rl-groupe--table">
            <Bouton icone={Table} titre={t('Insérer un tableau')} actif={tableOuverte} onClick={() => setTableOuverte((o) => !o)} />
            <Bouton icone={Rows3} titre={t('Ajouter une ligne')} desactive={!dansTable} onClick={ajouterLigne} />
            <Bouton icone={Columns3} titre={t('Ajouter une colonne')} desactive={!dansTable} onClick={ajouterColonne} />
            <Bouton icone={Minus} titre={t('Ligne horizontale')} onClick={() => cmd('insertHorizontalRule')} />
            <Bouton icone={ImageIcon} titre={t('Insérer une image')} onClick={() => fichierImage.current?.click()} />
            <input ref={fichierImage} type="file" accept="image/*" hidden onChange={choisirImage} />
            {tableOuverte && (
              <div className="rl-popover" role="dialog" aria-label={t('Insérer un tableau')}>
                <label>{t('Lignes')}<input type="number" min="1" max="30" value={dimTable.lignes} onChange={(e) => setDimTable((d) => ({ ...d, lignes: e.target.value }))} /></label>
                <label>{t('Colonnes')}<input type="number" min="1" max="10" value={dimTable.colonnes} onChange={(e) => setDimTable((d) => ({ ...d, colonnes: e.target.value }))} /></label>
                <button type="button" className="rl-btn rl-btn--principal" onMouseDown={(e) => e.preventDefault()} onClick={insererTable}>{t('Insérer')}</button>
              </div>
            )}
          </div>
          {barreFin && <span className="rl-espace" />}
          {barreFin && <div className="rl-groupe">{barreFin}</div>}
        </div>
      )}

      <div className="rl-page-cadre">
        {chargement && <div className="rl-chargement"><Loader2 size={20} className="spinner" /></div>}
        <div
          ref={editeur}
          className="rl-page"
          contentEditable={!lectureSeule && !chargement}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={label}
          dir={dir}
          spellCheck
          onInput={modifie}
          onDragOver={survol}
          onDrop={deposer}
          onKeyDown={onKeyDown}
          onKeyUp={majEtat}
          onMouseUp={majEtat}
        />
      </div>
    </div>
  );
}
