// Generate the script-free portfolio from the same public content as the watch.
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const root = new URL('../', import.meta.url);
const window = {};
runInNewContext(readFileSync(new URL('content.js', root), 'utf8'), {window});
const c = window.CONTENT;
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const a = (url, label) => '<a href="'+escape(url)+'">'+escape(label)+'</a>';
const entry = (title, text, meta = '', link = '') => '<article><h3>'+escape(title)+'</h3>'+meta+'<p>'+escape(text)+'</p>'+link+'</article>\n';
const contact = c.contact;
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(c.name)} · Portfolio</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:48rem;padding:4vw 6vw 8vh;background:#111820;color:#eef1f4;font:17px/1.55 system-ui}
a{color:#e1bf80;text-underline-offset:4px}a:focus-visible{outline:2px solid;outline-offset:3px}
h1,h2,h3,p{margin:0}h1{font:normal clamp(38px,7vw,64px)/1.2 Georgia,serif}h2{border-bottom:1px solid #65707b;margin:2em 0 1em;padding-bottom:.55em;font:600 14px monospace;text-transform:uppercase;letter-spacing:.12em;color:#e1bf80}
h3{font:normal 26px Georgia,serif}article{margin:1.5em 0}small{color:#c2cbd5;display:block;margin:.25em 0 .55em}
nav,header div{display:flex;flex-wrap:wrap;gap:0 1.2em}header{padding:2rem 0 1rem}nav a,header a,article a{display:inline-flex;align-items:center;min-height:44px}
@page{size:letter;margin:.55in .65in}
@media print{.screen,nav,article a{display:none}body{max-width:none;padding:0;color:#172333;background:white;font:10pt/1.36 Arial}header{padding:0}header div{margin:4pt 0}header a{min-height:0}a,small{color:#334960}h1{font-size:28pt}h2{color:#755527;font:700 10pt Arial;margin:14pt 0 6pt;padding-bottom:4pt}h3{font:bold 11pt Arial}small{font-size:9.5pt;margin:1pt 0 3pt}article{margin:9pt 0;break-inside:avoid}}
</style>
<nav aria-label="Portfolio"><a href="./#nointro">Interactive watch</a><a href="#experience">Experience</a><a href="#projects">Projects</a><a href="#interests">Interests</a></nav>
<header><h1>${escape(c.name)}</h1>
<div>${a('mailto:'+contact.email,contact.email)} ${a(contact.linkedin,'LinkedIn')} ${contact.resume?'<a class="screen" download href="'+escape(contact.resume)+'">Download résumé (PDF)</a>':''}</div>
<p>${escape(c.fullSet.city)} · UCLA · ${escape(c.signedOnTheBack[1].text)}</p></header>
<main><h2 id="experience">Experience</h2>
${c.jobOrder.map(k=>c.jobs[k]).map(j=>entry(j.title,j.text,'<small>'+escape(j.place)+' · '+escape(j.years)+'</small>',j.link?a(j.link,j.linkText):'')).join('')}
<h2 id="projects">Selected projects</h2>
${c.projects.filter(p=>!p.hidden).map(p=>entry(p.title,p.text,'',p.link?a(p.link,p.linkText):p.video?a(p.video,'Watch demo'):'' )).join('')}
<div class="screen"><h2>Writing</h2>${c.articles.filter(i=>!i.hidden).map(i=>entry(i.title,i.text,'',a(i.link,'Read article'))).join('')}
<h2>Film</h2>${c.film.map(i=>a('photos/'+i.file,i.title)).join(' · ')}
<h2 id="interests">Interests</h2>${Object.values(c.interests).map(i=>entry(i.title,i.text)).join('')}</div></main></html>\n`;
const file = new URL('portfolio.html',root);
if (process.argv.includes('--check')) {
  if (readFileSync(file,'utf8') !== html) throw Error('Run node scripts/portfolio.mjs to refresh portfolio.html');
} else writeFileSync(file,html);
