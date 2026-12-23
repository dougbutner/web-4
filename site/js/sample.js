// Made-up numbers for previewing the page. Only shown in preview mode, after pressing "Show sample data", and labelled.
const at = '2026-12-01T12:00:00Z';
export const SAMPLE = {
  petition_totals: { signatures: 61240, countries: 14, points: 9120400 },
  nation_progress: [
    { country: 'JM', signatures: 1910, officials: 4, official_level: 2 }, { country: 'NZ', signatures: 840, officials: 2, official_level: 1 },
    { country: 'IE', signatures: 1105, officials: 0, official_level: 0 }, { country: 'US', signatures: 21800, officials: 3, official_level: 1 },
    { country: 'GH', signatures: 2950, officials: 1, official_level: 1 }, { country: 'FR', signatures: 3020, officials: 0, official_level: 0 },
  ],
  supporters: [
    { name: 'Sample minister', office: 'Finance ministry', role: 'minister', country: 'JM', stance: 'interested', signed_at: at },
    { name: 'Sample senator', office: 'Upper house', role: 'legislator', country: 'US', stance: 'approve', signed_at: at },
    { name: 'Sample MP', office: 'Parliament', role: 'legislator', country: 'NZ', stance: 'approve', signed_at: at },
    { name: 'Sample mayor', office: 'City council', role: 'local', country: 'GH', stance: 'approve', signed_at: at },
  ],
  leaderboard: [['A', 'JM', 53100, 12], ['B', 'US', 28350, 13], ['C', 'NZ', 26100, 4], ['D', 'GH', 6900, 17], ['E', 'IE', 4350, 16], ['F', 'FR', 2100, 8]]
    .map(([n, country, points, referrals], i) => ({ rank: i + 1, name: `Sample ${n}.`, country, points, referrals })),
};
