// Reading and writing the local files the conversion needs.

import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { orderPhotoNames } from '../core/photo-order.ts';

type MediaType = 'image/jpeg' | 'image/png' | 'image/webp';

export type Photo = { name: string; mediaType: MediaType; bytes: Buffer };

const MEDIA_TYPES_BY_EXTENSION: Record<string, MediaType> = {
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};
const SKILLS_FOLDER = new URL('../../.agents/skills/', import.meta.url);

// Folders keep the order they are given in. Photos inside a folder are put in
// the order they were taken.
export async function listPhotoPaths(folderOrPhotoPaths: string[]): Promise<string[]> {
  const photoPaths: string[] = [];
  for (const path of folderOrPhotoPaths) {
    if ((await stat(path)).isDirectory()) {
      const photoNames = (await readdir(path)).filter(isPhotoName);
      photoPaths.push(...orderPhotoNames(photoNames).map((photoName) => join(path, photoName)));
    } else {
      photoPaths.push(path);
    }
  }
  return photoPaths;
}

export async function readPhoto(photoPath: string): Promise<Photo> {
  const mediaType = MEDIA_TYPES_BY_EXTENSION[extname(photoPath).toLowerCase()];
  if (mediaType === undefined) {
    const extensions = Object.keys(MEDIA_TYPES_BY_EXTENSION).join(', ');
    throw new Error(`${photoPath} is not a photo: expected one of ${extensions}.`);
  }
  return { name: basename(photoPath), mediaType, bytes: await readFile(photoPath) };
}

export async function readSkill(skillName: string): Promise<string> {
  return readFile(new URL(`${skillName}/SKILL.md`, SKILLS_FOLDER), 'utf8');
}

export async function writeTextFiles(
  folderPath: string,
  textsByFileName: Record<string, string>,
): Promise<void> {
  await mkdir(folderPath, { recursive: true });
  for (const [fileName, text] of Object.entries(textsByFileName)) {
    await writeFile(join(folderPath, fileName), text);
  }
}

function isPhotoName(fileName: string): boolean {
  return extname(fileName).toLowerCase() in MEDIA_TYPES_BY_EXTENSION;
}
