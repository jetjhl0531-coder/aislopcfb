# War Room: College Football GM

War Room is a single-player college-football dynasty game. You are the general
manager: build a roster, recruit players, manage the people around the program,
and try to win conference and national championships.

## Run the game

Serve the repository root over HTTP so the game can load its JSON data files:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/war-room-dynasty-bundle/data/war-room-dynasty.html>.
In VS Code, the **Launch Chrome against localhost** debug configuration starts
the server task and opens the game.

In GitHub Codespaces, open port 8000 from the **Ports** panel and append
`/war-room-dynasty-bundle/data/war-room-dynasty.html` to its forwarded URL. The
server root by itself shows a directory listing; that is expected.

## Features

### Choose a program

- Start at one of the available schools, each with its own prestige, coach,
  conference, colors, and home state.
- Search by school or coach, filter by conference, and sort by school,
  conference, prestige, recruiting-class ranking, or state.
- Coach names are real; generated players, ratings, events, and game results
  are fictional.

### Recruit a high-school class

- Browse 2,200–2,800 generated recruits each year by star rating, position,
  state, national rank, position rank, and home-state rank; filter by interest
  status, including uninterested recruits.
- Each class has 32 five-star prospects, following the 247Sports top-32 tier.
- Review suggested prospects based on talent, interest, home-state ties, and
  roster needs, then auto-populate your board with the top 10.
- Open a recruit profile to scout skills and upside, learn his priorities, and
  compare your program with his other interested schools.
- Add prospects to your board, call them, scout their film, offer scholarships,
  make NIL offers, pitch the program, and arrange coach or campus visits.
- Recruit interest shifts weekly with game results, recruiting staff, and
  home-state ties; recruit cards show how far ahead or behind you are.
- Starting in Week 5, an offered recruit can commit when your interest reaches
  70 and you lead by at least 10 points. Recruiting actions spend weekly action
  points; scholarships are limited to 40 offers, and a class is limited to 25
  signees.
- Recruits have different priorities and interest levels; competing schools
  recruit them too. A pitch that matches a prospect's priorities is more
  effective.

### Build and manage the roster

- Review player positions, ratings, class years, home states, moods, injuries,
  and captain status on the roster.
- Arrange the depth chart by moving players up. Healthy starters contribute
  most to team strength.
- Manage player morale in the locker room with one-on-ones, NIL raises, playing
  time promises, title-plan conversations, and coach meetings.
- Players can improve, graduate, get injured, transfer, or enter the draft.
  Playing time, results, promises, and each player's priorities affect morale.

### Manage staff and relationships

- Hire offensive coordinators, defensive coordinators, and a lead recruiter
  within the program's staff budget. Their ratings affect development, game
  performance, and recruiting.
- Maintain trust with the head coach, confidence with the athletic director,
  and support from boosters. These relationships affect recruiting and job
  security.
- Spend weekly actions on strategy meetings, AD lunches, booster dinners, or
  captain meetings. Booster support helps fund NIL spending.
- Handle random program events by choosing how to respond; choices can affect
  relationships, NIL funds, action points, or recruit interest.

### Play seasons and compete

- Play a 12-game regular season one week at a time. Each week provides action
  points for recruiting and program management, and may bring an event or
  injury.
- Game outcomes reflect roster strength, player morale, coaching, staff, and
  home field. Other schools play simulated games as well.
- Follow conference standings, the national poll, weekly news, and a projected
  24-team playoff field. Conference champions and at-large teams qualify; the
  top eight seeds receive first-round byes.
- Review game recaps, injuries, upsets, recruiting news, and program stories in
  the news feed; filter stories by category.

### Use the transfer portal

- After the season, review a generated pool of 24 transfer players.
- Make up to eight pitches. Each player has a reason for leaving, and choosing
  the pitch that matches it improves the chance of signing him.
- Signed transfers join the roster for the next season.

### Navigate the coaching carousel

- At season's end, other schools may fire and hire coaches, and your staff may
  be poached.
- Strong seasons can bring job offers. Review the offers and available coaching
  candidates, change programs or coaches, or continue with your current staff.
- Your career history follows you between seasons and jobs.

### Track achievements

- The trophy case records national and conference championships, rivalry
  results, player awards, draft picks, and season records.
- Season reviews summarize the roster, recruiting class, honors, coaching
  moves, and job status.

### Save and continue

- The game autosaves in browser storage.
- Export a JSON backup from the home screen, or import a valid War Room save.
- Starting a new dynasty replaces the current browser save; export it first if
  you want to keep it.
