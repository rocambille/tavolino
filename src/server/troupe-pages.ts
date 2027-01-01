// The pages about the troupe: its members, their votes and the casting.

import type { Member } from '../adapters/member-store.ts';
import type { StoredAlias } from '../adapters/play-store.ts';
import type { Alias } from '../core/aliases.ts';
import { MAX_CHARACTER_NAME_LENGTH } from '../core/aliases.ts';
import type { Casting } from '../core/casting.ts';
import { castMemberIdOf, castScenesOf, isCastInEveryScene, rolesOf } from '../core/casting.ts';
import { charactersOfPlay, charactersOfScene } from '../core/characters.ts';
import type { PlayStructure } from '../core/play-structure.ts';
import type { Vote, VoteLevel, VoteSubject } from '../core/votes.ts';
import { membersWithoutVote, VOTE_LEVELS, votesFor } from '../core/votes.ts';
import { renderContents } from './contents.ts';
import {
  escapeHtml,
  invalidFieldAttributes,
  renderFormError,
  renderLayout,
  renderLink,
} from './html.ts';
import {
  ALIASES,
  ALIASES_ANCHOR,
  anchorOf,
  CASTING,
  CASTING_FORM_ID,
  DELETION,
  IDENTITY,
  IDENTITY_ANCHOR,
  MEMBERS,
  PERSONAL_LINK,
  TROUPE_ANCHOR,
  VOTE_CLOSING,
  VOTES,
  WHOLE_PLAY_ANCHOR,
} from './paths.ts';

// The member a device belongs to.
export type Identity = { member: Member; memberSecret: string; personalLink: string };

// What the votes and casting pages show.
// Once the votes are closed, the troupe sees only the casting.
type Board = {
  title: string;
  adaptedPlay: PlayStructure;
  members: Member[];
  votes: Vote[];
  castings: Casting[];
  areVotesClosed: boolean;
};

// The whole play, or one scene, with the characters one can vote for there.
type Section = {
  anchor: string;
  title: string;
  sceneId: number | undefined;
  characters: string[];
};

const WHOLE_PLAY_TITLE = 'Les personnages, pour toute la pièce';
const WHOLE_PLAY_ENTRY = { anchor: WHOLE_PLAY_ANCHOR, title: WHOLE_PLAY_TITLE };
// A scene before the first heading.
const UNTITLED_SCENE_TITLE = 'Début de la pièce';

const VOTE_SYMBOLS: Record<VoteLevel, { symbol: string; label: string }> = {
  love: { symbol: '❤️', label: 'J’adorerais' },
  like: { symbol: '👍', label: 'Volontiers' },
  unsure: { symbol: '🤏', label: 'Un peu' },
  no: { symbol: '❌', label: 'Non merci' },
};

export function renderMembersSection({
  members,
  teacherPath,
}: {
  members: Member[];
  teacherPath: string;
}): string {
  const memberList =
    members.length === 0
      ? '<p>Saisissez les prénoms des membres : chacun choisira le sien en ouvrant le lien de la troupe.</p>'
      : `<ul class="members">${members.map((member) => renderMemberItem(member, teacherPath)).join('\n')}</ul>`;
  return `<section class="troupe" id="${TROUPE_ANCHOR}">
<h2>La troupe</h2>
<p><a href="${escapeHtml(teacherPath)}/${CASTING}">Votes et distribution</a></p>
${memberList}
<form method="post" action="${escapeHtml(teacherPath)}/${MEMBERS}">
  <label>Ajouter des prénoms, un par ligne
    <textarea name="firstNames" rows="4"></textarea>
  </label>
  <button>Ajouter</button>
</form>
<p class="hint">Si personne n’ouvre la pièce pendant un an, Tavolino efface la
troupe : prénoms, votes, distribution et notes. La pièce, ses corrections et
ses coupes restent.</p>
</section>`;
}

export function renderPersonalLinkPage({
  firstName,
  personalLink,
  teacherPath,
}: {
  firstName: string;
  personalLink: string;
  teacherPath: string;
}): string {
  return renderLayout(
    `Lien personnel de ${firstName}`,
    `<h1>Lien personnel de ${escapeHtml(firstName)}</h1>
<p>Il permet de voter et de prendre des notes au nom de ${escapeHtml(firstName)}. Il ne
sera plus affiché ici.</p>
${renderLink({
  kind: 'personalLink',
  link: personalLink,
  shareLabel: 'Partager ce lien',
  copyLabel: 'Copier ce lien',
  byMessage: `Envoyez-le à ${firstName} seulement.`,
  byQrCode: `À viser avec le téléphone de ${firstName}, pour y ouvrir la pièce à son nom.`,
})}
<p><a href="${escapeHtml(teacherPath)}#${TROUPE_ANCHOR}">Retour à la pièce</a></p>`,
  );
}

// The link from the play to the votes page, named after what it shows.
export function votesLabelOf(areVotesClosed: boolean): string {
  return areVotesClosed ? 'Distribution' : 'Votes et distribution';
}

// A first name chosen on one device is used on another with the personal
// link, sent from the first one (decision 0004), or else a new one.
export function renderTakenFirstNamePage({
  title,
  firstName,
  playPath,
}: {
  title: string;
  firstName: string;
  playPath: string;
}): string {
  return renderLayout(
    `Prénom déjà choisi · ${title}`,
    `<h1>${escapeHtml(title)}</h1>
<p><strong>${escapeHtml(firstName)}</strong> est déjà choisi sur un autre appareil.</p>
<p>Si c’est vous, sur cet appareil-là, ouvrez la pièce, puis
«&nbsp;Utiliser un autre appareil&nbsp;» et «&nbsp;M’envoyer mon lien personnel&nbsp;»
(ou «&nbsp;Copier mon lien personnel&nbsp;»). Ouvrez ensuite ce lien ici : cet appareil sera aussi le vôtre.</p>
<p>Si vous n’avez plus cet appareil, demandez un nouveau lien personnel à votre
professeur.</p>
<p><a href="${escapeHtml(playPath)}#${IDENTITY_ANCHOR}">Retour</a></p>`,
  );
}

export function renderVotesPage({
  troupePath,
  identity,
  ...board
}: Board & { troupePath: string; identity: Identity | undefined }): string {
  const sections = sectionsOf(board.adaptedPlay);
  const voter = identity && { member: identity.member, troupePath };
  const identityHtml =
    identity === undefined
      ? `<p>Pour voter, choisissez d’abord votre prénom sur <a href="${escapeHtml(troupePath)}#${IDENTITY_ANCHOR}">la pièce</a>.</p>`
      : renderIdentity(identity, renderRoles(identity.member, board, sections, troupePath));
  const content = board.areVotesClosed
    ? `<p class="status">Les votes sont clos : voici la distribution.</p>
${identityHtml}
${sections.map((section) => renderCastSection(section, board)).join('\n')}`
    : `${identityHtml}
${renderMembersWithoutVote(board)}
${sections.map((section) => renderVoteSection(section, board, voter)).join('\n')}`;
  return renderLayout(
    `${board.areVotesClosed ? 'Distribution' : 'Votes'} · ${board.title}`,
    `<h1>${escapeHtml(board.title)}</h1>
<p><a href="${escapeHtml(troupePath)}">Lire la pièce</a></p>
${content}`,
    renderBoardContents(board),
  );
}

// What the teacher has said about names that stand for other characters, and
// the characters of the whole play, cuts included, to say more.
// After a refusal, what was sent, to correct rather than redo.
export type AliasBoard = {
  aliases: StoredAlias[];
  characters: string[];
  error?: string;
  sent?: Alias;
};

// One form for the whole page: a single button saves every scene.
// The teacher may hide what is cast, to spot the roles nobody plays yet.
export function renderCastingPage({
  teacherPath,
  message,
  aliasBoard,
  hidesCast,
  ...board
}: Board & {
  teacherPath: string;
  message?: string;
  aliasBoard: AliasBoard;
  hidesCast: boolean;
}): string {
  const sections = sectionsOf(board.adaptedPlay);
  const castAnchors = new Set(
    sections.filter((section) => isSectionCast(section, board)).map(({ anchor }) => anchor),
  );
  const allCast =
    castAnchors.size === sections.length
      ? '<p class="all-cast">Tous les rôles sont distribués.</p>\n'
      : '';
  const content =
    board.members.length === 0
      ? '<p>Ajoutez d’abord les prénoms de la troupe, sur la page de la pièce.</p>'
      : `${renderMembersWithoutVote(board)}
<form method="post" action="${escapeHtml(teacherPath)}/${CASTING}" id="${CASTING_FORM_ID}" class="casting">
${allCast}${sections.map((section) => renderCastingSection(section, board, castAnchors)).join('\n')}
<button class="save">Enregistrer la distribution</button>
</form>`;
  return renderLayout(
    `Votes et distribution · ${board.title}`,
    `<h1>${escapeHtml(board.title)}</h1>
<p><a href="${escapeHtml(teacherPath)}">Retour à la pièce</a></p>
${message === undefined ? '' : `<p class="saved" role="status">${escapeHtml(message)}</p>`}
${renderVoteClosingForm(teacherPath, board.areVotesClosed)}
${renderAliasSection(teacherPath, aliasBoard)}
<p>Le vote donné pour une scène l’emporte, dans cette scène, sur le vote pour
toute la pièce. Il en va de même pour la distribution.</p>
${content}`,
    renderContents(board.adaptedPlay, {
      entries: [WHOLE_PLAY_ENTRY],
      ...(board.members.length === 0 ? {} : { castSwitch: { castAnchors, hidesCast } }),
    }),
  );
}

function renderMemberItem(member: Member, teacherPath: string): string {
  const firstName = escapeHtml(member.firstName);
  const status = member.hasPicked ? 'a choisi son prénom' : 'n’a pas encore choisi son prénom';
  const linkConfirmation = member.hasPicked
    ? ` data-confirm="Le lien personnel actuel de ${firstName} cessera de fonctionner. Continuer ?"`
    : '';
  return `<li><strong>${firstName}</strong> <span class="status">${status}</span>
  <form method="post" action="${escapeHtml(teacherPath)}/${MEMBERS}/${member.id}/${PERSONAL_LINK}"${linkConfirmation}>
    <button class="secondary">Nouveau lien personnel</button>
  </form>
  <form method="post" action="${escapeHtml(teacherPath)}/${MEMBERS}/${member.id}/${DELETION}"
    data-confirm="Les votes de ${firstName} et sa distribution seront effacés. Continuer ?">
    <button class="secondary">Retirer</button>
  </form></li>`;
}

// On the play, which every member of the troupe opens first.
export function renderFirstNamePicker(members: Member[], troupePath: string): string {
  if (members.length === 0) {
    return '<p>Votre professeur n’a pas encore saisi les prénoms de la troupe.</p>';
  }
  // A first name chosen on another device says how to use it here.
  const buttons = members.map(
    (member) =>
      `<form method="post" action="${escapeHtml(troupePath)}/${MEMBERS}/${member.id}/${IDENTITY}"><button>${escapeHtml(member.firstName)}${member.hasPicked ? ' <span class="status">· déjà choisi</span>' : ''}</button></form>`,
  );
  return `<section class="identity" id="${IDENTITY_ANCHOR}">
<h2>Qui êtes-vous ?</h2>
<p>Choisissez votre prénom pour voter, prendre des notes et aller d’une de vos
répliques à l’autre. Sur cet appareil, vous ne le choisirez qu’une fois.</p>
${buttons.join('\n')}
</section>`;
}

function renderIdentity({ member }: Identity, rolesHtml: string): string {
  return `<section class="identity">
<p>Vous êtes <strong>${escapeHtml(member.firstName)}</strong>.</p>
${rolesHtml}
</section>`;
}

// Next to the reader's first name on the play, which every member opens.
export function renderOtherDevice(personalLink: string): string {
  return `<details>
  <summary>Utiliser un autre appareil</summary>
  <p>Ouvrez-y votre lien personnel : vous y retrouverez votre prénom, vos votes et vos notes.
  Gardez-le pour vous : il permet d’agir en votre nom.</p>
  ${renderLink({
    kind: 'personalLink',
    link: personalLink,
    shareLabel: 'M’envoyer mon lien personnel',
    copyLabel: 'Copier mon lien personnel',
    byMessage: '',
    byQrCode: 'À viser avec votre autre téléphone ou tablette.',
  })}
</details>`;
}

// Scene by scene, each a link to the scene in the play's text.
function renderRoles(
  member: Member,
  { adaptedPlay, castings }: Board,
  sections: Section[],
  troupePath: string,
): string {
  const roles = rolesOf(adaptedPlay, castings, member.id);
  if (roles.length === 0) {
    return '<p>Aucun rôle ne vous est encore distribué.</p>';
  }
  const items = roles.map(({ sceneId, characters }) => {
    const title = sections.find((section) => section.sceneId === sceneId)?.title ?? '';
    return `<li><a href="${escapeHtml(troupePath)}#${anchorOf(sceneId)}">${escapeHtml(title)}</a> : ${escapeHtml(characters.join(', '))}</li>`;
  });
  return `<p>Vous jouez :</p>
<ul class="roles">
${items.join('\n')}
</ul>`;
}

function renderMembersWithoutVote({ members, votes }: Board): string {
  const firstNames = membersWithoutVote(members, votes).map((member) => member.firstName);
  return firstNames.length === 0
    ? ''
    : `<p class="not-voted">Pas encore voté : ${escapeHtml(firstNames.join(', '))}</p>`;
}

function renderBoardContents({ adaptedPlay }: Board): string {
  return renderContents(adaptedPlay, { entries: [WHOLE_PLAY_ENTRY] });
}

function sectionsOf(adaptedPlay: PlayStructure): Section[] {
  const wholePlay: Section = {
    anchor: WHOLE_PLAY_ANCHOR,
    title: WHOLE_PLAY_TITLE,
    sceneId: undefined,
    characters: charactersOfPlay(adaptedPlay),
  };
  const scenes = adaptedPlay.acts.flatMap((act) =>
    act.scenes.map((scene) => ({
      anchor: anchorOf(scene.id),
      title:
        [act.title, scene.title].filter((title) => title !== undefined).join(' · ') ||
        UNTITLED_SCENE_TITLE,
      sceneId: scene.id,
      characters: charactersOfScene(scene),
    })),
  );
  return [wholePlay, ...scenes];
}

function renderVoteSection(
  { anchor, title, sceneId, characters }: Section,
  board: Board,
  voter: { member: Member; troupePath: string } | undefined,
): string {
  const subjects: { label: string; subject: VoteSubject }[] = [
    ...(sceneId === undefined
      ? []
      : [{ label: 'La scène', subject: { sceneId, character: undefined } }]),
    ...characters.map((character) => ({ label: character, subject: { sceneId, character } })),
  ];
  const rows = subjects.map(
    ({ label, subject }) => `<div class="vote-row">
<p><strong>${escapeHtml(label)}</strong>${renderCastMember(subject, board)}</p>
<p class="votes">${renderVoteSummary(votesFor(board.votes, subject), board.members)}</p>
${voter === undefined ? '' : renderVoteForm(subject, board.votes, voter)}
</div>`,
  );
  return `<section class="vote-section" id="${anchor}">
<h2>${escapeHtml(title)}</h2>
${rows.join('\n')}
</section>`;
}

// What the troupe sees once the votes are closed.
function renderCastSection({ anchor, title, sceneId, characters }: Section, board: Board): string {
  const rows = characters.map((character) =>
    sceneId === undefined
      ? renderWholePlayCast(character, board)
      : `<p><strong>${escapeHtml(character)}</strong>${renderCastMember({ sceneId, character }, board) || NOT_CAST}</p>`,
  );
  return `<section class="vote-section" id="${anchor}">
<h2>${escapeHtml(title)}</h2>
${rows.length === 0 ? '<p>Personne ne parle dans cette scène.</p>' : rows.join('\n')}
</section>`;
}

const NOT_CAST = ' — pas encore distribué';

// Who plays the character across its scenes. Played by more than one member,
// or not yet in every scene: one line each, with the scenes as links to their
// sections below.
function renderWholePlayCast(character: string, { adaptedPlay, castings, members }: Board): string {
  const firstNameOf = (memberId: number | undefined) =>
    members.find(({ id }) => id === memberId)?.firstName;
  const castScenes = castScenesOf(adaptedPlay, castings, character);
  const name = `<strong>${escapeHtml(character)}</strong>`;
  if (castScenes.length < 2) {
    const firstName = firstNameOf(castScenes[0]?.memberId);
    return `<p>${name}${firstName === undefined ? NOT_CAST : ` — joué par ${escapeHtml(firstName)}`}</p>`;
  }
  const firstNames = castScenes.flatMap(({ memberId }) => firstNameOf(memberId) ?? []);
  const items = castScenes.map(
    ({ memberId, sceneIds }) =>
      `<li>${escapeHtml(firstNameOf(memberId) ?? 'pas encore distribué')} : ${renderSceneLinks(adaptedPlay, sceneIds)}</li>`,
  );
  return `<p>${name} — joué par ${escapeHtml(NAME_LIST.format(firstNames))} :</p>
<ul>
${items.join('\n')}
</ul>`;
}

// Act by act, each act by its number: "Acte I, Scène 5, Scène 7 ; Acte III,
// Scène 2". An act's title is its number, then maybe a colon and its name
// ("Acte III : La valse des malheurs", see the imparato-markdown skill).
function renderSceneLinks({ acts }: PlayStructure, sceneIds: number[]): string {
  return acts
    .flatMap((act) => {
      const links = act.scenes
        .filter((scene) => sceneIds.includes(scene.id))
        .map(
          (scene) => `<a href="#${anchorOf(scene.id)}">${escapeHtml(scene.title ?? 'Début')}</a>`,
        );
      const actNumber = act.title?.split(' : ')[0];
      return links.length === 0
        ? []
        : [[...(actNumber === undefined ? [] : [escapeHtml(actNumber)]), ...links].join(', ')];
    })
    .join(' ; ');
}

const NAME_LIST = new Intl.ListFormat('fr', { type: 'conjunction' });

// When what was sent is refused, the form opens by itself, with what was
// sent, and its first field takes the focus, which brings the error into
// sight. A name another alias stands for cannot become one: the two would
// chain.
function renderAliasSection(
  teacherPath: string,
  { aliases, characters, error, sent }: AliasBoard,
): string {
  const path = escapeHtml(teacherPath);
  const items = aliases.map(
    ({ id, name, characters: aliasCharacters }) =>
      `<li>«&nbsp;${escapeHtml(name)}&nbsp;» désigne ${escapeHtml(NAME_LIST.format(aliasCharacters))}
  <form method="post" action="${path}/${ALIASES}/${id}/${DELETION}"><button>Annuler</button></form></li>`,
  );
  const aliasCharacters = new Set(aliases.flatMap((alias) => alias.characters));
  const names = characters.filter((character) => !aliasCharacters.has(character));
  const options = names.map(
    (name) =>
      `<option value="${escapeHtml(name)}"${name === sent?.name ? ' selected' : ''}>${escapeHtml(name)}</option>`,
  );
  const sentCharacters = sent?.characters ?? [];
  const checkboxes = characters.map(
    (character) =>
      `<label class="checkbox"><input type="checkbox" name="character" value="${escapeHtml(character)}"${sentCharacters.includes(character) ? ' checked' : ''}> ${escapeHtml(character)}</label>`,
  );
  const typedCharacter = sentCharacters.find((character) => !characters.includes(character)) ?? '';
  return `<section id="${ALIASES_ANCHOR}">
<h2>Noms qui désignent d’autres personnages</h2>
<p>Quand le livre donne un nom à plusieurs personnages («&nbsp;Dupont et Dupont&nbsp;»),
ou un autre nom à l’un d’eux (Célie déguisée en «&nbsp;Attale&nbsp;»), dites qui parle :
dans toute la pièce, ses répliques sont les leurs, pour les votes, la
distribution et le texte pour Imparato. Le texte garde le nom du livre.</p>
${
  items.length === 0
    ? ''
    : `<ul class="aliases">
${items.join('\n')}
</ul>`
}
<details${error === undefined ? '' : ' open'}>
<summary>Dire qu’un nom désigne d’autres personnages</summary>
${renderFormError(error)}
<form method="post" action="${path}/${ALIASES}">
  <label>Le nom
    <select name="name" required${invalidFieldAttributes(error)}${error === undefined ? '' : ' autofocus'}>${options.join('')}</select>
  </label>
  <fieldset>
    <legend>désigne</legend>
    ${checkboxes.join('\n    ')}
    <label>Un autre personnage, qui ne parle pas sous son nom
      <input name="character" maxlength="${MAX_CHARACTER_NAME_LENGTH}" value="${escapeHtml(typedCharacter)}">
    </label>
  </fieldset>
  <button>Enregistrer</button>
</form>
</details>
</section>`;
}

// The teacher still sees the votes once they are closed.
function renderVoteClosingForm(teacherPath: string, areVotesClosed: boolean): string {
  const [action, status, label] = areVotesClosed
    ? [
        `${VOTE_CLOSING}/${DELETION}`,
        'Les votes sont clos : la troupe ne voit plus que la distribution.',
        'Rouvrir les votes',
      ]
    : [
        VOTE_CLOSING,
        'Les votes sont ouverts. Une fois la distribution faite, vous pouvez les clore : la troupe ne verra plus que la distribution.',
        'Clore les votes',
      ];
  return `<form class="vote-closing" method="post" action="${escapeHtml(teacherPath)}/${action}">
<p>${status}</p>
<button class="secondary">${label}</button>
</form>`;
}

// Each row carries its scene, its character and the member chosen.
// Someone plays the character there: in a scene, cast there or for the whole
// play; for the whole play, cast in every scene the character speaks in.
function isCast(
  { sceneId }: Section,
  character: string,
  { adaptedPlay, castings }: Board,
): boolean {
  return sceneId === undefined
    ? isCastInEveryScene(adaptedPlay, castings, character)
    : castMemberIdOf(castings, { sceneId, character }) !== undefined;
}

function isSectionCast(section: Section, board: Board): boolean {
  return section.characters.every((character) => isCast(section, character, board));
}

function renderCastingSection(section: Section, board: Board, castAnchors: Set<string>): string {
  const { anchor, title, sceneId, characters } = section;
  const sceneVotes =
    sceneId === undefined
      ? ''
      : `<p><strong>La scène</strong> : ${renderVoteSummary(votesFor(board.votes, { sceneId, character: undefined }), board.members)}</p>`;
  const rows = characters.map(
    (character) => `<div class="vote-row${isCast(section, character, board) ? ' cast' : ''}">
<input type="hidden" name="scene" value="${sceneId ?? ''}">
<input type="hidden" name="character" value="${escapeHtml(character)}">
<label><strong>${escapeHtml(character)}</strong>
  <select name="member">${renderMemberOptions({ sceneId, character }, board)}</select>
</label>
<p class="votes">${renderVoteSummary(votesFor(board.votes, { sceneId, character }), board.members)}</p>
</div>`,
  );
  return `<section class="vote-section${castAnchors.has(anchor) ? ' cast' : ''}" id="${anchor}">
<h2>${escapeHtml(title)}</h2>
${sceneVotes}
${rows.join('\n')}
</section>`;
}

// In a scene, choosing no one keeps the casting of the whole play.
function renderMemberOptions(
  { sceneId, character }: { sceneId: number | undefined; character: string },
  { members, castings }: Board,
): string {
  const exactCasting = castings.find(
    (casting) => casting.sceneId === sceneId && casting.character === character,
  );
  const wholePlayMemberId =
    sceneId === undefined ? undefined : castMemberIdOf(castings, { sceneId: undefined, character });
  const wholePlayMember = members.find((member) => member.id === wholePlayMemberId);
  const noOneLabel =
    wholePlayMember === undefined
      ? 'Personne'
      : `Comme pour toute la pièce : ${wholePlayMember.firstName}`;
  const options = members.map(
    (member) =>
      `<option value="${member.id}"${member.id === exactCasting?.memberId ? ' selected' : ''}>${escapeHtml(member.firstName)}</option>`,
  );
  return `<option value="">${escapeHtml(noOneLabel)}</option>${options.join('')}`;
}

function renderCastMember(subject: VoteSubject, { castings, members }: Board): string {
  if (subject.character === undefined) {
    return '';
  }
  const memberId = castMemberIdOf(castings, { ...subject, character: subject.character });
  const member = members.find(({ id }) => id === memberId);
  return member === undefined ? '' : ` — joué par ${escapeHtml(member.firstName)}`;
}

function renderVoteSummary(votes: Vote[], members: Member[]): string {
  const firstNameOf = (memberId: number) =>
    members.find((member) => member.id === memberId)?.firstName ?? '';
  const groups = VOTE_LEVELS.map((level) => ({
    level,
    firstNames: votes
      .filter((vote) => vote.level === level)
      .map((vote) => firstNameOf(vote.memberId)),
  })).filter(({ firstNames }) => firstNames.length > 0);
  if (groups.length === 0) {
    return 'Aucun vote';
  }
  return groups
    .map(
      ({ level, firstNames }) =>
        `<span role="img" aria-label="${VOTE_SYMBOLS[level].label} :">${VOTE_SYMBOLS[level].symbol}</span> ${escapeHtml(firstNames.join(', '))}`,
    )
    .join(' · ');
}

// A vote inherited from the whole play shows, lighter, until the member votes
// for the scene itself.
function renderVoteForm(
  subject: VoteSubject,
  votes: Vote[],
  { member, troupePath }: { member: Member; troupePath: string },
): string {
  const ownVote = votesFor(votes, subject).find((vote) => vote.memberId === member.id);
  const isForThisSubject =
    ownVote?.sceneId === subject.sceneId && ownVote?.character === subject.character;
  const buttons = VOTE_LEVELS.map((level) => {
    const { symbol, label } = VOTE_SYMBOLS[level];
    return `<button name="level" value="${level}" title="${label}" aria-label="${label}" aria-pressed="${ownVote?.level === level}">${symbol}</button>`;
  });
  const takeBack = isForThisSubject
    ? '<button name="level" value="" class="secondary">Retirer</button>'
    : '';
  const inherited = ownVote !== undefined && !isForThisSubject ? ' inherited' : '';
  return `<form class="vote-form${inherited}" method="post" action="${escapeHtml(troupePath)}/${VOTES}">
<input type="hidden" name="scene" value="${subject.sceneId ?? ''}">
<input type="hidden" name="character" value="${escapeHtml(subject.character ?? '')}">
${buttons.join('')}${takeBack}
</form>`;
}
