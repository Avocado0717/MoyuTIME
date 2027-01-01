import test from 'node:test';
import assert from 'node:assert/strict';
import {startRound, tick, move, steal, reactionTime, COUNT, SLOTS, bellyGrowth} from '../casual/fries/rules.mjs';

const high = () => .99, low = () => 0;
function advance(r,t) {
  for(let n=0;n<Math.round(t*100);n++) tick(r,.01,high);
}
function near() {
  const r=startRound();
  move(r,1);
  advance(r,.2);
  return r;
}

test('belly grows visibly in the first carton and keeps growing at high scores',()=>{
  assert.equal(bellyGrowth(0),0);
  assert.ok(bellyGrowth(6)>.26);
  for (const score of [1,6,20,50,100,1000,1000000]) {
    assert.ok(bellyGrowth(score+.5)>bellyGrowth(score));
    assert.ok(bellyGrowth(score+1)>bellyGrowth(score+.5));
  }
});
test('fries require an adjacent, grounded seagull and score only once per peck',()=>{
  const r=startRound();
  advance(r,60);
  assert.equal(r.left, COUNT);
  assert.equal(steal(r),false);
  assert.equal(move(r,1),true);
  assert.equal(steal(r),false);
  advance(r,.2);
  assert.equal(steal(r,high),true);
  assert.equal(steal(r,high),false);
  advance(r,.8);
  assert.equal(r.score,1);
  assert.equal(r.left,COUNT-1);
});
test('the gull starts in the middle of three slots and can only steal at the right end',()=>{
  assert.equal(SLOTS.length,3);
  assert.equal(startRound().position,1);
  const r=near();
  assert.equal(r.position,2);
  assert.equal(move(r,1),false);
  for (const direction of [-1,1]) {
    for (let step=1;step<=2;step++) {
      assert.equal(move(r,direction,high),true);
      advance(r,.2);
      assert.equal(r.position,direction<0?2-step:step);
      if (r.position!==2) assert.equal(steal(r),false);
    }
    assert.equal(move(r,direction),false);
  }
  assert.equal(steal(r,high),true);
});
test('the same 230ms dodge works at ten fries but fails at fifteen',()=>{
  for (const [score,seconds] of [[0,.65],[3,.55],[6,.38],[10,.27],[15,.21],[20,.16],[100,.16]]) {
    const r=near();
    r.score=score;
    steal(r,low);
    advance(r,.19);
    assert.equal(r.phase,'strike');
    assert.equal(r.duration,seconds);
    advance(r,.23);
    assert.equal(move(r,-1),score<15);
    assert.equal(r.phase,score<15?'miss':'caught');
  }
});
test('a warning can be misleading but a real strike can always be dodged',()=>{
  const r=near();
  r.score=20;
  assert.equal(r.sign,0);
  steal(r,low);
  advance(r,.32);
  assert.equal(r.phase,'strike');
  const slow={...r};
  assert.equal(move(r,-1),true);
  advance(r,2);
  assert.equal(r.phase,'idle');
  assert.equal(r.left,COUNT);
  advance(slow,2);
  assert.equal(slow.phase,'over');
  assert.equal(move(slow,-1),false);
  assert.ok(reactionTime(20)<reactionTime(3));
  assert.ok(reactionTime(3)<reactionTime(0));
});
test('waiting out a feint earns the fry, fleeing loses the opportunity',()=>{
  const r=near();
  r.score=4;
  const rolls=[.99,.01];
  steal(r,()=>rolls.shift());
  advance(r,.26);
  assert.equal(r.phase,'feint');
  const flight={...r};
  move(flight,-1);
  advance(r,1);
  advance(flight,1);
  assert.equal(r.score,5);
  assert.equal(flight.score,4);
});
test('either diner can finish the carton; replacement is exclusive',()=>{
  for(const player of [true,false]){
    const r=near();
    r.left=1;
    if(player) steal(r,high);
    else r.hunger=0;
    advance(r,1.4);
    assert.equal(r.phase,'refill');
    assert.equal(steal(r),false);
    assert.equal(r.left,0);
    advance(r,2.2);
    assert.equal(r.boxes,1);
    assert.equal(r.score,Number(player));
    assert.equal(r.left,COUNT);
  }
});
test('a retreat can distract the human but spamming reversals raises suspicion',()=>{
  const r=near();
  move(r,-1,low);
  assert.ok(r.fooled>0);
  advance(r,.2);
  move(r,1);
  advance(r,.2);
  move(r,-1,high);
  advance(r,.2);
  move(r,1);
  advance(r,.2);
  move(r,-1,low);
  assert.equal(r.fooled,0);
  assert.ok(r.attention>.2);
});
