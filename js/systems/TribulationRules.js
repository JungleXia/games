export function tribulationTier(rules, realm, attempt) {
  const strikes = attempt?.strikes ?? rules.trialByRealm[realm];
  const definition = attempt?.legacy ? rules.legacyTrial : rules.trialTiers[strikes];
  return definition ? { ...definition, strikes } : null;
}

export function tribulationBeat(tier, index) {
  const final = index === tier.strikes;
  const surge = index % 3 === 0;
  return {
    theme: tier.theme, index, final, surge,
    interval: tier.timing[(index - 1) % tier.timing.length],
    force: tier.base + index * tier.step + (final ? tier.last : surge ? tier.surge : 0)
  };
}

export function tribulationDamage(rules, beat, { realm, disciples, array, mirror, guarded }) {
  const guard = Math.min(rules.trialMaxGuards, disciples) * rules.trialGuard + array * rules.trialArtifact;
  const shield = guarded ? rules.trialShield + mirror * rules.trialMirror : 0;
  return Math.max(2, beat.force + realm * rules.trialRealm - guard - shield);
}
