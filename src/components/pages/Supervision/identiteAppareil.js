import { Cpu, Network, Usb } from 'lucide-react';
import { t } from '../../../i18n';

export const SOURCES_IDENTITE = {
  USB: { label: 'USB', icone: Usb, ton: 'bleu' },
  MODBUS: { label: 'Modbus', icone: Cpu, ton: 'violet' },
  SNMP: { label: 'Réseau (SNMP)', icone: Network, ton: 'teal' },
};

/** Libellé « fabricant modèle » d'une identité relevée. */
export const nomAppareil = (i) => [i.fabricant, i.modele].filter(Boolean).join(' ') || t('Appareil sans nom');

// catégorie Windows d'un appareil USB (Get-PnpDevice) → libellé
const CATEGORIES_USB = {
  MEDIA: 'Audio', AudioEndpoint: 'Audio', Net: 'Réseau', Printer: 'Impression', PrintQueue: 'Impression',
  DiskDrive: 'Stockage', WPD: 'Stockage', USBSTOR: 'Stockage', HIDClass: 'Saisie', Keyboard: 'Clavier', Mouse: 'Souris',
  Image: 'Image / caméra', Camera: 'Image / caméra', Bluetooth: 'Bluetooth', SmartCardReader: 'Lecteur de carte',
  Biometric: 'Biométrie', Modem: 'Modem',
};
const categorieUsb = (c) => [...new Set(String(c).split(',').map((x) => x.trim()).filter(Boolean)
  .map((x) => t(CATEGORIES_USB[x] || x)))].join(', ');

/** Détails courts : catégorie, n° de série, version, port ou adresse, agent. */
export const detailsAppareil = (i) => [
  i.details?.categorie && categorieUsb(i.details.categorie),
  i.numeroSerie && t('n° {s}', { s: i.numeroSerie }),
  i.version && t('version {v}', { v: i.version }),
  i.port || i.details?.adresseIp || i.details?.cible,
  i.details?.vid && `VID ${i.details.vid} · PID ${i.details.pid}`,
  t('agent {nom}', { nom: i.agentNom }),
].filter(Boolean).join(' · ');
