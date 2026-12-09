const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
class Node {
  constructor(tag='',text=''){this.tagName=tag.toUpperCase();this.children=[];this.attributes={};this.listeners={};this._text=text;this.className='';this.style={};this.disabled=false;this.value='';this.classList={add:(...names)=>{this.className=[...new Set((this.className+' '+names.join(' ')).split(' ').filter(Boolean))].join(' ')}};}
  append(...children){for(let child of children){if(typeof child==='string')child=new Node('#text',child);child.parentNode=this;this.children.push(child)}}
  replaceChildren(...children){this.children=[];this._text='';this.append(...children)}
  set textContent(value){this.children=[];this._text=String(value)}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('')}
  setAttribute(name,value){this.attributes[name]=String(value)}
  getAttribute(name){return this.attributes[name]??null}
  addEventListener(name,handler){(this.listeners[name]??=[]).push(handler)}
  focus(){document.activeElement=this}
  click(){if(!this.disabled)for(const handler of this.listeners.click??[])handler({target:this})}
  change(value){this.value=String(value);for(const handler of this.listeners.change??[])handler({target:this})}
}
const appNode=new Node('div');appNode.id='app';
const walk=(node)=>[node,...node.children.flatMap(walk)];
const document={createElement:tag=>new Node(tag),createTextNode:text=>new Node('#text',text),getElementById:id=>walk(appNode).find(n=>n.id===id)||null,activeElement:null};
const storage=new Map();
const localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,String(value))};
const window={scrollY:0,scrollTo:(x,y)=>{window.scrollY=y},confirm:()=>true,location:{reload:()=>{}}};
const context=vm.createContext({document,window,localStorage,console});
vm.runInContext(fs.readFileSync(path.join(root,'bank.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(root,'app.js'),'utf8'),context);
const evaluate=code=>vm.runInContext(code,context);
const data=code=>JSON.parse(JSON.stringify(evaluate(code)));
const all=(className)=>walk(appNode).filter(n=>n.className.split(' ').includes(className));
const textButton=text=>walk(appNode).find(n=>n.tagName==='BUTTON'&&n.textContent===text);
const choose=choice=>{const control=all('option').find(n=>n.textContent.replace(/^[✓×]/,'')===choice);assert.ok(control,'missing choice '+choice);control.click();};
const current=()=>data('state.items[state.position]');
const next=()=>{const control=all('next-button')[0];assert.ok(control&&!control.disabled);control.click()};
const finish=(answerFor)=>{
  const total=evaluate('state.items.length');
  for(let i=0;i<total;i++){
    const q=current();
    assert.deepEqual(all('option').map(n=>n.textContent).sort(),[...q.options].sort());
    assert.ok(all('next-button')[0].disabled,'unanswered navigation must be disabled');
    const choice=answerFor(q,i);
    choose(choice);
    if(evaluate('state.mode')==='exam')assert.equal(all('feedback').length+all('key').length+all('source').length+all('correct').length+all('wrong').length,0,'exam leaked answer');
    next();
  }
};
assert.equal(evaluate('BANK.length'),100);
assert.equal(walk(appNode).filter(n=>n.tagName==='SELECT').length,0,'filters should be visible button choices');
assert.equal(all('panel').length,1,'home controls should share one panel as in Lugati');
for(const category of ['all',...data('Object.keys(CATEGORY_LABELS)')]){
  const control=document.getElementById('category-'+category);
  assert.ok(control&&control.tagName==='BUTTON','missing section button '+category);
  assert.ok(control.children.some(n=>n.tagName==='SMALL'),'section count should be under its label');
}
assert.equal(document.getElementById('category-all').getAttribute('aria-pressed'),'true');
for(let model=1;model<=5;model++){
  document.getElementById('model-'+model).click();
  assert.equal(evaluate('filteredPool().length'),20);
  assert.equal(document.activeElement.id,'model-'+model);
}
document.getElementById('model-all').click();
document.getElementById('order-source').click();
document.getElementById('mode-exam').click();
all('start-button')[0].click();
assert.equal(all('feedback').length+all('key').length+all('source').length,0);
const first=current();
choose(first.options.find(o=>o!==first.correct));
assert.equal(all('feedback').length+all('correct').length+all('wrong').length,0);
choose(first.correct);
assert.equal(evaluate('state.choice'),first.correct,'exam should accept changed selection');
next();
for(let i=1;i<100;i++){
  const q=current();choose(q.correct);next();
}
assert.equal(all('review').length,100);
assert.equal(evaluate("readScores()['exam:all:all']"),100);
assert.equal(evaluate('state.answers.filter(a=>a.chosen===a.q.correct).length'),100);
assert.equal(evaluate('new Set(state.answers.map(a=>a.q.id)).size'),100);
textButton('العودة للقائمة').click();
all('start-button')[0].click();
finish(q=>q.options.find(o=>o!==q.correct));
assert.equal(evaluate('state.answers.filter(a=>a.chosen===a.q.correct).length'),0);
assert.equal(all('review-answer').filter(n=>n.className.split(' ').includes('wrongtext')).length,100);
assert.ok(all('score')[0].textContent.startsWith('٠'));
walk(appNode).find(n=>n.tagName==='BUTTON'&&n.textContent.startsWith('إعادة الأسئلة الخاطئة')).click();
assert.equal(evaluate('state.items.length'),100);
finish(q=>q.correct);
assert.equal(evaluate('state.retry'),true);
assert.equal(evaluate("readScores()['exam:all:all']"),100);
textButton('العودة للقائمة').click();
document.getElementById('model-2').click();
document.getElementById('mode-training').click();
all('start-button')[0].click();
const wrongIds=[];
for(let i=0;i<20;i++){
  const q=current();
  if(i<2)wrongIds.push(q.id);
  assert.equal(all('key').length,q.keyword&&q.question.includes(q.keyword)?1:0);
  const answer=i<2?q.options.find(o=>o!==q.correct):q.correct;
  choose(answer);
  assert.equal(all('feedback').length,1);
  assert.equal(all('source').length,1);
  assert.equal(all('correct').length,1);
  assert.equal(all('option').every(n=>n.disabled),true);
  const previous=evaluate('state.choice');
  all('option').find(n=>n.textContent.replace(/^[✓×]/,'')!==previous).click();
  assert.equal(evaluate('state.choice'),previous,'training answer must lock');
  next();
}
assert.equal(evaluate("readScores()['training:2:all']"),90);
walk(appNode).find(n=>n.tagName==='BUTTON'&&n.textContent.startsWith('إعادة الأسئلة الخاطئة')).click();
assert.deepEqual(data('state.items.map(q=>q.id).sort()'),wrongIds.sort());
finish(q=>q.correct);
assert.equal(evaluate("readScores()['training:2:all']"),90,'retry score must not replace full result');
assert.equal(all('review').length,2);
textButton('العودة للقائمة').click();
document.getElementById('model-all').click();
document.getElementById('mode-exam').click();
document.getElementById('order-shuffle').click();
all('start-button')[0].click();
assert.equal(evaluate('new Set(state.items.map(q=>q.id)).size'),100);
finish((q,i)=>i%2===0?q.correct:q.options.find(o=>o!==q.correct));
assert.equal(evaluate('state.answers.filter(a=>a.chosen===a.q.correct).length'),50);
assert.ok(all('score')[0].textContent.startsWith('٥٠'));
const images=data('BANK.filter(q=>q.image).map(q=>({id:q.id,...q.image}))');
for(const image of images){assert.ok(fs.statSync(path.join(root,image.src)).size>0,'image missing '+image.id)}
const before=evaluate('BANK.length');
textButton('العودة للقائمة').click();
for(const category of data('Object.keys(CATEGORY_LABELS)')){
  document.getElementById('category-'+category).click();
  const expected=evaluate(`BANK.filter(q=>q.category===${JSON.stringify(category)}).length`);
  assert.equal(evaluate('filteredPool().length'),expected);
  assert.equal(document.getElementById('category-'+category).getAttribute('aria-pressed'),'true');
}
document.getElementById('category-atoms').click();
document.getElementById('model-5').click();
assert.equal(evaluate('state.category'),'atoms','changing the model must preserve the selected section');
assert.equal(evaluate('filteredPool().length'),5);
assert.equal(document.getElementById('extra-settings').open,true);
assert.ok(all('start-summary')[0].textContent.includes('٥ سؤال'),'summary should show the filtered count');
document.getElementById('mode-training').click();
assert.equal(evaluate('state.category'),'atoms');
assert.equal(evaluate('state.model'),'5');
assert.equal(document.getElementById('extra-settings').open,true,'mode changes should preserve expanded options');
storage.set('science-scores-v1','invalid-json');
evaluate('home()');
assert.equal(all('start-button').length,1,'bad storage must not break home');
assert.equal(evaluate('BANK.length'),before);
evaluate("state.mode='exam';start(BANK.filter(q=>q.id==='m3-q17'))");
assert.equal(all('numeric-equation').length,4,'all numerical options should have isolated arithmetic');
for(const equation of all('numeric-equation'))assert.equal(equation.getAttribute('dir'),'ltr');
const calculation=current();
assert.deepEqual(all('option').map(n=>n.textContent).sort(),[...calculation.options].sort(),'math markup must preserve exact answer text');
choose(calculation.correct);next();
assert.ok(all('numeric-equation').length>=2,'answers and explanations should also isolate arithmetic');
process.stdout.write(JSON.stringify({status:'pass',runtime:'Node VM with event-capable DOM simulation; not a visual browser',models:[20,20,20,20,20],questions:100,examAllCorrect:100,examAllWrong:0,examHalfCorrect:50,training20Correct18:90,retryWrongOnly:2,retryExcludesBestScores:true,examSelectionReplacement:true,trainingLock:true,trainingUnderlineOnly:true,examNoFeedbackOrSourceOrCategoryHints:true,all100QuestionsPresentOncePerAttempt:true,sourceAndShuffleOrder:true,imagesPresent:images.length,uniqueImageAssets:new Set(images.map(i=>i.src)).size,storageFailureHandled:true,buttonBasedFilters:true,singleHomePanel:true},null,2)+'\n');
