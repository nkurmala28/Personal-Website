import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
test('the NATO has five evenly spaced buckle holes, all in its tail, clear of the round tip and of the bar at six',()=>{
 const NHO=new Function('return '+source.match(/const NHO = (\{[^}]*\})/)[1])(),tip=Number(source.match(/TIPD = (\d+)/)[1]);
 assert.equal(NHO.n,5);assert.equal(NHO.gap,7);
 assert.ok(NHO.at-NHO.r>tip);
 assert.ok(NHO.at+(NHO.n-1)*NHO.gap<=66-10);   // the bar at six is 66 mm from the tip
});
test('the holes and the see-through twins are never built behind the loader, and only worn once they are ready',()=>{
 assert.match(source,/const late = first \? \[\] : \[LATE\.g\]/);
 assert.match(source,/LATE\.holes \? sn\.matH : sn\.mat/);
 assert.match(source,/const backN = wornN && LATE\.back/);
});
