// Relative preferences within the existing SE levels; never a replacement SE rating.
export const CHALLENGES = Object.freeze(['any', 'gentle', 'standard', 'challenging']);
export const challengePreference = value => CHALLENGES.includes(value) ? value : 'any';
export const matchesChallenge = (p, preference='any') => preference === 'any' || p.challenge === preference;
export const basePuzzleId = id => /^p[1-8]-\d+/.exec(id ?? '')?.[0] ?? null;
export function validateProfiles(data, previous=null) {
 if(data?.format!==1 || data.method!=='relative-trace-v1' || !data.profiles || typeof data.profiles!=='object' || Array.isArray(data.profiles)) throw Error('Invalid challenge profiles');
 for(const [id,tier] of Object.entries(data.profiles)) if(!/^p[1-8]-\d+$/.test(id)||!CHALLENGES.slice(1).includes(tier)) throw Error('Invalid challenge profile');
 if(previous) for(const [id,tier] of Object.entries(previous.profiles)) if(data.profiles[id]!==tier) throw Error('Published challenge changed');
 return data;
}
