# Opening coordinator data

The catalog reflects the early 2027 coaching carousel, as of January 1, 2027.
It covers the same 138 programs as the existing head-coach catalog. It is a
point-in-time best-effort compilation, not a live feed or an official roster.
It includes credible reported appointments as well as announced hires; an
empty role means vacant or not established in the available reporting.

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
staff budget is discretionary; inherited staff contracts remain funded. CPU
salaries and individual contract terms are not simulated. The market tracks
one employment per coach, except for an existing dual role at the same school.
Legacy managed staff and vacancies are preserved; old proxy-based ratings
migrate to identity profiles on first load.
