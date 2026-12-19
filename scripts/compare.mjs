#!/usr/bin/env node
// Local review only. The release build never includes this site or its reference copy.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { build, ROOT, assemble } from './build.mjs';
import { serve, openBrowser } from './serve.mjs';

const ref = 'c41786934f19ec9995ca1aed6862c41c11cebba5';
const digest = 'e1438821b5bca504e40901dd3f2bed9bdc0afba39c665ac6275b638217a370ae';
const out = join(ROOT, '.compare'), current = join(out, 'current'), original = join(out, 'original');
const tools = join(ROOT, 'tools', 'compare');
const args = process.argv.slice(2);
const port = args.includes('--port') ? Number(args[args.indexOf('--port') + 1]) : 5174;

function hasReference() {
  const page = join(original, 'index.html');
  return existsSync(page) && existsSync(join(original, 'vendor')) && existsSync(join(original, 'music'))
    && createHash('sha256').update(readFileSync(page)).digest('hex') === digest;
}

function buildReference() {
  if (hasReference()) return;
  // Use the tagged build script and assets. No checkout, dependency installs or edits to the user's branch.
  const temp = mkdtempSync(join(tmpdir(), 'tree-original-'));
  try {
    const archive = join(temp, 'original.tar');
    execFileSync('git', ['archive', '--format=tar', '--output', archive, ref, 'src', 'scripts/build.mjs', 'public', 'package.json'], { cwd: ROOT });
    execFileSync('tar', ['-xf', archive, '-C', temp]);
    execFileSync(process.execPath, [join(temp, 'scripts/build.mjs'), '--out', original], { cwd: temp });
    if (!hasReference()) throw new Error('Reference HTML failed its SHA-256 check.');
  } catch (e) {
    console.error('The first comparison build needs Git, tar and the v2.0.0 commit. You can also put its production build in .compare/original/.');
    throw e;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function copyTools() {
  for (const f of readdirSync(tools)) copyFileSync(join(tools, f), join(out, f));
}

mkdirSync(out, { recursive: true });
buildReference();
build({ out: current, development: true });
copyTools();
console.log('Stage 5.0 verified · ' + ref.slice(0, 7));
if (!args.includes('--build-only')) {
  await serve({ dir: out, port, host: '127.0.0.1', noCache: true, quiet: true });
  const url = 'http://127.0.0.1:' + port + '/';
  console.log('Local art comparison   ' + url);
  if (args.includes('--open')) openBrowser(url);
  if (args.includes('--watch')) {
    // Only the inlined source and studio files change during art direction.
    const { watch } = await import('node:fs');
    let timer;
    const changed = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          writeFileSync(join(current, 'index.html'), assemble({ development: true }).html);
          copyTools();
          console.log('Rebuilt. Reload the comparison.');
        } catch (err) { console.error(err.message); }
      }, 180);
    };
    for (const folder of ['scene','ui','styles', 'assets','gesture','']) watch(join(ROOT,'src',folder), changed);
    watch(tools, changed);
  }
}
