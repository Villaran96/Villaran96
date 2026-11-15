// En las páginas de Contrapeso: avisa a la web de que la extensión está instalada, para
// que el botón de Betfair diga «al partido» y no pida copiar el nombre.
// Al empezar la carga puede que aún no exista <html>: se marca en cuanto se pueda.
(() => {
  const mark = () => { if (document.documentElement) document.documentElement.dataset.cpBetfair = '1.0.0'; };
  mark();
  if (!document.documentElement) new MutationObserver((_, obs) => { if (document.documentElement) { mark(); obs.disconnect(); } }).observe(document, { childList: true });
  document.addEventListener('DOMContentLoaded', mark);
})();
