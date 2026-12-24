const names = new Intl.DisplayNames(['en'], { type: 'region' });
export const nameOf = code => { try { return names.of(code); } catch { return code; } };
const THE = new Set(['US', 'GB', 'NL', 'PH', 'AE', 'BS', 'CF', 'DO', 'GM', 'MV', 'MH', 'KM', 'SC', 'SB', 'CD', 'CG', 'CZ']);
export const theNation = code => (THE.has(code) ? 'the ' : '') + nameOf(code);
export const REGIONS = 'AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FM FO FR GA GB GD GE GH GI GL GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NU NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VN VU WS XK YE ZA ZM ZW'.split(' ');
export const countryOptions = () => REGIONS.map(c => new Option(nameOf(c), c)).sort((a, b) => a.text.localeCompare(b.text));
