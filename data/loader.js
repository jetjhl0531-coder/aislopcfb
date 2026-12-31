// Fetch and validate the existing JSON configuration files.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      let T247 = {},
        GEO = [],
        BAG = [],
        HOME = {},
        WANT = [],
        PITCH = [],
        HS_SUFFIX = [],
        BODY = {},
        SKILL = {},
        STAR_COUNTS = {},
        ROSTER_CONFIG = {},
        TEAM_FIT = {},
        REGION_BY_STATE = {},
        REGIONAL_BAGS = {},
        ROSTER_LIMIT = 105,
        ROSTER_SIZES = {},
        N = {},
        POSITION_TARGETS = {};

      // Load geography, recruiting, and roster configuration used by the game.
      async function loadRecruitingData() {
        const [geo, t247, rec, rosters] = await Promise.all([
          fetch('./data/geo.json').then((r) => r.json()),
          fetch('./data/t247.json').then((r) => r.json()),
          fetch('./data/recruiting.json').then((r) => r.json()),
          fetch('./data/rosters.json').then((r) => r.json()),
        ]);
        const validPositions =
          rosters &&
          rosters.positions &&
          Number.isInteger(rosters.rosterLimit) &&
          POS.every(
            (k) =>
              Number.isInteger(rosters.positions?.[k]?.rosterSize) &&
              rosters.positions[k].rosterSize > 0 &&
              Number.isInteger(rosters.positions[k].starters) &&
              rosters.positions[k].starters > 0 &&
              rosters.positions[k].starters <= rosters.positions[k].rosterSize &&
              Number.isInteger(rosters.positions[k].recruitingTarget) &&
              rosters.positions[k].recruitingTarget >= 0 &&
              Number.isInteger(rosters.positions[k].ratingBias),
          ) &&
          POS.reduce((total, k) => total + rosters.positions[k].rosterSize, 0) ===
            rosters.rosterLimit;
        const teamFit = rec && rec.teamFit,
          fitWeights = teamFit && [
            teamFit.sameStateBonus,
            teamFit.sameRegionBonus,
            teamFit.rivalCommitBonus,
            teamFit.rivalInterestWeight,
            teamFit.positionNeedBonus,
            teamFit.maxPositionNeedBonus,
          ],
          regionEntries = teamFit && Object.entries(teamFit.regions || {}),
          regionCodes = regionEntries && regionEntries.flatMap(([, states]) => states),
          knownStates = new Set(geo.states.map((s) => s.code));
        if (
          !validPositions ||
          !["five", "four", "three"].every(k => Array.isArray(rec?.starCounts?.[k]) &&
            rec.starCounts[k].length === 2 && rec.starCounts[k].every(v => Number.isInteger(v) && v > 0) &&
            rec.starCounts[k][0] <= rec.starCounts[k][1]) ||
          rec.starCounts.five[1] + rec.starCounts.four[1] + rec.starCounts.three[1] >= 3000 ||
          !(rec.starCounts.twoShare > 0 && rec.starCounts.twoShare < 1) ||
          !Array.isArray(fitWeights) ||
          fitWeights.some((weight) => !Number.isFinite(weight) || weight < 0) ||
          !Array.isArray(regionCodes) ||
          regionCodes.length !== 50 ||
          new Set(regionCodes).size !== regionCodes.length ||
          regionCodes.some((code) => !/^[A-Z]{2}$/.test(code)) ||
          [...knownStates].some((code) => !regionCodes.includes(code)) ||
          !Array.isArray(rosters.prestigeTiers) ||
          !rosters.prestigeTiers.length ||
          rosters.prestigeTiers[rosters.prestigeTiers.length - 1].minPrestige !== 0 ||
          rosters.prestigeTiers.some((tier, i) =>
            (
              !Number.isInteger(tier.minPrestige) ||
              tier.minPrestige < 0 ||
              tier.minPrestige > 100 ||
              (i > 0 && tier.minPrestige >= rosters.prestigeTiers[i - 1].minPrestige) ||
              !Array.isArray(tier.ratingOffsets) ||
              tier.ratingOffsets.length !== 2 ||
              tier.ratingOffsets.some((offset) => !Number.isFinite(offset)) ||
              !Number.isFinite(tier.homeStateShare) ||
              !Number.isFinite(tier.regionalShare) ||
              tier.homeStateShare < 0 ||
              tier.regionalShare < 0 ||
              tier.homeStateShare > 1 ||
              tier.regionalShare > 1 ||
              tier.homeStateShare + tier.regionalShare > 1
            ),
          ) ||
          !Number.isInteger(rosters.walkOnRatingOffset)
        )
          throw new Error('Roster/recruiting JSON has invalid profile settings.');
        GEO = geo.states.map((s) => ({ c: s.code, w: s.weight, t: s.cities }));
        BAG = GEO.flatMap((g) => Array(g.w).fill(g));
        HOME = geo.homeBySchool;
        T247 = t247;
        WANT = rec.wants;
        PITCH = rec.pitches;
        HS_SUFFIX = rec.hsSuffixes;
        BODY = rec.body;
        SKILL = rec.skills;
        STAR_COUNTS = rec.starCounts;
        ROSTER_CONFIG = rosters;
        TEAM_FIT = rec.teamFit;
        ROSTER_LIMIT = rosters.rosterLimit;
        ROSTER_SIZES = Object.fromEntries(POS.map((k) => [k, rosters.positions[k].rosterSize]));
        N = Object.fromEntries(POS.map((k) => [k, rosters.positions[k].starters]));
        POSITION_TARGETS = Object.fromEntries(
          POS.map((k) => [k, rosters.positions[k].recruitingTarget]),
        );
        REGION_BY_STATE = Object.fromEntries(
          Object.entries(TEAM_FIT.regions).flatMap(([region, states]) =>
            states.map((state) => [state, region]),
          ),
        );
        REGIONAL_BAGS = Object.fromEntries(
          Object.entries(TEAM_FIT.regions).map(([region, states]) => [
            region,
            BAG.filter((state) => states.includes(state.c)),
          ]),
        );
      }
