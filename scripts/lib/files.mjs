// Folder reading, shared by the build and the site check.
import { readdir } from 'node:fs/promises';
import path from 'node:path';

/** All the files of a folder, subfolders included, in order: the site version is a hash and depends on it. */
export async function listFiles(dir) {
  const output = [];
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) output.push(...(await listFiles(fullPath)));
    else output.push(fullPath);
  }
  return output.sort();
}
