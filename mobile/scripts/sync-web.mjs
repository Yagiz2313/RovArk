import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const staticDir = resolve(root, '..', 'src', 'main', 'resources', 'static');
const catalogFile = resolve(root, '..', 'src', 'main', 'resources', 'data', 'cars-catalog.json');
const wwwDir = resolve(root, 'www');

if (!existsSync(staticDir)) {
  console.error('Static kaynak dizini bulunamadı:', staticDir);
  process.exit(1);
}

rmSync(wwwDir, { recursive: true, force: true });
mkdirSync(resolve(wwwDir, 'data'), { recursive: true });
cpSync(staticDir, wwwDir, { recursive: true });
cpSync(catalogFile, resolve(wwwDir, 'data', 'cars-catalog.json'));

console.log('Mobil web paketi hazırlandı:', wwwDir);
