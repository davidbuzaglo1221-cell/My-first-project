// Builds sim/index.html: the test page with the real agent code inside.
import { readFileSync, writeFileSync } from 'node:fs';
const here = (p) => new URL(p, import.meta.url);
const agent = readFileSync(here('../src/agent.js'), 'utf8').replace(/^export /gm, '');
const config = readFileSync(here('../config.json'), 'utf8');
const html = readFileSync(here('template.html'), 'utf8')
  .replace('/*AGENT*/', () => agent)
  .replace('/*CONFIG*/', () => config.trim());
writeFileSync(here('index.html'), html);
