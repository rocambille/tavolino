// The addresses of the web app: English nouns that name resources (decision
// 0006). Forms only send GET and POST: a POST to a collection adds to it, a
// POST to an item changes it, and a POST to its "deletion" removes it.

export const HOME_PATH = '/';
export const CREATION_PATH = '/creation-links';
export const TEACHER_PATH = '/teacher';
export const TROUPE_PATH = '/troupe';
export const MEMBER_PATH = '/member';
// What is kept about people, why, how long, and whom to ask.
export const PRIVACY_PATH = '/privacy';

export const PLAYS = 'plays';
export const TROUPE_LINK = 'troupe-link';
export const TEACHER_LINK = 'teacher-link';
export const CUTS = 'cuts';
export const PASSAGES = 'passages';
export const MEMBERS = 'members';
export const PERSONAL_LINK = 'personal-link';
export const CASTING = 'casting';
export const VOTES = 'votes';
export const VOTE_CLOSING = 'vote-closing';
export const IDENTITY = 'identity';
// On the play, where a member of the troupe chooses their first name.
export const IDENTITY_ANCHOR = 'identity';
export const NOTES = 'notes';
export const PHOTOS = 'photos';
export const IMAGE = 'image';
export const PAGE = 'page';
export const READINGS = 'readings';
export const PUBLICATION = 'publication';
export const IMPARATO_TEXT = 'imparato-text';
export const IMPARATO_TEXT_WITH_CUTS = 'imparato-text-with-cuts';
export const DELETION = 'deletion';
export const ALIASES = 'aliases';
export const CHANGES = 'changes';

// Added to an address once its form is saved, to say so on the page.
export const SAVED_PARAMETER = 'saved';
// On the home page, once a play is deleted: its id, for the device to forget
// its links.
export const DELETED_PLAY_PARAMETER = 'deleted-play';
// On the casting page: the roles already cast are hidden.
export const HIDE_CAST_PARAMETER = 'hide-cast';
// The switch that hides what is cast is submitted with this form, to keep
// hiding once the casting is saved.
export const CASTING_FORM_ID = 'casting';

// Anchors on the pages, to come back where the teacher or the member was.
export const TROUPE_ANCHOR = 'troupe';
export const WHOLE_PLAY_ANCHOR = 'characters';
export const ALIASES_ANCHOR = 'aliases';
export const PHOTOS_ANCHOR = 'photos';

export function anchorOf(id: number): string {
  return `p${id}`;
}
