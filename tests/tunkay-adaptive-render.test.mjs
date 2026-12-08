import test from 'node:test'
import assert from 'node:assert/strict'
import {initialStageChoice,wantsDepth,createFightRenderBudget,budgetFightResolution,fightRenderInterval} from '../public/tunkay/fight-render-budget.mjs'
test('safe startup',()=>{assert.equal(initialStageChoice(null,null),'auto');assert.equal(initialStageChoice('depth','1'),'auto');assert.equal(initialStageChoice('depth',null),'depth');assert.equal(wantsDepth('auto'),false);assert.equal(wantsDepth('depth'),true)})
test('adaptive render-only budgets',()=>{const b=createFightRenderBudget();for(let i=0;i<24;i++)b.sample(40,80);assert.equal(b.level,2);const s=budgetFightResolution(1920,1080,2);assert.ok(s.width*s.height<=360000);assert.equal(fightRenderInterval(2,false,false),50);for(let i=0;i<180;i++)b.sample(4,50);assert.equal(b.level,1);for(let i=0;i<180;i++)b.sample(4,33);assert.equal(b.level,0)})
