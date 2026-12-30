// Staff, portal, conference history, and trophy screens.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      function staffPage() {
        return (
          `<h2>Coaching staff</h2><p>Staff budget $${budget()}M, $${spent().toFixed(1)}M committed. Coordinators drive development and game day. Your recruiter lifts calls and visits.</p><div class="grid">` +
          Object.keys(POOL)
            .map((k) => {
              let c = G.staff[k];
              return (
                `<div class="c"><h3>${ROLE[k]}</h3><p>${c ? c.n + ', rating ' + c.r : 'Vacant'}</p>` +
                POOL[k]
                  .split(',')
                  .map((e) => {
                    let [n, r] = e.split(':');
                    return c && c.n === n
                      ? ''
                      : btn(
                          `hireStaff('${k}','${esc(n)}',${r})`,
                          n + ' ' + r + ', $' + price(+r) + 'M',
                          spent() - (c ? c.c : 0) + price(+r) > budget(),
                        );
                  })
                  .join('') +
                '</div>'
              );
            })
            .join('') +
          '</div>'
        );
      }

      function portalPage() {
        return (
          `<h2>Transfer portal</h2><p>${G.tp} pitches left. A pitch that matches why he left works far more often.</p><div class="grid">` +
          (G.portal || [])
            .map(
              (x, i) =>
                `<div class="c"><b>${x.n}</b> ${x.pos} ${YR[x.yr]} ${x.ovr}<div class="d">Age ${x.age}; ${seasonsRemaining(x)} eligibility season${seasonsRemaining(x) === 1 ? '' : 's'} left.<br>From ${x.from}. Left because he ${WHY[x.w]}.<br>Your starter floor at ${x.pos}: ${at(x.pos)[N[x.pos] - 1].ovr}</div>${x.s || PITCH.map((p, k) => btn(`pitch(${i},${k})`, p, !G.tp || !transferRoom(x))).join('')}</div>`,
            )
            .join('') +
          '</div>'
        );
      }

      function conferenceHistoryPage() {
        const history=(G.conferenceHistory||[]).slice().reverse();
        return '<h3>Conference history</h3><p class="d">In the 24-team era, regular-season standings determine conference winners. Older championship-game results are preserved.</p>'+
          (history.length?tbl(['Season','Conference','Winner','Format'],history.flatMap(entry=>
            Object.entries(entry.winners).map(([c,n])=>[entry.year,c,teamLink(n,false),entry.legacy?'Previous format':'Regular season']))):'<p>No recorded seasons yet.</p>');
      }
      function trophies() {
        let t = G.tr,
          l = (h, a) =>
            `<h3>${h}</h3>` + (a.length ? a.slice().reverse().join('<br>') : 'None yet.');
        return (
          `<h2>Trophy case</h2><p>National titles: <b>${t.nat}</b><br>${RIV[school().n] ? 'Rivalry with ' + RIV[school().n] + ': ' + t.riv[0] + '-' + t.riv[1] : 'No designated rival.'}</p>` +
          l('Legacy conference championship games won', t.conf) +
          conferenceHistoryPage() +
          l('Awards', t.awards) +
          l('Draft picks', t.picks.slice(-30)) +
          l('Recruiting classes', (t.classes || []).slice(-12)) +
          l('Seasons', G.hist)
        );
      }
