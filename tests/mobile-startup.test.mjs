import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source = readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
const initialization = source.slice(source.indexOf('let pillowReady = false;'),
  source.indexOf('/* the lid is two leaves'));

test('normal mobile startup skips cushion work and can initialize it later exactly once',()=>{
  const calls=[];
  const state={
    mobileViewport:{matches:true},intro:{on:false},mPillow:{},
    makePillowTextures(){calls.push('textures');return {tc:'color',tn:'normal'};},
    preparePillowCase(){calls.push('case');},
    preparePillowShape(){calls.push('shape');},
    buildPillowMesh(){calls.push('mesh');}
  };
  vm.createContext(state);
  vm.runInContext(initialization,state);
  assert.deepEqual(calls,[]);
  vm.runInContext('ensurePillow(); ensurePillow();',state);
  assert.deepEqual(calls,['textures','case','shape','mesh']);
  assert.equal(state.mPillow.map,'color');
  assert.equal(state.mPillow.normalMap,'normal');
  assert.equal(state.mPillow.needsUpdate,true);
});

test('box disabled skips cushion work at startup everywhere, while explicit BOX_ENABLED builds it',()=>{
  for(const [mobile, intro] of [[false,false],[true,true]]){
    let builds=0;
    const state={BOX_ENABLED:false,mobileViewport:{matches:mobile},intro:{on:intro},mPillow:{},
      makePillowTextures:()=>({tc:'color',tn:'normal'}),
      preparePillowCase(){},preparePillowShape(){},buildPillowMesh(){builds++;}};
    vm.createContext(state); vm.runInContext(initialization,state);
    assert.equal(builds,0);
  }
  for(const [mobile, intro] of [[false,false],[true,true]]){
    let builds=0;
    const state={BOX_ENABLED:true,mobileViewport:{matches:mobile},intro:{on:intro},mPillow:{},
      makePillowTextures:()=>({tc:'color',tn:'normal'}),
      preparePillowCase(){},preparePillowShape(){},buildPillowMesh(){builds++;}};
    vm.createContext(state); vm.runInContext(initialization,state);
    assert.equal(builds,intro?1:0);   // the cushion is only built for a visit that opens with the box
  }
});

test('the mobile project index uses local line art and postpones gallery requests',()=>{
  const hub=html.split('<div class="wlist">')[1].split('</div>')[0];
  assert.equal((hub.match(/<svg /g)||[]).length,3);
  assert.doesNotMatch(hub,/<img/);
  assert.match(source,/act === stopCh\('sec'\) && !WR.requested/);
  assert.match(source,/act === CD && !mobileViewport.matches .*?!filmWarmed/);
});
