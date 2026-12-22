import {
  Activity, AlertTriangle, Bell, CalendarX, CircleCheck, CircleX, ClipboardCheck, Clock, Gauge, ListChecks, Mail,
  MessageSquare, OctagonX, Package, ShieldAlert, Stethoscope, Wrench,
} from 'lucide-react';

export const NOTIF_CATEGORIES = [
  { cle: 'bon', motif: /^BON_(CREE|AFFECTE)/, Icone: Wrench, ton: 'teal', label: 'Bons de maintenance' },
  { cle: 'validation', motif: /^(BON_A_VALIDER|ACHAT_VALIDATION)/, Icone: ClipboardCheck, ton: 'ambre', label: 'Validations' },
  { cle: 'refus', motif: /^BON_REFUSE/, Icone: CircleX, ton: 'rouge', label: 'Refus' },
  { cle: 'cloture', motif: /^(BON_CLOTURE|REMISE_EN_SERVICE)/, Icone: CircleCheck, ton: 'vert', label: 'Clôtures' },
  { cle: 'tache', motif: /^TACHE/, Icone: ListChecks, ton: 'bleu', label: 'Tâches' },
  { cle: 'commentaire', motif: /^COMMENTAIRE/, Icone: MessageSquare, ton: 'bleu', label: 'Commentaires' },
  { cle: 'sla', motif: /^SLA/, Icone: Clock, ton: 'rouge', label: 'Délais SLA' },
  { cle: 'machine', motif: /^(ALERTE_MACHINE|AGENT_TERRAIN)/, Icone: Activity, ton: 'rouge', label: 'Alertes machines' },
  { cle: 'materiovigilance', motif: /^MATERIOVIGILANCE/, Icone: ShieldAlert, ton: 'rouge', label: 'Matériovigilance' },
  { cle: 'metrologie', motif: /^METROLOGIE/, Icone: Gauge, ton: 'orange', label: 'Métrologie' },
  { cle: 'stock', motif: /^(STOCK|COMMANDE)/, Icone: Package, ton: 'orange', label: 'Stock' },
  { cle: 'conflit', motif: /^CONFLIT/, Icone: CalendarX, ton: 'ambre', label: 'Conflits de planning' },
  { cle: 'lectureAlerte', motif: /^LECTURE_ALERTE/, Icone: AlertTriangle, ton: 'ambre', label: 'Lectures en attente' },
  { cle: 'lecture', motif: /^LECTURE/, Icone: Mail, ton: 'violet', label: 'Lectures' },
  { cle: 'equipement', motif: /^ETAT_EQUIPEMENT/, Icone: Stethoscope, ton: 'rouge', label: 'État des équipements' },
  { cle: 'blocage', motif: /^BLOCAGE/, Icone: OctagonX, ton: 'rouge', label: 'Blocages' },
];

export const AUTRE_CATEGORIE = { cle: 'autre', Icone: Bell, ton: 'gris', label: 'Autres' };

export const categorieNotif = (type) => NOTIF_CATEGORIES.find((c) => c.motif.test(type || '')) || AUTRE_CATEGORIE;

export const sansEmoji = (texte) => (texte || '').replace(/^(?:[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D]|\s)+/u, '');
