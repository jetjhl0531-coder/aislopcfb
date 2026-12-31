// Boot sequence; runs only after every dependency script has loaded.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      (async () => {
        try {
          await loadRecruitingData();
        } catch (e) {
          app.innerHTML =
            '<h2>Data failed to load</h2><p>Run this folder from a local HTTP server (for example: <code>python3 -m http.server 8000</code>) so the JSON data files can be fetched.</p>';
          return;
        }
        loadUI();
        let rosterVersion, removedFromBoard = 0;
        try {
          G = localStorage.warroom2 ? parseSave(localStorage.warroom2) : null;
          rosterVersion = G && G.rosterVersion;
          init();
          removedFromBoard = G ? trimOverfullBoard() : 0;
        } catch (e) {
          G = null;
          SCHOOLS.forEach((x, i) => (x.coach = ORIG[i]));
          playerSerial = 0;
          saveMsg = 'Stored dynasty could not be loaded. It was not overwritten.';
        }
        if (G && (rosterVersion !== 1 || removedFromBoard)) save();
        if (G && Array.isArray(G.players) && G.players.length && G.players[0].w === undefined) {
          G.players.forEach((x) => {
            x.w = R(0, 3);
            x.m = R(55, 80);
          });
          (G.caps || []).forEach((c) => {
            let x = G.players.find((p) => p.n === c.n);
            if (x) {
              x.cap = 1;
              x.m = c.m;
            }
          });
          captains();
          save();
        }
        if (G && !G.done && Array.isArray(G.rec) && G.rec.length && G.rec[0].of === undefined) {
          newSeason();
        }
        render();
      })();
