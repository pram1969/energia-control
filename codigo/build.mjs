import { build } from 'esbuild';
import { compile } from 'tailwindcss';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
fs.rmSync('dist', { recursive: true, force: true });
fs.cpSync('public', 'dist', { recursive: true });

await build({
  entryPoints: { app: 'src/main.jsx' }, bundle: true, minify: true, outdir: 'dist', format: 'esm', splitting: true, chunkNames: 'parte-[name]-[hash]', jsx: 'automatic', target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"', __VERSAO__: JSON.stringify(pkg.version) }, legalComments: 'linked',
});

fs.copyFileSync(require.resolve('pdfjs-dist/legacy/build/pdf.worker.min.mjs'), 'dist/pdf.worker.min.mjs');

// Tailwind: compila apenas as classes encontradas no código.
const fontes = fs.readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.jsx')).map((f) => fs.readFileSync(path.join('src', f), 'utf8'));
const candidatos = [...new Set(fontes.join('\n').split(/[\s"'`{}<>;=]+/))];
const compilador = await compile(fs.readFileSync('src/styles.css', 'utf8'), {
  loadStylesheet: async (id, base) => {
    const file = id === 'tailwindcss' ? require.resolve('tailwindcss/index.css') : path.resolve(base, id);
    return { path: file, base: path.dirname(file), content: fs.readFileSync(file, 'utf8') };
  },
});
fs.writeFileSync('dist/app.css', compilador.build(candidatos));

const lista = fs.readdirSync('dist', { recursive: true })
  .filter((f) => fs.statSync(path.join('dist', f)).isFile() && f !== 'sw.js').sort();
const hash = crypto.createHash('sha256');
for (const f of [...lista, 'sw.js']) hash.update(fs.readFileSync(path.join('dist', f)));
const sw = fs.readFileSync('dist/sw.js', 'utf8')
  .replace('__HASH__', hash.digest('hex').slice(0, 12))
  .replace('__FICHEIROS__', JSON.stringify(lista.map((f) => './' + f.replaceAll(path.sep, '/'))));
fs.writeFileSync('dist/sw.js', sw);
console.log('Compilado em dist/:', lista.join(', '));
