// Recruiting hub, class rankings, filters, prospect cards, and actions.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      function viewClass(i) { F.classView='Rankings'; F.crTeam = i === '' ? '' : String(i); render(); scrollTo(0, 0); }
      function classNav() {
        return '<p>'+['Rankings','Commitment history'].map(v=>btn("F.classView='"+v+"';F.crTeam='';F.pg=0;render()",v,false,F.classView===v?'on':'')).join('')+'</p>';
      }
      function classChange(row,previous) {
        if(!row.n||!previous)return '—';
        const old=previous.indexOf(row.x.n);
        return old<0?'<span class="change-up">NEW</span>':changeLabel(old+1-row.rank);
      }
      function commitmentHistoryPage() {
        const all=G.rec.filter(r=>r.committedTo),
          weeks=['Latest','All',...Array.from({length:17},(_,i)=>'Week '+(i+1)),'Signing day','Earlier'],
          label=r=>r.commitPhase==='signing'?'Signing day':r.commitWeek?'Week '+r.commitWeek:'Earlier',
          latest=all.some(r=>r.commitPhase==='signing')?'Signing day':
            all.some(r=>r.commitWeek)?'Week '+Math.max(...all.map(r=>r.commitWeek||0)):'Earlier',
          chosen=F.historyWeek==='Latest'?latest:F.historyWeek;
        const rows=all.filter(r=>(F.historyTeam==='All'||r.committedTo===F.historyTeam)&&
          (chosen==='All'||label(r)===chosen)).sort((a,b)=>(b.commitPhase==='signing'?18:b.commitWeek||0)-(a.commitPhase==='signing'?18:a.commitWeek||0)||b.rt-a.rt);
        const pages=Math.max(1,Math.ceil(rows.length/30));
        F.pg=Math.max(0,Math.min(F.pg,pages-1));
        return '<h2>Commitment history</h2>'+classNav()+
          sel('historyTeam',['All',...SCHOOLS.map(t=>t.n).sort()],'School')+sel('historyWeek',weeks,'Commitment period')+
          '<p>'+rows.length+' commitments · '+chosen+' · page '+(F.pg+1)+' of '+pages+' '+btn('F.pg--;render()','Previous',!F.pg)+btn('F.pg++;render()','Next',F.pg>=pages-1)+'</p>'+
          (rows.length?tbl(['Recruit','Pos','Stars','School','Committed'],rows.slice(F.pg*30,F.pg*30+30).map(r=>[
            r.n,r.pos,starLabel(r.stars),'<a href="#" onclick="viewClass('+SCHOOLS.indexOf(schoolByName(r.committedTo))+');return false">'+rankedName(r.committedTo)+'</a>',label(r)
          ])):'<p>No matching commitments.</p>');
      }
      function classPage() {
        if(F.classView==='Commitment history')return commitmentHistoryPage();
        const previous=priorClassPoll();
        let t = classTable(), me = t.find((r) => r.x.n === school().n);
        if (F.crTeam !== '') {
          let x = SCHOOLS[+F.crTeam], l = classFor(x.n).sort((a, b) => b.rt - a.rt);
          return classNav()+btn("viewClass('')", 'Back to rankings') + '<h2>' + x.n + ' class</h2><p class="d">' + l.length + (t.final ? ' signees.' : ' commits so far.') + '</p>' +
            (l.length ? tbl(['Recruit', 'Pos', 'Stars', 'Rating', 'Home', 'Nat. rank', 'Pts', 'Committed'], l.map((r) => [r.n, r.pos, starLabel(r.stars), r.stars ? (r.rt / 1000).toFixed(3) : '—', r.city + ', ' + r.h, r.stars ? '#' + r.nr : '—', classPts(r), r.commitPhase==='signing'?'Signing day':r.commitWeek?'Week '+r.commitWeek:'Earlier'])) : '<p>' + (t.final ? 'No signees.' : 'No commitments yet.') + '</p>');
        }
        let confs = ['All', ...[...new Set(Object.values(CONF))].sort()],
          list = t.filter((r) => F.crConf === 'All' || CONF[r.x.n] === F.crConf),
          shown = F.crShow === 'All' ? list : list.slice(0, 25),
          pin = !shown.includes(me) && (F.crConf === 'All' || CONF[me.x.n] === F.crConf);
        let row = (r) => [r.n ? r.rank : '—', classChange(r,previous), '<a href="#" onclick="viewClass(' + r.idx + ');return false">' + rankedName(r.x.n) + '</a>', CONF[r.x.n], r.n, r.s5, r.s4, r.s3, r.s2, r.s0, r.avg ? (r.avg / 1000).toFixed(3) : '–', r.pts];
        return '<h2>Class rankings</h2>' + classNav()+
          (t.final
            ? '<p class="d">Final class rankings. Points and averages use internal player ratings (including estimates for unranked recruits). Click a school to see its class.</p>'
            : '<p class="d">Live class rankings based on actual commitments. All schools recruit each regular-season week; classes are finalized on signing day. Click a school to see its commits.</p>') +
          '<div class="c"><b>Your class: ' + (me.n ? 'No. ' + me.rank + ' of ' + t.length : 'Not ranked (no commits)') + '</b><br>' + me.n + (t.final ? ' signees, ' : ' commits, ') + me.s5 + ' five-star, ' + me.s4 + ' four-star, ' + me.pts + ' points<br>Conference rank: ' + (me.n ? 'No. ' + (t.filter((r) => CONF[r.x.n] === CONF[me.x.n]).indexOf(me) + 1) + ' in the ' + CONF[me.x.n] : 'Unranked') + '. Top class: ' + (t[0].n ? t[0].x.n : 'None yet') + '.</div>' +
          '<p class="d">Change compares the previous completed weekly ranking; final classes compare with the last pre-signing ranking. NEW means a school entered the rankings.</p>'+
          sel('crConf', confs, 'Conference') + sel('crShow', ['Top 25', 'All'], 'Show') +
          tbl(['#', 'Change', 'School', 'Conf', t.final ? 'Signees' : 'Commits', '5★', '4★', '3★', '2★', 'UR', 'Avg', 'Points'], shown.map(row).concat(pin ? [['…', '', '', '', '', '', '', '', '', '', '', ''], row(me)] : []));
      }

      const status = (r) =>
        r.st === 'won'
          ? 'Committed to you'
          : r.st
            ? 'Committed to ' + (r.committedTo || r.rv)
            : r.ni
              ? 'Not interested'
              : r.of
                ? 'Offered'
                : 'No offer yet';
      const lead = (r) => {
        let margin = r.me - r.them;
        return margin > 0
          ? 'Leading by ' + margin
          : margin < 0
              ? 'Behind by ' + -margin
              : 'Tied';
      };
      function view(i) {
        P = i;
        render();
        scrollTo(0, 0);
      }
      // Keep cards and profiles in sync; scouting is required to reveal upside.
      const recruitUpsideLabel = r => r.sc ? ['limited', 'solid', 'high', 'star'][recruitGrowth(r)+1] : 'not scouted';
      const decisionLabel=r=>recruitReadyWeek(r)===13?'Signing day':'Week '+recruitReadyWeek(r)+' or later';
      const decisionMatches=r=>{
        if(F.decision==='All')return true;
        if(r.st)return false;
        const w=recruitReadyWeek(r);
        return F.decision==='Open now'?w<=12&&w<=G.week:
          F.decision==='Weeks 1-4'?w<=4:F.decision==='Weeks 5-8'?w>=5&&w<=8:
          F.decision==='Weeks 9-12'?w>=9&&w<=12:w===13;
      };
      const watchButton=(r)=>btn('toggleWatch('+(r.nr-1)+')',r.watch?'Watching':'Watch',G.done,r.watch?'on':'');
      function card(r) {
        let i = r.nr - 1;
        let boardFull = boardCount() >= BOARD_LIMIT,
          boardLabel = r.t ? 'On my board' : r.ni ? 'Not interested' : boardFull ? 'Board full' : 'Add to board';
        return `<div class="c ${r.st || (r.ni ? 'lost' : '')}" style="border-left:6px solid ${SCHOOLS.find((x) => x.n === r.rv).col}"><b>${r.n}</b> ${r.pos} ${starLabel(r.stars)}<div class="d">${r.city}, ${r.h}.${r.stars ? ' #'+r.nr+' national, #'+r.pr+' '+r.pos+', #'+r.sr+' '+r.h : ' No public ranking.'}<br>${status(r)}<br><b>Upside:</b> ${recruitUpsideLabel(r)}${r.st?'':'<br><b>Decision:</b> '+decisionLabel(r)}</div>You ${r.me} · ${lead(r)}${bar(r.me)}${r.t && F.recruitingView === 'My board' ? commitmentProgress(r) + boardActions(r, i) : ''}${btn(`view(${i})`, 'Profile', 0, 'main')}${btn(`target(${i})`, boardLabel, !r.t && (r.ni || boardFull), r.t ? 'on' : '')}${watchButton(r)}</div>`;
      }
      // Measure each prospect's progress toward commitment thresholds.
      function commitmentProgress(r) {
        if (r.st) return '';
        let margin = r.me - r.them,
          interestGap = Math.max(0, commitInterest() - r.me),
          leadGap = Math.max(0, commitLead(r) - margin),
          blockers = [];
        if (r.ni) blockers.push('reach out');
        if (!r.of) blockers.push('offer a scholarship');
        if(recruitReadyWeek(r)===13)blockers.push('waits until signing day');
        else if(G.week<recruitReadyWeek(r))blockers.push('decision window '+decisionLabel(r));
        if(!contactFresh(r,decisionContactWindow(r)))blockers.push('recent contact');
        if (recruitingSlots(school().n) <= 0) blockers.push('class full');
        else if(!humanCanCommit(r)) blockers.push('position limit or slots reserved for urgent needs');
        let next =
          blockers.length > 0
            ? 'Needs: ' + blockers.join(', ')
            : !interestGap && !leadGap
              ? 'Could commit after this week’s game'
              : 'Keep building interest and your lead';
        return `<div class="d"><b>Commit path:</b> Interest ${r.me}/${commitInterest()} (${interestGap ? '+' + interestGap + ' needed' : 'met'}); lead ${margin >= 0 ? '+' : ''}${margin}/+${commitLead(r)} (${leadGap ? '+' + leadGap + ' needed' : 'met'}).<br>${next}</div>`;
      }
      function boardActions(r, i) {
        if (r.st) return '';
        let action = (type, label, cost, blocked = false) =>
            btn(`act(${i},'${type}')`, label, G.ap < cost || blocked),
          offerLimitReached = G.rec.filter((x) => x.of).length >= 40;
        if (r.ni)
          return (
            '<div class="d"><b>Actions:</b> ' +
            action('reach', 'Reach out (2)', 2, r.tries > 1) + (r.of?btn('withdrawOffer('+i+')','Withdraw offer'):'') +
            '</div>'
          );
        return (
          '<div class="d"><b>Actions:</b> ' +
          action('call', 'Call (1)', 1) +
          action('scout', 'Scout (1)', 1, r.sc) +
          action('offer', 'Offer (1)', 1, r.of || offerLimitReached) +
          (r.of?btn('withdrawOffer('+i+')','Withdraw offer'): '')+
          action('visit', 'Coach visit (3)', 3, r.vw === G.week) +
          action('campus', 'Campus visit (3)', 3, r.cvw === G.week) +
          btn(`act(${i},'nil')`, 'NIL ' + money(r.ask), G.ap < 1 || r.paid || G.nil < r.ask) +
          '<select id="board-pitch-' +
          i +
          '" aria-label="Pitch for ' +
          r.n +
          '">' +
          PITCH.map((p, k) => `<option value="p${k}">${p}</option>`).join('') +
          '</select>' +
          btn(
            `act(${i},document.getElementById('board-pitch-${i}').value)`,
            'Pitch (2)',
            G.ap < 2 || r.pw === G.week,
          ) +
          '</div>'
        );
      }
      function profile(r) {
        let i = r.nr - 1,
          b = BODY[r.pos],
          h = b[0] + (hash(r, 'h') % 5) - 2,
          sk = SKILL[r.pos],
          x = hash(r, 's') % 4,
          off = r.st || r.ni,
          others = [
            [r.rv, r.them],
            ...[1, 2].map((k) => [
              SCHOOLS[hash(r, k) % SCHOOLS.length].n,
              Math.max(5, r.them - k * 11),
            ]),
          ],
          top = [[school().n, r.me], ...others.filter((o) => o[0] !== school().n)].sort(
            (a, b) => b[1] - a[1],
          );
        let act2 = (t, l, c, no) => btn(`act(${i},'${t}')`, l + ' (' + c + ')', G.ap < c || no);
        return (
          btn('P=null;render()', 'Back to list') + watchButton(r) +
          `<div class="c"><h2>${r.n}</h2><p>${r.pos}, ${Math.floor(h / 12)}′${h % 12}″, ${b[1] + (hash(r, 'lb') % 25) - 12} lbs. ${r.city} ${pick2(r)} High, ${r.h}.<br><b>${starLabel(r.stars)}</b> ${r.stars ? 'rating '+(r.rt/1000).toFixed(3)+'. National #'+r.nr+', '+r.pos+' #'+r.pr+', '+r.h+' #'+r.sr+'.' : r.sc ? 'Staff rating estimate '+(r.rt/1000).toFixed(3)+'. No public ranking.' : 'No public rating. Scout film for a staff estimate.'}</p>
<p>Status: <b>${status(r)}</b> · ${lead(r)}<br>${r.st?'':'Decision window: '+decisionLabel(r)+'<br>Last contact: '+(lastRecruitContact(r)?'Week '+lastRecruitContact(r):'None')+'<br>'}Top priority: ${r.known ? WANT[r.want] : 'unknown, call him'}<br>Second priority: ${r.known > 1 ? WANT[second(r)] : 'unknown, call him again another week'}<br>Strength: ${r.sc ? sk[x] : 'not scouted'}<br>Needs work: ${r.sc ? sk[(x + 1 + (hash(r, 'v') % 3)) % 4] : 'not scouted'}<br>Upside: ${recruitUpsideLabel(r)}</p>
<h3>${r.st ? 'Recruiting decision' : 'His leaders'}</h3>${r.st ? status(r) : top.map(([n, v]) => n + ' ' + v + bar(v)).join('')}
<h3>Actions</h3>${r.st ? '' : r.ni ? act2('reach', 'Reach out', 2, r.tries > 1)+(r.of?btn('withdrawOffer('+i+')','Withdraw offer'):'') : act2('call', 'Call', 1) + act2('scout', 'Scout film', 1, r.sc) + act2('offer', 'Offer scholarship', 1, r.of) + (r.of?btn('withdrawOffer('+i+')','Withdraw offer'):'') + act2('visit', 'Coach visit', 3, r.vw === G.week) + act2('campus', 'Campus visit', 3, r.cvw === G.week) + btn(`act(${i},'nil')`, 'NIL ' + money(r.ask), off || r.paid || G.ap < 1 || G.nil < r.ask) + '<p>Pitch (2 actions, once a week):</p>' + PITCH.map((p, k) => btn(`act(${i},'p${k}')`, p, G.ap < 2 || r.pw === G.week)).join('')}
<h3>Your history with him</h3>${(r.k || []).join('<br>') || 'No contact yet.'}</div>`
        );
      }
      const pick2 = (r) => HS_SUFFIX[hash(r, 'hs') % HS_SUFFIX.length];
      const grid = (l) =>
        l.length
          ? '<div class="grid">' + l.map(card).join('') + '</div>'
          : '<p>No recruits here yet. Browse All recruits to add prospects.</p>';

      function needsPage() {
        const needs=positionNeeds(), board=Object.fromEntries(POS.map(pos=>[pos,G.rec.filter(r=>r.pos===pos&&r.t&&!r.st&&!r.ni).length]));
        return '<h3>Recruiting needs & commitments</h3><p class="d">Remaining high-school slots: '+
          recruitingSlots(school().n,needs)+'. Portal reserve: '+portalReserve(school().n,needs)+
          '. Needs count scholarship players only; returning walk-ons are shown separately and can be replaced by signees. Transfer risks are not confirmed openings until signing day. Starter OVR estimates scholarship depth after development; longer-term counts scholarship players eligible beyond next season.</p>'+
          tbl(['Position','Scholarship returners','Walk-on returners','Commits','Projected scholarship','Target','Need','Board','Starter OVR','Longer-term','Priority'],POS.map(pos=>{
            const n=needs[pos];
            return [pos,n.returning,n.walkOns,n.commits,n.projected,ROSTER_SIZES[pos],n.need,board[pos],n.starterFloor+' / '+n.targetRating,n.longerTerm,
              n.urgent?'<span class="result-loss">Urgent</span>':n.need?'Depth':n.qualityGap>=5?'Upgrade':n.successionGap>0?'Future depth':'<span class="result-win">Covered</span>'];
          }));
      }

      // Render the recruiting hub and its board, filters, sorting, and actions.
      function recruiting() {
        if (P !== null && G.rec[P]) return profile(G.rec[P]);
        let views = ['All recruits', 'Suggested', 'My board', 'Watchlist'],
          viewNav =
            '<p>' +
            views
              .map((v) =>
                btn(
                  `F.recruitingView='${v}';F.pg=0;P=null;render()`,
                  v === 'My board' ? `My board (${boardCount()}/${BOARD_LIMIT})` : v==='Watchlist'?'Watchlist ('+G.rec.filter(r=>r.watch).length+')':v,
                  0,
                  F.recruitingView === v ? 'on' : '',
                ),
              )
              .join('') +
            '</p>',
          boardFull = boardCount() >= BOARD_LIMIT,
          header =
            '<p>Board: ' +
            boardCount() +
            '/' +
            BOARD_LIMIT +
            '. Maximum 40 prospects.' +
            (boardCount() > BOARD_LIMIT
              ? ' This saved board is over the limit; remove prospects before adding more.'
              : '') +
            ' Prospects decide at different times; maintain contact and a lead until their decision window. Some wait for signing day. Near decisions, contact within the current or preceding week is required. Offers: 40 active; class limit: 25.</p>' +
            btn('autoBoard()', 'Fill the board', boardFull || !suggestedRecruits().length) +
            btn('rebalanceBoard()', 'Rebalance board', !boardCount()) + needsPage();
        if (F.recruitingView === 'My board')
          return (
            viewNav +
            header +
            autoPanel() +
            sel(
              'boardSort',
              ['Closest to commit', 'Decision window', 'Interest', 'Lead', 'Stars', 'National rank', 'Position'],
              'Sort board',
            ) +
            grid(boardRecruits())
          );
        if(F.recruitingView==='Watchlist') {
          const watched=G.rec.filter(r=>r.watch),pages=Math.max(1,Math.ceil(watched.length/20));
          F.pg=Math.max(0,Math.min(F.pg,pages-1));
          return viewNav+'<p>Watch prospects without using board space or actions. Watching does not increase interest or reserve a scholarship.</p>'+
            '<p>'+watched.length+' watched · page '+(F.pg+1)+' of '+pages+' '+btn('F.pg--;render()','Previous',!F.pg)+btn('F.pg++;render()','Next',F.pg>=pages-1)+'</p>'+
            (watched.length?grid(watched.slice(F.pg*20,F.pg*20+20)):'<p>No watched recruits yet. Select Watch on any recruit card or profile.</p>');
        }
        if (F.recruitingView === 'Suggested')
          return (
            viewNav +
            header +
            '<p>Suggested prospects cover urgent positions first, then balance depth, projected starter quality, eligibility and talent.</p>' +
            grid(suggestedRecruits(20))
          );
        let l = G.rec.filter(
          (r) =>
            (F.stars === 'All' || (F.stars === 'Unranked' ? r.stars === 0 : r.stars == F.stars)) &&
            (F.pos === 'All' || r.pos === F.pos) &&
            (F.state === 'All' || r.h === F.state) && decisionMatches(r) &&
            (F.interest === 'All' ||
              (F.interest === 'Not interested' ? r.ni && !r.st : !r.ni && !r.st)),
        );
        if (F.by === 'my interest') l.sort((a, b) => b.me - a.me);
        let n = Math.max(1, Math.ceil(l.length / 20));
        F.pg = Math.min(F.pg, n - 1);
        return (
          viewNav +
          header +
          sel('stars', ['All', 5, 4, 3, 2, 'Unranked'], 'Stars') +
          sel('pos', ['All', ...POS], 'Position') +
          sel('state', ['All', ...GEO.map((g) => g.c).sort()], 'State') +
          sel('interest', ['All', 'Interested', 'Not interested'], 'Interest') +
          sel('decision',['All','Open now','Weeks 1-4','Weeks 5-8','Weeks 9-12','Signing day'],'Decision window')+
          sel('by', ['rank', 'my interest'], 'Sort') +
          `<p>${l.length} recruits, page ${F.pg + 1} of ${n} ${btn('F.pg--;render()', 'Previous', !F.pg)}${btn('F.pg++;render()', 'Next', F.pg >= n - 1)}</p>` +
          grid(l.slice(F.pg * 20, F.pg * 20 + 20))
        );
      }


      function autoPanel() {
        let open = G.rec.filter((r) => r.t && !r.st && !r.ni).length;
        return (
          '<div class="c"><h3>Auto-assign actions</h3><p class="d">Recalculates after each action: prioritizes scholarship shortages, talent, revealed upside, commitment chances and interest gained per point. Uses a limited part of the early-season budget to scout comparable targets. Reserves slots for strong leads, budgets NIL across remaining needs, and preserves your board. Stops when no useful action remains.</p><label>Spend up to <input id="autoLimit" type="number" min="0" max="' +
          Math.max(1, G.ap) +
          '" value="' +
          Math.max(1, G.ap) +
          '" style="width:5em"> of ' +
          G.ap +
          ' actions</label> ' +
          btn(
            "autoPlan(+document.getElementById('autoLimit').value)",
            'Auto-assign',
            G.ap < 1 || !open,
            'main',
          ) +
          (F.autoMsg && F.autoKey === G.year + ':' + G.week ? '<p><b>' + F.autoMsg + '</b></p>' : '') +
          '</div>'
        );
      }
