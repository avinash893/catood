const STORAGE_KEY = "catood_mini_vibe_profile_v1";

const DEFAULT_PROFILE = {
  battles: 0,
  wins: 0,
  losses: 0,
  ties: 0,
  streak: 0,
  bestScore: 0,
  avgOverall: 0,
  baseline: null, // { neutral, happy, angry, surprised }
  exprTotals: {
    happy: 0,
    neutral: 0,
    angry: 0,
    surprised: 0,
    sad: 0,
    fearful: 0,
    disgusted: 0,
  },
  updatedAt: 0,
};

export function loadVibeProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE, exprTotals: { ...DEFAULT_PROFILE.exprTotals } };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      exprTotals: {
        ...DEFAULT_PROFILE.exprTotals,
        ...(parsed.exprTotals || {}),
      },
    };
  } catch {
    return { ...DEFAULT_PROFILE, exprTotals: { ...DEFAULT_PROFILE.exprTotals } };
  }
}

export function saveVibeProfile(profile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...profile, updatedAt: Date.now() }));
  } catch {
    // Ignore storage quota failures
  }
}

export function saveFaceBaseline(expressions) {
  if (!expressions) return;
  const profile = loadVibeProfile();
  profile.baseline = {
    neutral: Number((expressions.neutral || 0).toFixed(3)),
    happy: Number((expressions.happy || 0).toFixed(3)),
    angry: Number((expressions.angry || 0).toFixed(3)),
    surprised: Number((expressions.surprised || 0).toFixed(3)),
  };
  saveVibeProfile(profile);
}

export function averageExpressions(samples) {
  if (!samples || samples.length === 0) return null;
  const keys = ["happy", "neutral", "angry", "surprised", "sad", "fearful", "disgusted"];
  const avg = {};
  for (const k of keys) {
    avg[k] = samples.reduce((sum, s) => sum + (s[k] || 0), 0) / samples.length;
  }
  return avg;
}

export function getDominantExpression(expr) {
  if (!expr) return "neutral";
  let bestKey = "neutral";
  let bestVal = -1;
  for (const [k, v] of Object.entries(expr)) {
    if (v > bestVal) {
      bestVal = v;
      bestKey = k;
    }
  }
  return bestKey;
}

export function getArchetype(profile) {
  if (!profile || profile.battles === 0) return "Rookie Challenger";
  const dom = getDominantExpression(profile.exprTotals);
  const map = {
    neutral: "Stoic Mogger",
    happy: "Charisma Engine",
    angry: "Hunter-Eye Menace",
    surprised: "Plot-Twist Reactor",
    sad: "Melancholy Poet",
    fearful: "Jumpscare Victim",
    disgusted: "Chief Critic",
  };
  return map[dom] || "Mystery Aura";
}

export function recordBattle(myScore, avgExpr, winner) {
  const profile = loadVibeProfile();
  const prevBattles = profile.battles;
  profile.battles += 1;
  profile.avgOverall = parseFloat(
    (((profile.avgOverall * prevBattles) + (myScore?.overall || 0)) / profile.battles).toFixed(2)
  );
  if ((myScore?.overall || 0) > profile.bestScore) {
    profile.bestScore = myScore.overall;
  }

  if (winner === "you") {
    profile.wins += 1;
    profile.streak = Math.max(1, profile.streak + 1);
  } else if (winner === "partner") {
    profile.losses += 1;
    profile.streak = 0;
  } else {
    profile.ties += 1;
  }

  if (avgExpr) {
    for (const k of Object.keys(profile.exprTotals)) {
      profile.exprTotals[k] = Number(((profile.exprTotals[k] || 0) + (avgExpr[k] || 0)).toFixed(3));
    }
  }

  saveVibeProfile(profile);
  return profile;
}

export function buildBattleTip(myScore, winner, profile) {
  if (!myScore) return "";
  const archetype = getArchetype(profile);
  if (winner === "you") {
    if (profile.streak >= 3) return `${archetype} on a ${profile.streak}-win streak!`;
    return `${archetype} W — best pillar: ${myScore.jaw >= myScore.aura && myScore.jaw >= myScore.eye ? "Jaw" : myScore.aura >= myScore.eye ? "Aura" : "Eye Focus"}.`;
  }
  if (winner === "tie") {
    return `Deadlock! ${archetype} energy matched their aura.`;
  }
  const weakest = myScore.jaw <= myScore.aura && myScore.jaw <= myScore.eye ? "relaxed focus for Jaw" : myScore.aura <= myScore.eye ? "confident smile for Aura" : "steady gaze for Eye Focus";
  return `Tip for ${archetype}: try ${weakest} next round.`;
}
