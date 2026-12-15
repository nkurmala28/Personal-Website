import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const page = read('portfolio.html');
const window = {};
runInNewContext(read('content.js'), {window});
const content = window.CONTENT;

test('the fallback stays hidden during loading and the script-free portfolio is current', () => {
  execFileSync(process.execPath, ['scripts/portfolio.mjs', '--check'], {cwd:root});
  assert.doesNotMatch(page, /<script\b/i);
  const loader = read('index.html').match(/<div id="load" .*?\n/)[0];
  assert.doesNotMatch(loader, /<nav/);
  assert.match(loader, /<a id="load-fallback" href="\.\/portfolio.html" hidden>/);
  for (const id of ['experience','projects']) {
    assert.ok(page.includes('id="'+id+'"'));
  }
  for (const job of Object.values(content.jobs)) assert.ok(page.includes(job.title));
  for (const p of content.projects) assert.equal(page.includes(p.title), !p.hidden);
  for (const [,path] of page.matchAll(/href="(photos\/[^"]+)"/g)) assert.ok(statSync(new URL(path,root)).size > 0);
});

test('contact actions point to configured addresses and omit resume when unset', () => {
  const { email, linkedin, resume } = content.contact;
  assert.ok(page.includes('href="mailto:'+email+'"'));
  assert.ok(page.includes('href="'+linkedin+'"'));
  if (resume) {
    assert.ok(page.includes('download href="'+resume+'"'));
    const pdf = readFileSync(new URL(resume, root), 'latin1');
    assert.match(pdf, /^%PDF-/);
    assert.equal(pdf.match(/\/Type\s*\/Page\b/g)?.length,1);
  } else {
    assert.doesNotMatch(page, /Download résumé/i);
  }
});
