// Makes the file for itch.io: node tools/itch.mjs  ->  dist/turbo-yeti-itch.zip
// itch.io wants index.html at the top of a zip, at most 1000 files and 500 MB. The game's server stays out of it.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const top = fileURLToPath(new URL('..', import.meta.url)), zip = 'dist/turbo-yeti-itch.zip', parts = ['index.html', 'styles.css', 'CREDITS.md', 'src', 'shared', 'assets'];
mkdirSync(top + 'dist', { recursive: true });
rmSync(top + zip, { force: true });
execFileSync('zip', ['-q', '-9', '-r', '-X', zip, ...parts, '-x', '*/.*'], { cwd: top });
const files = parts.flatMap((p) => statSync(top + p).isDirectory() ? readdirSync(top + p, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()) : [p]).length;
if (files > 1000) throw new Error(`${files} files are too many for itch.io`);
console.log(`${zip}: ${files} files, ${(statSync(top + zip).size / 1e6).toFixed(1)} MB`);
