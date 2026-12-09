// Partes "puras" das notificações (sem Firebase), testadas em lib.test.js.

const T = {
  en: {
    friendReq: '{name} wants to be your friend on Kickabout.',
    friendOk: '{name} accepted your friend request.',
    dmReported: 'A direct message was reported.',
    newGame: 'New game {date}. Tap to confirm your spot.',
    teamsOut: 'Teams are out for {date}. See which team you are on.',
    resultIn: 'Result is in for {date}. Check the ranking.',
    receiptSent: '{name} sent a payment receipt.',
    paid: 'Payment confirmed for {date}. See you on the pitch!',
    rejected: 'Payment for {date} not found. Please send another receipt.',
    spotOpened: 'A spot opened up for {date}. You are now in!',
    reminder: 'Game {date}. Remember to pay and send your receipt.',
    owe: 'You still owe {amount} for the game on {date}. Pay and send your receipt in the app.',
    reported: 'A chat message was reported. Open the chat to review it.',
    expSplit: '{name} bought {title} ({total}). Your share: {share}.',
    expKitty: '{name} started a kitty: {title}. Chip in if you can!',
    contribSent: '{name} sent {amount} for {title}.',
    contribPaid: 'Your {amount} for {title} was confirmed. Thanks!',
    contribRejected: 'Your payment for {title} was not found. Please send another receipt.',
    joinRequest: '{name} wants to join the group. Open the group to accept or decline.',
    joinOpen: '{name} joined the group.',
    joinApproved: 'You are in! Welcome to {group}.',
    joinRejected: 'Your request to join {group} was not accepted this time.',
    chNew: '{team} challenged {you} to a friendly on {date}. Open the team to accept or decline.',
    chAccepted: 'Friendly on! {a} vs {b}, {date}. Confirm if you are playing.',
    chDeclined: '{team} declined the friendly on {date}.',
    chCancelled: 'Friendly {a} vs {b} on {date} was cancelled.',
    chResult: 'Final score: {a} {sa} x {sb} {b}.',
  },
  pt: {
    friendReq: '{name} quer ser seu amigo no Kickabout.',
    friendOk: '{name} aceitou seu pedido de amizade.',
    dmReported: 'Uma mensagem direta foi denunciada.',
    newGame: 'Pelada marcada: {date}. Toque para confirmar presença.',
    teamsOut: 'Times sorteados para {date}. Veja em qual time você está.',
    resultIn: 'Resultado de {date} lançado. Confira o ranking.',
    receiptSent: '{name} enviou um comprovante de pagamento.',
    paid: 'Pagamento confirmado para {date}. É só chegar e jogar!',
    rejected: 'Pagamento de {date} não encontrado. Envie outro comprovante.',
    spotOpened: 'Abriu uma vaga para {date}. Você entrou na lista!',
    reminder: 'Jogo {date}. Lembre de pagar e enviar o comprovante.',
    owe: 'Falta pagar {amount} do jogo de {date}. Pague e envie o comprovante no app.',
    reported: 'Uma mensagem do chat foi denunciada. Abra o chat para avaliar.',
    expSplit: '{name} comprou {title} ({total}). Sua parte: {share}.',
    expKitty: '{name} abriu uma vaquinha: {title}. Ajude se puder!',
    contribSent: '{name} enviou {amount} para {title}.',
    contribPaid: 'Seus {amount} para {title} foram confirmados. Valeu!',
    contribRejected: 'Seu pagamento para {title} não foi encontrado. Envie outro comprovante.',
    joinRequest: '{name} quer entrar no grupo. Abra o grupo para aceitar ou recusar.',
    joinOpen: '{name} entrou no grupo.',
    joinApproved: 'Pedido aceito! Bem-vindo(a) ao {group}.',
    joinRejected: 'Seu pedido para entrar no {group} não foi aceito desta vez.',
    chNew: '{team} desafiou o {you} para um amistoso em {date}. Abra o time para aceitar ou recusar.',
    chAccepted: 'Amistoso marcado! {a} x {b}, {date}. Confirme se você vai.',
    chDeclined: '{team} recusou o amistoso de {date}.',
    chCancelled: 'O amistoso {a} x {b} de {date} foi cancelado.',
    chResult: 'Placar final: {a} {sa} x {sb} {b}.',
  },
  es: {
    friendReq: '{name} quiere ser tu amigo en Kickabout.',
    friendOk: '{name} aceptó tu solicitud de amistad.',
    dmReported: 'Se denunció un mensaje directo.',
    newGame: 'Nuevo partido {date}. Toca para confirmar tu cupo.',
    teamsOut: 'Equipos sorteados para {date}. Mira en qué equipo estás.',
    resultIn: 'Ya está el resultado de {date}. Revisa el ranking.',
    receiptSent: '{name} envió un comprobante de pago.',
    paid: 'Pago confirmado para {date}. ¡Nos vemos en la cancha!',
    rejected: 'No se encontró el pago de {date}. Envía otro comprobante.',
    spotOpened: 'Se liberó un cupo para {date}. ¡Ya estás dentro!',
    reminder: 'Partido {date}. Recuerda pagar y enviar el comprobante.',
    owe: 'Todavía debes {amount} del partido del {date}. Paga y envía el comprobante en la app.',
    reported: 'Se denunció un mensaje del chat. Abre el chat para revisarlo.',
    expSplit: '{name} compró {title} ({total}). Tu parte: {share}.',
    expKitty: '{name} abrió una colecta: {title}. ¡Aporta si puedes!',
    contribSent: '{name} envió {amount} para {title}.',
    contribPaid: 'Se confirmaron tus {amount} para {title}. ¡Gracias!',
    contribRejected: 'No se encontró tu pago para {title}. Envía otro comprobante.',
    joinRequest: '{name} quiere unirse al grupo. Abre el grupo para aceptar o rechazar.',
    joinOpen: '{name} se unió al grupo.',
    joinApproved: '¡Aceptado! Bienvenido(a) a {group}.',
    joinRejected: 'Tu solicitud para unirte a {group} no fue aceptada esta vez.',
    chNew: '{team} desafió a {you} a un amistoso el {date}. Abre el equipo para aceptar o rechazar.',
    chAccepted: '¡Amistoso confirmado! {a} vs {b}, {date}. Confirma si vas.',
    chDeclined: '{team} rechazó el amistoso del {date}.',
    chCancelled: 'Se canceló el amistoso {a} vs {b} del {date}.',
    chResult: 'Resultado final: {a} {sa} x {sb} {b}.',
  },
};
const LOCALE = { en: 'en-AU', pt: 'pt-BR', es: 'es-ES' };

function lang(l) {
  return T[l] ? l : 'en';
}

function formatDate(when, l, timeZone) {
  try {
    return new Intl.DateTimeFormat(LOCALE[lang(l)], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timeZone || 'UTC',
    }).format(new Date(when));
  } catch {
    return new Date(when).toISOString().slice(0, 16).replace('T', ' ');
  }
}

// Dados públicos de um grupo aberto (o que aparece na busca "perto de mim"). Nada de Pix, código ou lista de membros.
function publicView(g, nextAt, now) {
  if (!g || g.visibility !== 'public' || !g.geo || typeof g.geo.lat !== 'number' || typeof g.geo.lng !== 'number' || !g.geohash) return null;
  return {
    name: String(g.name || '').slice(0, 60),
    location: String(g.location || '').slice(0, 120),
    about: String(g.about || '').slice(0, 300),
    lat: g.geo.lat,
    lng: g.geo.lng,
    geohash: String(g.geohash),
    format: g.format || null,
    price: typeof g.price === 'number' ? g.price : 0,
    currency: g.currency || '',
    spots: g.spots || null,
    joinMode: g.joinMode === 'open' ? 'open' : 'request',
    memberCount: (g.members || []).length,
    timeZone: g.timeZone || 'UTC',
    nextAt: nextAt || null,
    updatedAt: now,
  };
}

// Cópia pública de um time aberto para "Times perto de mim".
function publicClubView(c, now) {
  if (!c || !c.open || !c.geo || typeof c.geo.lat !== 'number' || typeof c.geo.lng !== 'number' || !c.geohash) return null;
  const r = c.record || {};
  return {
    name: String(c.name || '').slice(0, 40),
    city: String(c.city || '').slice(0, 60),
    about: String(c.about || '').slice(0, 300),
    lat: c.geo.lat,
    lng: c.geo.lng,
    geohash: String(c.geohash),
    format: c.format || 7,
    memberCount: (c.members || []).length,
    record: { w: r.w || 0, d: r.d || 0, l: r.l || 0 },
    updatedAt: now,
  };
}

// Retrospecto de um time a partir dos amistosos com placar.
function clubRecord(cid, challenges) {
  const r = { w: 0, d: 0, l: 0 };
  for (const c of challenges) {
    if (c.status !== 'accepted' || typeof c.fromScore !== 'number' || typeof c.toScore !== 'number') continue;
    const mine = c.fromId === cid ? c.fromScore : c.toScore;
    const theirs = c.fromId === cid ? c.toScore : c.fromScore;
    if (mine > theirs) r.w++;
    else if (mine === theirs) r.d++;
    else r.l++;
  }
  return r;
}

function text(key, l, vars = {}) {
  let s = T[lang(l)][key] || T.en[key] || key;
  for (const [k, v] of Object.entries(vars)) s = s.split('{' + k + '}').join(String(v));
  return s;
}

// Quando alguém sai da lista, quem era o 1º da espera entra. Devolve o uid promovido ou null.
// goingAfter: confirmados (going=true) DEPOIS da saída, ordenados por `at`.
function promotedAfterDrop(dropped, goingAfter, spots) {
  if (!dropped || goingAfter.length < spots) return null;
  const last = goingAfter[spots - 1];
  return dropped.at < last.at ? last.uid : null;
}

function formatMoney(n, currency, l) {
  try {
    return new Intl.NumberFormat(LOCALE[lang(l)], {
      style: 'currency',
      currency: currency || 'AUD',
    }).format(n || 0);
  } catch {
    return `${currency || ''} ${(n || 0).toFixed(2)}`;
  }
}

// parte de cada um numa compra dividida (mesma regra do app: arredonda para cima)
function shareOf(total, n) {
  return n ? Math.ceil((total * 100) / n) / 100 : 0;
}

function sameTeams(a, b) {
  return JSON.stringify(a || null) === JSON.stringify(b || null);
}

function chunk(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, n + i));
  return out;
}

// Painel do app: resume as contas. Cada conta: { created, active, platform } (ms; platform ios/android/web ou vazio).
const DAY = 864e5;
function dayKey(ms, tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}
function summarize(accounts, now, tz) {
  const today = dayKey(now, tz);
  const plats = ['ios', 'android', 'web'];
  const out = { total: accounts.length, new7: 0, today: 0, d7: 0, d30: 0, platforms: {}, at: now, day: today };
  for (const p of [...plats, 'other']) out.platforms[p] = { total: 0, d7: 0 };
  for (const a of accounts) {
    const active = a.active || 0;
    if (now - (a.created || 0) < 7 * DAY) out.new7++;
    if (active && dayKey(active, tz) === today) out.today++;
    if (now - active < 7 * DAY) out.d7++;
    if (now - active < 30 * DAY) out.d30++;
    const p = plats.includes(a.platform) ? a.platform : 'other';
    out.platforms[p].total++;
    if (now - active < 7 * DAY) out.platforms[p].d7++;
  }
  return out;
}

module.exports = {
  summarize,
  dayKey,
  publicClubView,
  clubRecord,
  publicView,
  T,
  text,
  formatDate,
  formatMoney,
  shareOf,
  lang,
  promotedAfterDrop,
  sameTeams,
  chunk,
};
