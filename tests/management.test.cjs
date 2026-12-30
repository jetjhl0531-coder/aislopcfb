const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fresh}=require('./helpers.cjs');

test('staff budget rejects hires that exceed available funds', async () => {
  const {run}=await fresh('Kent State');
  run('hireStaff("OC","Test OC",99);hireStaff("DC","Test DC",99);hireStaff("REC","Test REC",99)');
  assert.ok(run('spent()<=budget()'));
  assert.equal(run('Object.keys(G.staff).length'),1);
});

test('replacing staff charges only the new salary relative to the budget', async () => {
  const {run}=await fresh();
  run('hireStaff("OC","First OC",75);hireStaff("OC","Second OC",85)');
  assert.equal(run('G.staff.OC.n'),'Second OC');
  assert.equal(run('spent()'),run('price(85)'));
  assert.equal(run('Object.keys(G.staff).length'),1);
});

test('booster dinner raises NIL funds and spends three actions', async () => {
  const {run}=await fresh();
  run('var before=G.nil;manage("boost")');
  assert.ok(run('G.nil>before'));
  assert.equal(run('G.ap'),17);
  run('G.ap=2;var last=G.nil;manage("boost")');
  assert.equal(run('G.nil'),run('last'));
  assert.equal(run('G.ap'),2);
});

test('coach and AD meetings update only their relationship and charge actions', async () => {
  const {run}=await fresh();
  run('var t=G.trust,a=G.ad;manage("coach");manage("ad")');
  assert.equal(run('G.trust'),run('t+9'));
  assert.equal(run('G.ad'),run('a+6'));
  assert.equal(run('G.ap'),16);
});

test('changing jobs preserves career history and reloads the new team roster', async () => {
  const {run}=await fresh();
  run('G.hist.push("2027 career record"); G.offers=["Illinois"]; takeJob("Illinois")');
  assert.equal(run('school().n'),'Illinois');
  assert.equal(run('G.year'),2028);
  assert.equal(run('G.hist[0]'),'2027 career record');
  assert.ok(run('G.players===G.rosters.Illinois&&Object.keys(G.staff).length===0&&scheduleValid(G)'));
});
