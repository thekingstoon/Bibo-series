// Pack the film into one self-contained HTML file:  npm install && npm run build
import * as esbuild from 'esbuild';
import fs from 'node:fs';

const bundle = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2019', legalComments: 'inline' });
const code = bundle.outputFiles[0].text;
const font = fs.readFileSync('vendor/fonts/FredokaOne-Regular.ttf').toString('base64');
const voices = fs.readFileSync('voices/lines.json', 'utf8');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('src/page.html', 'utf8')
  .replace('/*FONT*/', () => font)
  .replace('/*VOICES*/', () => 'window.VOICES=' + safe(voices) + ';')
  .replace('/*APP*/', () => safe(code));
fs.writeFileSync('bibo.html', html);
console.log(`wrote bibo.html  ${(fs.statSync('bibo.html').size / 1024).toFixed(0)} KB (code ${(code.length / 1024).toFixed(0)} KB)`);
