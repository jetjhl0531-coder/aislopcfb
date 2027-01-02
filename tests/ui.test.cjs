const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fresh, fixture}=require('./helpers.cjs');

test('every in-season navigation tab renders nonempty HTML without undefined values', async () => {
  const {run,app}=await fixture();
  const tabs=['Overview','Recruiting','Class rankings','Locker room','Relationships','Depth chart','Roster','League rosters','Programs','Standings','Schedule','Scoreboard','Statistics','Development','Playoff','Staff','Trophies','News'];
  for(const tab of tabs){
    run(`openTab(${JSON.stringify(tab)})`);
    assert.equal(run('tab'),tab);
    assert.ok(app.innerHTML.includes('Ohio State'),tab);
    assert.doesNotMatch(app.innerHTML, />undefined<|>NaN</,tab);
  }
});

test('team navigation clears player and recruit selections', async () => {
  const {run,app}=await fixture();
  run('Q=G.players[0].id;P=0;openTeam(SCHOOLS.findIndex(t=>t.n==="Illinois"))');
  assert.equal(run('Q'),null);
  assert.equal(run('P'),null);
  assert.equal(run('F.scheduleTeam'),'Illinois');
  assert.match(app.innerHTML,/Illinois · 2027/);
});

test('home and team selection render without changing the serialized dynasty', async () => {
  const {run,app,storage}=await fixture();
  const before=storage.warroom2;
  run('go("home")');
  assert.match(app.innerHTML,/Continue: Ohio State/);
  run('go("pick")');
  assert.match(app.innerHTML,/Recruiting strength/);
  assert.equal(storage.warroom2,before);
});

test('player profiles distinguish unranked high-school recruits from unknown legacy ratings',async()=>{
  const {run}=await fixture();
  run("tab='Roster';Q=G.players[0].id;G.players[0].stars=0;G.players[0].growth=2");
  assert.match(run('playerProfile()'),/High-school recruit: Unranked/);
  assert.match(run('playerProfile()'),/Development upside: star/);
  run('delete G.players[0].stars;delete G.players[0].growth');
  assert.doesNotMatch(run('playerProfile()'),/High-school recruit:|Development upside:/);
});

test('weekly class rankings show real national commits and clickable school classes',async()=>{
  const {run,app}=await fixture('Illinois',987654321);
  run('openTab("Class rankings")');
  assert.match(app.innerHTML,/Not ranked \(no commits\)/);
  assert.match(app.innerHTML,/Top class: None yet/);
  run('play();openTab("Class rankings")');
  assert.match(app.innerHTML,/Live class rankings based on actual commitments/);
  assert.doesNotMatch(app.innerHTML,/Projected rankings|\(avg\)/);
  run('viewClass(classTable().find(r=>r.n>0).idx)');
  assert.match(app.innerHTML,/commits so far/);
  assert.match(app.innerHTML,/Recruit/);
});

test('new recruiting, depth, and program views render real data and navigation',async()=>{
  const {run,app}=await fixture('Illinois',987654321);
  run('toggleWatch(0);openTab("Recruiting");F.recruitingView="Watchlist";render()');
  assert.match(app.innerHTML,/Watchlist \(1\)/);
  assert.match(app.innerHTML,/Watching/);
  run('play();openTab("Class rankings")');
  assert.match(app.innerHTML,/Change/);
  assert.match(app.innerHTML,/NEW/);
  run('F.classView="Commitment history";render()');
  assert.match(app.innerHTML,/Commitment history/);
  assert.match(app.innerHTML,/Week 1/);
  assert.match(app.innerHTML,/Commitments|commitments/);
  run('openTab("Depth chart");F.depthView="Next season";render()');
  assert.match(app.innerHTML,/Projected 2028 depth chart/);
  run('openTab("Programs");F.programView="Conference strength";render()');
  assert.match(app.innerHTML,/Conference strength rankings/);
  run('F.programView="Program trajectory";F.trajectoryTeam="Georgia";render()');
  assert.match(app.innerHTML,/2027 baseline/);
  assert.match(app.innerHTML,/Georgia/);
  assert.doesNotMatch(app.innerHTML,/>undefined<|>NaN/);
});

test('recruit cards show personal decision windows and fresh contact rather than a universal week-five deadline',async()=>{
  const {run,app}=await fixture('Illinois');
  run('var p=G.rec.find(r=>recruitReadyWeek(r)===13);p.t=1;p.of=1;p.ni=0;openTab("Recruiting");F.recruitingView="My board";render()');
  assert.match(app.innerHTML,/Decision:<\/b> Signing day/);
  assert.doesNotMatch(app.innerHTML,/Withdraw offer/);
  run('F.recOpen=p.nr-1;render()');
  assert.match(app.innerHTML,/recent contact/);
  assert.match(app.innerHTML,/Withdraw offer/);
  assert.doesNotMatch(app.innerHTML,/commitments start Week 5/);
});

test('compact recruiting navigation, filters, and switch retain all actions',async()=>{
  const {run,app}=await fixture('Illinois');
  run('openTab("Overview")');
  assert.match(app.innerHTML,/role="switch" aria-label="Auto recruit"/);
  run('F.simRecruit=true;render()');
  assert.match(app.innerHTML,/aria-label="Auto recruit" checked/);
  run('openTab("Recruiting")');
  assert.doesNotMatch(app.innerHTML,/role="switch"/);
  assert.match(app.innerHTML,/Watch game/);
  assert.match(app.innerHTML,/Sim game/);
  assert.match(app.innerHTML,/More filters/);
  assert.match(app.innerHTML,/id="advanced-recruit-filters" hidden/);
  assert.equal((app.innerHTML.match(/class="recruit-row /g)||[]).length,15);
  run('F.recFilters=true;F.pg=1;render()');
  assert.doesNotMatch(app.innerHTML,/id="advanced-recruit-filters" hidden/);
  assert.match(app.innerHTML,/Page 2 of/);
  run('F.recruitingView="Needs";render()');
  assert.match(app.innerHTML,/Recruiting needs & commitments/);
  run('F.recruitingView="My board";autoBoard();render()');
  assert.match(app.innerHTML,/Auto-assign/);
  assert.match(app.innerHTML,/More actions/);
  assert.equal((app.innerHTML.match(/class="recruit-row /g)||[]).length,15);
  run('openTab("Roster")');
  assert.match(app.innerHTML,/Depth chart/);
  assert.match(app.innerHTML,/Staff/);
  run('openTab("Schedule")');
  assert.match(app.innerHTML,/Scoreboard/);
  assert.match(app.innerHTML,/Playoff/);
  assert.equal(run('F.simRecruit'),true);
});

test('dashboard, sortable tables, school marks and field depth chart are functional',async()=>{
  const {run,app}=await fixture('Illinois');
  assert.match(app.innerHTML,/sticky-career/);
  assert.match(app.innerHTML,/Priority tasks/);
  assert.match(app.innerHTML,/school-mark/);
  assert.ok(run('sortedRows([[10],[2],[5]],0,1).map(x=>x[0]).join()==="2,5,10"'));
  assert.ok(run('sortedRows([["—"],[2],[10]],0,-1).map(x=>x[0]).join()==="10,2,—"'));
  run('openTab("Roster");sortTable(1,5)');
  assert.match(app.innerHTML,/aria-sort="ascending"/);
  run('sortTable(1,5)');
  assert.match(app.innerHTML,/aria-sort="descending"/);
  run('openTab("Depth chart")');
  assert.match(app.innerHTML,/depth-field/);
  assert.match(app.innerHTML,/Move up/);
  run('F.depthStyle="List";render()');
  assert.doesNotMatch(app.innerHTML,/class="depth-field"/);
  run('openTab("Roster");viewPlayer(G.players[0].id);togglePlayerCompare(G.players[0].id);viewPlayer(G.players[1].id);togglePlayerCompare(G.players[1].id)');
  assert.match(app.innerHTML,/Compare players/);
  assert.equal(run('F.comparePlayers.length'),2);
});

test('recruiting comparison, battle filters, notification and local UI preferences work',async()=>{
  const {run,app,storage}=await fixture('Illinois');
  run('openTab("Recruiting");G.rec[0].sc=0;G.rec[1].sc=0;toggleRecruitCompare(0);toggleRecruitCompare(1)');
  assert.match(app.innerHTML,/Compare recruits/);
  assert.match(app.innerHTML,/not scouted/);
  assert.equal(run('F.compareRecruits.length'),2);
  run('var r=G.rec.find(x=>!x.ni);r.t=1;r.me=90;r.them=40;F.recruitingView="My board";F.recBoardStatus="Leading";render()');
  assert.equal(run('battleStatus(r)'),'Leading');
  assert.match(app.innerHTML,/battle-summary/);
  run('r.st="won";r.committedTo=school().n;r.commitWeek=G.week;render()');
  assert.match(app.innerHTML,/Recruiting alerts/);
  run('F.stars="4";F.pos="QB";F.boardGroup=true;F.recFilters=true;render()');
  const restored=await require('./helpers.cjs').game({warroomUI:storage.warroomUI});
  assert.equal(restored.run('F.stars'),'4');
  assert.equal(restored.run('F.pos'),'QB');
  assert.equal(restored.run('F.boardGroup'),true);
  assert.equal(restored.run('F.recFilters'),true);
  run('openTab("News")');
  assert.match(app.innerHTML,/Weekly news center/);
  assert.match(app.innerHTML,/Playoff outlook/);
});

test('program details appear below Overview content and theme lives in the career footer',async()=>{
  const {run,app}=await fixture('Illinois');
  const overview=app.innerHTML;
  const header=overview.slice(0,overview.indexOf('class="sticky-career"'));
  assert.doesNotMatch(header,/Prestige|Recruiting strength|Head coach|Theme/);
  assert.ok(overview.indexOf('class="c program-details"')>overview.indexOf('class="grid overview-links"'));
  const details=overview.slice(overview.indexOf('class="c program-details"'),overview.indexOf('class="career-footer"'));
  assert.match(details,/Prestige/);
  assert.match(details,/Recruiting strength/);
  assert.match(details,/Power/);
  assert.match(details,/Head coach/);
  assert.match(details,/Development/);
  assert.match(details,/Game day/);
  assert.ok(!overview.slice(0,overview.indexOf('class="career-footer"')).includes('onchange="setTheme(this.value)"'));
  assert.match(overview.slice(overview.indexOf('class="career-footer"')),/onchange="setTheme\(this.value\)"/);
  run('openTab("Recruiting")');
  assert.doesNotMatch(app.innerHTML,/class="c program-details"|class="career-meta"|class="coach-summary"/);
  assert.match(app.innerHTML,/class="career-footer"/);
  assert.match(app.innerHTML,/Watch game/);
  assert.match(app.innerHTML,/Sim game/);
});

test('watching is deterministic, leaves the dynasty unchanged until confirmation and commits once',async()=>{
  const {run,app,storage}=await fixture('Illinois',987654321);
  const pre=storage.warroom2,instant=await fixture('Illinois',987654321);
  run('watchStart()');
  assert.match(app.innerHTML,/Ready for kickoff/);
  assert.match(app.innerHTML,/Team statistics/);
  assert.match(app.innerHTML,/Completed drives/);
  assert.equal(storage.warroom2,pre);
  assert.equal(run('watchState.index'),0);
  run('watchToggle();watchToggle();watchSpeed(8);watchAdvance()');
  assert.equal(run('watchState.index'),1);
  assert.equal(run('G.week'),1);
  run('play()');
  assert.equal(run('G.week'),1);
  const timeline=run('JSON.stringify(watchState.match.game)');
  run('watchLeave();watchStart()');
  assert.equal(run('JSON.stringify(watchState.match.game)'),timeline);
  const restored=await require('./helpers.cjs').game({warroom2:pre});
  restored.run('watchStart()');
  assert.equal(restored.run('JSON.stringify(watchState.match.game)'),timeline);
  restored.run('watchLeave()');
  run('watchSkip()');
  assert.match(app.innerHTML,/Continue dynasty/);
  assert.equal(storage.warroom2,pre);
  assert.equal(run('watchState.index'),run('watchState.match.game.events.length'));
  run('watchCommit();watchCommit()');
  instant.run('play()');
  assert.equal(run('G.week'),2);
  assert.equal(run('JSON.stringify(G.gameStats.last)'),timeline);
  assert.equal(run('serializeSave(G)'),instant.run('serializeSave(G)'));
  assert.equal(run('Object.keys(G.gameStats.games).length'),69);
});


test('field shows only completed plays in the current set of downs with correct direction',async()=>{
  const {run}=await fixture('Illinois');
  run('var event=(drive,side,down,dist,spot,type,yards,meta={})=>[1,drive,side,down,dist,spot,type,yards,0,null,null,null,null,1,meta];var sample={teams:["Illinois","Indiana"],events:[event(1,0,1,10,25,"rush",4),event(1,0,2,6,29,"sack",-3),event(1,0,3,9,26,"pass",12),event(1,0,1,10,38,"incomplete",0),event(1,0,2,10,38,"rush",2),event(2,1,1,10,30,"rush",6),event(2,1,2,4,36,"rush",0),event(2,1,3,4,36,"penalty",5,{autoFirst:true}),event(2,1,1,10,41,"rush",3)]}');
  assert.equal(run('watchSeries(sample,gameFrame(sample,0)).length'),0);
  assert.equal(run('watchSeries(sample,gameFrame(sample,2)).length'),2);
  assert.equal(run('watchSeries(sample,gameFrame(sample,2))[1].to'),26);
  assert.ok(run('watchField(sample,gameFrame(sample,2)).includes("watch-play-line loss reverse")'));
  assert.equal(run('watchSeries(sample,gameFrame(sample,3)).length'),0);
  assert.equal(run('watchSeries(sample,gameFrame(sample,5)).length'),0);
  assert.equal(run('watchSeries(sample,gameFrame(sample,6))[0].from'),70);
  assert.equal(run('watchSeries(sample,gameFrame(sample,6))[0].to'),64);
  assert.ok(run('watchField(sample,gameFrame(sample,7)).includes("watch-play-line zero")'));
  assert.equal(run('watchSeries(sample,gameFrame(sample,8)).length'),0);
});


test('My board offers one-click scouting before offering a scholarship',async()=>{
  const {run}=await fixture();
  run('var r=G.rec.find(x=>!x.ni&&!x.st);r.t=1;r.of=0;r.sc=0;F.recruitingView="My board";F.recOpen=null;var i=r.nr-1;');
  assert.ok(run('card(r).includes("Scout (1)")&&card(r).includes("Offer (1)")'));
  run('var points=G.ap;act(i,"scout")');
  assert.ok(run('r.sc&&G.ap===points-1&&!r.of&&P===null&&F.recruitingView==="My board"'));
  assert.ok(run('!card(r).includes("Scout (1)")&&card(r).includes("Offer (1)")&&!card(r).includes("not scouted")'));
  run('G.ap=0;r.sc=0');
  assert.match(run('card(r)'),/onclick="act\(\d+,'scout'\)" disabled/);
});

test('My board position filter combines with battle status, preserves targets and saves independently',async()=>{
  const {run,app,storage}=await fixture('Illinois');
  run('G.rec.forEach(r=>r.t=0);var qb=G.rec.find(r=>r.pos==="QB"&&!r.ni),wr=G.rec.find(r=>r.pos==="WR"&&!r.ni);qb.t=wr.t=1;qb.me=90;qb.them=30;wr.me=30;wr.them=90;openTab("Recruiting");F.recruitingView="My board";F.boardPos="QB";F.pos="WR";F.recBoardStatus="Leading";render()');
  assert.match(app.innerHTML,/F\.boardPos=this\.value/);
  assert.ok(app.innerHTML.includes('onclick="view('+run('qb.nr-1')+')"'));
  assert.ok(!app.innerHTML.includes('onclick="view('+run('wr.nr-1')+')"'));
  assert.equal(run('boardCount()'),2);
  run('F.recBoardStatus="Trailing";render()');
  assert.match(app.innerHTML,/No prospects on this board view/);
  run('F.boardPos="All";render()');
  assert.ok(app.innerHTML.includes('onclick="view('+run('wr.nr-1')+')"'));
  run('F.boardPos="QB";render()');
  const restored=await require('./helpers.cjs').game({warroomUI:storage.warroomUI});
  assert.equal(restored.run('F.boardPos'),'QB');
  assert.equal(restored.run('F.pos'),'WR');
});

test('compact board needs stay collapsed until requested, with full needs available and live offer counts',async()=>{
  const {run,app}=await fixture('Illinois');
  run('G.rec.forEach(r=>{r.t=0;r.of=0});var qb=G.rec.find(r=>r.pos==="QB"&&!r.ni),wr=G.rec.find(r=>r.pos==="WR"&&!r.ni);qb.t=wr.t=1;openTab("Recruiting");F.recruitingView="My board";render()');
  assert.match(app.innerHTML,/Roster needs/);
  assert.match(app.innerHTML,/id="board-needs-content" hidden/);
  assert.doesNotMatch(app.innerHTML,/board-needs-table/);
  run('F.boardNeedsOpen=true;render()');
  assert.match(app.innerHTML,/board-needs-toggle" aria-expanded="true"/);
  assert.match(app.innerHTML,/Full needs page/);
  assert.ok(run('recruitingNeedsSnapshot().board.QB===1&&recruitingNeedsSnapshot().offers.QB===0'));
  run('act(qb.nr-1,"offer");target(qb.nr-1)');
  assert.ok(run('recruitingNeedsSnapshot().board.QB===0&&recruitingNeedsSnapshot().offers.QB===1&&F.boardNeedsOpen'));
  assert.match(app.innerHTML,/<td>0<\/td><td>1<\/td>/);
  run('withdrawOffer(qb.nr-1)');
  assert.equal(run('recruitingNeedsSnapshot().offers.QB'),0);
  run('qb.of=1;commitRecruit(qb,school().n);render()');
  assert.equal(run('recruitingNeedsSnapshot().offers.QB'),0);
  assert.equal(run('recruitingNeedsSnapshot().needs.QB.commits'),1);
  run('F.boardPos="WR";render()');
  assert.match(app.innerHTML,/board-needs-position" aria-pressed="true"[^>]*>WR<\/button>/);
  run('F.recruitingView="Needs";render()');
  assert.match(app.innerHTML,/Recruiting needs & commitments/);
  assert.doesNotMatch(app.innerHTML,/Longer-term/);
  assert.match(app.innerHTML,/Board<span[^>]*>[^<]*<\/span><\/button><\/th><th[^>]*><button[^>]*>Offers/);
  assert.match(app.innerHTML,/Starter OVR/);
});

test('player cards display recorded positional season stats for managed and CPU players',async()=>{
  const {run,app,storage}=await fixture('Illinois');
  run('var qb=G.players.find(p=>p.pos==="QB");openTab("Roster");viewPlayer(qb.id)');
  assert.match(app.innerHTML,/No recorded appearances this season yet/);
  run('Q=null;play();if(G.event)choose(G.event.o.findIndex(([,e])=>eventAffordable(e)));var own=Object.entries(G.gameStats.players).find(([,e])=>e[1]===school().n&&e[2]==="QB"&&e[3][GS.attempts]>0);var cpu=Object.entries(G.gameStats.players).find(([,e])=>e[1]!==school().n&&e[2]==="DL");openTab("Roster");viewPlayer(own[0])');
  assert.match(app.innerHTML,/2027 season stats/);
  assert.ok(app.innerHTML.includes('data-player-stat="passYds">'+run('own[1][3][GS.passYds]')+'</dd>'));
  assert.ok(app.innerHTML.includes('data-player-stat="passTD">'+run('own[1][3][GS.passTD]')+'</dd>'));
  run('openTab("League rosters");F.team=cpu[1][1];viewPlayer(cpu[0])');
  assert.ok(app.innerHTML.includes('data-player-stat="tackles">'+run('cpu[1][3][GS.tackles]')+'</dd>'));
  assert.ok(app.innerHTML.includes('data-player-stat="sacks">'+run('cpu[1][3][GS.sacks]')+'</dd>'));
  assert.doesNotMatch(app.innerHTML,/data-player-stat="passYds"/);
  run('openTab("Roster");viewPlayer(G.players.find(p=>p.pos==="OL").id)');
  assert.match(app.innerHTML,/Individual blocking statistics are not tracked yet/);
  run('openTab("Locker room");viewPlayer(own[0])');
  assert.match(app.innerHTML,/data-player-stat="passYds"/);
  const restored=await require('./helpers.cjs').game({warroom2:storage.warroom2});
  assert.ok(restored.run(`var qb=G.players.find(p=>p.pos==="QB"&&G.gameStats.players[p.id]?.[3][GS.attempts]>0);playerSeasonStats(qb).includes('data-player-stat="passYds">'+G.gameStats.players[qb.id][3][GS.passYds])`));
});
