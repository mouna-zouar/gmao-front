export const TYPE_HTML_GLISSE = 'application/x-rl-html';

const BALISES_INTERDITES = ['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'form', 'input', 'button', 'textarea', 'select'];

export const echapperHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function nettoyerHtml(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const racine = doc.body.firstElementChild;
  racine.querySelectorAll(BALISES_INTERDITES.join(',')).forEach((n) => n.remove());
  racine.querySelectorAll('*').forEach((n) => {
    [...n.attributes].forEach((a) => {
      const nom = a.name.toLowerCase();
      const val = a.value.trim().toLowerCase();
      if (nom.startsWith('on')) n.removeAttribute(a.name);
      else if ((nom === 'href' || nom === 'src') && (val.startsWith('javascript:') || val.startsWith('vbscript:') || (val.startsWith('data:') && !val.startsWith('data:image/')))) {
        n.removeAttribute(a.name);
      }
    });
  });
  return racine.innerHTML;
}

export const texteSeulHtml = (html) => {
  const d = document.createElement('div');
  d.innerHTML = html || '';
  return (d.textContent || '').trim();
};

export const htmlUtile = (html) => {
  const propre = nettoyerHtml(html);
  if (texteSeulHtml(propre)) return propre;
  const d = document.createElement('div');
  d.innerHTML = propre;
  return d.querySelector('img,table') ? propre : '';
};
