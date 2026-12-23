'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const rules=require('../js/rules.js');

test('Коллизия учитывает касание, но не зазор',()=>{
  assert.equal(rules.overlaps(3,-4,5),true);
  assert.equal(rules.overlaps(3,-4.01,5),false);
});
test('Во всех воротах остаётся проход со звездой',()=>{
  for (const height of [120,620]) for (const gap of [1,2,3]) {
    const lanes=rules.gate(gap,height,40);
    const stars=lanes.filter(l=>l.type==='star');
    assert.equal(stars.length,1);
    assert.ok(lanes.every(l=>l.y>=0 && l.y<=1));
    assert.ok(lanes.filter(l=>l.type==='rock').every(l=>Math.abs(l.y-stars[0].y)*height>40));
  }
});
test('Серия завершается при промежутке больше трёх секунд',()=>{
  assert.equal(rules.nextCombo(6,3),7);
  assert.equal(rules.nextCombo(6,3.01),1);
});
test('Очки складываются из базы и ограниченных множителей',()=>{
  assert.equal(rules.points(15,0,1),15);
  assert.equal(rules.points(20,2,3,true,true),61);
  assert.equal(rules.points(20,200,999),45);
});
test('Удвоение работает отдельно от критического удара и на отражении',()=>{
  assert.equal(rules.damage('spark',false,1),1);
  assert.equal(rules.damage('spark',true,1),2);
  assert.equal(rules.damage('spark',true,5),4);
  assert.equal(rules.damage('reflect',false,5),1);
  assert.equal(rules.damage('reflect',true,5),2);
  assert.equal(rules.damage('shield',false,0),2);
});
test('Рецепты списывают материалы однократно и не меняют входные данные',()=>{
  const bag=Object.freeze({feather:3,crystal:3,haste:0,power:0});
  const after=rules.craft(bag,'haste');
  assert.deepEqual(after,{feather:1,crystal:2,haste:1,power:0});
  assert.deepEqual(rules.craft(after,'power'),{feather:0,crystal:0,haste:1,power:1});
});
test('Нехватка материалов, заполненный слот и неверный рецепт блокируют крафт',()=>{
  const bag={feather:1,crystal:4,haste:0,power:9};
  for (const key of ['haste','power','invalid']) assert.equal(rules.craft(bag,key),null);
});
test('Ускорение на 60% не переносит кота за цель',()=>{
  const slow=rules.movement(0,null,1,.1,false);
  assert.equal(rules.movement(0,null,1,.1,true),slow*1.6);
  assert.equal(rules.movement(.4,.42,0,.1,true),.42);
});
test('Персонаж не вылетает за верхнюю и нижнюю границы',()=>{
  assert.equal(rules.movement(.03,null,-1,.1,true),0);
  assert.equal(rules.movement(.97,null,1,.1,false),1);
});
test('Свайпы отличимы от коротких касаний и медленной проводки',()=>{
  assert.equal(rules.swipe(60,4,200),'shield');
  assert.equal(rules.swipe(10,-55,120),'up');
  assert.equal(rules.swipe(-10,48,130),'down');
  assert.equal(rules.swipe(80,4,510),'drag');
  assert.equal(rules.swipe(5,3,100),'drag');
});
