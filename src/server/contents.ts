// The list of scenes, at the top of the screen from the moment the page
// opens, to reach any scene without scrolling through the play. Each link
// names its place in the play, which the page's script shows while reading.
// The troupe's page adds the switch that shows cut passages, and the casting
// page the one that hides what is cast: there too to be reached from anywhere.

import type { PlayStructure } from '../core/play-structure.ts';
import { escapeHtml, HOME_LINK } from './html.ts';
import { anchorOf, CASTING_FORM_ID, HIDE_CAST_PARAMETER } from './paths.ts';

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
    castSwitch,
  }: {
    cutIds?: Set<number>;
    entries?: Entry[];
    hasCutsSwitch?: boolean;
    // The anchors of the sections where everyone is cast, which the switch hides.
    castSwitch?: { castAnchors: Set<string>; hidesCast: boolean };
  } = {},
): string {
  const castClass = (anchor: string) =>
    castSwitch?.castAnchors.has(anchor) ? ' class="cast"' : '';
  const topItem = '<li><a href="#top">↑ Haut de la page</a></li>';
  const entryItems = entries.map(
    ({ anchor, title }) => `<li${castClass(anchor)}>${renderLink(anchor, title, title)}</li>`,
  );
  const actItems = acts.map((act) => {
    const sceneItems = act.scenes.map((scene) => {
      const anchor = anchorOf(scene.id);
      const itemClass = cutIds.has(scene.id) ? ' class="cut"' : castClass(anchor);
      const title = scene.title ?? 'Début';
      const place = [act.title, title].filter((part) => part !== undefined).join(' · ');
      return `<li${itemClass}>${renderLink(anchor, title, place)}</li>`;
    });
    const sceneList = `<ol>${sceneItems.join('')}</ol>`;
    return act.title === undefined
      ? `<li>${sceneList}</li>`
      : `<li>${escapeHtml(act.title)}${sceneList}</li>`;
  });
  return `<header class="contents">
${HOME_LINK}
<nav aria-label="Scènes">
<details>
<summary>Aller à une scène</summary>
<ol>${[topItem, ...entryItems, ...actItems].join('\n')}</ol>
</details>
</nav>
${hasCutsSwitch ? renderCutsSwitch() : ''}${castSwitch === undefined ? '' : renderCastSwitch(castSwitch.hidesCast)}</header>`;
}

// The style sheet hides it while nothing is cast.
function renderCastSwitch(hidesCast: boolean): string {
  return `<label class="checkbox cast-switch"><input type="checkbox" id="${HIDE_CAST_PARAMETER}" name="${HIDE_CAST_PARAMETER}" form="${CASTING_FORM_ID}"${hidesCast ? ' checked' : ''}>
  Masquer les rôles distribués</label>
`;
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
