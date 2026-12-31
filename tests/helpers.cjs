// Shared deterministic VM harness. Loads the real browser scripts in order.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {BALANCED_BUDGET,balancedWeek} = require('../scripts/balance-policy.cjs');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scriptPaths = [...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m => m[1]);
const scripts = scriptPaths.map(file => new vm.Script(fs.readFileSync(path.resolve(root, file), 'utf8'), { filename: file }));
// Offline-only instrumentation: defer serialization until G.done and skip
// UI rendering. Real season-end saves still use the exact production serializer.
const headlessScripts=scriptPaths.map((file,i)=>path.normalize(file)==='js/core/save.js'
  ? new vm.Script(fs.readFileSync(path.resolve(root,file),'utf8').replace('const serializeSave =','let serializeSave ='),{filename:file})
  : scripts[i]);

async function game(storage = {}, { seed = 123456789, headless=false, readData = url => JSON.parse(fs.readFileSync(path.resolve(root, url), 'utf8')) } = {}) {
  const app = { innerHTML: '' };
  const fetched = [];
  const context = vm.createContext({
    document: {
      getElementById: id => id === 'app' ? app : null,
      documentElement: { style: { setProperty() {} }, setAttribute(k,v){this[k]=v;}, removeAttribute(k){delete this[k];} },
    },
    localStorage: storage,
    fetch: async url => {
      fetched.push(url);
      return { json: async () => readData(url) };
    },
    scrollTo() {},
    setTimeout,
    FileReader: class {
      readAsText(file) { this.result = file.text; this.onload(); }
    },
  });
  vm.runInContext("let testSeed = " + (seed >>> 0) + "; Math.random = () => ((testSeed = (Math.imul(testSeed, 1664525) + 1013904223) >>> 0) / 4294967296);", context);
  // Load each classic script in the same global context and in the exact order
  // used by GitHub Pages. Await the final asynchronous boot script.
  for (const script of headless?headlessScripts:scripts) await script.runInContext(context);
  if(headless)vm.runInContext('var productionSerialize=serializeSave;serializeSave=g=>g?.done?productionSerialize(g):"";render=()=>{renderRanks=null;};',context);
  return { run: expression => vm.runInContext(expression, context), app, storage, context, fetched };
}

async function fresh(team = 'Ohio State', seed = 123456789, options={}) {
  const g = await game({}, { seed,...options });
  g.run(`start(SCHOOLS.findIndex(x => x.n === ${JSON.stringify(team)}));`);
  return g;
}

function completeSeason(run, { recruit = false } = {}) {
  for (let guard=0; !run('G.done') && guard<25; guard++) {
    run(`if (G.event) {
      const i=G.event.o.findIndex(([,e])=>G.nil+(e.nil||0)>=0&&G.ap+(e.ap||0)>=0);
      if (i<0) throw Error('No affordable event choice');
      choose(i);
    }`);
    // Real gameplay actions, with the same balanced policy as the offline runner.
    if (recruit && run('G.week<=12')) {
      const {recAP,managementAP}=balancedWeek(run);
      if (recAP>BALANCED_BUDGET.recruiting || managementAP>BALANCED_BUDGET.management ||
          !run('G.ap>=0&&G.nil>=0&&boardCount()<=BOARD_LIMIT&&G.rec.filter(r=>r.of).length<=40'))
        throw Error('Recruiting exceeded the weekly action, NIL, offer or board limit');
    }
    run('play()');
  }
}

module.exports = { game, fresh, completeSeason, root, html, scriptPaths };
