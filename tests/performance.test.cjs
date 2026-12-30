const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fresh,game}=require('./helpers.cjs');

test('packed initial save stays below a conservative 4 MiB storage budget', async t => {
  const {run,storage}=await fresh();
  const bytes=Buffer.byteLength(storage.warroom2);
  t.diagnostic(`Initial packed save: ${bytes} bytes`);
  assert.ok(bytes < 4*1024*1024);
  assert.ok(run('serializeSave(G).length<JSON.stringify(G).length'));
});

test('a weekly simulation and reload preserve game results and measure elapsed time', async t => {
  const {run,storage}=await fresh();
  const start=performance.now();
  run('play()');
  const restored=await game({warroom2:storage.warroom2});
  t.diagnostic(`Weekly simulation plus reload: ${Math.round(performance.now()-start)} ms`);
  assert.equal(restored.run('G.week'),2);
  assert.equal(restored.run('JSON.stringify(G.results)'),run('JSON.stringify(G.results)'));
});
