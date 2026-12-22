export const lireBase64 = (fichier) => new Promise((resoudre, rejeter) => {
  const lecteur = new FileReader();
  lecteur.onload = () => {
    const texte = String(lecteur.result || '');
    const virgule = texte.indexOf(',');
    resoudre(virgule >= 0 ? texte.slice(virgule + 1) : texte);
  };
  lecteur.onerror = () => rejeter(lecteur.error);
  lecteur.readAsDataURL(fichier);
});

export const corpsBase64 = async (fichier, { titre, categorie } = {}) => ({
  nomFichier: fichier?.name || 'document',
  typeMime: fichier?.type || '',
  contenuBase64: await lireBase64(fichier),
  titre: titre || null,
  categorie: categorie || null,
});
