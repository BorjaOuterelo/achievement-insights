export enum Obtainability {
  Obtainable = 0,
  BrokenButObtainable = 1,
  ConditionallyObtainable = 2,
  Unobtainable = 3,
}

// steamhunters tag ids. 16 doesn't exist (removed on their side?)
export const TAG_NAMES: Record<number, string> = {
  1: 'Missable', 2: 'Multiplayer', 3: 'Main storyline', 4: 'Difficulty specific', 5: 'Difficulty stackable',
  6: 'Time/date specific', 7: 'Play with developer', 8: 'Completion', 9: 'Collectible', 10: 'Online',
  11: 'Speedrun', 12: 'Viral', 13: 'Choice dependent', 14: 'Grind', 15: 'Third-party server',
  17: 'Steamworks game server', 18: 'Startup', 19: 'In-app purchase', 20: 'Luck based', 21: 'Idle',
  22: 'No hit', 23: 'Stackable', 24: 'Session host', 25: 'Requires file modification',
};
export const TAG_MISSABLE = 1;
