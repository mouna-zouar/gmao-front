import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DROITS, useDroits } from '../../../constants/privileges';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowLeft, Boxes, Check, CalendarClock, ChevronDown, ChevronRight, Coins, Download, FileText, Gauge, History,
  Cable, Image as IconeImage, LayoutList, Info, Loader2, Network, Paperclip, Plus, Printer, QrCode, ScanSearch, ShieldCheck, Sparkles, Trash2, Upload, Wrench, X,
} from 'lucide-react';
import equipementService from '../../../services/equipementService';
import equipementArticleService from '../../../services/equipementArticleService';
import bonMaintenanceRapportService from '../../../services/bonMaintenanceRapportService';
import authService from '../../../services/Authservice';
import etatEquipementService from '../../../services/Etatequipementservice';
import { exporterHistoriquePDF } from '../Etatequipement/historiquePdf';
import { Badge, Onglets, Pagination } from '../../commun';
import ReclamationModal from '../../ui/modals/Reclamationmodal';
import ReclamationCreeeModal from '../../ui/modals/ReclamationCreeeModal';
import BonMaintenanceDetails from '../bonmaintenance/BonMaintenanceDetailsDiffere';
import { imprimerEtiquettes, qrSvg } from './qrEtiquettes';
import EquipementConnexion from './EquipementConnexion';
import EquipementLiaisonAgent from './EquipementLiaisonAgent';
import EquipementIdentite from './EquipementIdentite';
import EquipementModele from './EquipementModele';
import EquipementMaintenanceConditionnelle from './EquipementMaintenanceConditionnelle';
import EquipementArticles from './EquipementArticles';
import EquipementPreventif from './EquipementPreventif';
// import { PositionEquipement } from './Arborescence';
import {
  CATEGORIES_DOCUMENT, CRITICITES, ETATS_BON, ETATS_EQUIPEMENT, ETATS_RECLAMATION,
  dateCourte, duree, garantieEnClair, montant, taille,
} from './equipementLibelles';
import { t, tp } from '../../../i18n';
import { CRITICITE_OPTIONS, CRITICITE_DEFAUT } from '../../../constants/Criticite';
import liaisonAgentService from '../../../services/liaisonAgentService';
import { etatConnexion } from './etatConnexion';
import './Equipements.css';
import './EquipementFiche.css';
import './EquipementArticles.css';
import { useAppDispatch } from '../../../store/hooks';
import { choisirEquipementAssistant } from '../../../store/assistantSlice';
import { commePage, obtenirServices } from '../../../store/referentiels';
import { useExecuter } from '../../../store/hooks';
import { reclamations as moduleReclamations } from '../../../store/modules/reclamations';
// import ConseilRenouvellement from '../../commun/decision/ConseilRenouvellement';

function Pastille({ ton = 'neutre', children }) {
  return <span className={`eq-pastille eq-ton--${ton}`}>{children}</span>;
}

const TON_ETAT_FRISE = { ok: 'vert', alerte: 'rouge', action: 'bleu', vert: 'vert', succes: 'vert', rouge: 'rouge', danger: 'rouge', orange: 'orange', ambre: 'orange', attention: 'orange', bleu: 'bleu', info: 'bleu', violet: 'violet', gris: 'gris', neutre: 'gris' };

function evenementsEquipement({ identite, garantie, transitions, pannes, reclamations }) {
  const l = [];
  if (identite.dateExploitation) l.push({ cle: 'service', date: identite.dateExploitation, ton: 'bleu', icone: Check, titre: t('Mise en service') });
  if (garantie?.debut) l.push({ cle: 'g-debut', date: garantie.debut, ton: 'orange', icone: ShieldCheck, titre: t('Début de garantie') });
  if (garantie?.fin) l.push({ cle: 'g-fin', date: garantie.fin, ton: 'orange', icone: ShieldCheck, titre: t('Fin de garantie') });
  (transitions || []).forEach((x) => {
    const apres = ETATS_EQUIPEMENT[x.etatNouveau];
    l.push({ cle: `e-${x.id}`, date: x.dateTransition, ton: TON_ETAT_FRISE[apres?.ton] || 'gris', icone: Activity,
      titre: apres ? t(apres.label) : x.etatNouveau, texte: [x.bonMaintenanceNum, x.motif].filter(Boolean).join(' · ') });
  });
  (pannes || []).forEach((p) => l.push({ cle: `p-${p.id}`, date: p.dateCreation, ton: 'rouge', icone: Wrench,
    titre: p.num || `#${p.id}`, texte: p.titre, bonId: p.id }));
  (reclamations || []).forEach((r) => l.push({ cle: `r-${r.id}`, date: r.date, ton: 'violet', icone: AlertTriangle,
    titre: r.num || `#${r.id}`, texte: r.description }));
  return l.filter((x) => x.date).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function ChronologieEquipement({ evenements, onOuvrirBon }) {
  const [tout, setTout] = useState(false);
  const visibles = tout ? evenements : evenements.slice(0, 8);
  return (
    <aside className="eqf-frise" aria-label={t('Chronologie')}>
      <h3 className="eqf-frise__titre"><History size={16} aria-hidden="true" /> {t('Chronologie')}<span className="eqf-compte">{evenements.length}</span></h3>
      {evenements.length === 0 ? <p className="eq-vide-texte">{t('Aucun événement enregistré.')}</p> : (
        <ol>
          {visibles.map((e, i) => {
            const Ic = e.icone;
            const contenu = (
              <>
                <span className="eqf-frise__date">{dateCourte(e.date)}</span>
                <span className="eqf-frise__titre-ev">{e.titre}</span>
                {e.texte && <span className="eqf-frise__texte">{e.texte}</span>}
              </>
            );
            return (
              <li key={e.cle} className={`eqf-frise__ev eqf-frise--${e.ton}`} style={{ animationDelay: `${Math.min(i, 8) * 0.04}s` }}>
                <span className="eqf-frise__point" aria-hidden="true"><Ic size={12} strokeWidth={2.4} /></span>
                {e.bonId ? (
                  <button type="button" className="eqf-frise__corps eqf-frise__corps--lien" onClick={() => onOuvrirBon(e.bonId)}>{contenu}</button>
                ) : <div className="eqf-frise__corps">{contenu}</div>}
              </li>
            );
          })}
        </ol>
      )}
      {evenements.length > 8 && (
        <button type="button" className="eq-lien eqf-frise__plus" onClick={() => setTout((v) => !v)}>
          {tout ? t('Afficher moins') : t('Afficher les {n} événements', { n: evenements.length })}
        </button>
      )}
    </aside>
  );
}

function SousOngletsSupervision({ rubriques, initial }) {
  const [actif, setActif] = useState(initial || rubriques[0].cle);
  const [filtre, setFiltre] = useState(initial || null);
  const verrou = useRef(false);
  const minuteur = useRef(null);
  const cles = rubriques.map((r) => r.cle).join(',');
  useEffect(() => {
    const suivre = () => {
      if (verrou.current || filtre) return;
      const haut = (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--navbar-height'), 10) || 64) + 40;
      const liste = cles.split(',');
      let courant = liste[0];
      liste.forEach((c) => {
        const el = document.getElementById(`eqf-rub-${c}`);
        if (el && el.getBoundingClientRect().top <= haut) courant = c;
      });
      setActif(courant);
    };
    window.addEventListener('scroll', suivre, true);
    return () => window.removeEventListener('scroll', suivre, true);
  }, [cles, filtre]);
  useEffect(() => () => clearTimeout(minuteur.current), []);
  useEffect(() => {
    if (!initial) return;
    const el = document.getElementById(`eqf-rub-${initial}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [initial]);
  const aller = (cle) => {
    const suivant = filtre === cle ? null : cle;
    setFiltre(suivant);
    setActif(cle);
    verrou.current = true;
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => { verrou.current = false; }, 900);
  };
  const toutAfficher = () => {
    setFiltre(null);
    verrou.current = true;
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => { verrou.current = false; }, 900);
  };
  return (
    <div className="eqf-sous">
      <div className="eqf-sous__contenu">
        {rubriques.map((r) => (
          <div key={r.cle} id={`eqf-rub-${r.cle}`} hidden={filtre && filtre !== r.cle}
            className={`eqf-sous__rub${!filtre && r.cle === actif ? ' is-choisi' : ''}`}>{r.contenu}</div>
        ))}
      </div>
      <nav className="eqf-sous__menu" aria-label={t('Connexion et compteurs')}>
        <button type="button" className={`eqf-sous__btn eqf-sous__btn--tout${!filtre ? ' is-actif' : ''}`} onClick={toutAfficher}>
          <span className="eqf-sous__num"><LayoutList size={13} aria-hidden="true" /></span>
          <span className="eqf-sous__textes">
            <span className="eqf-sous__label">{t('Tout afficher')}</span>
            <small>{t('Les {n} parties', { n: rubriques.length })}</small>
          </span>
        </button>
        {rubriques.map((r, i) => {
          const Ic = r.icone;
          return (
            <button key={r.cle} type="button" className={`eqf-sous__btn${filtre === r.cle ? ' is-actif' : !filtre && r.cle === actif ? ' is-vu' : ''}`}
              aria-current={filtre === r.cle ? 'true' : undefined} onClick={() => aller(r.cle)}>
              <span className="eqf-sous__num">{i + 1}</span>
              <Ic size={17} aria-hidden="true" />
              <span className="eqf-sous__textes">
                <span className="eqf-sous__label">{r.label}</span>
                <small>{r.aide}</small>
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function Bloc({ titre, icone: Icone, action, children }) {
  return (
    <section className="eq-bloc">
      <header className="eq-bloc-entete">
        <h2>{Icone && <Icone size={18} />} {titre}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

// Bloc qu'on peut replier ; l'état (ouvert / fermé) est retenu dans le navigateur
// ouvrirSi : paramètre d'adresse qui force l'ouverture (ex. liaison pré-remplie depuis la supervision)
// function BlocRepliable({ cle, ouvrirSi, titre, icone: Icone, action, children }) {
function BlocRepliable({ titre, icone: Icone, action, children }) {
  // const stockage = `gmao.fiche.bloc.${cle}`;
  // const [ouvert, setOuvert] = useState(() => {
  //   if (ouvrirSi && new URLSearchParams(window.location.search).has(ouvrirSi)) return true;
  //   try { return localStorage.getItem(stockage) !== '0'; } catch { return true; }
  // });
  // const basculer = () => setOuvert((o) => { try { localStorage.setItem(stockage, o ? '0' : '1'); } catch { /* stockage indisponible */ } return !o; });
  const [ouvert, setOuvert] = useState(true);
  const basculer = () => setOuvert((o) => !o);
  return (
    <section className={`eq-bloc eq-bloc--repliable${ouvert ? '' : ' is-replie'}`}>
      <header className="eq-bloc-entete">
        <button type="button" className="eq-bloc-bascule" onClick={basculer} aria-expanded={ouvert}
          title={ouvert ? t('Replier') : t('Déplier')}>
          <ChevronDown size={17} className="eq-bloc-chevron" aria-hidden="true" />
          <h2>{Icone && <Icone size={18} />} {titre}</h2>
        </button>
        {ouvert && action}
      </header>
      {ouvert && children}
    </section>
  );
}

const BlocConnexionReseau = (props) => <BlocRepliable cle="connexion-reseau" {...props} />;
const BlocLiaisonAgent = (props) => <BlocRepliable cle="liaison-agent" ouvrirSi="liaisonPort" {...props} />;
const BlocMaintenanceConditionnelle = (props) => <BlocRepliable cle="maintenance-conditionnelle" {...props} />;

function ModaleEtiquette({ identite, onClose }) {
  const [svg, setSvg] = useState('');
  useEffect(() => { qrSvg(identite.id).then(setSvg); }, [identite.id]);
  useEffect(() => {
    const echap = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  }, [onClose]);

  return (
    <div className="eq-modale-fond" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="eq-modale" role="dialog" aria-modal="true" aria-labelledby="eq-etiquette-titre">
        <header className="eq-modale-entete">
          <h2 id="eq-etiquette-titre"><QrCode size={20} /> {t('Étiquette QR')}</h2>
          <button type="button" className="eq-ico" onClick={onClose} aria-label={t('Fermer')}><X size={18} /></button>
        </header>
        <div className="eq-etiquette-apercu">
          <div className="eq-etiquette-qr" dangerouslySetInnerHTML={{ __html: svg }} />
          <div className="eq-etiquette-texte">
            <strong>{identite.designation}</strong>
            {[identite.marque, identite.modele].filter(Boolean).length > 0 && <span>{[identite.marque, identite.modele].filter(Boolean).join(' ')}</span>}
            <span className="eq-mono">{identite.numPiece || identite.codeBarre || `#${identite.id}`}</span>
            <em>{t('Scannez pour signaler une panne')}</em>
          </div>
        </div>
        <p className="eq-modale-aide">
          {t('Collez l’étiquette sur l’appareil. Avec l’appareil photo d’un téléphone, le QR code ouvre cette fiche.')}
        </p>
        <p className="eq-modale-lien eq-mono">{equipementService.urlFiche(identite.id)}</p>
        <footer className="eq-modale-pied">
          <button type="button" className="eq-bouton eq-bouton--clair" onClick={() => imprimerEtiquettes(Array(21).fill(identite))}>
            {t('Imprimer une planche (21)')}
          </button>
          <button type="button" className="eq-bouton" onClick={() => imprimerEtiquettes([identite])}>
            <Printer size={17} /> {t('Imprimer l’étiquette')}
          </button>
        </footer>
      </div>
    </div>
  );
}

function QrEnTete({ identite }) {
  const [svg, setSvg] = useState('');
  useEffect(() => { qrSvg(identite.id).then(setSvg).catch(() => setSvg('')); }, [identite.id]);
  return (
    <button type="button" className="eqf-qr" onClick={() => imprimerEtiquettes([identite])}
      title={t('Imprimer l’étiquette')} aria-label={t('Imprimer l’étiquette')}>
      <span className="eqf-qr__code" dangerouslySetInnerHTML={{ __html: svg }} />
      <span className="eqf-qr__texte"><Printer size={12} aria-hidden="true" /> {t('Imprimer')}</span>
    </button>
  );
}

function Documents({ equipementId, documents, onChange, peutModifier = true }) {
  const [ouvert, setOuvert] = useState(false);
  const [fichier, setFichier] = useState(null);
  const [titre, setTitre] = useState('');
  const [categorie, setCategorie] = useState('MANUEL');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [aSupprimer, setASupprimer] = useState(null);
  const [etape, setEtape] = useState('saisie');
  const [apercu, setApercu] = useState(null);
  const champFichier = useRef(null);

  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu); }, [apercu]);

  const choisirFichier = (f) => {
    setFichier(f);
    setApercu(f && (f.type.startsWith('image/') || f.type === 'application/pdf') ? URL.createObjectURL(f) : null);
    if (f && !titre) setTitre(f.name.replace(/\.[^.]+$/, ''));
  };

  const fermerFormulaire = () => {
    setOuvert(false);
    setEtape('saisie');
    choisirFichier(null);
    setTitre('');
    setErreur('');
  };

  const envoyer = async (e) => {
    e.preventDefault();
    if (!fichier) return;
    if (etape === 'saisie') { setEtape('verification'); return; }
    setEnvoi(true);
    setErreur('');
    try {
      await equipementService.ajouterDocument(equipementId, fichier, { titre: titre.trim(), categorie });
      fermerFormulaire();
      onChange();
    } catch (err) {
      setErreur(err?.response?.data?.message || t('Le document n’a pas pu être envoyé.'));
    } finally {
      setEnvoi(false);
    }
  };

  const supprimer = async (id) => {
    try {
      await equipementService.supprimerDocument(id);
      setASupprimer(null);
      onChange();
    } catch {
      setErreur(t('Le document n’a pas pu être supprimé.'));
    }
  };

  return (
    <Bloc
      titre={t('Documents')}
      icone={Paperclip}
      action={!ouvert && peutModifier && (
        // <button type="button" className="eq-lien" onClick={() => setOuvert(true)}>
        //   <Upload size={15} /> {t('Ajouter')}
        // </button>
        <button type="button" className="eqa-btn eqa-btn--plein" onClick={() => setOuvert(true)}>
          <Plus size={16} aria-hidden="true" /> {t('Ajouter un document')}
        </button>
      )}
    >
      {ouvert && (
        <form className="eq-doc-form" onSubmit={envoyer}>
          <ol className="eq-doc-etapes" aria-label={t('Étapes')}>
            <li className={etape === 'saisie' ? 'est-active' : 'est-faite'}>
              <span>{etape === 'saisie' ? '1' : <Check size={12} />}</span> {t('Document')}
            </li>
            <li className={etape === 'verification' ? 'est-active' : ''}><span>2</span> {t('Vérification')}</li>
          </ol>

          {etape === 'saisie' ? (
            <>
              <button type="button" className={`eq-depot ${fichier ? 'a-fichier' : ''}`} onClick={() => champFichier.current?.click()}>
                <Upload size={18} />
                <span>{fichier ? fichier.name : t('Choisir un fichier (PDF, image, Word, Excel — 20 Mo max.)')}</span>
              </button>
              <input
                ref={champFichier}
                type="file"
                hidden
                accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.txt"
                onChange={(e) => choisirFichier(e.target.files?.[0] || null)}
              />
              <label>
                {t('Titre')}
                <input value={titre} onChange={(e) => setTitre(e.target.value)} />
              </label>
              <label>
                {t('Catégorie')}
                <select value={categorie} onChange={(e) => setCategorie(e.target.value)}>
                  {Object.entries(CATEGORIES_DOCUMENT).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
                </select>
              </label>
            </>
          ) : (
            <div className="eq-doc-verif">
              {apercu && (fichier?.type === 'application/pdf'
                ? <iframe className="eq-doc-apercu" src={apercu} title={fichier.name} />
                : <img className="eq-doc-apercu" src={apercu} alt={titre || fichier?.name} />)}
              <dl className="eq-doc-recap">
                <div><dt>{t('Fichier')}</dt><dd>{fichier?.name}</dd></div>
                <div><dt>{t('Taille')}</dt><dd>{taille(fichier?.size) || '—'}</dd></div>
                <div><dt>{t('Titre')}</dt><dd>{titre.trim() || fichier?.name}</dd></div>
                <div><dt>{t('Catégorie')}</dt><dd>{t(CATEGORIES_DOCUMENT[categorie] || 'Autre')}</dd></div>
              </dl>
            </div>
          )}

          <div className="eq-doc-form-actions">
            {etape === 'saisie' ? (
              <button type="button" className="eq-bouton eq-bouton--clair" onClick={fermerFormulaire}>{t('Annuler')}</button>
            ) : (
              <button type="button" className="eq-bouton eq-bouton--clair" onClick={() => setEtape('saisie')} disabled={envoi}>{t('Modifier')}</button>
            )}
            <button type="submit" className="eq-bouton" disabled={!fichier || envoi}>
              {envoi && <Loader2 size={16} className="eq-tourne" />} {etape === 'saisie' ? t('Suivant') : <><Check size={16} /> {t('Valider et ajouter')}</>}
            </button>
          </div>
        </form>
      )}
      {erreur && <p className="eq-erreur" role="alert">{erreur}</p>}

      {documents.length === 0 && !ouvert ? (
        <p className="eq-vide-texte">{t('Aucun document : ajoutez le manuel, les certificats d’étalonnage ou les rapports.')}</p>
      ) : (
        <ul className="eq-docs">
          {documents.map((d) => {
            const Icone = d.typeMime?.startsWith('image/') ? IconeImage : FileText;
            return (
              <li key={d.id}>
                <a className="eq-doc" href={equipementService.urlDocument(d.id)} target="_blank" rel="noopener noreferrer">
                  <span className="eq-doc-icone"><Icone size={17} /></span>
                  <span className="eq-doc-texte">
                    <strong>{d.titre}</strong>
                    {/* <span>{[t(CATEGORIES_DOCUMENT[d.categorie] || 'Autre'), taille(d.taille), dateCourte(d.dateAjout), d.ajouteParNom].filter(Boolean).join(' – ')}</span> */}
                    <span>{[t(CATEGORIES_DOCUMENT[d.categorie] || 'Autre'), d.bonNum ? t('Bon {num}', { num: d.bonNum }) : null, taille(d.taille), dateCourte(d.dateAjout), d.ajouteParNom].filter(Boolean).join(' – ')}</span>
                  </span>
                </a>
                {aSupprimer === d.id ? (
                  <span className="eq-doc-confirmer">
                    <button type="button" className="eq-lien eq-lien--alerte" onClick={() => supprimer(d.id)}>{t('Supprimer')}</button>
                    <button type="button" className="eq-lien" onClick={() => setASupprimer(null)}>{t('Annuler')}</button>
                  </span>
                ) : peutModifier && (
                  <button type="button" className="eq-ico" onClick={() => setASupprimer(d.id)} aria-label={t('Supprimer « {nom} »', { nom: d.titre })}>
                    <Trash2 size={16} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Bloc>
  );
}

const BADGE = { ok: 'vert', alerte: 'rouge', attention: 'ambre', info: 'bleu', action: 'teal', neutre: 'gris' };

function Puce({ ton, children }) {
  return (
    <span className="eqf-puce">
      <span className={`eqf-puce__point is-${ton || 'gris'}`} aria-hidden="true" />
      {children}
    </span>
  );
}

function Ligne({ label, children, mono }) {
  return (
    <div className="eqf-ligne">
      <dt>{label}</dt>
      <dd className={mono ? 'eq-mono' : undefined}>{children ?? '—'}</dd>
    </div>
  );
}

export default function EquipementFiche() {
  const executer = useExecuter();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const retour = () => {
    if (location.key !== 'default') navigate(-1);
    else navigate('/equipements');
  };
  const [fiche, setFiche] = useState(null);
  const [criticiteEnCours, setCriticiteEnCours] = useState(false);
  // connexion réseau et liaisons d'agent : badge dans l'en-tête de la fiche
  const [connexionEtat, setConnexionEtat] = useState(null);
  // criticité modifiée ici (la liste des équipements l'affiche en lecture seule)
  const changerCriticite = async (valeur) => {
    if (!fiche?.identite?.id) return;
    setCriticiteEnCours(true);
    try {
      const maj = await etatEquipementService.definirCriticite(fiche.identite.id, valeur);
      setFiche((f) => ({ ...f, etat: { ...(f?.etat || {}), criticite: maj?.criticite ?? valeur } }));
    } catch (err) {
      console.error('[GMAO équipements] Criticité :', err);
    } finally {
      setCriticiteEnCours(false);
    }
  };
  const [statut, setStatut] = useState('chargement');
  const [etiquette, setEtiquette] = useState(false);
  const [signaler, setSignaler] = useState(false);
  const dispatch = useAppDispatch();
  const [bonOuvert, setBonOuvert] = useState(null);
  const [reclamationCreee, setReclamationCreee] = useState(null);
  const [nomService, setNomService] = useState(null);
  const [transitions, setTransitions] = useState(null);
  // const [position, setPosition] = useState(null);
  const [position] = useState(null);
  const [maintenant] = useState(() => Date.now());
  const connecte = !!(authService.getCurrentUser() && authService.getSessionId());
  const aDroit = useDroits();
  const peutModifier = connecte && aDroit(DROITS.EQUIPEMENT_MODIFIER);
  // const onglet = params.get('onglet') || 'infos';
  const onglet = params.get('onglet') === 'reclamations' ? 'pannes' : (params.get('onglet') || 'infos');
  const [pagePannes, setPagePannes] = useState(0);
  const [taillePannes, setTaillePannes] = useState(5);
  const [pageRec, setPageRec] = useState(0);
  const [tailleRec, setTailleRec] = useState(5);
  const [pageEtats, setPageEtats] = useState(0);
  const [tailleEtats, setTailleEtats] = useState(5);
  const [versionSupervision, setVersionSupervision] = useState(0);
  const changerOnglet = (cle) => setParams((p) => { const n = new URLSearchParams(p); n.set('onglet', cle); return n; }, { replace: true });

  const charger = useCallback(() => {
    equipementService.getFiche(id)
      .then((f) => { setFiche(f); setStatut('pret'); })
      .catch((err) => setStatut(err?.response?.status === 404 ? 'introuvable' : 'erreur'));
  }, [id]);

  useEffect(() => { charger(); }, [charger]);

  const [rapports, setRapports] = useState({});
  const idEquipementRapports = fiche?.identite?.id;
  useEffect(() => {
    if (idEquipementRapports == null || !connecte) return;
    let annule = false;
    bonMaintenanceRapportService.historiqueEquipement(idEquipementRapports)
      .then((liste) => { if (!annule) setRapports(Object.fromEntries(liste.map((r) => [r.bonMaintenanceId, r]))); })
      .catch(() => { if (!annule) setRapports({}); });
    return () => { annule = true; };
  }, [idEquipementRapports, connecte]);

  useEffect(() => {
    if (idEquipementRapports == null || !connecte) return undefined;
    let annule = false;
    Promise.all([
      equipementService.getConnexion(idEquipementRapports).catch(() => null),
      liaisonAgentService.parEquipement(idEquipementRapports).catch(() => []),
    ]).then(([cx, li]) => { if (!annule) setConnexionEtat(etatConnexion(cx, li)); });
    return () => { annule = true; };
  }, [idEquipementRapports, connecte]);

  const idService = fiche?.identite?.serviceId;
  useEffect(() => {
    if (idService == null || !connecte) return;
    obtenirServices().then(commePage)
      .then((d) => {
        const s = (d?.content ?? d ?? []).find((x) => Number(x.id) === Number(idService));
        setNomService(s ? (s.description || s.code) : null);
      })
      .catch((e) => console.error('[GMAO équipements] Services :', e));
  }, [idService, connecte]);

  useEffect(() => {
    // if (onglet !== 'etats' || idEquipementRapports == null || transitions || !connecte) return;
    if (!['infos', 'etats'].includes(onglet) || idEquipementRapports == null || transitions || !connecte) return;
    etatEquipementService.getHistorique(idEquipementRapports)
      .then((d) => setTransitions(d ?? []))
      .catch((e) => { console.error('[GMAO équipements] Historique d’état :', e); setTransitions([]); });
  }, [onglet, idEquipementRapports, transitions, connecte]);

  const fermerEtiquette = useCallback(() => setEtiquette(false), []);

  const idEquipement = fiche?.identite?.id;
  const nomEquipement = fiche?.identite?.designation;
  useEffect(() => {
    if (!connecte || idEquipement == null) return undefined;
    dispatch(choisirEquipementAssistant({ id: Number(idEquipement), nom: nomEquipement || `#${idEquipement}` }));
    return () => { dispatch(choisirEquipementAssistant(null)); };
  }, [connecte, idEquipement, nomEquipement, dispatch]);
  const [nbArticles, setNbArticles] = useState(null);
  useEffect(() => {
    if (idEquipement == null) return undefined;
    let actif = true;
    equipementArticleService.lister(idEquipement)
      .then((l) => { if (actif) setNbArticles(l.length); })
      .catch(() => {});
    return () => { actif = false; };
  }, [idEquipement]);
  const valeursReclamation = useMemo(() => (idEquipement == null ? null : {
    lotArticleImmobilistationId: idEquipement,
    immobilisation: { id: idEquipement, designation: nomEquipement },
  }), [idEquipement, nomEquipement]);

  const enregistrerReclamation = async (payload) => {
    const creee = await executer(moduleReclamations.actions.creer(payload));
    setSignaler(false);
    setReclamationCreee(creee || {});
    charger();
  };

  if (bonOuvert) {
    return <BonMaintenanceDetails bonMaintenance={bonOuvert} onBack={() => { setBonOuvert(null); charger(); }} />;
  }

  if (statut !== 'pret') {
    return (
      <main className="cl-page eq-theme eqf-page">
        <div className="eq-vide eq-vide--page">
          {statut === 'chargement' ? <Loader2 size={26} className="eq-tourne" /> : <AlertTriangle size={26} />}
          <p>
            {statut === 'chargement' ? t('Ouverture de la fiche…')
              : statut === 'introuvable' ? t('Cet équipement est introuvable. L’étiquette est peut-être ancienne.')
                : t('La fiche n’a pas pu être chargée. Vérifiez votre connexion puis réessayez.')}
          </p>
          {statut !== 'chargement' && (
            <Link to="/equipements" className="eq-bouton eq-bouton--clair">{t('Voir tous les équipements')}</Link>
          )}
        </div>
      </main>
    );
  }

  const { identite, etat, garantie, pannes, reclamations, preventif, documents, disponibilite: dispo, couts } = fiche;
  const etatDef = ETATS_EQUIPEMENT[etat?.etatActuel];
  const critDef = CRITICITES[etat?.criticite];
  const garantieTxt = garantieEnClair(garantie);
  const age = identite.dateExploitation
    ? Math.floor((maintenant - new Date(identite.dateExploitation).getTime()) / (365.25 * 24 * 3600 * 1000))
    : null;
  const garantiePct = garantie?.debut && garantie?.fin
    ? Math.min(100, Math.max(0, ((maintenant - new Date(garantie.debut)) / (new Date(garantie.fin) - new Date(garantie.debut))) * 100))
    : null;
  const preventifEnRetard = preventif.filter((p) => p.joursRestants != null && p.joursRestants < 0).length;
  const reclamationsOuvertes = reclamations.filter((r) => [0, 1, 5].includes(r.etat)).length;
  // const prochainPreventif = preventif.filter((p) => p.prochaineEcheance)
  // .sort((a, b) => String(a.prochaineEcheance).localeCompare(String(b.prochaineEcheance)))[0] || null;
  // const tauxDispo = dispo?.tauxDisponibilitePct != null ? Math.round(dispo.tauxDisponibilitePct * 10) / 10 : null;

  const onglets = [
    { cle: 'infos', label: t('Informations'), icone: Info },
    // { cle: 'pannes', label: t('Pannes'), icone: Wrench, n: pannes.length },
    // { cle: 'reclamations', label: t('Réclamations'), icone: AlertTriangle, n: reclamations.length, ton: reclamationsOuvertes ? 'rouge' : undefined },
    { cle: 'pannes', label: t('Pannes et réclamations'), icone: Wrench, n: pannes.length + reclamations.length, ton: reclamationsOuvertes ? 'rouge' : undefined },
    { cle: 'preventif', label: t('Préventif'), icone: CalendarClock, n: preventif.length, ton: preventifEnRetard ? 'rouge' : undefined },
    // ...(connecte ? [{ cle: 'etats', label: t('États'), icone: History }] : []),
    ...(peutModifier ? [{ cle: 'supervision', label: t('Connexion et compteurs'), icone: Network }] : []),
    { cle: 'articles', label: t('Articles'), icone: Boxes, n: nbArticles ?? undefined },
    { cle: 'documents', label: t('Documents'), icone: Paperclip, n: documents.length },
  ];
  const ongletActif = onglets.some((o) => o.cle === onglet) ? onglet : 'infos';

  // const demanderIa = () => {
  //   dispatch(choisirEquipementAssistant({ id: Number(identite.id ?? id), nom: identite.designation || `#${id}` }));
  //   window.dispatchEvent(new Event('gmao:assistant'));
  // };

  const exporterEtats = () => exporterHistoriquePDF({
    lotArticleImmobilistationId: identite.id, cibleNom: identite.designation, etatActuel: etat?.etatActuel, depuisLe: etat?.depuisLe,
  }, transitions || []);

  return (
    <main className="cl-page eq-theme eqf-page">
      <header className="eqf-entete">
        <div className="eqf-entete__gauche">
          <button type="button" className="eqf-retour" onClick={retour} title={t('Retour')} aria-label={t('Retour')}>
            <ArrowLeft size={18} strokeWidth={2.2} className="rtl-miroir" aria-hidden="true" />
          </button>
          <span className="eqf-retour__separateur" aria-hidden="true" />
          <span className="cl-entete__icone"><Boxes size={24} strokeWidth={2} aria-hidden="true" /></span>
          <div className="eqf-entete__texte">
            <h1>{identite.designation}</h1>
            <p>
              {[identite.marque, identite.modele].filter(Boolean).join(' ') || t('Marque et modèle non renseignés')}
              <span className="eq-mono"> · {identite.numPiece || identite.codeBarre || `#${identite.id}`}</span>
            </p>
            {/*
            <div className="eqf-badges">
              {etatDef && (
                <Badge ton={BADGE[etatDef.ton]}>
                  {t(etatDef.label)}{etat?.depuisLe ? ` · ${t('depuis le {date}', { date: dateCourte(etat.depuisLe) })}` : ''}
                </Badge>
              )}
              {critDef && <Badge ton={BADGE[critDef.ton]}>{t('Criticité : {c}', { c: t(critDef.label) })}</Badge>}
              <Badge ton={BADGE[garantieTxt.ton]}>{garantieTxt.texte}</Badge>
              {position?.degrade && <Badge ton={BADGE.attention}>{t('Dégradé')}</Badge>}
              {position?.parentArrete && <Badge ton={BADGE.attention}>{t('Impacté')}</Badge>}
              {connexionEtat && connexionEtat.cle !== 'AUCUNE' && (
                <button type="button" className="eqf-badge-connexion" onClick={peutModifier ? () => changerOnglet('supervision') : undefined}
                  title={[connexionEtat.detail, peutModifier ? t('Voir la connexion et les compteurs') : null].filter(Boolean).join(' — ') || undefined}>
                  <Badge ton={connexionEtat.ton}>
                    {connexionEtat.label}{connexionEtat.detail ? ` · ${connexionEtat.detail.split(' · ')[0]}` : ''}
                  </Badge>
                </button>
              )}
            </div>
            */}
            <div className="eqf-badges eqf-puces">
              {etatDef && (
                <Puce ton={BADGE[etatDef.ton]}>
                  {t(etatDef.label)}{etat?.depuisLe ? ` · ${t('depuis le {date}', { date: dateCourte(etat.depuisLe) })}` : ''}
                </Puce>
              )}
              {critDef && <Puce ton={BADGE[critDef.ton]}>{t('Criticité : {c}', { c: t(critDef.label) })}</Puce>}
              <Puce ton={BADGE[garantieTxt.ton]}>{garantieTxt.texte}</Puce>
              {position?.degrade && <Puce ton={BADGE.attention}>{t('Dégradé')}</Puce>}
              {position?.parentArrete && <Puce ton={BADGE.attention}>{t('Impacté')}</Puce>}
              {connexionEtat && connexionEtat.cle !== 'AUCUNE' && (
                <button type="button" className="eqf-badge-connexion" onClick={peutModifier ? () => changerOnglet('supervision') : undefined}
                  title={[connexionEtat.detail, peutModifier ? t('Voir la connexion et les compteurs') : null].filter(Boolean).join(' — ') || undefined}>
                  <Puce ton={connexionEtat.ton}>
                    {connexionEtat.label}{connexionEtat.detail ? ` · ${connexionEtat.detail.split(' · ')[0]}` : ''}
                  </Puce>
                </button>
              )}
            </div>
          </div>
        </div>
        {/* <div className="eqf-entete__actions"> */}
        {/* <button type="button" className="cl-action" onClick={retour}> */}
        {/* <ArrowLeft size={18} className="rtl-miroir" /> <span>{t('Retour')}</span> */}
        {/* </button> */}
        {/* {(!connecte || aDroit(DROITS.EQUIPEMENT_ETIQUETTES)) && ( */}
        {/* <button type="button" className="cl-action cl-action--teal" onClick={() => setEtiquette(true)}> */}
        {/* <QrCode size={18} /> <span>{t('Étiquette QR')}</span> */}
        {/* </button> */}
        {/* )} */}
        {/* {connecte && ( */}
        {/* <button type="button" className="cl-action cl-action--violet" onClick={demanderIa}> */}
        {/* <Sparkles size={18} /> <span>{t('Demander à l’IA')}</span> */}
        {/* <Sparkles size={18} /> <span>{t('Demander à l’assistant')}</span> */}
        {/* </button> */}
        {/* )} */}
        {/* {connecte ? ( */}
        {/* <button type="button" className="cl-action eqf-signaler" onClick={() => setSignaler(true)}> */}
        {/* <AlertTriangle size={18} /> <span>{t('Signaler une panne')}</span> */}
        {/* </button> */}
        {/* ) : ( */}
        {/* <button type="button" className="cl-action eqf-signaler" onClick={() => navigate(`/login?retour=${encodeURIComponent(`/equipement/${id}`)}`)}> */}
        {/* <LogIn size={18} /> <span>{t('Se connecter pour signaler une panne')}</span> */}
        {/* </button> */}
        {/* )} */}
        {/* </div> */}
        <div className="eqf-entete__actions">
          {(!connecte || aDroit(DROITS.EQUIPEMENT_ETIQUETTES)) && <QrEnTete identite={identite} />}
        </div>
      </header>

      {/* <ConseilRenouvellement equipementId={Number(id) || null} /> */}

      {!identite.complet && (
        <p className="eq-avertissement">{t('La liste des équipements est injoignable : marque, modèle, garantie et prix d’achat ne sont pas affichés.')}</p>
      )}

      {/*
      <section className="eqf-kpis" aria-label={t('Indicateurs sur 12 mois')}>
        <button type="button" className="eqf-kpi" onClick={() => changerOnglet('infos')}>
          <span className={`eqf-kpi__icone is-${tauxDispo == null ? 'gris' : tauxDispo >= 95 ? 'vert' : tauxDispo >= 80 ? 'ambre' : 'rouge'}`}><Gauge size={18} aria-hidden="true" /></span>
          <span className="eqf-kpi__texte">
            <span className="eqf-kpi__valeur">{tauxDispo != null ? `${tauxDispo.toLocaleString()} %` : '—'}</span>
            <span className="eqf-kpi__label">{t('Disponibilité')} · {t('12 mois')}</span>
          </span>
        </button>
        <button type="button" className="eqf-kpi" onClick={() => changerOnglet('pannes')}>
          <span className={`eqf-kpi__icone is-${reclamationsOuvertes ? 'rouge' : 'bleu'}`}><Wrench size={18} aria-hidden="true" /></span>
          <span className="eqf-kpi__texte">
            <span className="eqf-kpi__valeur">{dispo?.nbPannes ?? pannes.length}</span>
            <span className="eqf-kpi__label">{reclamationsOuvertes ? t('{n} réclamation(s) ouverte(s)', { n: reclamationsOuvertes }) : t('Pannes')}</span>
          </span>
        </button>
        <button type="button" className="eqf-kpi" onClick={() => changerOnglet('infos')}>
          <span className="eqf-kpi__icone is-violet"><Coins size={18} aria-hidden="true" /></span>
          <span className="eqf-kpi__texte">
            <span className="eqf-kpi__valeur">{couts?.total != null ? montant(couts.total) : '—'}</span>
            <span className="eqf-kpi__label">
              {t('Coût de maintenance')}
              {couts?.pourcentagePrixAchat != null ? ` · ${t('{p} % du prix d’achat', { p: Math.round(couts.pourcentagePrixAchat) })}` : ''}
            </span>
          </span>
        </button>
        <button type="button" className="eqf-kpi" onClick={() => changerOnglet('preventif')}>
          <span className={`eqf-kpi__icone is-${prochainPreventif?.joursRestants < 0 ? 'rouge' : prochainPreventif?.joursRestants <= 15 ? 'ambre' : 'teal'}`}><CalendarClock size={18} aria-hidden="true" /></span>
          <span className="eqf-kpi__texte">
            <span className="eqf-kpi__valeur">{prochainPreventif ? dateCourte(prochainPreventif.prochaineEcheance) : '—'}</span>
            <span className="eqf-kpi__label">{prochainPreventif ? (prochainPreventif.libelle || t('Prochaine maintenance')) : t('Aucune maintenance prévue')}</span>
          </span>
        </button>
      </section>
      */}

      <Onglets onglets={onglets} actif={ongletActif} onChanger={changerOnglet} ariaLabel={t('Rubriques de la fiche')} className="eqf-onglets" />

      <div className="eqf-contenu" role="tabpanel">
        {ongletActif === 'infos' && (
          <div className="eqf-infos-frise">
          <div className="eqf-grille">
            <Bloc titre={t('Identité')} icone={ShieldCheck}>
              <dl className="eqf-lignes">
                <Ligne label={t('Désignation')}>{identite.designation}</Ligne>
                <Ligne label={t('Marque')}>{identite.marque || '—'}</Ligne>
                <Ligne label={t('Modèle')}>{identite.modele || '—'}</Ligne>
                <Ligne label={t('N° de pièce')} mono>{identite.numPiece || '—'}</Ligne>
                <Ligne label={t('Code-barre')} mono>{identite.codeBarre || '—'}</Ligne>
                <Ligne label={t('Service')}>{identite.serviceId != null ? (nomService || `#${identite.serviceId}`) : '—'}</Ligne>
                <Ligne label={t('Emplacement')} mono>{identite.emplacement || '—'}</Ligne>
                <Ligne label={t('Fournisseur')}>{identite.fournisseurNom || '—'}</Ligne>
              </dl>
            </Bloc>
            {/* <Bloc titre={t('Position')} icone={Network}>
              <PositionEquipement equipementId={identite.id} peutModifier={peutModifier} onChange={setPosition} />
            </Bloc> */}
            <Bloc titre={t('Achat et garantie')} icone={Coins}>
              <dl className="eqf-lignes">
                <Ligne label={t('Mise en service')}>{dateCourte(identite.dateExploitation)}{age != null ? ` (${tp('an', age)})` : ''}</Ligne>
                <Ligne label={t('Prix d’achat')}>{identite.prixAchat != null ? montant(identite.prixAchat) : '—'}</Ligne>
                <Ligne label={t('Début de garantie')}>{dateCourte(garantie?.debut)}</Ligne>
                <Ligne label={t('Fin de garantie')}>{dateCourte(garantie?.fin)}</Ligne>
                <Ligne label={t('Garantie')}><Badge ton={BADGE[garantieTxt.ton]}>{garantieTxt.texte}</Badge></Ligne>
              </dl>
              {garantiePct != null && (
                <div className="eq-garantie">
                  <div className={`eq-garantie-barre eq-ton--${garantieTxt.ton}`} aria-hidden="true">
                    <span style={{ width: `${garantiePct}%` }} />
                  </div>
                  <p>
                    {garantie.statut === 'EXPIREE'
                      ? t('Garantie expirée depuis {d}', { d: tp('jour', Math.abs(garantie.joursRestants)) })
                      : t('Encore {d} de garantie', { d: tp('jour', garantie.joursRestants) })}
                  </p>
                </div>
              )}
            </Bloc>
            {(dispo || couts) && (
              <Bloc titre={t('Indicateurs sur 12 mois')} icone={Gauge}>
                <dl className="eqf-lignes">
                  <Ligne label={t('Disponibilité')}>{dispo?.tauxDisponibilitePct != null ? `${Math.round(dispo.tauxDisponibilitePct * 10) / 10} %` : '—'}</Ligne>
                  <Ligne label={t('Pannes')}>{dispo?.nbPannes ?? '—'}</Ligne>
                  <Ligne label={t('MTBF (temps moyen entre pannes)')}>{dispo?.nbPannes > 1 ? duree(dispo.mtbfHeures) : '—'}</Ligne>
                  <Ligne label={t('MTTR (temps moyen de réparation)')}>{dispo?.nbPannes ? duree(dispo.mttrHeures) : '—'}</Ligne>
                  <Ligne label={t('Coût de maintenance')}>
                    {couts?.total != null ? montant(couts.total) : '—'}
                    {couts?.pourcentagePrixAchat != null && <small className="eqf-indic-pct"> · {t('{p} % du prix d’achat', { p: Math.round(couts.pourcentagePrixAchat) })}</small>}
                  </Ligne>
                </dl>
              </Bloc>
            )}
            <Bloc titre={t('État')} icone={Activity}>
              <dl className="eqf-lignes">
                <Ligne label={t('État actuel')}>{etatDef ? <Badge ton={BADGE[etatDef.ton]}>{t(etatDef.label)}</Badge> : '—'}</Ligne>
                <Ligne label={t('Depuis le')}>{dateCourte(etat?.depuisLe)}</Ligne>
                <Ligne label={t('Criticité')}>
                  {peutModifier ? (
                    <select className="eqf-criticite" value={etat?.criticite || CRITICITE_DEFAUT} disabled={criticiteEnCours}
                      onChange={(ev) => changerCriticite(ev.target.value)} aria-label={t('Criticité')}>
                      {CRITICITE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{t(o.label)}</option>)}
                    </select>
                  ) : (critDef ? <Badge ton={BADGE[critDef.ton]}>{t(critDef.label)}</Badge> : '—')}
                </Ligne>
                <Ligne label={t('Bon de référence')} mono>{etat?.bonReferenceNum || '—'}</Ligne>
                <Ligne label={t('Réclamations ouvertes')}>{reclamationsOuvertes}</Ligne>
                <Ligne label={t('Préventif en retard')}>{preventifEnRetard}</Ligne>
              </dl>
            </Bloc>
            {/* <EquipementArticles equipementId={identite.id} peutModifier={peutModifier} /> */}
          </div>
          <ChronologieEquipement evenements={evenementsEquipement({ identite, garantie, transitions, pannes, reclamations })}
            onOuvrirBon={(bonId) => setBonOuvert({ id: bonId })} />
          </div>
        )}

        {ongletActif === 'infos' && connecte && (
          <BlocRepliable cle="etats" titre={<>{t('Historique d’état')}{transitions?.length > 0 && <span className="eqf-compte">{transitions.length}</span>}</>} icone={History} action={(
            <button type="button" className="eq-lien" onClick={exporterEtats} disabled={!transitions}>
              <Download size={15} /> {t('Exporter en PDF')}
            </button>
          )}>
            {!transitions ? (
              <p className="eq-vide-texte"><Loader2 size={15} className="eq-tourne" /> {t("Chargement de l'historique...")}</p>
            ) : transitions.length === 0 ? (
              <p className="eq-vide-texte">{t('Aucune transition enregistrée.')}</p>
            ) : (
              <div className="eqf-table-cadre">
                <table className="cl-table eqf-table">
                  <thead><tr><th>{t('Date')}</th><th>{t('Ancien état')}</th><th>{t('Nouvel état')}</th><th>{t('Bon')}</th><th>{t('Motif')}</th></tr></thead>
                  <tbody>
                    {transitions.slice(Math.min(pageEtats, Math.ceil(transitions.length / tailleEtats) - 1) * tailleEtats).slice(0, tailleEtats).map((x) => {
                      const avant = ETATS_EQUIPEMENT[x.etatPrecedent];
                      const apres = ETATS_EQUIPEMENT[x.etatNouveau];
                      return (
                        <tr key={x.id}>
                          <td>{dateCourte(x.dateTransition)}</td>
                          <td>{avant ? <Badge ton={BADGE[avant.ton]}>{t(avant.label)}</Badge> : <span className="cl-tiret">{t('Première détection')}</span>}</td>
                          <td>{apres ? <Badge ton={BADGE[apres.ton]}>{t(apres.label)}</Badge> : (x.etatNouveau || '—')}</td>
                          <td className="liste-num">{x.bonMaintenanceNum || '—'}</td>
                          <td>{x.motif || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <Pagination page={Math.min(pageEtats, Math.ceil(transitions.length / tailleEtats) - 1)} taille={tailleEtats} total={transitions.length}
                  onPage={setPageEtats} onTaille={(n) => { setTailleEtats(n); setPageEtats(0); }} tailles={[5, 10, 25]} masquerSiUnePage={transitions.length <= 5} className="eqf-pagination" />
              </div>
            )}
          </BlocRepliable>
        )}

        {ongletActif === 'articles' && (
          <EquipementArticles equipementId={identite.id} equipementNom={identite.designation} peutModifier={peutModifier} onCompte={setNbArticles} garantieEquipement={garantie} />
        )}

        {ongletActif === 'pannes' && (
          <BlocRepliable cle="pannes" titre={<>{t('Historique des pannes')}{pannes.length > 0 && <span className="eqf-compte">{pannes.length}</span>}</>} icone={Wrench}>
            {pannes.length === 0 ? (
              <p className="eq-vide-texte">{t('Aucune panne enregistrée pour cet équipement.')}</p>
            ) : (
              <>
              <ol className="eq-historique">
                {pannes.slice(Math.min(pagePannes, Math.ceil(pannes.length / taillePannes) - 1) * taillePannes).slice(0, taillePannes).map((p) => {
                  const e = ETATS_BON[p.etat] || { label: '—', ton: 'neutre' };
                  return (
                    <li key={p.id} className={`eq-ton--${e.ton}`}>
                      <button type="button" className="eq-panne" onClick={() => setBonOuvert({ id: p.id })}>
                        <span className="eq-panne-date">{dateCourte(p.dateCreation)}</span>
                        <span className="eq-panne-corps">
                          <span className="eq-panne-titre"><strong>{p.num || `#${p.id}`}</strong> {p.titre}</span>
                          <span className="eq-panne-meta">
                            <Badge ton={BADGE[e.ton]}>{t(e.label)}</Badge>
                            {p.dureeHeures != null && <span>{t('Résolu en {d}', { d: duree(p.dureeHeures) })}</span>}
                            {p.coutTotal ? <span>{montant(p.coutTotal)}</span> : null}
                          </span>
                          {rapports[p.id]?.contenu?.resume && (
                            <span className="eq-panne-rapport">
                              <Sparkles size={13} aria-hidden="true" /> {rapports[p.id].contenu.resume}
                            </span>
                          )}
                        </span>
                        <ChevronRight size={17} className="rtl-miroir eq-panne-fleche" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ol>
              <Pagination page={Math.min(pagePannes, Math.ceil(pannes.length / taillePannes) - 1)} taille={taillePannes} total={pannes.length}
                onPage={setPagePannes} onTaille={(n) => { setTaillePannes(n); setPagePannes(0); }} tailles={[5, 10, 25]} masquerSiUnePage={pannes.length <= 5} className="eqf-pagination" />
              </>
            )}
          </BlocRepliable>
        )}

        {/* {ongletActif === 'reclamations' && ( */}
        {ongletActif === 'pannes' && (
          <BlocRepliable cle="reclamations" titre={<>{t('Réclamations')}{reclamations.length > 0 && <span className="eqf-compte">{reclamations.length}</span>}</>} icone={AlertTriangle}>
            {reclamations.length === 0 ? (
              <p className="eq-vide-texte">{t('Aucune réclamation pour cet équipement.')}</p>
            ) : (
              <div className="eqf-table-cadre">
                <table className="cl-table eqf-table">
                  <thead><tr><th>{t('Numéro')}</th><th>{t('Description')}</th><th>{t('Date')}</th><th>{t('Signalée par')}</th><th>{t('État')}</th></tr></thead>
                  <tbody>
                    {reclamations.slice(Math.min(pageRec, Math.ceil(reclamations.length / tailleRec) - 1) * tailleRec).slice(0, tailleRec).map((r) => {
                      const e = ETATS_RECLAMATION[r.etat] || { label: '—', ton: 'neutre' };
                      return (
                        <tr key={r.id}>
                          <td className="liste-num">{r.num || `#${r.id}`}</td>
                          <td>{r.description || '—'}</td>
                          <td>{dateCourte(r.date)}</td>
                          <td>{r.personnelCreationNom || '—'}</td>
                          <td><Badge ton={BADGE[e.ton]}>{t(e.label)}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <Pagination page={Math.min(pageRec, Math.ceil(reclamations.length / tailleRec) - 1)} taille={tailleRec} total={reclamations.length}
                  onPage={setPageRec} onTaille={(n) => { setTailleRec(n); setPageRec(0); }} tailles={[5, 10, 25]} masquerSiUnePage={reclamations.length <= 5} className="eqf-pagination" />
              </div>
            )}
          </BlocRepliable>
        )}

        {ongletActif === 'preventif' && (
          <EquipementPreventif equipementId={identite.id} peutModifier={peutModifier} onChange={charger} Bloc={Bloc} />
        )}
        {/* {ongletActif === 'preventif' && (
          <Bloc titre={t('Maintenance préventive')} icone={CalendarClock}>
            {preventif.length === 0 ? (
              <p className="eq-vide-texte">{t('Aucune maintenance préventive prévue pour ce type d’appareil.')}</p>
            ) : (
              <div className="eqf-table-cadre">
                <table className="cl-table eqf-table">
                  <thead><tr><th>{t('Maintenance')}</th><th>{t('Fréquence')}</th><th>{t('Prochaine échéance')}</th></tr></thead>
                  <tbody>
                    {preventif.map((p, i) => {
                      const retard = p.joursRestants != null && p.joursRestants < 0;
                      const proche = !retard && p.joursRestants != null && p.joursRestants <= 15;
                      return (
                        <tr key={`${p.libelle}-${i}`}>
                          <td><strong>{p.libelle}</strong></td>
                          <td>{p.intervalleJours ? t('Tous les {n} jours', { n: p.intervalleJours }) : '—'}</td>
                          <td><Badge ton={retard ? 'rouge' : proche ? 'ambre' : 'bleu'}>{p.prochaineEcheance ? dateCourte(p.prochaineEcheance) : '—'}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Bloc>
        )} */}

        {ongletActif === 'etats' && (
          <Bloc titre={t('Historique d’état')} icone={History} action={(
            <button type="button" className="eq-lien" onClick={exporterEtats} disabled={!transitions}>
              <Download size={15} /> {t('Exporter en PDF')}
            </button>
          )}>
            {!transitions ? (
              <p className="eq-vide-texte"><Loader2 size={15} className="eq-tourne" /> {t("Chargement de l'historique...")}</p>
            ) : transitions.length === 0 ? (
              <p className="eq-vide-texte">{t('Aucune transition enregistrée.')}</p>
            ) : (
              <div className="eqf-table-cadre">
                <table className="cl-table eqf-table">
                  <thead><tr><th>{t('Date')}</th><th>{t('Ancien état')}</th><th>{t('Nouvel état')}</th><th>{t('Bon')}</th><th>{t('Motif')}</th></tr></thead>
                  <tbody>
                    {transitions.map((x) => {
                      const avant = ETATS_EQUIPEMENT[x.etatPrecedent];
                      const apres = ETATS_EQUIPEMENT[x.etatNouveau];
                      return (
                        <tr key={x.id}>
                          <td>{dateCourte(x.dateTransition)}</td>
                          <td>{avant ? <Badge ton={BADGE[avant.ton]}>{t(avant.label)}</Badge> : <span className="cl-tiret">{t('Première détection')}</span>}</td>
                          <td>{apres ? <Badge ton={BADGE[apres.ton]}>{t(apres.label)}</Badge> : (x.etatNouveau || '—')}</td>
                          <td className="liste-num">{x.bonMaintenanceNum || '—'}</td>
                          <td>{x.motif || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Bloc>
        )}

        {/* ongletActif === 'supervision' && (
          <div className="eqf-groupe">
            <EquipementConnexion equipementId={identite.id} Bloc={BlocConnexionReseau} Pastille={Pastille} />
            <EquipementLiaisonAgent key={`lia-${versionSupervision}`} equipementId={identite.id} Bloc={BlocLiaisonAgent} Pastille={Pastille}
              preRemplir={params.get('liaisonPort') ? { port: params.get('liaisonPort'), agent: params.get('liaisonAgent') } : null}
              onPreRempli={() => setParams((p) => { const s = new URLSearchParams(p); s.delete('liaisonPort'); s.delete('liaisonAgent'); return s; }, { replace: true })} />
            <EquipementIdentite equipementId={identite.id} Bloc={Bloc} Pastille={Pastille} />
            <EquipementMaintenanceConditionnelle key={`regles-${versionSupervision}`} equipementId={identite.id} Bloc={BlocMaintenanceConditionnelle} Pastille={Pastille} />
            <EquipementModele equipementId={identite.id} marque={identite.marque} modele={identite.modele} Bloc={Bloc}
              onApplique={() => setVersionSupervision((v) => v + 1)} />
          </div>
        ) */}
        {ongletActif === 'supervision' && (
          <SousOngletsSupervision initial={params.get('liaisonPort') ? 'agent' : null} rubriques={[
            { cle: 'reseau', label: t('Réseau (IP)'), aide: t('Adresse IP et test de connexion'), icone: Network,
              contenu: <EquipementConnexion equipementId={identite.id} Bloc={BlocConnexionReseau} Pastille={Pastille} /> },
            { cle: 'agent', label: t('Liaison agent'), aide: t('Port USB, série ou Modbus lu par un agent'), icone: Cable,
              contenu: (
                <EquipementLiaisonAgent key={`lia-${versionSupervision}`} equipementId={identite.id} Bloc={BlocLiaisonAgent} Pastille={Pastille}
                  preRemplir={params.get('liaisonPort') ? { port: params.get('liaisonPort'), agent: params.get('liaisonAgent') } : null}
                  onPreRempli={() => setParams((p) => { const s = new URLSearchParams(p); s.delete('liaisonPort'); s.delete('liaisonAgent'); return s; }, { replace: true })} />
              ) },
            { cle: 'appareils', label: t('Appareils détectés'), aide: t('Identité relevée par les agents'), icone: ScanSearch,
              contenu: <EquipementIdentite equipementId={identite.id} Bloc={Bloc} Pastille={Pastille} /> },
            { cle: 'compteurs', label: t('Compteurs et règles'), aide: t('Maintenance conditionnelle'), icone: Gauge,
              contenu: <EquipementMaintenanceConditionnelle key={`regles-${versionSupervision}`} equipementId={identite.id} Bloc={BlocMaintenanceConditionnelle} Pastille={Pastille} /> },
            { cle: 'modele', label: t('Modèle'), aide: t('Réglages partagés par les équipements du même modèle'), icone: Boxes,
              contenu: (
                <EquipementModele equipementId={identite.id} marque={identite.marque} modele={identite.modele} Bloc={Bloc}
                  onApplique={() => setVersionSupervision((v) => v + 1)} />
              ) },
          ]} />
        )}

        {ongletActif === 'documents' && <Documents equipementId={identite.id} documents={documents} onChange={charger} peutModifier={peutModifier} />}
      </div>

      {etiquette && <ModaleEtiquette identite={identite} onClose={fermerEtiquette} />}

      <ReclamationCreeeModal reclamation={reclamationCreee} onClose={() => setReclamationCreee(null)} />

      <ReclamationModal
        isOpen={signaler}
        onClose={() => setSignaler(false)}
        onSave={enregistrerReclamation}
        reclamation={null}
        isEditing={false}
        valeursInitiales={valeursReclamation}
      />
    </main>
  );
}
