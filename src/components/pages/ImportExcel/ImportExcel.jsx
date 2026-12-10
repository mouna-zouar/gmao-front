import { FileSpreadsheet } from 'lucide-react';
import { t } from '../../../i18n';
import ImportAssistant from './ImportAssistant';
import { TYPES_IMPORT } from './typesImport';
import './ImportExcel.css';

export default function ImportExcel() {
  return (
    <div className="imp-page">
      <header className="imp-entete">
        <span className="imp-entete__icone"><FileSpreadsheet size={22} aria-hidden="true" /></span>
        <div>
          <h1>{t('Import Excel')}</h1>
          <p>{t('Déposez un fichier : son contenu est reconnu d’après ses colonnes, vérifié ligne par ligne, puis importé.')}</p>
        </div>
      </header>
      <section className="imp-carte">
        <ImportAssistant types={TYPES_IMPORT} />
      </section>
    </div>
  );
}
