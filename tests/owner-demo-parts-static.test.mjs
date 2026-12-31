import test from 'node:test'
import assert from 'node:assert/strict'
import {SHELL_PARTS,PAJAMA_PARTS,PART_BYTES} from '../lib/owner-demo/part-spec.mjs'
import {selectPinnedParts,PART_CONCURRENCY,PART_TIMEOUT_MS} from '../lib/owner-demo/part-reader.mjs'
import {OUTFIT_ASSETS,OUTFIT_SHELL} from '../lib/owner-demo/outfit-spec.mjs'
test('modular V18 exact pinned immutable parts and bounded slices, legacy API chunks unchanged',()=>{
 assert.equal(PART_BYTES,1000000);assert.equal(PART_CONCURRENCY,2);assert.equal(PART_TIMEOUT_MS,12000);
 assert.equal(SHELL_PARTS.sha256,OUTFIT_SHELL.sha256);assert.equal(PAJAMA_PARTS.sha256,OUTFIT_ASSETS[0].sha256)
 for(const spec of [SHELL_PARTS,PAJAMA_PARTS]){let offset=0;for(const [i,p] of spec.parts.entries()){assert.equal(p.offset,offset);assert.equal(p.path,'/v1/nayla/v18-parts/'+spec.id+'/'+i+'.bin');assert.ok(p.bytes>0&&p.bytes<=PART_BYTES);assert.match(p.sha256,/^[a-f0-9]{64}$/);offset+=p.bytes}assert.equal(offset,spec.bytes)}
 assert.equal(selectPinnedParts(SHELL_PARTS,0,SHELL_PARTS.bytes).length,4);assert.equal(selectPinnedParts(SHELL_PARTS,0,1000000),null)
 for(const c of OUTFIT_ASSETS[0].chunks){const parts=selectPinnedParts(PAJAMA_PARTS,c.offset,c.bytes);assert.ok(parts.length<=2);assert.equal(parts.reduce((n,p)=>n+p.bytes,0),c.bytes)}
 assert.equal(selectPinnedParts({...PAJAMA_PARTS},0,2000000),null);assert.equal(selectPinnedParts(PAJAMA_PARTS,1,2000000),null)
})
