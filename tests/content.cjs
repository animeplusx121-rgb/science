const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'bank.js'),'utf8');
const context=vm.createContext({});
vm.runInContext(source,context);
const bank=JSON.parse(JSON.stringify(vm.runInContext('BANK',context)));
const manifest=JSON.parse(fs.readFileSync(path.join(root,'source-manifest.json'),'utf8'));
const byId=new Map(bank.map(q=>[q.id,q]));
assert.equal(bank.length,395);
assert.equal(byId.size,395,'duplicate question IDs');
assert.equal(crypto.createHash('sha256').update(source).digest('hex'),manifest.bankSha256,'bank differs from audited manifest');
assert.deepEqual(manifest.source.selectedPrintedPages,[12,131]);
assert.equal(manifest.source.pageOffset,0);
assert.deepEqual(manifest.pages.map(p=>p.page),Array.from({length:120},(_,i)=>i+12),'every selected page must be inventoried');
const links=[];
const groupIds=[];
for(const page of manifest.pages){
  assert.ok(Array.isArray(page.promptGroups));
  if(!page.promptGroups.length)assert.ok(page.noQuestionsReason,'unexplained blank page '+page.page);
  for(const group of page.promptGroups){
    assert.ok(group.id&&group.original&&group.parts.length,'incomplete source group');
    groupIds.push(group.id);
    for(const id of group.parts){
      const q=byId.get(id);
      assert.ok(q,'missing original source part '+id);
      assert.equal(q.page,page.page,id+' page mismatch');
      assert.equal(q.groupId,group.id,id+' group mismatch');
      links.push(id);
    }
  }
}
assert.equal(new Set(groupIds).size,groupIds.length,'duplicate source group');
assert.equal(groupIds.length,160);
assert.deepEqual([...links].sort(),[...byId.keys()].sort(),'source parts must be represented exactly once');
assert.deepEqual([...new Set(bank.map(q=>q.page))].sort((a,b)=>a-b),manifest.rootAudit.questionPages,'independent root page census mismatch');
const images=new Set();
const counts={unit1:0,unit2:0,unit3:0,unit4:0};
for(const q of bank){
  assert.ok(q.page>=12&&q.page<=131,q.id+' out of scope');
  assert.ok(q.original&&q.question&&q.answer&&q.explanation,q.id+' incomplete text');
  assert.ok(q.category in counts,q.id+' unknown category');
  counts[q.category]++;
  assert.ok(Array.isArray(q.options)&&q.options.length>=2,q.id+' missing choices');
  assert.equal(new Set(q.options).size,q.options.length,q.id+' duplicate choices');
  assert.equal(q.options.filter(x=>x===q.correct).length,1,q.id+' invalid key');
  assert.equal(typeof q.modelAnswer,'boolean',q.id+' missing answer type');
  if(q.unit===4)assert.ok(q.lesson>=13&&q.lesson<=17,q.id+' unintended later lesson');
  for(const prop of ['image','answerImage']){
    if(!q[prop])continue;
    const rel=q[prop].src;
    assert.ok(rel.startsWith('assets/')&&!rel.includes('..'),q.id+' invalid image path');
    assert.ok(q[prop].alt,q.id+' missing image alternative');
    assert.ok(fs.statSync(path.join(root,rel)).size>0,q.id+' missing image');
    images.add(rel);
  }
  if(q.answerTable){
    assert.ok(q.answerTable.headers.length>=2&&q.answerTable.rows.length>=2,q.id+' incomplete table');
    for(const row of q.answerTable.rows)assert.equal(row.length,q.answerTable.headers.length,q.id+' table columns');
  }
}
assert.deepEqual(counts,{unit1:139,unit2:100,unit3:66,unit4:90});
assert.deepEqual([...images].sort(),manifest.assets);
for(const q of bank.filter(q=>q.id.startsWith('p112-activity3-'))){
  assert.ok(q.passage.includes('تعصوني في معروف'),'source quotation must be exact');
}
assert.equal(byId.get('p112-activity3-6').correct,'تعصوني في معروف');
for(const q of bank.filter(q=>q.id.startsWith('p116-activity1-'))){
  assert.ok(q.passage,'missing source text required to answer');
  assert.ok(!q.passage.includes('مكة'),'question passage added an answer hint');
}
for(const q of bank.filter(q=>q.id.startsWith('p075-unit7-')||q.id.startsWith('p027-eval5-')))assert.equal(q.options.length,3,'source MCQ options changed');
for(const q of bank.filter(q=>q.id.startsWith('p087-unit4-')))assert.equal(q.options.length,6,'source word bank incomplete');
assert.ok(byId.get('p131-review6-01').answerImage,'trench drawing has no model diagram');
assert.ok(byId.get('p040-unit3-01').answerImage,'sun-ray drawing has no model diagram');
assert.equal(byId.get('p067-body-01').correct,'القصور');
assert.ok(!byId.get('p036-activity1a-02').options.includes('مياه المحيط المتجمد الشمالي وحدها'),'known ambiguous distractor still present');
process.stdout.write(JSON.stringify({status:'pass',questions:bank.length,selectedPages:120,pagesWithQuestions:manifest.rootAudit.questionPages.length,sourceGroups:groupIds.length,eachSourcePartPresentOnce:true,units:counts,assets:images.size,sourceQuotesChecked:true,originalChoicesPreserved:true,rangeRestricted:true},null,2)+'\n');
