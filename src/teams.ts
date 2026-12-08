// Catálogo de times para o "time do coração". Só nomes (sem escudos/marcas).
// Formato: país -> "Nome~apelido~apelido|Nome|…". Quem não achar o time pode digitar qualquer nome.
import type { Lang } from './i18n';

export interface FavTeam {
  id: string; // "BR:Flamengo", "nt:BR" (seleção) ou "custom:Nome"
  name: string;
  cc: string; // código do país (ISO-2, ou ENG/SCT/WAL); vazio se digitado
}

const CLUBS: Record<string, string> = {
  BR: 'Flamengo~mengão|Corinthians~timão|Palmeiras~verdão|São Paulo~spfc|Santos|Vasco da Gama~vasco|Fluminense~flu|Botafogo~fogão|Grêmio|Internacional~inter|Atlético Mineiro~galo|Cruzeiro|Bahia|Vitória|Sport Recife~sport|Náutico|Santa Cruz|Fortaleza|Ceará|Athletico Paranaense~furacão|Coritiba|Paraná Clube|Goiás|Atlético Goianiense|Vila Nova|Red Bull Bragantino~bragantino|Ponte Preta|Guarani|América Mineiro|Juventude|Chapecoense|Avaí|Figueirense|Criciúma|CRB|CSA|Remo|Paysandu|ABC|América de Natal|Sampaio Corrêa|Botafogo-SP|Mirassol|Portuguesa|Cuiabá|Ituano|Novorizontino|Londrina|Operário-PR|Volta Redonda|Bangu|Ferroviária|Joinville|Juventus-SP|Treze|Campinense|Confiança|Manaus|Amazonas',
  AR: 'Boca Juniors~boca|River Plate~river|Racing Club~racing|Independiente|San Lorenzo|Huracán|Vélez Sarsfield~velez|Estudiantes de La Plata|Gimnasia y Esgrima La Plata~gimnasia|Newell\'s Old Boys~newells|Rosario Central|Talleres|Belgrano|Instituto|Lanús|Banfield|Argentinos Juniors|Defensa y Justicia|Colón|Unión de Santa Fe|Godoy Cruz|Platense|Tigre|Atlético Tucumán|Sarmiento|Quilmes|Chacarita Juniors|Ferro Carril Oeste|Nueva Chicago',
  UY: 'Peñarol|Nacional~bolso|Defensor Sporting|Danubio|Liverpool (Montevideo)|Montevideo Wanderers|River Plate (Montevideo)|Cerro|Fénix|Plaza Colonia',
  CL: 'Colo-Colo|Universidad de Chile~la u|Universidad Católica|Cobreloa|Everton (Viña del Mar)|Unión Española|Audax Italiano|Palestino|Huachipato|O\'Higgins|Santiago Wanderers|Coquimbo Unido',
  CO: 'Atlético Nacional|Millonarios|América de Cali|Deportivo Cali|Independiente Medellín|Junior de Barranquilla|Independiente Santa Fe|Once Caldas|Deportes Tolima|Deportivo Pereira',
  PE: 'Alianza Lima|Universitario|Sporting Cristal|Melgar|Cienciano',
  PY: 'Olimpia|Cerro Porteño|Libertad|Guaraní|Nacional (Asunción)',
  EC: 'Barcelona SC|Emelec|LDU Quito~liga de quito|Independiente del Valle|El Nacional|Aucas',
  BO: 'Bolívar|The Strongest|Jorge Wilstermann|Oriente Petrolero|Blooming',
  VE: 'Caracas FC|Deportivo Táchira',
  MX: 'Club América~américa|Chivas Guadalajara~guadalajara|Cruz Azul|Pumas UNAM~pumas|Tigres UANL~tigres|Monterrey~rayados|Toluca|Santos Laguna|León|Pachuca|Atlas|Necaxa|Puebla|Querétaro|Tijuana~xolos|Mazatlán|FC Juárez|Atlético San Luis',
  CR: 'Saprissa|Alajuelense',
  US: 'LA Galaxy|LAFC|Seattle Sounders|Portland Timbers|Inter Miami|Atlanta United|New York Red Bulls|New York City FC|Orlando City|Columbus Crew|Philadelphia Union|New England Revolution|D.C. United|Chicago Fire|FC Cincinnati|Nashville SC|Austin FC|FC Dallas|Houston Dynamo|Sporting Kansas City|Real Salt Lake|Colorado Rapids|Minnesota United|San Jose Earthquakes|Charlotte FC|St. Louis City SC|San Diego FC',
  CA: 'Toronto FC|CF Montréal|Vancouver Whitecaps',
  ENG: 'Arsenal~gunners|Aston Villa|Bournemouth|Brentford|Brighton & Hove Albion~brighton|Burnley|Chelsea|Crystal Palace|Everton|Fulham|Ipswich Town|Leeds United|Leicester City|Liverpool|Luton Town|Manchester City~man city|Manchester United~man utd~man united|Newcastle United|Nottingham Forest|Sheffield United|Southampton|Sunderland|Tottenham Hotspur~spurs|West Ham United|Wolverhampton Wanderers~wolves|Watford|Norwich City|West Bromwich Albion~west brom|Middlesbrough|Stoke City|Derby County|Blackburn Rovers|Bolton Wanderers|Sheffield Wednesday|Queens Park Rangers~qpr|Coventry City|Hull City|Birmingham City|Portsmouth|Millwall|Charlton Athletic|Preston North End|Reading|Plymouth Argyle|Bristol City|Huddersfield Town|Wigan Athletic|Oxford United',
  SCT: 'Celtic|Rangers|Aberdeen|Heart of Midlothian~hearts|Hibernian~hibs|Dundee United|Dundee|Motherwell|Kilmarnock|St Mirren|St Johnstone|Ross County',
  WAL: 'Cardiff City|Swansea City|Wrexham|Newport County',
  IE: 'Shamrock Rovers|Bohemians|Shelbourne|St Patrick\'s Athletic|Dundalk',
  ES: 'Real Madrid|FC Barcelona~barça~barca|Atlético de Madrid~atleti|Sevilla|Real Betis~betis|Valencia|Villarreal|Athletic Club~athletic bilbao|Real Sociedad|Celta de Vigo~celta|Deportivo La Coruña~depor|Espanyol|Getafe|Osasuna|Rayo Vallecano|Mallorca|Girona|Las Palmas|Alavés|Real Valladolid|Granada|Cádiz|Málaga|Real Zaragoza|Sporting de Gijón|Real Oviedo|Levante|Elche|Almería|Racing de Santander|Tenerife|Leganés|Eibar',
  PT: 'Benfica|Porto|Sporting CP~sporting lisboa|Braga|Vitória de Guimarães|Boavista|Marítimo|Nacional (Madeira)|Rio Ave|Gil Vicente|Famalicão|Estoril|Moreirense|Casa Pia|Arouca|Belenenses|Académica',
  IT: 'Juventus~juve|Inter~internazionale~inter de milão~inter milan|Milan~ac milan|Napoli|Roma|Lazio|Atalanta|Fiorentina|Torino|Bologna|Genoa|Sampdoria|Udinese|Hellas Verona|Cagliari|Lecce|Empoli|Sassuolo|Monza|Parma|Como|Palermo|Bari|Salernitana|Venezia|Brescia|Cremonese|Frosinone',
  DE: 'Bayern Munich~bayern münchen~bayern de munique~bayern múnich|Borussia Dortmund~bvb|RB Leipzig|Bayer Leverkusen|Schalke 04|Hamburger SV|Werder Bremen|Eintracht Frankfurt|VfB Stuttgart|Borussia Mönchengladbach~gladbach|VfL Wolfsburg|SC Freiburg|1. FC Köln|Hertha BSC|Union Berlin|Mainz 05|Hoffenheim|FC Augsburg|1. FC Nürnberg|Fortuna Düsseldorf|Hannover 96|St. Pauli|1. FC Kaiserslautern|Heidenheim|VfL Bochum|Holstein Kiel|Darmstadt 98',
  FR: 'Paris Saint-Germain~psg|Olympique de Marseille~marseille~om|Olympique Lyonnais~lyon|AS Monaco|LOSC Lille~lille|Stade Rennais~rennes|OGC Nice~nice|RC Lens|FC Nantes|Girondins de Bordeaux|AS Saint-Étienne|Montpellier|Stade de Reims|RC Strasbourg|Toulouse|Stade Brestois|Le Havre|Angers|AJ Auxerre|FC Lorient|FC Metz',
  NL: 'Ajax|PSV|Feyenoord|AZ Alkmaar|FC Twente|FC Utrecht|Vitesse|SC Heerenveen|FC Groningen|Sparta Rotterdam|NEC Nijmegen',
  BE: 'Club Brugge~bruges|Anderlecht|Standard Liège|KRC Genk|Royal Antwerp|KAA Gent|Union Saint-Gilloise|Cercle Brugge',
  TR: 'Galatasaray|Fenerbahçe|Beşiktaş|Trabzonspor|Başakşehir',
  GR: 'Olympiacos|Panathinaikos|AEK Athens|PAOK|Aris',
  CH: 'FC Basel|Young Boys|FC Zürich|Grasshopper',
  AT: 'Red Bull Salzburg|Rapid Wien|Austria Wien|Sturm Graz',
  DK: 'FC Copenhagen|Brøndby|FC Midtjylland',
  SE: 'Malmö FF|AIK|Djurgården|IFK Göteborg|Hammarby',
  NO: 'Rosenborg|Bodø/Glimt|Molde',
  PL: 'Legia Warszawa|Lech Poznań|Wisła Kraków',
  CZ: 'Sparta Prague|Slavia Prague|Viktoria Plzeň',
  HR: 'Dinamo Zagreb|Hajduk Split',
  RS: 'Red Star Belgrade~crvena zvezda|Partizan',
  UA: 'Shakhtar Donetsk|Dynamo Kyiv',
  HU: 'Ferencváros',
  RO: 'FCSB',
  RU: 'Spartak Moscow|Zenit|CSKA Moscow',
  AU: 'Sydney FC|Western Sydney Wanderers~wsw|Melbourne Victory|Melbourne City|Brisbane Roar|Adelaide United|Perth Glory|Central Coast Mariners|Newcastle Jets|Macarthur FC|Western United',
  NZ: 'Wellington Phoenix|Auckland FC',
  JP: 'Kashima Antlers|Urawa Red Diamonds|Yokohama F. Marinos|Kawasaki Frontale|Gamba Osaka|Cerezo Osaka|Vissel Kobe|Nagoya Grampus|FC Tokyo|Sanfrecce Hiroshima|Kashiwa Reysol|Shimizu S-Pulse|Júbilo Iwata',
  KR: 'Jeonbuk Hyundai Motors|Ulsan HD|FC Seoul|Pohang Steelers|Suwon Samsung Bluewings',
  CN: 'Shanghai Port|Shandong Taishan|Beijing Guoan|Shanghai Shenhua|Guangzhou FC',
  SA: 'Al-Hilal|Al-Nassr|Al-Ittihad|Al-Ahli',
  QA: 'Al-Sadd',
  AE: 'Al-Ain',
  IR: 'Persepolis|Esteghlal',
  IN: 'Mohun Bagan|East Bengal|Kerala Blasters|Bengaluru FC|Mumbai City',
  EG: 'Al Ahly|Zamalek',
  MA: 'Wydad Casablanca|Raja Casablanca',
  TN: 'Espérance de Tunis',
  ZA: 'Kaizer Chiefs|Orlando Pirates|Mamelodi Sundowns',
  NG: 'Enyimba',
  GH: 'Asante Kotoko|Hearts of Oak',
  CD: 'TP Mazembe',
};

// seleções: código -> [en, pt, es]
const NATIONS: Record<string, [string, string, string]> = {
  BR: ['Brazil', 'Brasil', 'Brasil'],
  AR: ['Argentina', 'Argentina', 'Argentina'],
  UY: ['Uruguay', 'Uruguai', 'Uruguay'],
  CL: ['Chile', 'Chile', 'Chile'],
  CO: ['Colombia', 'Colômbia', 'Colombia'],
  PE: ['Peru', 'Peru', 'Perú'],
  PY: ['Paraguay', 'Paraguai', 'Paraguay'],
  EC: ['Ecuador', 'Equador', 'Ecuador'],
  BO: ['Bolivia', 'Bolívia', 'Bolivia'],
  VE: ['Venezuela', 'Venezuela', 'Venezuela'],
  MX: ['Mexico', 'México', 'México'],
  US: ['United States', 'Estados Unidos', 'Estados Unidos'],
  CA: ['Canada', 'Canadá', 'Canadá'],
  CR: ['Costa Rica', 'Costa Rica', 'Costa Rica'],
  ENG: ['England', 'Inglaterra', 'Inglaterra'],
  SCT: ['Scotland', 'Escócia', 'Escocia'],
  WAL: ['Wales', 'País de Gales', 'Gales'],
  IE: ['Ireland', 'Irlanda', 'Irlanda'],
  ES: ['Spain', 'Espanha', 'España'],
  PT: ['Portugal', 'Portugal', 'Portugal'],
  IT: ['Italy', 'Itália', 'Italia'],
  DE: ['Germany', 'Alemanha', 'Alemania'],
  FR: ['France', 'França', 'Francia'],
  NL: ['Netherlands', 'Holanda', 'Países Bajos'],
  BE: ['Belgium', 'Bélgica', 'Bélgica'],
  HR: ['Croatia', 'Croácia', 'Croacia'],
  RS: ['Serbia', 'Sérvia', 'Serbia'],
  CH: ['Switzerland', 'Suíça', 'Suiza'],
  DK: ['Denmark', 'Dinamarca', 'Dinamarca'],
  SE: ['Sweden', 'Suécia', 'Suecia'],
  NO: ['Norway', 'Noruega', 'Noruega'],
  PL: ['Poland', 'Polônia', 'Polonia'],
  TR: ['Türkiye', 'Turquia', 'Turquía'],
  GR: ['Greece', 'Grécia', 'Grecia'],
  AT: ['Austria', 'Áustria', 'Austria'],
  UA: ['Ukraine', 'Ucrânia', 'Ucrania'],
  AU: ['Australia', 'Austrália', 'Australia'],
  NZ: ['New Zealand', 'Nova Zelândia', 'Nueva Zelanda'],
  JP: ['Japan', 'Japão', 'Japón'],
  KR: ['South Korea', 'Coreia do Sul', 'Corea del Sur'],
  CN: ['China', 'China', 'China'],
  SA: ['Saudi Arabia', 'Arábia Saudita', 'Arabia Saudita'],
  IR: ['Iran', 'Irã', 'Irán'],
  QA: ['Qatar', 'Catar', 'Catar'],
  IN: ['India', 'Índia', 'India'],
  MA: ['Morocco', 'Marrocos', 'Marruecos'],
  SN: ['Senegal', 'Senegal', 'Senegal'],
  NG: ['Nigeria', 'Nigéria', 'Nigeria'],
  GH: ['Ghana', 'Gana', 'Ghana'],
  CM: ['Cameroon', 'Camarões', 'Camerún'],
  CI: ['Ivory Coast', 'Costa do Marfim', 'Costa de Marfil'],
  EG: ['Egypt', 'Egito', 'Egipto'],
  ZA: ['South Africa', 'África do Sul', 'Sudáfrica'],
};

const SUB: Record<string, string> = { ENG: 'gbeng', SCT: 'gbsct', WAL: 'gbwls' };

export function flag(cc: string): string {
  if (!cc) return '⚽';
  if (SUB[cc]) return String.fromCodePoint(0x1f3f4, ...[...SUB[cc]].map((ch) => 0xe0000 + ch.charCodeAt(0)), 0xe007f);
  if (cc.length !== 2) return '⚽';
  return String.fromCodePoint(...[...cc.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

const LI: Record<Lang, number> = { en: 0, pt: 1, es: 2 };

export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

interface Entry extends FavTeam {
  keys: string[];
}

const CLUB_LIST: Entry[] = Object.entries(CLUBS).flatMap(([cc, list]) =>
  list.split('|').map((raw) => {
    const [name, ...aliases] = raw.split('~');
    return { id: `${cc}:${name}`, name, cc, keys: [name, ...aliases].map(norm) };
  }),
);

/** Nome para mostrar (seleções no idioma do app). */
export function teamName(t: FavTeam, lang: Lang): string {
  if (t.id.startsWith('nt:') && NATIONS[t.cc]) return NATIONS[t.cc][LI[lang]];
  return t.name;
}

export const teamLabel = (t: FavTeam | undefined | null, lang: Lang) => (t ? `${flag(t.cc)} ${teamName(t, lang)}` : '');

/** Busca: sem texto, mostra os clubes e a seleção do país do usuário. */
export function searchTeams(q: string, lang: Lang, region?: string | null): FavTeam[] {
  const n = norm(q);
  const nations = Object.keys(NATIONS).map((cc) => ({ id: `nt:${cc}`, name: NATIONS[cc][0], cc, keys: NATIONS[cc].map(norm) }));
  if (!n) {
    const r = (region || '').toUpperCase();
    const home = r === 'GB' ? ['ENG', 'SCT', 'WAL'] : [r];
    const local = CLUB_LIST.filter((e) => home.includes(e.cc));
    const nt = nations.filter((e) => home.includes(e.cc));
    return [...local, ...nt].map(strip).slice(0, 80);
  }
  const score = (e: Entry) => {
    let best = 0;
    for (const k of e.keys) {
      if (k === n) best = Math.max(best, 3);
      else if (k.startsWith(n)) best = Math.max(best, 2);
      else if (k.includes(n)) best = Math.max(best, 1);
    }
    return best;
  };
  return [...CLUB_LIST, ...nations]
    .map((e) => ({ e, s: score(e) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.e.name.localeCompare(b.e.name))
    .slice(0, 60)
    .map((x) => strip(x.e));
}

const strip = ({ id, name, cc }: Entry): FavTeam => ({ id, name, cc });

export const customTeam = (name: string): FavTeam => ({ id: `custom:${name.trim()}`, name: name.trim(), cc: '' });
