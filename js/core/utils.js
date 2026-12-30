// Randomness, shared lookups, formatting, and activity logs.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Shared display, color, and school-search helpers.
      const tc = (h) => {
        let n = parseInt(h.slice(1), 16);
        return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 140 ? '#111' : '#fff';
      };
      const paint = (s) => `background:${s.col};color:${tc(s.col)};border-color:${s.col}`;
      const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const near = () =>
        SCHOOLS.filter((_, i) => i !== G.s)
          .map((x) => [x, Math.abs(prestige(x) - prestige(school())) + Math.random() * 22])
          .sort((a, b) => a[1] - b[1])
          .map((a) => a[0]);
      const find = (q) => {
        for (let b of app.querySelectorAll('[data-q]'))
          b.hidden = !b.dataset.q.includes(q.toLowerCase());
      };

      // DOM access, random helpers, formatting, and in-memory dynasty state.
      const app = document.getElementById('app'),
        R = (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
        pick = (a) => a[R(0, a.length - 1)],
        cl = (v) => Math.max(0, Math.min(100, Math.round(v)));
      const shuffle = (a) => {
        for (let i = a.length - 1; i > 0; i--) {
          let j = R(0, i);
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      };
      const name = () => pick(FIRST) + ' ' + pick(LAST),
        school = () => SCHOOLS[G.s],
        prestige = (team) => G?.prestige?.[team.n] ?? team.p,
        money = (v) => '$' + v.toFixed(1) + 'M';

      const say = (t, tag) => {
        if (tag !== 'Game') post(t, tag || (/commits/.test(t) ? 'Recruiting' : 'Program'));
        G.log.unshift(t);
        G.log.length = Math.min(G.log.length, 12);
      };
