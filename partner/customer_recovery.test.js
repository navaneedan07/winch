'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function languageApi(){
  const context={
    localStorage:{getItem:()=> 'en',setItem(){}},
    navigator:{language:'en'},
    document:{createTreeWalker(){throw Error('DOM walker not needed in this test');}},
    NodeFilter:{SHOW_TEXT:4}
  };
  const source=fs.readFileSync(require.resolve('../banking/dist/language.js'),'utf8')
    .replace('const Language=(()=>{','globalThis.Language=(()=>{');
  vm.runInNewContext(source,context);
  return context.Language;
}

test('customer recovery prompts have Tamil and Hindi translations',()=>{
  const language=languageApi();
  const prompts=[
    'Recovery assistant','Review this payment decision','Customer review',
    'What should the bank review?','The recipient is someone I know',
    'I expected this payment','I need help deciding','Something else',
    'Send review request','Choose the closest description. For real support, use your bank’s official app or the number on your card.',
    'I sent this payment and need urgent help','Cooling-off period ended. No payment was sent.'
  ];
  for(const code of ['ta','hi']){
    language.set(code);
    for(const prompt of prompts)assert.notEqual(language.text(prompt),prompt,`${code}: ${prompt}`);
  }
});

test('challenge and incident choices are allowlisted and retained locally',()=>{
  const bank=require('../banking/dist/engine');
  const now=Date.now(),rows=[];
  const record=bank.create(rows,{ref:'W-2223456789ABCDEF',id:'payee@demo',name:'Payee',paise:4800000},
    {state:'Active',source:'test',at:now},null,{state:'Idle',source:'test',at:now});
  assert.equal(record.status,'Held');
  bank.update(rows,record.ref,'challenge','I expected this payment');
  assert.equal(record.challengeReason,'I expected this payment');
  assert.throws(()=>bank.update(rows,record.ref,'report','arbitrary notes'),/closest incident description/);
  bank.update(rows,record.ref,'report','I do not recognise this payment');
  assert.equal(record.report,'I do not recognise this payment');
  assert.equal(rows[0],record);
});
