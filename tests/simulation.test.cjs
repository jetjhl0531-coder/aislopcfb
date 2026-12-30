const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

test('preseason and weekly poll snapshots and scoreboard agree with actual results', async () => {
  const {run,app,storage}=await game();
  run('start(0);go("game");');
  assert.equal(run('G.pollHistory[0].length'),25);
  assert.equal(run('G.pollHistory[0].join()===preseasonPoll().map(x=>x.n).join()'),true);
  assert.ok(run('gamePreview().includes("Win probability")'));
  assert.ok(run('scoreboardPage().includes("Upcoming")'));
  run('play();openTab("Scoreboard");');
  assert.equal(run('G.pollHistory[1].length'),25);
  assert.ok(app.innerHTML.includes('69 games'));
  assert.ok(app.innerHTML.includes('Final'));
  assert.ok(app.innerHTML.includes('result-win'));
  assert.equal(run('scoreboardPage().includes("Upcoming")'),false);
  assert.ok(run('pollPage().includes("Change")'));
  run('F.scoreWeek="Week 2";F.scoreFilter="All";render()');
  assert.ok(app.innerHTML.includes('Upcoming'));
  run('setTheme("dark")');
  assert.equal(storage.warroomTheme,'dark');
  assert.equal(run('document.documentElement["data-theme"]'),'dark');
  const restored=await game({warroom2:storage.warroom2,warroomTheme:storage.warroomTheme});
  assert.equal(restored.run('G.pollHistory[1].join()'),run('G.pollHistory[1].join()'));
  assert.equal(restored.run('document.documentElement["data-theme"]'),'dark');
  restored.run('setTheme("system")');
  assert.equal(restored.run('document.documentElement["data-theme"]'),undefined);
});

test('weekly play updates the managed record, resets actions and records every game', async () => {
  const {run}=await fresh();
  run('G.ap=0;play()');
  assert.equal(run('G.week'),2);
  assert.equal(run('G.w+G.l'),1);
  assert.equal(run('G.ap'),20);
  assert.equal(run('G.results[0].length'),run('SCHOOLS.length/2'));
  assert.ok(run('G.results[0].every(r=>Number.isInteger(r[2])&&Number.isInteger(r[3])&&r[2]!==r[3])'));
});

test('pending event prevents advancing the week', async () => {
  const {run}=await fresh();
  run('G.event={t:"Pending",o:[["Continue",{}]]}; play()');
  assert.equal(run('G.week'),1);
  assert.equal(run('G.results[0].length'),0);
  run('choose(0);play()');
  assert.equal(run('G.week'),2);
});

test('event choice clamps budgets and relationship ratings and clears the event', async () => {
  const {run}=await fresh();
  run('G.nil=.2;G.ap=1;G.trust=98;G.event={t:"test",o:[["Choice",{nil:-1,ap:-3,trust:15}]]};choose(0)');
  assert.equal(run('G.nil'),0);
  assert.equal(run('G.ap'),0);
  assert.equal(run('G.trust'),100);
  assert.equal(run('G.event'),null);
});

test('simulation stop flag halts automatic play and releases the simulation lock', async () => {
  const {run}=await fresh();
  const pending=run('simulateGames("season")');
  run('simStop=true');
  await pending;
  assert.equal(run('G.week'),2);
  assert.equal(run('simMode'),null);
  assert.equal(run('G.done'),false);
});

test('news and activity logs remain bounded after repeated messages', async () => {
  const {run}=await fresh();
  run('for(let i=0;i<120;i++)say("Notice "+i)');
  assert.equal(run('G.news.length'),80);
  assert.equal(run('G.log.length'),12);
  assert.equal(run('G.log[0]'),'Notice 119');
});
