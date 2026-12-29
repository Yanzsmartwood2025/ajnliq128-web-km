import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const {outputText}=ts.transpileModule(await readFile(new URL('../lib/starlight-layout.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}});
const exports={}; vm.runInNewContext(outputText,{exports});
const {starlightBookDimensions}=exports;

test('Starlight book reserves header space at six viewport sizes, including landscape',()=>{
  for(const [w,h] of [[320,568],[390,844],[844,390],[768,1024],[1024,768],[1440,900]]){
    const {height,width}=starlightBookDimensions(w,h);
    assert.ok(width<=w-(w<768?24:120));
    assert.ok(height<=h-(w<768?94:150));
    assert.ok(width<=500&&height<=700&&width>0&&height>0);
  }
  assert.equal(starlightBookDimensions(844,390).height,240);
});

test('the mobile Starlight tools control has the existing translated accessible label',async()=>{
  const source=await readFile(new URL('../components/starlight-book.tsx',import.meta.url),'utf8');
  assert.match(source,/className="book-menu-button"[^\n]*aria-label=\{t\('openTools'\)\}/);
});
