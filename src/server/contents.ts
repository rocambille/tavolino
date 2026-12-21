// The list of scenes, at the top of the screen from the moment the page
// opens, to reach any scene without scrolling through the play.

import type { PlayStructure } from '../core/play-structure.ts';
import { escapeHtml } from './html.ts';
import { anchorOf } from './paths.ts';

// A link that comes before the scenes, such as the characters of the whole
// play on the votes page.
type Entry = { anchor: string; title: string };

export function renderContents(
  { acts }: PlayStructure,
  { cutIds = new Set(), entries = [] }: { cutIds?: Set<number>; entries?: Entry[] } = {},
): string {
  const topItem = '<li><a href="#top">↑ Haut de la page</a></li>';
  const entryItems = entries.map(
    ({ anchor, title }) => `<li><a href="#${anchor}">${escapeHtml(title)}</a></li>`,
  );
  const actItems = acts.map((act) => {
    const sceneItems = act.scenes.map((scene) => {
      const cutClass = cutIds.has(scene.id) ? ' class="cut"' : '';
      const title = scene.title ?? 'Début';
      return `<li${cutClass}><a href="#${anchorOf(scene.id)}">${escapeHtml(title)}</a></li>`;
    });
    const sceneList = `<ol>${sceneItems.join('')}</ol>`;
    return act.title === undefined
      ? `<li>${sceneList}</li>`
      : `<li>${escapeHtml(act.title)}${sceneList}</li>`;
  });
  return `<details class="contents">
<summary>Aller à une scène</summary>
<ol>${[topItem, ...entryItems, ...actItems].join('\n')}</ol>
</details>`;
}
