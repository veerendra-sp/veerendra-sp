export function buildSampleData(config) {
  const days = [];
  const end = new Date("2026-12-19T00:00:00Z");
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 363);

  // Align start to Sunday for clean 52-53 week grid
  while (start.getUTCDay() !== 0) {
    start.setUTCDate(start.getUTCDate() - 1);
  }

  let totalContributions = 0;
  const cursor = new Date(start);
  let i = 0;

  while (cursor <= end) {
    const iso = cursor.toISOString().slice(0, 10);
    // Deterministic pattern with an active 18-day streak in autumn + recent commits
    const hash = ((i * 2654435761) >>> 0) % 100;
    let count = 0;
    if (i >= 245 && i <= 262) {
      count = 2 + (hash % 6);
    } else if (i >= 352) {
      count = hash > 25 ? 1 + (hash % 4) : 0;
    } else if (hash > 62) {
      count = 1 + (hash % 5);
    }
    totalContributions += count;
    days.push({ date: iso, contributionCount: count });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    i++;
  }

  const weeks = [];
  for (let w = 0; w < days.length; w += 7) {
    weeks.push({ contributionDays: days.slice(w, w + 7) });
  }

  return {
    isSample: true,
    username: config.username,
    followers: 5,
    stats: {
      commits: 142,
      prs: 8,
      issues: 5,
      stars: 4,
      repos: 7,
    },
    calendar: {
      totalContributions,
      weeks,
      days,
    },
    languages: [
      { name: "Python", size: 42000 },
      { name: "JavaScript", size: 31000 },
      { name: "HTML", size: 15000 },
      { name: "CSS", size: 8000 },
      { name: "Java", size: 4000 },
    ],
  };
}
