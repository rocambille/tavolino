// The list of scenes, at the top of the screen from the moment the page
// opens, to reach any scene without scrolling through the play. Each link
// names its place in the play, which the page's script shows while reading.
// The troupe's page adds the switch that shows cut passages, there too to be
// reached from anywhere in the play.

import type { PlayStructure } from '../core/play-structure.ts';
import { escapeHtml } from './html.ts';
import { anchorOf } from './paths.ts';

// A link that comes before the scenes, such as the characters of the whole
// play on the votes page.
type Entry = { anchor: string; title: string };

const SHOW_CUTS_ID = 'show-cuts';

export function renderContents(
  { acts }: PlayStructure,
  {
    cutIds = new Set(),
    entries = [],
    hasCutsSwitch = false,
  }: { cutIds?: Set<number>; entries?: Entry[]; hasCutsSwitch?: boolean } = {},
): string {
  const topItem = '<li><a href="#top">↑ Haut de la page</a></li>';
  const entryItems = entries.map(
    ({ anchor, title }) => `<li>${renderLink(anchor, title, title)}</li>`,
  );
  const actItems = acts.map((act) => {
    const sceneItems = act.scenes.map((scene) => {
      const cutClass = cutIds.has(scene.id) ? ' class="cut"' : '';
      const title = scene.title ?? 'Début';
      const place = [act.title, title].filter((part) => part !== undefined).join(' · ');
      return `<li${cutClass}>${renderLink(anchorOf(scene.id), title, place)}</li>`;
    });
    const sceneList = `<ol>${sceneItems.join('')}</ol>`;
    return act.title === undefined
      ? `<li>${sceneList}</li>`
      : `<li>${escapeHtml(act.title)}${sceneList}</li>`;
  });
  return `<nav class="contents" aria-label="Scènes">
<details>
<summary>Aller à une scène</summary>
<ol>${[topItem, ...entryItems, ...actItems].join('\n')}</ol>
</details>
${hasCutsSwitch ? renderCutsSwitch() : ''}</nav>`;
}

// Always there, so that a cut made while the page is open can show it: the
// style sheet hides it while the play has no cut passage.
function renderCutsSwitch(): string {
  return `<label class="checkbox cuts-switch"><input type="checkbox" id="${SHOW_CUTS_ID}">
  Afficher les passages coupés</label>
`;
}

function renderLink(anchor: string, title: string, place: string): string {
  return `<a href="#${anchor}" data-place="${escapeHtml(place)}">${escapeHtml(title)}</a>`;
}
