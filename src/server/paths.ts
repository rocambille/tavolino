// The paths of the web app. Their words are French, like the interface.

export const HOME_PATH = '/';
export const CREATION_PATH = '/creer';
export const TEACHER_PATH = '/professeur';
export const TROUPE_PATH = '/troupe';
export const MEMBER_PATH = '/membre';

export const REPLACE_TROUPE_LINK_ACTION = 'remplacer-lien-troupe';
export const REPLACE_TEACHER_LINK_ACTION = 'remplacer-lien-professeur';
export const CUT_ACTION = 'couper';
export const CORRECT_ACTION = 'corriger';
export const RESTORE_ACTION = 'retablir';
export const IMPARATO_EXPORT = 'imparato';
export const IMPARATO_EXPORT_WITH_CUTS = 'imparato-avec-coupes';
export const MEMBERS_ACTION = 'membres';
export const PERSONAL_LINK_ACTION = 'lien-personnel';
export const REMOVE_MEMBER_ACTION = 'retirer';
export const CASTING_ACTION = 'distribution';
export const VOTES_ACTION = 'votes';
export const PICK_ACTION = 'choisir';
export const VOTE_ACTION = 'voter';
export const NOTE_ACTION = 'noter';
export const SHARE_NOTE_ACTION = 'partager-note';
export const DELETE_NOTE_ACTION = 'supprimer-note';
export const PHOTOS_ACTION = 'photos';
export const PHOTO_ACTION = 'photo';
export const IMAGE_ACTION = 'image';
export const CORRECT_PAGE_ACTION = 'corriger-page';
export const REPLACE_PHOTO_ACTION = 'remplacer-photo';
export const REMOVE_PHOTO_ACTION = 'retirer-photo';
export const RETRY_READING_ACTION = 'relancer-lecture';
export const PUBLISH_ACTION = 'publier';
export const DELETE_PHOTOS_ACTION = 'supprimer-photos';

// Anchors on the pages, to come back where the teacher or the member was.
export const TROUPE_ANCHOR = 'troupe';
export const WHOLE_PLAY_ANCHOR = 'personnages';
export const PHOTOS_ANCHOR = 'photos';

export function anchorOf(id: number): string {
  return `p${id}`;
}
