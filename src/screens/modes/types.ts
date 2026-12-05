/** Result reported by every game mode when a level ends. */
export interface ModeOutcome {
  /** 0..1, used for stars. */
  readonly accuracy: number;
  readonly passed: boolean;
  /** XP earned from answers (completion bonus is added by the level screen). */
  readonly xp: number;
  readonly correct: number;
  readonly total: number;
  readonly summary: string;
}
