import {enabledAriaV28,enabledAriaV29,enabledAriaV30} from './game-save-spec.mjs'
export const PROLOGUE_HEADER='X-AJN-Aria-Prologue'
const spec={"id":"aria-prologue-v4-480p","endpoint":"/api/owner-demo/aria/prologue/v4","bytes":2798916,"sha256":"d266606c9e99fc01bf498e0995c140e25e157e6601eab97fb9892c6d522d6a61","parts":[{"path":"/v1/aria/prologue-v4/0.bin","offset":0,"bytes":1000000,"sha256":"fcc843288deaf1e81dcb5b9d513f380ec33895a2069efb0ef9067c9db34a077a"},{"path":"/v1/aria/prologue-v4/1.bin","offset":1000000,"bytes":1000000,"sha256":"dbbd03b4a093f40148985988cf8debba846b9f51f028af7fde8eb495ddbba51f"},{"path":"/v1/aria/prologue-v4/2.bin","offset":2000000,"bytes":798916,"sha256":"575f3118d7395740602688a5a1257b6e633a212fbd07a39c85e724d038e1f268"}]}
export const ARIA_PROLOGUE=Object.freeze({...spec,parts:Object.freeze(spec.parts.map(Object.freeze))})
export const enabledAriaPrologue=entry=>enabledAriaV28(entry)||enabledAriaV29(entry)||enabledAriaV30(entry)
