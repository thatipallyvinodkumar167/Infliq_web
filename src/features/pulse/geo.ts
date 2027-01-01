import type { EventItem, Post, UserSummary } from '@/api/types';

export type City = { name: string; country: string; lat: number; lng: number; aliases?: string[] };
/** "Country: City|lat|lng|other names; ..." Reference coordinates for major cities, used to search, fly and place content that only names a city. */
const DATA = `India: Hyderabad|17.39|78.49; Mumbai|19.08|72.88|bombay; New Delhi|28.61|77.21|delhi; Bengaluru|12.97|77.59|bangalore; Chennai|13.08|80.27|madras; Kolkata|22.57|88.36|calcutta; Pune|18.52|73.86; Ahmedabad|23.02|72.57; Jaipur|26.91|75.79; Visakhapatnam|17.69|83.22|vizag; Vijayawada|16.51|80.65; Warangal|17.97|79.59; Tirupati|13.63|79.42; Kochi|9.93|76.27|cochin; Goa|15.49|73.83|panaji; Lucknow|26.85|80.95; Chandigarh|30.73|76.78; Surat|21.17|72.83; Nagpur|21.15|79.09; Indore|22.72|75.86; Bhopal|23.26|77.41; Coimbatore|11.02|76.96; Thiruvananthapuram|8.52|76.94|trivandrum; Guwahati|26.14|91.74; Patna|25.59|85.14; Varanasi|25.32|82.97; Srinagar|34.08|74.8; Mysuru|12.3|76.64|mysore; Bhubaneswar|20.3|85.82
Pakistan: Karachi|24.86|67.01; Lahore|31.55|74.34; Islamabad|33.68|73.05
Bangladesh: Dhaka|23.81|90.41; Chattogram|22.36|91.78|chittagong
Sri Lanka: Colombo|6.93|79.85
Nepal: Kathmandu|27.72|85.32
Afghanistan: Kabul|34.56|69.21
Maldives: Male|4.18|73.51
China: Beijing|39.9|116.4; Shanghai|31.23|121.47; Shenzhen|22.54|114.06; Guangzhou|23.13|113.26; Chengdu|30.57|104.07; Wuhan|30.59|114.31; Xi'an|34.34|108.94
Hong Kong: Hong Kong|22.32|114.17
Taiwan: Taipei|25.03|121.57
Japan: Tokyo|35.68|139.69; Osaka|34.69|135.5; Kyoto|35.01|135.77; Sapporo|43.06|141.35; Fukuoka|33.59|130.4
South Korea: Seoul|37.57|126.98; Busan|35.18|129.08
Mongolia: Ulaanbaatar|47.89|106.91
Singapore: Singapore|1.35|103.82
Malaysia: Kuala Lumpur|3.14|101.69; Penang|5.41|100.33|george town
Indonesia: Jakarta|-6.21|106.85; Bali|-8.65|115.22|denpasar; Surabaya|-7.26|112.75
Thailand: Bangkok|13.76|100.5; Chiang Mai|18.79|98.98; Phuket|7.88|98.39
Vietnam: Hanoi|21.03|105.85; Ho Chi Minh City|10.82|106.63|saigon
Philippines: Manila|14.6|120.98; Cebu|10.32|123.89
Cambodia: Phnom Penh|11.56|104.92
Myanmar: Yangon|16.87|96.2
United Arab Emirates: Dubai|25.2|55.27; Abu Dhabi|24.45|54.38
Saudi Arabia: Riyadh|24.71|46.68; Jeddah|21.49|39.19
Qatar: Doha|25.29|51.53
Kuwait: Kuwait City|29.38|47.99
Oman: Muscat|23.59|58.41
Bahrain: Manama|26.23|50.59
Israel: Tel Aviv|32.09|34.78; Jerusalem|31.77|35.21
Jordan: Amman|31.95|35.93
Lebanon: Beirut|33.89|35.5
Iraq: Baghdad|33.31|44.37
Iran: Tehran|35.69|51.39
Turkey: Istanbul|41.01|28.98; Ankara|39.93|32.86
Kazakhstan: Almaty|43.24|76.89; Astana|51.17|71.45
Uzbekistan: Tashkent|41.3|69.24
Georgia: Tbilisi|41.72|44.79
United Kingdom: London|51.51|-0.13; Manchester|53.48|-2.24; Birmingham|52.49|-1.89; Edinburgh|55.95|-3.19; Glasgow|55.86|-4.25
Ireland: Dublin|53.35|-6.26
France: Paris|48.86|2.35; Lyon|45.76|4.84; Marseille|43.3|5.37; Nice|43.71|7.26
Germany: Berlin|52.52|13.4; Munich|48.14|11.58; Hamburg|53.55|9.99; Frankfurt|50.11|8.68; Cologne|50.94|6.96
Spain: Madrid|40.42|-3.7; Barcelona|41.39|2.17; Valencia|39.47|-0.38; Seville|37.39|-5.98
Portugal: Lisbon|38.72|-9.14; Porto|41.16|-8.63
Italy: Rome|41.9|12.5; Milan|45.46|9.19; Florence|43.77|11.26; Venice|45.44|12.32; Naples|40.85|14.27
Netherlands: Amsterdam|52.37|4.9; Rotterdam|51.92|4.48
Belgium: Brussels|50.85|4.35
Switzerland: Zurich|47.38|8.54; Geneva|46.2|6.14
Austria: Vienna|48.21|16.37
Czechia: Prague|50.08|14.44
Poland: Warsaw|52.23|21.01; Krakow|50.06|19.94
Hungary: Budapest|47.5|19.04
Romania: Bucharest|44.43|26.1
Bulgaria: Sofia|42.7|23.32
Serbia: Belgrade|44.79|20.45
Croatia: Zagreb|45.81|15.98
Greece: Athens|37.98|23.73
Denmark: Copenhagen|55.68|12.57
Sweden: Stockholm|59.33|18.07; Gothenburg|57.71|11.97
Norway: Oslo|59.91|10.75; Bergen|60.39|5.32
Finland: Helsinki|60.17|24.94
Iceland: Reykjavik|64.15|-21.94
Estonia: Tallinn|59.44|24.75
Latvia: Riga|56.95|24.11
Lithuania: Vilnius|54.69|25.28
Ukraine: Kyiv|50.45|30.52|kiev; Lviv|49.84|24.03
Russia: Moscow|55.76|37.62; Saint Petersburg|59.93|30.34; Novosibirsk|55.03|82.92
Egypt: Cairo|30.04|31.24; Alexandria|31.2|29.92
Morocco: Casablanca|33.57|-7.59; Marrakesh|31.63|-7.98
Algeria: Algiers|36.75|3.06
Tunisia: Tunis|36.81|10.18
Nigeria: Lagos|6.52|3.38; Abuja|9.08|7.4
Ghana: Accra|5.6|-0.19
Senegal: Dakar|14.72|-17.47
Ivory Coast: Abidjan|5.36|-4.01
Kenya: Nairobi|-1.29|36.82; Mombasa|-4.04|39.67
Ethiopia: Addis Ababa|9.03|38.74
Uganda: Kampala|0.35|32.58
Rwanda: Kigali|-1.94|30.06
Tanzania: Dar es Salaam|-6.79|39.21
DR Congo: Kinshasa|-4.44|15.27
Zimbabwe: Harare|-17.83|31.05
South Africa: Johannesburg|-26.2|28.05; Cape Town|-33.92|18.42; Durban|-29.86|31.02
Mauritius: Port Louis|-20.16|57.5
United States: New York|40.71|-74.01|nyc,new york city,manhattan,brooklyn; Los Angeles|34.05|-118.24; San Francisco|37.77|-122.42; Chicago|41.88|-87.63; Houston|29.76|-95.37; Dallas|32.78|-96.8; Austin|30.27|-97.74; Miami|25.76|-80.19; Atlanta|33.75|-84.39; Boston|42.36|-71.06; Washington|38.91|-77.04|washington dc,dc; Philadelphia|39.95|-75.17; Seattle|47.61|-122.33; Denver|39.74|-104.99; Las Vegas|36.17|-115.14; Phoenix|33.45|-112.07; San Diego|32.72|-117.16; Nashville|36.16|-86.78; New Orleans|29.95|-90.07; Detroit|42.33|-83.05; Minneapolis|44.98|-93.27; Honolulu|21.31|-157.86
Canada: Toronto|43.65|-79.38; Vancouver|49.28|-123.12; Montreal|45.5|-73.57; Calgary|51.05|-114.07; Ottawa|45.42|-75.7
Mexico: Mexico City|19.43|-99.13; Guadalajara|20.66|-103.35; Cancun|21.16|-86.85; Monterrey|25.69|-100.32
Cuba: Havana|23.11|-82.37
Jamaica: Kingston|17.97|-76.79
Dominican Republic: Santo Domingo|18.49|-69.93
Puerto Rico: San Juan|18.47|-66.11
Costa Rica: San Jose|9.93|-84.08
Panama: Panama City|8.98|-79.52
Colombia: Bogota|4.71|-74.07; Medellin|6.24|-75.58
Venezuela: Caracas|10.48|-66.9
Ecuador: Quito|-0.18|-78.47
Peru: Lima|-12.05|-77.04; Cusco|-13.53|-71.97
Bolivia: La Paz|-16.49|-68.12
Brazil: Sao Paulo|-23.55|-46.63; Rio de Janeiro|-22.91|-43.17|rio; Brasilia|-15.79|-47.88; Salvador|-12.97|-38.5; Recife|-8.05|-34.9
Argentina: Buenos Aires|-34.6|-58.38; Cordoba|-31.42|-64.18; Mendoza|-32.89|-68.85
Chile: Santiago|-33.45|-70.67
Uruguay: Montevideo|-34.9|-56.16
Paraguay: Asuncion|-25.26|-57.58
Australia: Sydney|-33.87|151.21; Melbourne|-37.81|144.96; Brisbane|-27.47|153.03; Perth|-31.95|115.86; Adelaide|-34.93|138.6; Hobart|-42.88|147.33
New Zealand: Auckland|-36.85|174.76; Wellington|-41.29|174.78; Christchurch|-43.53|172.64
Fiji: Suva|-18.12|178.45
Papua New Guinea: Port Moresby|-9.44|147.18`;

export const CITIES: City[] = DATA.split('\n').flatMap((line) => {
  const i = line.indexOf(':'); const country = line.slice(0, i);
  return line.slice(i + 1).split(';').map((s) => {
    const [name, lat, lng, alias] = s.trim().split('|');
    return { name, country, lat: +lat, lng: +lng, aliases: alias?.split(',') };
  });
});

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const byName = new Map<string, City>();
for (const c of CITIES) for (const n of [c.name, ...(c.aliases ?? [])]) if (!byName.has(norm(n))) byName.set(norm(n), c);

/** Resolves "Hyderabad", "Hyderabad, India" or "Banjara Hills, Hyderabad" to a known city. */
export function findCity(text?: string | null): City | null {
  if (!text) return null;
  for (const part of [text, ...text.split(/[,·|]/)]) { const hit = byName.get(norm(part)); if (hit) return hit; }
  return null;
}

const RAD = Math.PI / 180;
const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lng - a.lng) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
function nearestCity(p: { lat: number; lng: number }, maxKm = 60): City | null {
  let best: City | null = null; let d = maxKm;
  for (const c of CITIES) { const k = km(p, c); if (k < d) { d = k; best = c; } }
  return best;
}

export type PulseItem = { id: string; kind: 'event' | 'post'; title: string; image: string | null; href: string; at: string; subtitle: string; user: UserSummary | null; verified: boolean };
export type Place = { key: string; name: string; country: string | null; lat: number; lng: number; items: PulseItem[]; events: number };

type Located = { item: PulseItem; city?: string | null; lat?: number | null; lng?: number | null };

/** Groups content by city so nearby items share one marker. Items that cannot be placed are left out. */
export function toPlaces(rows: Located[]): Place[] {
  const out = new Map<string, Place>();
  for (const { item, city, lat, lng } of rows) {
    const has = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
    const point = has ? { lat: lat!, lng: lng! } : null;
    const known = findCity(city) ?? (point ? nearestCity(point) : null);
    if (!point && !known) continue;
    const name = known?.name ?? (city?.trim() || 'Pinned location');
    const at = known ?? point!;
    const key = known ? `${known.name}|${known.country}` : `${norm(name)}|${at.lat.toFixed(1)}|${at.lng.toFixed(1)}`;
    const p = out.get(key) ?? { key, name, country: known?.country ?? null, lat: at.lat, lng: at.lng, items: [], events: 0 };
    p.items.push(item); if (item.kind === 'event') p.events++;
    out.set(key, p);
  }
  return [...out.values()].sort((a, b) => b.events - a.events || b.items.length - a.items.length);
}

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
export const eventDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
export const eventRow = (e: EventItem): Located => ({
  city: e.city, lat: num(e.lat), lng: num(e.lng),
  item: { id: e.id, kind: 'event', title: e.title, image: e.cover_url ?? null, href: `/events/${e.id}`, at: e.starts_at, subtitle: [eventDay(e.starts_at), e.venue].filter(Boolean).join(' · '), user: null, verified: false },
});
export function postRow(p: Post, thumb: string | null, href: string): Located {
  const place = p.city || p.location;
  // Exact coordinates could identify the author of a ghost note, so those are only ever placed by city name.
  const exact = !p.is_anonymous && !!p.author;
  return {
    city: place, lat: exact ? num(p.lat) : null, lng: exact ? num(p.lng) : null,
    item: { id: p.id, kind: 'post', title: p.title || p.caption || 'Post', image: thumb, href, at: p.created_at, subtitle: p.author ? `@${p.author.username}` : 'Ghost Note', user: p.author, verified: !!p.author?.isVerified },
  };
}

export type GeoHit = { kind: 'city' | 'country'; name: string; country: string; lat: number; lng: number };
export function searchGeo(q: string, limit = 6): GeoHit[] {
  const s = norm(q); if (s.length < 2) return [];
  const hits: (GeoHit & { score: number })[] = [];
  const rank = (n: string) => (n === s ? 0 : n.startsWith(s) ? 1 : n.includes(` ${s}`) ? 2 : -1);
  const seen = new Set<string>();
  for (const c of CITIES) {
    if (!seen.has(c.country)) { seen.add(c.country); const r = rank(norm(c.country)); if (r >= 0) hits.push({ kind: 'country', name: c.country, country: c.country, ...countryCenter(c.country), score: r }); }
    const best = [c.name, ...(c.aliases ?? [])].map((n) => rank(norm(n))).filter((r) => r >= 0);
    if (best.length) hits.push({ kind: 'city', name: c.name, country: c.country, lat: c.lat, lng: c.lng, score: Math.min(...best) + 0.5 });
  }
  return hits.sort((a, b) => a.score - b.score).slice(0, limit);
}
export function countryCenter(country: string) {
  const cs = CITIES.filter((c) => c.country === country);
  return { lat: cs.reduce((s, c) => s + c.lat, 0) / (cs.length || 1), lng: cs.reduce((s, c) => s + c.lng, 0) / (cs.length || 1) };
}
