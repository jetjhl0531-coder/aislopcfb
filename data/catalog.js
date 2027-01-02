// School catalog, conferences, rivalries, coach pools, player name pools.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Program catalog: school, coach, prestige, and team color.
      const SCHOOLS = `Alabama|Kalen DeBoer|90|9e1b32
Georgia|Kirby Smart|94|ba0c2f
Ohio State|Ryan Day|95|bb0000
Oregon|Dan Lanning|92|154733
Texas|Steve Sarkisian|91|bf5700
Notre Dame|Marcus Freeman|91|0c2340
Indiana|Curt Cignetti|90|990000
Miami|Mario Cristobal|89|f47321
Michigan|Jake Dickert|85|00274c
LSU|Lane Kiffin|88|461d7c
Ole Miss|Pete Golding|84|ce1126
Oklahoma|Brent Venables|84|841617
Texas A&M|Mike Elko|87|500000
USC|Lincoln Riley|84|990000
Tennessee|Josh Heupel|82|ff8200
Penn State|Matt Campbell|84|041e42
Clemson|Dabo Swinney|81|f56600
BYU|Kalani Sitake|82|002e5d
Utah|Morgan Scalley|81|cc0000
Florida State|Glenn Schumann|78|782f40
Virginia Tech|James Franklin|77|630031
TCU|Jason Eck|74|4d1979
Baylor|Jeff Traylor|73|154734
NC State|Philip Rivers|72|cc0000
California|Ron Rivera|68|003262
Cincinnati|Jay Hill|69|e00122
Maryland|Lance Taylor|68|e03a3e
Purdue|Barry Odom|66|ceb888
Colorado State|Brent Vigen|62|1e4d2b
Western Michigan|Brian Kelly|63|6c4023
Air Force|Troy Calhoun|60|003087
Akron|Tim Tyrrell|46|041e42
Appalachian State|Dowell Loggains|58|222222
Arizona|Brent Brennan|76|cc0033
Arizona State|Kenny Dillingham|77|8c1d40
Arkansas|Ryan Silverfield|76|9d2235
Arkansas State|Colby Carthel|52|cc092f
Army|Jeff Monken|63|d4bf91
Auburn|Alex Golesh|82|0c2340
Ball State|Mike Uremovich|47|ba0c2f
Boise State|Spencer Danielson|72|0033a0
Boston College|Bill O'Brien|65|98002e
Bowling Green|Eddie George|52|fe5000
Buffalo|Pete Lembo|54|005bbb
Central Michigan|Matt Drinkall|52|6a0032
Charlotte|Tim Albin|46|046a38
Coastal Carolina|Ryan Beard|54|006f71
Colorado|Deion Sanders|70|cfb87c
Delaware|Ryan Carty|52|00539f
Duke|Manny Diaz|72|00539b
East Carolina|Blake Harrell|60|592a8a
Eastern Michigan|Donte Williams|46|006633
Florida|Jon Sumrall|84|0021a5
Florida Atlantic|Shannon Dawson|54|003366
Florida International|Willie Simmons|50|081e3f
Fresno State|Nick Benedetto|62|db0032
Georgia Southern|Clay Helton|54|011e41
Georgia State|Dell McGee|48|0039a6
Georgia Tech|Brent Key|76|b3a369
Hawaii|Timmy Chang|56|024731
Houston|Willie Fritz|74|c8102e
Illinois|Bret Bielema|77|e84a27
Iowa|Kirk Ferentz|80|ffcd00
Iowa State|Jimmy Rogers|70|c8102e
Jacksonville State|Charles Kelly|57|cc0000
James Madison|Billy Napier|65|450084
Kansas|Lance Leipold|69|0051ba
Kansas State|Collin Klein|73|512888
Kennesaw State|Jerry Mack|52|fdbb30
Kent State|Mark Carney|45|002664
Kentucky|Will Stein|75|0033a0
Liberty|Jamey Chadwell|59|002d62
Louisiana|Michael Desormeaux|57|ce181e
Louisiana Tech|Luke Olson|54|002f8b
Louisiana Monroe|Chip Lindsey|45|840029
Louisville|Jeff Brohm|80|ad0000
Marshall|Tony Gibson|58|00b140
Memphis|Charles Huff|65|003087
Miami (OH)|Chuck Martin|58|b61e2e
Michigan State|Pat Fitzgerald|72|18453b
Middle Tennessee|Derek Mason|48|0066cc
Minnesota|P. J. Fleck|73|7a0019
Mississippi State|Jeff Lebby|68|660000
Missouri|Eli Drinkwitz|80|f1b82d
Missouri State|Casey Woods|49|5e0009
Navy|Brian Newberry|64|00205b
Nebraska|Matt Rhule|77|e41c38
Nevada|Jeff Choate|49|003366
New Mexico State|Philip Vigil|47|8c0b42
North Carolina|Bill Belichick|72|7bafd4
North Dakota State|Tim Polasek|65|0a5640
North Texas|Neal Brown|62|00853e
Northern Illinois|Pete Rossomando|52|ba0c2f
Northwestern|David Braun|67|4e2a84
Ohio|John Hauser|59|00694e
Oklahoma State|Eric Morris|70|ff7300
Old Dominion|Ricky Rahne|56|003057
Oregon State|JaMarcus Shephard|62|dc4405
Pittsburgh|Pat Narduzzi|74|003594
Rice|Scott Abell|50|00205b
Rutgers|Greg Schiano|68|cc0033
Sacramento State|Alonzo Carter|47|043927
Sam Houston|Matt Powledge|47|fe5100
San Diego State|Sean Lewis|62|a6192e
San Jose State|Ken Niumatalolo|54|0055a2
SMU|Rhett Lashlee|80|c8102e
South Alabama|Major Applewhite|54|00205b
South Carolina|Shane Beamer|76|73000a
South Florida|Brian Hartline|64|006747
Southern Miss|Blake Anderson|52|ffaa3c
Stanford|Tavita Pritchard|65|8c1515
Syracuse|Fran Brown|67|f76900
Temple|K. C. Keeler|50|9d2235
Texas State|G. J. Kinne|60|501214
Texas Tech|Joey McGuire|83|cc0000
Toledo|Mike Jacobs|62|15397f
Troy|Gerad Parker|56|8a2432
Tulane|Will Hall|65|006747
Tulsa|Tre Lamb|50|002d72
UAB|Alex Mortensen|50|1e6b52
UCF|Scott Frost|69|ba9b37
UCLA|Bob Chesney|73|2d68c4
UConn|Jason Candle|57|000e2f
UMass|Joe Harasymiak|45|881c1c
UNLV|Dan Mullen|65|cf0a2c
UTEP|Bobby Petrino|48|ff8200
UTSA|Zach Kittley|62|f15a22
Utah State|Bronco Mendenhall|57|0f2439
Vanderbilt|Clark Lea|72|866d4b
Virginia|Tony Elliott|70|e57200
Washington|Jedd Fisch|81|4b2e83
Washington State|Kirby Moore|60|981e32
West Virginia|Rich Rodriguez|68|002855
Western Kentucky|Tyson Helton|57|c60c30
Wisconsin|Luke Fickell|73|c5050c
Wyoming|Jay Sawvel|52|ffc425
New Mexico|Sonny Cumbie|59|ba0c2f
Wake Forest|Matt Entz|74|9e7e38`
        .split('\n')
        .map((l) => {
          let [n, coach, p, col] = l.split('|');
          return { n, coach, p: +p, col: '#' + col };
        });

      // January 1, 2027 opening staff snapshot (see docs/COORDINATOR_DATA.md).
      // Empty fields represent vacancies or unconfirmed appointments. For co-coordinators,
      // the first entry is the game slot; other listed coaches are displayed with it.
      const STARTING_COORDINATORS = Object.fromEntries(`Air Force||Steve Russ
Akron||Peter Davila
Alabama|Charlie Weis Jr.|Kane Wommack / Maurice Linguist
Appalachian State|Mike Anthony|D. J. Smith
Arizona||Danny Gonzales
Arizona State|Sean Brophy|Brian Ward
Arkansas|Jake Spavital|Cory Sanders
Arkansas State|Jared May|Caid Faske
Army||Daryl Dixon / Scot Sloan
Auburn|Kodi Burns / Joel Gordon|D.J. Durkin
BYU|Aaron Roderick|Kelly Poppinga
Ball State|Mike Uremovich|Jeff Knowles
Baylor|John David Baker|Mike Mutz / Jess Leopp / Galen Scott
Boise State|Nate Potter|Erik Chinander
Boston College|Bill O'Brien|Ted Roof
Bowling Green||Joe Bowden
Buffalo|Tony Tokarz|Brian Dougherty
California|Nick Rolovich|Tim Tulloch
Central Michigan|Jim Chapin / Derek Fulton|Sean Cronin
Charlotte|Sean Reagan|Nate Faanes
Cincinnati|Matt Mitchell|Tyler Stockton / Larry Black
Clemson|Chad Morris|Tom Allen
Coastal Carolina|Matt Kubik|LD Scott
Colorado|Brennan Marion|Chris Marve
Colorado State|Pete Sterbick|Bobby Daly
Delaware|Terence Archer|
Duke|Jonathan Brewer|Jonathan Patke
East Carolina|Gordon Sammis|Jason Semore
Eastern Michigan||Matt Coombs / Keith Heyward
Florida|Buster Faulkner|Brad White
Florida Atlantic||Jovan Dewitt
Florida International|KJ Black|
Florida State|Slade Nagle|Matt Guerrieri / Chidera Uzo-Diribe
Fresno State||
Georgia|Mike Bobo|Travaris Robinson
Georgia Southern|Ryan Aplin|Darius Safford / Jack Witte
Georgia State|Hue Jackson|Cam Clark / John Haneline
Georgia Tech|Cris Reisert|Jordan Hankins
Hawaii|A. J. Smith|Dennis Thurman
Houston|Shawn Bell|Austin Armstrong
Illinois|Barry Lunney Jr.|Roger Cooper
Indiana|Mike Shanahan|Bryant Haines
Iowa|Tim Lester|Phil Parker
Iowa State|Tyler Roehl|Jesse Bobbit
Jacksonville State|Taylor Housewright|Deshaun Davis
James Madison|Cam Aiken|Robert Bala / Josh Linam
Kansas|Andy Kotelnicki|D.K. McDonald
Kansas State|Sean Gleeson|Blake Seiler
Kennesaw State|Mitch Militello|Marc Mattioli
Kent State|Clay Patterson|Cherokee Valeria
Kentucky|Joe Sloan|Jay Bateman
LSU|Joe Cox / Joe Judge|
Liberty|Newland Isaac|Skylor Magee
Louisiana|Tim Leger|Lance Guidry
Louisiana Monroe||David Blackwell
Louisiana Tech|Clint Trickett|Dexter McCoil
Louisville|Brian Brohm|Steve Ellis / Mark Ivey
Marshall|Rick Bowie|Brad Lambert
Maryland|Walt Bell / Scot Loeffler|Tim Banks
Memphis|Kevin Decker / David Weeks|Brian Williams
Miami|Mitch Dahlen|Corey Hetherman
Miami (OH)|Gus Ragland|Bill Brechin
Michigan|Rob Ezell / Dan Enos|Scottie Hazelton
Michigan State|Nick Sheridan|Joe Rossi / Max Bullough
Middle Tennessee|Anthony Scelfo|Brian Stewart
Minnesota|Luke Schuleusner / Matt Simon|Danny Collins
Mississippi State|Jeff Lebby|Zach Arnett / Matt Brock
Missouri|Garrett Riley|Mark Stoops / Derek Nicholson
Missouri State|Mark Cala|Jack Curtis
NC State|Jason Michael|Steve Gregory
Navy|Drew Cronic|Ricky Brown / Eric Lewis
Nebraska|Pryce Tracy|Rob Aurich
Nevada|Bret Bartalone|Kane Ioane
New Mexico|Nathan Young|Josh Creech
New Mexico State|Jordan Dodge|Neema Behbahani / Kyle Krantz
North Carolina||Stephen Belichick
North Dakota State|Dan Larson|Grant Olson
North Texas|Mike Bloesch|Bradley Dale Peveto
Northern Illinois||
Northwestern|Jerry Neuheisel|Tim McGarigle
Notre Dame|Mike Denbrock|Chris Ash / Aaron Henry
Ohio|Scott Isphording|Kurt Mattix
Ohio State|Arthur Smith / Keenan Bailey|Blake Baker / Tim Walton
Oklahoma|Jason Witten|Todd Bates
Oklahoma State||Skyler Cassity
Old Dominion|Warren Ruggiero|
Ole Miss|Mack Leftwich|Tosh Lupoi
Oregon|Chip Kelly|Chris Hampton
Oregon State||Mike MacIntyre
Penn State|Taylor Mouser|D'Anton Lynn
Pittsburgh|Kade Bell|
Purdue|Josh Henson / Luke Huard|Todd Graham / Trey Watson
Rice|Vince Munch|Jon Kay
Rutgers|Kirk Ciarrocca|Travis Johansen
SMU|Garin Justice / D'Eriq King / Rob Likens|Joe Klanderman / Rickey Hunley Jr. / Travis Williams
Sacramento State|Eric Kiesau / Eric Scott|Kenwick Thompson
Sam Houston|Hunter Rittimann|Greg Holsworth
San Diego State|Sean Lewis|Demetrius Sumler
San Jose State|Mike Thiessen|Bojay Filimoeatu
South Alabama|Major Applewhite|Todd Orlando / Jason Washington
South Carolina|Kendal Briles|Clayton White / Torrian Gray
South Florida|Chris Ross|Josh Aldridge
Southern Miss|Kyle Cefalo|Joe Bolden
Stanford|Terry Heffernan|Corey Batoon
Syracuse|Mike Johnson / Dane Stevens|Vince Kehres / Manny Rojas
TCU|Ryan Grubb|Spence Nowinsky
Temple|Nunzio Campanile|Jim Salgado
Tennessee|Joey Halzle|Jim Knowles
Texas|Kyle Flood|Will Muschamp / Johnny Nansen
Texas A&M|Mike Norvell|Lyle Hemphill / Elijah Robinson
Texas State|Landon Keopple|Matthew Gregg / Marcus Trice
Texas Tech|Seth Doege|Shiel Wood / Rob Greene
Toledo|Anthony Soto|Jahmal Brown
Troy|Nick Coleman|Dontae Wright
Tulane|Russ Callaway|Nate Fuqua / Tayler Polk
Tulsa|Kevin Barbay / Ty Darlington|Mike Gray / Josh Reardon
UAB|Alex Mortensen|Todd Grantham
UCF|Steve Cooper|Alex Grinch
UCLA|Dean Kennedy|Colin Hitschler
UConn|Marquel Blackwell|Ryan Manalac
UMass|Drew Belcher|Jared Keyte
UNLV|Corey Dennis|Paul Guenther
USC||Gary Patterson
UTEP|Nick Petrino|Ty Nichols
UTSA|Ben Arbuckle|Maurice Crum Jr.
Utah|Kevin McGiven|Colton Swan
Utah State|Robert Anae|Nick Howell
Vanderbilt|Tim Beck|Nick Lezynski
Virginia|Desmond Kitchings|John Rudzinski
Virginia Tech|Ty Howle|Scott Symons
Wake Forest|Joe Craddock|Freddie Banks
Washington|Kevin Cummings|Ryan Walters
Washington State|Matt Miller|Trent Bray
West Virginia|Rich Rodriguez|
Western Kentucky|Kirk Bryant|Xavier Brewer
Western Michigan|Chip Long|Dylan Roney
Wisconsin|Jeff Grimes|Mike Tressel
Wyoming|Christian Taylor|Aaron Bohl`
        .split('\n').map(line => {
          const [team, OC, DC] = line.split('|');
          return [team, {OC: OC ? OC.split(' / ') : [], DC: DC ? DC.split(' / ') : []}];
        }));

      // Position and fictional name pools used by player generators.
      const POS = ['QB', 'RB', 'WR', 'OL', 'DL', 'LB', 'DB'];
      const FIRST =
          'Jaylen Cade Tyrese Mason DeShawn Colt Malik Brody Isaiah Trey Kaleb Zion Luke Amari Xavier Jace Dorian Kellen Marcus Tavion Beau Jamari Cooper Ahmad Gage Devin Micah Roman'.split(
            ' ',
          ),
        LAST =
          'Brooks Carter Hayes Whitfield Boone Okafor Ramsey Tate Delgado Pruitt Sims Navarro Ellison Banks Mercer Vaughn Holloway Kingsley Barrett Fontaine Ruiz Schaefer Toussaint Greer Lattimore Odom Castillo Whitaker'.split(
            ' ',
          );

      const inv = (str) => {
        let m = {};
        str.split(';').forEach((g) => {
          let [k, v] = g.split(':');
          v.split(',').forEach((n) => (m[n] = k));
        });
        return m;
      };
      // Conference lookup and filters for the program-selection screen.
      const CONF = inv(
        'SEC:Alabama,Arkansas,Auburn,Florida,Georgia,Kentucky,LSU,Mississippi State,Missouri,Oklahoma,Ole Miss,South Carolina,Tennessee,Texas,Texas A&M,Vanderbilt;Big Ten:Illinois,Indiana,Iowa,Maryland,Michigan,Michigan State,Minnesota,Nebraska,Northwestern,Ohio State,Oregon,Penn State,Purdue,Rutgers,UCLA,USC,Washington,Wisconsin;ACC:Boston College,California,Clemson,Duke,Florida State,Georgia Tech,Louisville,Miami,North Carolina,NC State,Pittsburgh,SMU,Stanford,Syracuse,Virginia,Virginia Tech,Wake Forest;Big 12:Arizona,Arizona State,Baylor,BYU,Cincinnati,Colorado,Houston,Iowa State,Kansas,Kansas State,Oklahoma State,TCU,Texas Tech,UCF,Utah,West Virginia;American:Army,Charlotte,East Carolina,Florida Atlantic,Memphis,Navy,North Texas,Rice,South Florida,Temple,Tulane,Tulsa,UAB,UTSA;CUSA:Delaware,Florida International,Jacksonville State,Kennesaw State,Liberty,Middle Tennessee,Missouri State,New Mexico State,Sam Houston,Western Kentucky;MAC:Akron,Ball State,Bowling Green,Buffalo,Central Michigan,Eastern Michigan,Kent State,Miami (OH),Ohio,Sacramento State,Toledo,UMass,Western Michigan;Mountain West:Air Force,Hawaii,Nevada,New Mexico,North Dakota State,Northern Illinois,San Jose State,UNLV,UTEP,Wyoming;Pac-12:Boise State,Colorado State,Fresno State,Oregon State,San Diego State,Texas State,Utah State,Washington State;Sun Belt:Appalachian State,Arkansas State,Coastal Carolina,Georgia Southern,Georgia State,James Madison,Louisiana,Louisiana Monroe,Louisiana Tech,Marshall,Old Dominion,South Alabama,Southern Miss,Troy;Independent:Notre Dame,UConn',
      );

      // real coordinators and recruiters; ratings invented for play
      // Candidate pools, staff ratings, and rivalry pairs for each program.
      const POOL = {
        OC: 'Arthur Smith:90,Chip Kelly:88,Mike Shanahan:87,Mike Denbrock:85,Charlie Weis Jr.:83,Andy Kotelnicki:81,Mike Bobo:78,Kendal Briles:74,Jason Witten:66',
        DC: 'Bryant Haines:91,Jim Knowles:89,Phil Parker:88,Gary Patterson:86,Blake Baker:84,Will Muschamp:82,Corey Hetherman:80,D.J. Durkin:74,Tom Allen:72',
        REC: 'Larry Johnson:92,Trooper Taylor:89,Terry Smith:84,Marcus Davis:80,Phil Rauscher:76,Ross Douglas:72,Kevin Beard:68',
      };
      const ORIG = SCHOOLS.map((x) => x.coach);
      const BASE = Object.fromEntries([
        ...SCHOOLS.map((x) => [x.coach, x.p]),
        ...Object.values(POOL).flatMap((s) =>
          s.split(',').map((e) => {
            let [n, r] = e.split(':');
            return [n, +r];
          }),
        ),
      ]);
      const ROLE = {
        OC: 'Offensive coordinator',
        DC: 'Defensive coordinator',
        REC: 'Recruiting coordinator',
      };
      const RIV = Object.fromEntries(
        'Alabama:Auburn,Georgia:Florida,Ohio State:Michigan,Oregon:Washington,Texas:Oklahoma,Notre Dame:USC,Indiana:Purdue,Miami:Florida State,LSU:Ole Miss,Texas A&M:Arkansas,Tennessee:Vanderbilt,Clemson:South Carolina,BYU:Utah,Penn State:Pittsburgh,Virginia Tech:Virginia,NC State:North Carolina,California:Stanford,Iowa:Iowa State,Kansas:Kansas State,Minnesota:Wisconsin,Michigan State:Northwestern,Army:Navy,TCU:Baylor,Cincinnati:Miami (OH),Mississippi State:Missouri,Arizona:Arizona State,Colorado:Colorado State,Louisville:Kentucky,Toledo:Bowling Green'
          .split(',')
          .flatMap((p) => {
            let [a, b] = p.split(':');
            return [
              [a, b],
              [b, a],
            ];
          }),
      );
