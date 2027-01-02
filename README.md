# War Room: College Football GM

War Room is a single-player college-football dynasty game. You are the general
manager: build a roster, recruit players, manage the people around the program,
and try to finish atop your conference and win the national championship.

## Play online

The game is hosted with GitHub Pages: <https://jetjhl0531-coder.github.io/aislopcfb/>.
Pushing to `main` updates the live site within a couple of minutes. If an update
doesn't appear, your browser may have cached the old page; hard refresh
(**Cmd+Shift+R** on Mac, **Ctrl+Shift+R** on Windows) or add `?v=2` to the
address.

## Run the game locally

The game loads its data from JSON files, so it has to be served over HTTP.
Opening `index.html` directly from your file system (a `file://` address) does
not work because browsers block those requests.

From the repository root, start a server:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. Stop the server with **Ctrl+C**.

- **VS Code:** select **Launch War Room** under **Run and Debug** and press
  **F5**. The built-in JavaScript debugger starts the server task and opens the
  game.
- **GitHub Codespaces:** run the command above, open port 8000 from the
  **Ports** panel, and open its forwarded URL.

## Project layout

```
index.html                          App shell and ordered script entry points
css/
  styles.css                        Visual styles, responsive layout, themes
js/
  main.js                           Async startup and existing save loading
  core/
    state.js                        Shared dynasty state and interface filters
    utils.js                        Randomness, formatting, lookup, logs
    save.js                         Save validation, packing, import/export
  systems/
    dynasty.js                      Career and season lifecycle
    simulation.js                   Game outcomes, weekly simulation, injuries
    game-engine.js                  Play timeline, replay frames and stat reduction
    scheduling.js                   League schedule and schedule validation
    standings.js                    Polls, tiebreakers, conference winners
    playoffs.js                     Playoff selection and bracket
    players.js                      Roster, morale, eligibility, development
    recruiting.js                   Prospects, actions, class composition
    transfers.js                    Transfer portal
    coaching.js                     Staff, coaches, job market, relationships
    reputation.js                   Prestige and recruiting strength
    events.js                       Weekly decision events
    achievements.js                 Awards and draft honors
  ui/
    helpers.js                      Controls, table markup, links, theme
    screens.js                      Navigation, dashboard, season review
    program.js                      In-season tab routing
    recruiting.js                   Recruiting and class ranking views
    rosters.js                      Roster, player and locker room views
    league.js                       Schedule, scoreboard, poll, playoff views
    statistics.js                   Latest box score and current-season leaders
    career.js                       Staff, portal, trophies, conference history
data/
  catalog.js                        Schools, coaches, conferences, rivalries
  loader.js                         JSON configuration loading and validation
  geo.json                          States, regions, recruit locations
  t247.json                         Historical recruiting index and star counts
  recruiting.json                   Recruiting and CPU fit configuration
  rosters.json                      Roster sizes, starters, rating settings
scripts/balance-sim.cjs             Offline seeded dynasty balance runner
scripts/balance-policy.cjs          Shared balanced weekly test policy
tests/                              Regression tests grouped by game system
  helpers.cjs                       Seeded browser-script test harness
.github/workflows/tests.yml         Automatic tests on pushes and pull requests
.vscode/                            F5 launch and server tasks
FUTURE_CHANGES.txt                  Active development roadmap
docs/DEVELOPMENT_HISTORY.txt        Archived implementation notes and balance audits
```

### Architecture and development

The first refactor separates game systems and interface screens into files. The catalog, configuration loader and JSON files all live in the top-level
data/ directory. There is
no build system, dependency installation or backend required. GitHub Pages
still serves the same static game.

The JavaScript files are **ordered classic scripts**, not independent ES
modules yet. They share the existing global lexical bindings: G holds save
state, F holds UI filters, and the existing inline event handlers can call
their original functions. The script tags in index.html load with defer
in document order; js/main.js runs last and loads configuration and saves.
When adding a new script, register it before main.js and preserve its
initialization dependencies. Avoid executing gameplay or referencing later
bindings at the top level; use functions invoked after startup.

Run the regression suite from the repository root:

```sh
node --test --test-concurrency=2 tests/*.test.cjs
```

The suite includes startup/data, recruiting, scheduling, playoff, roster,
simulation, dynasty, save, balance, management, UI render and performance tests.
It exercises the browser scripts in a seeded Node VM (no dependencies).
The ten-season test fills the recruiting board at the start of each season
and uses the shared balanced policy every regular-season week (up to 6
management and 14 recruiting action points). It checks that signees enter the roster and survive save
reloads, checks all league rosters, records and postseason results, and
reports yearly recruiting results and the largest save. Performance tests
report timings rather than enforcing hardware-dependent speed thresholds.
The UI tests exercise generated markup and navigation functions, not a real
browser layout; test mobile layout and browser interaction separately.

Routine tests reuse isolated seeded opening fixtures, preserving player IDs,
random-number state and normal save/render paths. Fresh generation, startup,
save validation and offline simulation still use the real initialization path.
Routine scheduling tests check five generated calendars; the extended dynasty
suite checks twenty. The full suite includes all original regression checks.
Run a specific group, e.g. `node --test tests/recruiting.test.cjs`.
GitHub Actions runs the complete suite on pushes and pull requests using Node 24.
The workflow does not deploy the game or change its existing GitHub Pages setup.

#Player profiles and individual locker-room cards show position-specific season
statistics drawn from the live game engine, including CPU players. Blocking
statistics and unrecorded historical games are not fabricated.

## Balance simulations

Run a 20-season seeded dynasty using the balanced preset:

```sh
node scripts/balance-sim.cjs --team "Ohio State" --seasons 20 --seed 987654321 --output balance-results.json
```

The runner uses a single balanced policy (14 recruiting / 6 management
actions per regular-season week), shared with the ten-season regression.
Each season uses the actual recruiting board, auto-plan, relationship,
booster and player-meeting actions. The first affordable weekly event choice
is used before allocating remaining actions; management is assigned first
up to its cap (event AP counts toward the six management points), then recruiting. Actual spending is recorded because either
budget can be underused. Each completed season is saved and reloaded. If a
GM is fired, the runner records the dismissal but continues the same school
in a deliberately counterfactual scenario to preserve the selected horizon.
This does not change the game's firing rules or browser saves.

Run the larger seeded matrix (seven schools, five seeds, ten seasons each):
```bash
node scripts/balance-matrix.cjs --jobs 4 --output-dir ../balance-matrix-results
```
This defaults to 350 seasons and writes full per-run JSON, atomic per-season
progress, and a summary of completed cells. Restart the same command to skip
completed runs; incomplete cells restart from their seed. A source fingerprint
prevents resuming an output directory with different code/configuration.
The offline headless mode skips rendering and defers saving until season end;
the real serializer and reload remain in use and a seeded parity test
compares headless and ordinary results.

For an audit of game statistics, staffing, roster growth and recruiting, run
`python scripts/balance-audit-summary.py ../balance-matrix-results` on the matrix.

The JSON report includes regular-season and career results, playoff seeds,
national champions, class ranks, star counts, prestige, recruiting strength,
team power and its components, job security, action spending, home wins,
underdog wins and expected managed regular-season wins, roster/save-size metrics,
including national positional supply and projected vacancies, team depth
surpluses/shortages, league walk-ons and unsigned prospects. These
are seeded experiments, not forecasts. Run different teams and seeds before
changing balance. Historical multi-strategy reports remain useful as baseline
evidence; the runner no longer accepts a strategy-selection argument. The 20-season
experiments are intentionally separate from the routine GitHub regression suite;
the suite includes a short validation of the policy and reporting harness.



The test harness reads the script list from the HTML and runs each file in
a separate script evaluation in one VM context, mirroring ordered classic-script
execution. A structure test verifies that all JavaScript files are registered
exactly once, that CSS exists, and that the boot script runs last.

Future work can migrate shared globals and inline event handlers to explicit
ES module imports and event listeners one system at a time.

The game keeps saves in your browser, separate for each address. A dynasty
started on the live site is not shared with `localhost`; use the export and
import buttons to move one.

## About the data

- Head coach names are a December 2026 snapshot. The 2027 opening coordinator
  catalog covers all 138 schools as of January 1, 2027, including reported hires
  and unresolved vacancies. See [coordinator data notes](docs/COORDINATOR_DATA.md).
- Prestige ratings, coach ratings, recruits, players, rosters, events, and game
  results are fictional or invented for gameplay.
- The project is not affiliated with or endorsed by the NCAA, 247Sports, or any
  school or conference.

## Features

### Choose a program

- Start at one of the available schools, each with its own prestige, coach,
  conference, colors, and home state.
- Recruiting strength is a fictional 35–99 rating. Its starting values are
  anchored to base prestige (75%) with a bounded quality adjustment (up to
  25%) from the recorded [historical recruiting data](https://github.com/trentbellinger/CollegeFootballRecruiting/blob/723ff6a165ebeb552fbaf10c164a7e0c1463e564/CFB_Recruits_Data.csv).
  The quality score uses the four- and five-star share of recorded
  three-to-five-star recruits, with five-stars weighted 1.5 times, a
  confidence discount below 12 recorded average recruits, and an adjustment
  capped at eight points. Schools without usable data start at base prestige.
  This is a gameplay calibration, not an official recruiting ranking
  After each season, actual recruiting class rankings and playoff success
  change every school's strength by up to two points (three for a national
  champion), with diminishing positive gains near the upper end. Signing
  quality uses points per signee rather than total class volume and is
  blended with prestige; small classes carry less evidence. Prestige and recruiting
  strength together affect initial recruit interest, weekly rival interest,
  CPU recruiting assignments and recruiting competition.
- Real and simulated coach names are used; generated players, ratings, events, and game results
  are fictional.

### Recruit a high-school class

- Browse a dynamically sized national class (at least 3,000 prospects,
  3,000–3,533 in the initial nine-season comparison). The pool is 120% of projected league-wide
  class vacancies, with a 3,000 minimum and 4,200 save/generation maximum.
  Browse by star rating, position,
  state, national rank, position rank, and home-state rank; filter by interest
  status, including uninterested recruits.
- Each class has 32 five-star prospects, following the 247Sports top-32 tier.
- National prospect positions are apportioned using 75% projected league-wide
  positional vacancies and 25% configured roster proportions. The exact
  calculated prospect count and elite-tier totals are preserved; positions are shuffled
  across the class so ratings are not assigned by position. The additional
  prospects use the existing three-star tier; lower tiers remain planned.
- Review suggested prospects based on talent, interest, home-state ties, and
  roster needs, then fill any open board spots with recommended prospects.
- Keep up to 40 recruits on your board. The **Recruiting** screen has
  separate views for All recruits, Suggested, My board, Watchlist, and Needs.
  Prospect lists show 15 at a time; advanced filters are available under
  More filters. Fill board in My board or Suggested adds recommended targets
  up to the limit. Needs contains the full scholarship and depth projection.
- Open a recruit profile to scout skills and upside, learn his priorities, and
  compare your program with his other interested schools.
- From **My board**, use quick calls, scouting and offers or expand More
  actions to make NIL offers, arrange visits, pitch, reach out, withdraw offers
  and check the interest and lead needed for commitment. Sort by commitment
  proximity, decision window, interest, lead, stars, national rank, or position,
  and filter by board status. Click a prospect's name for the full profile.
- The main navigation groups screens into Overview, Recruiting, Team, League,
  and Career. Game preview and multi-week simulation controls are in Overview;
  the Auto recruit switch controls recruiting during those simulations only.
  The current opponent, action points, NIL and Play game remain available
  across in-season screens.
- Add prospects to your board, call them, scout their film, offer scholarships,
  make NIL offers, pitch the program, and arrange coach or campus visits.
- Uninterested prospects can't be added to your board unless a reach-out gets
  them interested again; a failed reach-out won't add them.
- Recruit interest shifts weekly with game results, recruiting staff, and
  home-state ties; recruit cards show how far ahead or behind you are.
- All CPU programs recruit in each of the 12 shared regular-season weeks.
  Prospects have staggered decision windows; schools fill their class gradually
  according to roster vacancies, recruiting appeal, regional fit, rival
  competition and modest current-season form. A prospect with a competitive
  offer from you may defer; simply listing him on your board will not reserve
  him. Remaining scholarship openings are filled on signing day. CPU classes
  cannot add prospects to full positions or exceed their scholarship capacity.
- **Class rankings** report actual commitments for every school each week,
  rather than static recruiting-strength projections. Click a school for its
  prospects, stars, points and commitment week (or signing day). Existing
  commitments stay in place; older saves may not contain their commitment dates.
- Prospects have individual, stable decision windows distributed across the
  entire regular season and signing day. There is no universal Week 5
  commitment date. Strong early prospects can commit, but others may wait
  until late in the season even if you lead. Browse/filter or sort recruits by
  decision window. The tuned distribution is fictional, not a measured NCAA
  commitment-date distribution.
- A prospect needs a scholarship offer, sufficient interest and a lead,
  and recent contact. Near the decision window, contact in the current or
  previous week is required. Winning helps, but unattended offers cool off;
  competing schools' form affects interest and rivals push harder near
  decisions. The CPU can close a prospect if your offer is neglected or a
  close battle remains unresolved after the decision window.
- Recruiting actions consume weekly action points. The 40-offer limit covers
  active offers and your commits, not lost recruits. Withdraw an uncommitted
  offer to free space, at a 12-point interest cost; previously paid NIL is not
  refunded. Classes remain capped at 25 and positional/portal rules apply.
- The existing auto-assignment policy refreshes old contacts and prioritizes
  upcoming decisions. Weekly recruiting rounds end after the 12-game regular
  season; remaining unsigned prospects decide on the game's signing day.
  Current commits are preserved when loading a save. The game still models
  one signing day and does not yet include verbal decommitments.
- Recruits have different priorities and interest levels; competing schools
  recruit them too. A pitch that matches a prospect's priorities is more
  effective.

### Interface and program history

- Program prestige, recruiting strength, power and coach ratings appear in
  the Program & coaching card below Overview, and in the season review.
  Theme and Home controls are in the career footer.

- The overview dashboard highlights record, national ranking, recruiting
  class rank, commitments, priority tasks, opponent and quick navigation.
  The current opponent, AP, NIL and navigation remain sticky on longer pages
  (except short viewports, where they scroll normally).
- Click a table heading to change its sort direction. Team colors and original
  school monograms identify programs without downloading official logos.
- Recruiting battle summaries and filters distinguish leading (more than
  10 interest points ahead), competitive (within 10), trailing, committed,
  lost and not interested. Group by status optionally clusters the board.
  Alerts show recent decisions and open decision windows. Select Compare on
  two recruit cards to compare only public/scouted information.
- Compare two roster players from their profiles, including players from
  different schools. Current depth charts offer Field and List layouts;
  projected depth remains available independently. Field positions match the
  game's simplified position groups, and expanded depth preserves Move up.
- The news center groups the existing game feed by week and category, with
  the current playoff outlook. Multi-week simulation shows progress and
  retains the Stop after current game control.
- UI filter preferences are stored locally, independently of the dynasty
  save. Layouts adapt on narrower screens. No recruiting or game odds changed.
- Program trajectory shows recorded ratings and now tracks each school's
  completed-season wins, losses, class rank and playoff qualification.
  History starts at the first completed season following this update;
  legacy results are not guessed or backfilled.

### Build and manage the roster

- Every school has a fictional 105-player roster. Browse the current roster or
  use **League rosters** to inspect any school's players.
- Roster position sizes, starter counts, hometown shares and walk-on ratings
  are data-driven in `data/rosters.json`. Fresh dynasties have five fictional
  recruiting cohorts, with staggered eligibility by position. Their high-school
  stars, overall ratings, growth and school fit follow the live recruiting
  model; older players receive development for their seasons already used.
  Existing saved players and ratings are not regenerated. CPU recruiting fit weights and
  state-region groupings are configured in
  `data/recruiting.json`.
- CPU recruiting classes are assigned to their signing schools and join those
  teams' rosters after the season. A CPU school accepts new commitments only
  when it has an open class slot and projected vacancy at that position,
  accounting for returners, transfer risk, and existing commitments. Extras
  can remain unsigned; existing commitments and manual recruiting choices
  are preserved. Existing saves use the improved allocation for new classes.
- Review player positions, ratings, class years, ages, remaining eligibility,
  home states, moods, injuries, and captain status on the roster.
- Click a player name on the roster, depth chart, or League rosters to open a
  profile with eligibility, role, health, mood, and player details.
- Arrange the depth chart by moving players up. Healthy starters contribute
  most to team strength.
- Manage player morale in the locker room with one-on-ones, NIL raises, playing
  time promises, title-plan conversations, and coach meetings.
- Players can improve, graduate, get injured, transfer, or enter the draft.
  Playing time, results, promises, and each player's priorities affect morale.

### Track eligibility

- The game uses a simplified age-based model: players must be younger than 25
  at the start of a season and may use up to five seasons. Only explicitly
  approved waiver seasons extend the five-season limit; they do not bypass the
  age cutoff.
- The game does not track individual appearances or redshirts, so each player
  carried through a season uses one season of eligibility. Players who run out
  of eligibility are removed before they can play another season.
- Rosters are fictional and begin in 2027; reported transition provisions for
  athletes from the 2022 recruiting class are not simulated.

My Board has an independent position filter that combines with battle status
and sorting; auto-assign still considers the full board. A compact, collapsed
roster needs summary expands to positional needs, board targets, outstanding
offers and commitments; selecting a position filters the board. The full Needs
page remains available with an Offers column beside Board.

### Manage staff and relationships

- New dynasties inherit each school’s offensive and defensive coordinators.
  Current OC, DC and recruiting coordinator contracts count against the staff
  budget, including inherited contracts. CPU hires use the same cap. Each role
  has one contract even when its title lists co-coordinators. Signed salaries
  stay fixed as ratings change; replacing a role releases its prior salary.
  Staff follow their teams when you change jobs.
- Hire offensive coordinators, defensive coordinators, and a lead recruiter
  within the program's staff budget. Each coordinator has persistent game,
  development and recruiting attributes. These contribute modestly to results,
  positional development and recruiting appeal on every team. Starting ratings
  are gameplay estimates, not real-world grades.
- Maintain trust with the head coach, confidence with the athletic director,
  and support from boosters. These relationships affect recruiting and job
  security.
- Spend weekly actions on strategy meetings, AD lunches, booster dinners, or
  captain meetings. Booster support helps fund NIL spending.
- Handle random program events by choosing how to respond; choices can affect
  relationships, NIL funds, action points, or recruit interest. Events have a
  35% weekly opportunity to trigger a relevant scenario (quiet weeks are
  possible). Events respond to morale, trust, recruiting need, NIL balances,
  close decision windows and recent results. Choices show their actual AP, NIL
  and relationship modifiers; each scenario has a three-week cooldown.

### Play seasons and compete

- Play a 12-game regular season one week at a time. Each week provides action
  points for recruiting and program management, and may bring an event or
  injury.
- All programs use the same team-power formula: 80% roster (healthy starters
  82%, second unit 18%, weighted by lineup size with extra QB weight) and 20%
  head-coach game rating, plus small staff, morale and relationship effects.
  Missing lineup slots are rated at 50. Assigned coordinators use their own
  game and development attributes; vacant roles use a reduced head-coach
  proxy. A small role-specific matchup modifier differentiates OC and DC
  strengths on the field. CPU trust
  is neutral at 70 and managed trust has a small bounded effect. Coordinator
  development bonuses use the same rules for both. Regular home field is
  2.5 power points; all games, previews and goals use the same logistic model
  (scale 9) and postseason games have neutral sites.
- All schools share one 12-week schedule with no repeat regular-season
  opponents, six home and six away games, protected rivalries, and balanced
  conference home/away splits. The game's 2027 alignment uses nine SEC,
  Big Ten and Big 12 games, eight or nine ACC games, eight American, CUSA,
  MAC, Mountain West and Sun Belt games, seven Pac-12 games, and no
  conference games for independents. Opponents rotate, with regional and
  competitive preferences for nonconference matchups. This is a generated
  calendar, not the real-world published schedule; bye weeks are planned.
- Click schools in the standings, program rankings, playoff field, and
  schedules to see their record, conference standing and individual results.
  The national playoff is simulated in full. There are no conference
  championship games in the 24-team format: conference winners come directly
  from the final regular-season standings. The four power-conference winners
  and the best other conference winner receive automatic bids, joined by
  19 at-large teams. The top eight seeds receive byes. Legacy title games
  already played in older saves are preserved.
  Conference standings use conference win percentage, complete head-to-head
  mini-tables, common conference opponents, overall percentage, opponent win rate, and prestige. Polls
  also consider opponent win rate. Existing saves retain their current
  season calendar and receive the new schedule next year.
- Preseason AD goals account for roster strength and schedule difficulty.
  Repeated poor seasons may lead to firing; elite programs can act sooner.
  CPU and human teams use the same weekly morale rules, including more
  patience for younger backups and injured players.
- Program prestige starts at its original school rating. Each offseason,
  every school's prestige changes based on its win percentage relative to
  expectations, regular-season conference finishes, playoff qualification and a national title.
  Ordinary changes are capped at two points per year, with up to three for
  a national champion and diminishing positive growth above 85; ratings
  remain within 35 to 99.
  Prestige influences recruiting, NIL and staff budgets, goals, and the
  coaching carousel. The Programs screen displays current prestige, the
  latest annual changes, recruiting strength and team power for every school.
- New dynasties and legacy saves missing recruiting-strength fields use the
  recalibrated starting strengths. Existing saved prestige and recruiting
  strengths are preserved, along with rosters and career history.
- Follow conference standings, the national poll, weekly news, and a projected
  24-team playoff field. Preseason rankings combine roster power and prestige.
  Weekly Top 25 snapshots show changes, new arrivals, and departures; team
  names carry rank indicators and game previews show opponent records,
  power, site, and an estimated win probability based on team power.
- The national Scoreboard shows all scheduled games and completed scores
  by week or named playoff round (First Round, Second Round, Quarterfinals,
  Semifinals, National Championship), with conference and ranked-game filters, entering
  rankings where recorded, and color-coded outcomes.
- Play one game at a time, simulate the rest of the regular season, or simulate
  through the national playoff. Bulk simulation uses the first affordable
  event decision, does not make extra recruiting or personnel actions, and
  can be stopped after the current game.
- Recruiting displays position-by-position projected returners, commitments,
  remaining class slots and depth needs. The roster and league roster views
  support age, overall, class, position and progression sorting and position
  filters. Development shows prior and new ratings, plus returning starters
  from the latest offseason. The theme selector supports system, light and
  dark modes and persists separately from dynasty saves.
- Review game recaps, injuries, upsets, recruiting news, and program stories in
  the news feed; filter stories by category.

### Recruiting realism

- The high-school class scales with national roster vacancies and varies from
  season to season: 29–39 five-stars, 320–440 four-stars, 1,900–2,200 three-stars,
  and enough two-star and unranked recruits to fill the rest of the pool.
  The two lower tiers are game-design estimates, not historical counts.
- Dynamic prestige and recruiting strength influence the schools competing for
  each prospect. Elite recruits favor stronger programs; lower-rated recruits
  fill smaller programs' needs. Geography, depth and individual variation still
  matter, and successful rebuilds can recruit increasingly well.
- Recruit ratings predict freshman ability, with overlapping ranges. Scouting
  reveals a prospect's development upside on cards and profiles; progression varies independently
  of stars. Existing players keep their ratings, and older recruits keep
  their assigned stars; a new prospect pool appears at the next season.
- Class rankings, recruit profiles and filters include two-star and unranked
  prospects. The balanced simulation reports all five tiers, class concentration,
  incoming ratings and former recruits who become starters or reach 85 overall.

### Automatic recruiting actions

- Auto-assign uses one needs-aware planner and recalculates after each action,
  rather than calling every prospect before making offers. Targets are scored
  by scholarship depth, talent, visible interest, signing-week proximity and
  estimated return on action points. Up to a quarter of the selected action
  budget can be used to scout comparable reachable unoffered targets (at most
  three per week in weeks 1–4 and two in weeks 5–8, none automatically after
  week 8). Unknown upside uses a common population prior; revealed development
  upside is weighted strongly in suggested boards and action assignment.
  A high-upside lower-star recruit can outrank a limited-upside higher-star
  recruit while depth, interest and signing chances still matter.
  A lead buffer allows for weekly changes;
  strong leads provisionally reserve class slots. NIL offers are weighted
  against remaining funds and open slots. It respects the selected point
  budget (including zero), leaves the board unchanged, and explains when it
  stops early. The manual Rebalance board action remains available.
- Duplicate scouting, scholarship offers and repeated coach or campus visits to the same
  prospect in the same week cannot consume points or increase interest.
  Visit cooldowns persist in saves. Calls and matching pitches retain their
  existing mechanics; no new recruiting strategy or preset is added.

### Roster planning and recruiting coverage

- The 105-player roster uses targets of 5 QB, 7 RB, 16 WR, 24 OL, 20 DL,
  13 LB and 20 DB. These are gameplay targets for the existing seven
  position groups, not NCAA-mandated position limits. Existing rosters
  are kept and converge toward the new targets as players leave.
- Suggested and automatic boards cover urgent vacancies first and then
  distribute remaining targets across positions proportionally, accounting
  for current targets, projected starter quality, eligibility and growth.
  Rebalance board redistributes unoffered or inactive targets while preserving
  active offers and commitments.
- High-school recruiting needs anticipate transfer risks, but class
  capacity counts potential scholarship returners until departures are confirmed.
  Walk-ons are provisional depth: they do not consume future signing capacity
  or count as filled scholarship needs. On signing day all valid signees and
  returning scholarship players receive roster places before the highest-rated
  returning walk-ons fill remaining positional vacancies. New walk-ons begin as
  freshmen rather than randomly assigned veterans. The roster and league roster
  screens report scholarship and walk-on depth; the recruiting needs table
  distinguishes these groups. Automatic action priority emphasizes two-deep
  scholarship shortages and percentage of positional need, not just raw size.
  The portal reserve ranges from zero to four slots based on vacancies and
  critical depth. Human signings may exceed a position target by one player
  for QB/RB or two elsewhere, while protecting critical two-deep needs.
  CPU schools still prioritize filling actual positional vacancies.
- Portal offers are weighted toward roster weaknesses. At the roster limit,
  a weaker walk-on can be replaced at the same position, or from a surplus
  position when the incoming player fills a true shortage.

### Use the transfer portal

- After the season, review a generated pool of 24 transfer players.
- Make up to eight pitches. Each player has a reason for leaving, and choosing
  the pitch that matches it improves the chance of signing him.
- Signed transfers join the roster for the next season.

### Navigate the coaching carousel

- At season's end, CPU schools dismiss underperforming staff, promote
  assistants to head coach, poach coordinators from lower-tier programs, and
  replace vacancies. Coaches keep their own ratings when they move. The
  staff screen provides a national coaching-move history.
- Strong seasons can bring job offers. Review the offers and available coaching
  candidates, change programs or coaches, or continue with your current staff.
- Your career history follows you between seasons and jobs.

### Track achievements

- The trophy case records national championships, historical conference title
  games, regular-season conference winners, rivalry results, player awards,
  draft picks, and season records.
- Season reviews summarize the roster, recruiting class, honors, coaching
  moves, and job status.

### Save and continue

- The game autosaves in browser storage.
- Export a JSON backup from the home screen, or import a valid War Room save.
- Starting a new dynasty replaces the current browser save; export it first if
  you want to keep it.

## Roadmap

Planned ideas, such as career statistics, training
focuses, a dynasty yearbook, and richer coaching schemes and contracts, are tracked
in [`FUTURE_CHANGES.txt`](FUTURE_CHANGES.txt). Historical implementation notes,
prior roadmaps and balance diagnostics are preserved in
[`docs/DEVELOPMENT_HISTORY.txt`](docs/DEVELOPMENT_HISTORY.txt).

### Performance diagnostics

Run the fixed-seed diagnostic from the project root:

```sh
node scripts/performance-bench.cjs
node scripts/performance-bench.cjs "Ohio State" 246813579
```

The offline harness measures median class-ranking, team-power, full-save,
recruiting-save and late-season poll timings, plus one full balanced season
and its weekly commitment totals. These are machine-dependent Node diagnostic
timings, not browser guarantees. Compare repeated runs under similar load.
The production browser still immediately saves actions in the existing JSON
format; recruiting-only actions reuse the unchanged packed roster snapshot.
Normal saves always repack roster state. No new dependencies or build step
are needed, and the game remains a static GitHub Pages app.

Balance reports now include the `weeklyRecruiting` array and
`signingDayCommits` count. The weekly counts cover the 12 common regular-season
weeks; the managed team can also receive postseason commitments.

### Weekly and career information

- **Class rankings → Rankings** shows movement since the previous completed
  week. Signing-day rankings compare with the last pre-signing snapshot.
  **Commitment history** filters the current recruiting class by school and
  week (or signing day); older undated commitments are marked Earlier.
- **Recruiting → Watchlist** tracks prospects independently of the 40-slot
  board. Watch or unwatch from a card or profile. It costs no action points
  and does not affect prospect interest or commitments.
- **Depth chart → Next season** projects the returning two-deep using current
  commitments and eligibility. Likely transfers are excluded, walk-on
  retention is estimated, and future portal/recruit signings are not assumed.
  The existing Development screen and Current depth chart show recorded
  changes from the last offseason.
- **Programs → Conference strength** compares conferences using the average
  current team power, prestige, recruiting strength, nonconference records
  from played games, and number of ranked schools.
- **Programs → Program trajectory** shows time-series rating bars for every
  school. History begins with the baseline ratings when tracking is first
  enabled and records the adjusted values once each completed season.
- Enable **Auto recruit (up to 14 AP/week)** next to season simulation to
  refresh inactive recruiting targets, fill open board places and use the
  existing scouting-aware auto-assign policy during regular-season weeks.
  The option is off by default. Events still pick the first affordable
  choice, and no extra personnel-management actions are taken.

All features use the existing static browser application and optional
save fields. Previous saves remain supported; missing historical data is
not fabricated. Watchlists and class-rank snapshots reset each season,
while annual program ratings persist for the dynasty.


### Game statistics and live watching

The regular-season and playoff simulation now routes every matchup through
`js/systems/game-engine.js`. The version-3 engine simulates plays to determine the score, using team
power, positional ratings, home field and seeded randomness. The preview
probability is an estimate, not a preselected outcome. Both fast simulation
and live watching use the same `generateGame`, `reduceGameEvents` and
`gameFrame` APIs.

League → Statistics and Season review → Statistics show national/player
leaders, team averages, and the managed team's latest box score. Passing and
receiving totals, touchdowns, interceptions, sacks, tackles, field goals and
punts come from actual timeline events. Only healthy eligible players receive
individual credit; an empty unit leaves team production unattributed. GP
counts appearances in recorded statistical events, not full lineup snaps.

The compact save retains current-season team/player totals, recorded game
scores and the latest managed play timeline. Other games are reduced and
discarded; career statistics and older individual game box scores are not yet
archived. Older saves start recording from their next game without inventing
prior statistics. Version-1 and version-2 timelines and accumulated rows remain readable.
The engine carries field position, downs, distance and the game clock across
plays; possessions emerge from clock usage and drive outcomes. Punts,
interceptions, missed field goals and failed fourth downs determine the
next possession's starting field position. Halftime reverses the opening
recipient. Tied games use equal-possession overtime, then alternating
two-point tries. The latest box score shows each team's possession count
and team rushing yardage net of sacks. Player rushing yards and sack
losses are still tracked separately.

Select **Watch game** from the game strip for a live scoreboard, field
position and first-down marker, down/distance, play-by-play, live team
statistics and player leaders, scoring history and completed drives.
Playback opens paused. Use Play/Pause, Next play, 1×–8× speed or Skip to
final. Select Continue dynasty to commit the result exactly once. Return
without saving or reload to restart at kickoff; the pregame dynasty is
unchanged. Sim game uses the same prepared match path and commits immediately.

Version 3 adds fumbles (including recovered and lost), interception and
fumble-return touchdowns, punt returns, kickoffs/returns, accepted penalties,
late clock stoppages, offensive timeouts and spikes. The newest managed
box score adds fumbles lost and penalties; these event-level details are
not retroactively fabricated or added to the season aggregate schema.
Run `node scripts/engine-audit.cjs` for the seeded national matchup audit.
Kickoffs after scores and PATs remain bundled in their scoring event;
coverage, return touchdowns on kicks, special-teams player ratings,
individual formations, play calling and penalty enforcement are simplified.
Watch mode is observational, not interactive play calling.

Live field markers show completed snaps from the current set of downs with
separate gain, loss, zero-yard and penalty trails. They reset on a new first
down, touchdown or possession change and never reveal future plays.
