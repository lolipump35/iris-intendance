/** Ignore un même identifiant pendant `ms` millisecondes. `release` autorise un nouvel essai immédiat. */
export function createCooldown(ms: number, now: () => number = () => Date.now()) {
  const seen = new Map<string, number>();
  return {
    allow(key: string): boolean {
      const time = now();
      const previous = seen.get(key);
      if (previous !== undefined && time - previous < ms) return false;
      seen.set(key, time);
      return true;
    },
    release(key: string): void {
      seen.delete(key);
    },
  };
}

export const SCAN_GAP_MS = 1800;
