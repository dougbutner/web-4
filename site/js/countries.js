// [ISO code, name, "the" prefix, debt in US$ billions, debt % of GDP, population in millions, effective interest %]
// Debt and % of GDP: IMF World Economic Outlook, October 2026 (2026 projections, general government gross debt).
// Population: UN Population Division 2026 estimates.
// Interest: interest paid / debt where a 2025 figure was found (see "Sources" on the page), otherwise null,
// which means the world average below is used.
export const WORLD_RATE = 3.1;
const rows = [
  ['US','United States',1,41391,126.8,349.0,3.63],['CN','China',0,22494,104.4,1412.9,null],
  ['JP','Japan',0,8658,199.4,122.4,null],['GB','United Kingdom',1,4354,102.0,69.9,3.5],
  ['FR','France',0,4212,118.5,66.7,1.9],['IT','Italy',0,3726,137.9,58.9,2.8],
  ['DE','Germany',0,3534,64.6,83.6,1.7],['IN','India',0,3374,83.1,1476.6,null],
  ['CA','Canada',0,2879,115.6,40.5,null],['BR','Brazil',0,2575,97.0,213.6,null],
  ['ES','Spain',0,2035,97.6,47.9,2.5],['MX','Mexico',0,1351,62.1,133.0,null],
  ['SG','Singapore',0,1111,166.4,5.9,null],['AU','Australia',0,1110,52.6,27.2,null],
  ['KR','South Korea',0,1062,47.3,51.6,null],['BE','Belgium',0,848,109.8,11.8,null],
  ['PL','Poland',0,755,66.6,37.8,null],['NL','Netherlands',1,646,45.4,18.4,null],
  ['ID','Indonesia',0,617,41.7,287.9,null],['RU','Russia',0,552,19.3,143.4,null],
  ['AR','Argentina',0,532,69.3,46.0,null],['IL','Israel',0,514,68.8,9.6,null],
  ['AT','Austria',0,508,82.4,9.1,null],['SA','Saudi Arabia',0,476,35.4,35.2,null],
  ['CH','Switzerland',0,435,38.3,9.0,null],['GR','Greece',0,414,136.0,9.9,null],
  ['TR','Türkiye',0,409,22.5,87.9,null],['TH','Thailand',0,403,67.2,71.6,null],
  ['ZA','South Africa',0,381,78.0,65.5,null],['MY','Malaysia',0,379,69.2,36.4,null],
  ['EG','Egypt',0,372,84.0,120.1,null],['CO','Colombia',0,341,59.5,53.9,null],
  ['PT','Portugal',0,319,85.1,10.4,null],['PK','Pakistan',0,314,69.8,259.3,null],
  ['PH','Philippines',1,304,60.5,117.7,null],['SE','Sweden',0,262,35.1,10.7,null],
  ['NO','Norway',0,261,40.0,5.7,null],['UA','Ukraine',0,256,111.8,39.5,null],
  ['IE','Ireland',0,238,33.5,5.4,null],['BD','Bangladesh',0,205,40.5,177.8,null],
  ['CL','Chile',0,172,42.8,19.9,null],['NZ','New Zealand',0,156,57.1,5.3,null],
  ['VN','Vietnam',0,153,28.3,102.2,null],['NG','Nigeria',0,134,34.6,242.4,null],
  ['PE','Peru',0,114,28.6,34.9,null],['KE','Kenya',0,110,72.9,58.6,null],
  ['LK','Sri Lanka',0,105,95.2,23.3,null],['GH','Ghana',0,67,51.7,35.7,null],
  ['ET','Ethiopia',0,52,40.7,138.9,null],['LB','Lebanon',0,48,139.4,5.9,null],
  ['ZM','Zambia',0,35,82.1,22.5,null],['JM','Jamaica',0,15,64.3,2.8,null],
];
export const COUNTRIES = rows.map(([code, name, the, bn, gdp, pop, rate]) => ({
  code, name, full: (the ? 'the ' : '') + name, debt: bn * 1e9, gdp, pop: pop * 1e6,
  rate: rate ?? WORLD_RATE, ownRate: rate !== null,
}));
export const byCode = code => COUNTRIES.find(c => c.code === code);

const ZONES = {
  'Europe/London':'GB','Europe/Paris':'FR','Europe/Rome':'IT','Europe/Berlin':'DE','Asia/Kolkata':'IN','Asia/Calcutta':'IN',
  'Asia/Tokyo':'JP','Asia/Shanghai':'CN','Asia/Urumqi':'CN','Europe/Madrid':'ES','Atlantic/Canary':'ES','Asia/Singapore':'SG','Asia/Seoul':'KR',
  'Europe/Brussels':'BE','Europe/Warsaw':'PL','Europe/Amsterdam':'NL','Asia/Jakarta':'ID','Asia/Makassar':'ID','Europe/Moscow':'RU',
  'Asia/Jerusalem':'IL','Europe/Vienna':'AT','Asia/Riyadh':'SA','Europe/Zurich':'CH','Europe/Athens':'GR','Europe/Istanbul':'TR',
  'Asia/Bangkok':'TH','Africa/Johannesburg':'ZA','Asia/Kuala_Lumpur':'MY','Africa/Cairo':'EG','America/Bogota':'CO','Europe/Lisbon':'PT',
  'Asia/Karachi':'PK','Asia/Manila':'PH','Europe/Stockholm':'SE','Europe/Oslo':'NO','Europe/Kyiv':'UA','Europe/Kiev':'UA','Europe/Dublin':'IE',
  'Asia/Dhaka':'BD','America/Santiago':'CL','Pacific/Auckland':'NZ','Asia/Ho_Chi_Minh':'VN','Asia/Saigon':'VN','Africa/Lagos':'NG','America/Lima':'PE',
  'Africa/Nairobi':'KE','Asia/Colombo':'LK','Africa/Accra':'GH','Africa/Addis_Ababa':'ET','Asia/Beirut':'LB','Africa/Lusaka':'ZM','America/Jamaica':'JM',
  'America/Sao_Paulo':'BR','America/Manaus':'BR','America/Bahia':'BR','America/Fortaleza':'BR','America/Recife':'BR','America/Belem':'BR',
  'America/Mexico_City':'MX','America/Monterrey':'MX','America/Tijuana':'MX','America/Cancun':'MX',
  'America/Toronto':'CA','America/Vancouver':'CA','America/Edmonton':'CA','America/Winnipeg':'CA','America/Halifax':'CA','America/Regina':'CA','America/St_Johns':'CA',
};
export function guessFromClock() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  if (ZONES[tz]) return ZONES[tz];
  if (tz.startsWith('Australia/')) return 'AU';
  if (tz.startsWith('America/Argentina') || tz === 'America/Buenos_Aires') return 'AR';
  return 'US';
}
export async function guessFromIp(url) {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(4000), referrerPolicy: 'no-referrer' });
    return r.ok ? (await r.json()).country || null : null;
  } catch { return null; }
}
