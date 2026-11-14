// Menú «Más» para el móvil.

import { route, pageHead } from '../core.js';
import { installCard } from '../pwa.js';
import { menuGroupsHTML } from '../nav.js';

function renderMenu() {
  return `${pageHead('Más', 'Todas las secciones, ordenadas por lo que quieres hacer.')}
  <div class="menu-groups">${menuGroupsHTML()}</div>
  ${installCard()}`;
}

route('menu', { render: renderMenu, nav: 'menu' });
