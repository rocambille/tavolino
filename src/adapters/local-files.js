// Reading and writing the local files the conversion needs.

import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { orderPhotoNames } from '../core/photo-order.js';

const MEDIA_TYPES_BY_EXTENSION = {
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};
const SKILLS_FOLDER = new URL('../../.agents/skills/', import.meta.url);

// Folders keep the order they are given in. Photos inside a folder are put in
// the order they were taken.
export async function listPhotoPaths(folderOrPhotoPaths) {
  const photoPaths = [];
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

export async function readPhoto(photoPath) {
  return {
    name: basename(photoPath),
    mediaType: MEDIA_TYPES_BY_EXTENSION[extname(photoPath).toLowerCase()],
    bytes: await readFile(photoPath),
  };
}

export async function readSkill(skillName) {
  return readFile(new URL(`${skillName}/SKILL.md`, SKILLS_FOLDER), 'utf8');
}

export async function writeTextFiles(folderPath, textsByFileName) {
  await mkdir(folderPath, { recursive: true });
  for (const [fileName, text] of Object.entries(textsByFileName)) {
    await writeFile(join(folderPath, fileName), text);
  }
}

function isPhotoName(fileName) {
  return extname(fileName).toLowerCase() in MEDIA_TYPES_BY_EXTENSION;
}
