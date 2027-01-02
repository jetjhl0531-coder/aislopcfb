# Opening coordinator data

The catalog reflects the early 2027 coaching carousel, as of January 1, 2027.
It covers the same 138 programs as the existing head-coach catalog. It is a
point-in-time best-effort compilation, not a live feed or an official roster.
It includes credible reported appointments as well as announced hires; an
empty role means vacant or not established in the available reporting.
Illinois uses Roger Cooper as the game's acting DC: he called defensive
plays during the closing portion of 2026, but had not been named the
permanent coordinator as of January 1. Barry Lunney Jr. remains OC.

Sources:
- [FBS coaching directory](https://en.wikipedia.org/wiki/List_of_current_NCAA_Division_I_FBS_football_coaches) — league-wide names and co-coordinators.
- [Illinois defensive coordinator search](https://sports.yahoo.com/college-football/articles/illinois-bringing-back-roger-cooper-045900595.html) — Illinois' permanent DC position was still open.
- [Ohio State: Arthur Smith](https://ohiostatebuckeyes.com/staff-directory/arthur-smith/2291) and [Blake Baker](https://ohiostatebuckeyes.com/staff-directory/blake-baker/2366).
- [Michigan reported staff](https://www.on3.com/teams/michigan-wolverines/news/newsstand-jake-dickerts-expected-michigan-coaching-staff-so-far/) — Rob Ezell, Dan Enos and Scottie Hazelton.
- [Maryland reported Tim Banks hire](https://www.on3.com/news/maryland-to-hire-auburn-dc-tim-banks-as-new-defensive-coordinator/).
- [Southern Miss staff](https://southernmiss.com/sports/football/coaches) and [Bowling Green staff](https://bgsufalcons.com/staff-directory/joe-bowden/980) — distinct similarly named coaches.

Co-coordinators are shown together; the first occupies the simulated role.
When a coordinator is hired away, the remaining co-coordinator can take the
slot. A head coach listed in a coordinator role denotes a dual assignment.
The game maintains individual fictional game, development and recruiting
ratings for every coordinator, including co-coordinators; one primary
coordinator per side contributes to the simulation. Initial game grades use
the existing hand-tuned candidate pool where available; others use a
deterministic name-based spread around a conservative starting-program anchor.
Development and recruiting grades have independent bounded variation. These
are not measured real-world grades. Actual season scoring performance adjusts
game grades by at most one point per season. Coaches carry their profile with
them when hired, fired, poached, or promoted to head coach; only vacancies use
a reduced head coach proxy.

Known staff keep their real-world names. A finite pool of explicitly fictional
assistants supplies future vacancies. CPU moves occur at season-end and are
based on program prestige, results, rating, availability, and role. The user's
staff budget includes inherited contracts. CPU hires use the same cap;
contracts are salary per staffed role, including co-coordinator entries, not
individual real-world salaries. Signed salaries persist through rating changes
and job changes. Prestige declines may put existing staff temporarily over cap;
only salary-reducing replacements are permitted until the cap is restored.
Contract terms and buyouts are not simulated. The market tracks
one employment per coach, except for an existing dual role at the same school.
Legacy managed staff and vacancies are preserved; old proxy-based ratings
migrate to identity profiles on first load. An unmodified opening-week
Illinois save may receive the confirmed OC and acting DC if missing.

Each school also starts with a distinctly fictional recruiting coordinator
and an inherited contract charged to the staff budget. Their primary recruiting rating affects
national recruiting appeal (bounded total staff effect of ±1.5), user
contact actions and staff hiring. The internal fictional metadata denotes game data, not an actual
appointment; it is no longer shown as a name tag in the game. Coordinators can leave, be hired by another
school, or be replaced by the CPU; vacancies are repaired by the offseason
market. Recruiting coordinator ratings adjust by at most one each season
based on final class rank relative to school recruiting strength. CPU
recruiting coordinators are specialists, not head-coach promotion candidates.
Managed recruiting coordinators and CPU recruiting coordinators use the
same class appeal formula; CPU action points and NIL bidding remain future
work. The real opening data and existing paid hires remain intact.
