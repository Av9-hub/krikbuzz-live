export function createAttemptLimiter() {
  const attempts = new Map<string, number[]>();
  let nextCleanup = 0;
  return (userId: string, now = Date.now()) => {
    const cutoff = now - 10000;
    if (now >= nextCleanup) {
      for (const [id, times] of attempts)
        if (times[times.length - 1] <= cutoff) attempts.delete(id);
      nextCleanup = now + 10000;
    }
    const recent = (attempts.get(userId) ?? []).filter((time) => time > cutoff);
    if (recent.length >= 5) return false;
    recent.push(now);
    attempts.set(userId, recent);
    return true;
  };
}
