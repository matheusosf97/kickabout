// Partes "puras" das notificações (sem Firebase), testadas em lib.test.js.

const T = {
  en: {
    newGame: 'New game {date}. Tap to confirm your spot.',
    teamsOut: 'Teams are out for {date}. See which team you are on.',
    resultIn: 'Result is in for {date}. Check the ranking.',
    receiptSent: '{name} sent a payment receipt.',
    paid: 'Payment confirmed for {date}. See you on the pitch!',
    rejected: 'Payment for {date} not found. Please send another receipt.',
    spotOpened: 'A spot opened up for {date}. You are now in!',
    reminder: 'Game {date}. Remember to pay and send your receipt.',
    reported: 'A chat message was reported. Open the chat to review it.',
    expSplit: '{name} bought {title} ({total}). Your share: {share}.',
    expKitty: '{name} started a kitty: {title}. Chip in if you can!',
    contribSent: '{name} sent {amount} for {title}.',
    contribPaid: 'Your {amount} for {title} was confirmed. Thanks!',
    contribRejected: 'Your payment for {title} was not found. Please send another receipt.',
  },
  pt: {
    newGame: 'Pelada marcada: {date}. Toque para confirmar presença.',
    teamsOut: 'Times sorteados para {date}. Veja em qual time você está.',
    resultIn: 'Resultado de {date} lançado. Confira o ranking.',
    receiptSent: '{name} enviou um comprovante de pagamento.',
    paid: 'Pagamento confirmado para {date}. É só chegar e jogar!',
    rejected: 'Pagamento de {date} não encontrado. Envie outro comprovante.',
    spotOpened: 'Abriu uma vaga para {date}. Você entrou na lista!',
    reminder: 'Jogo {date}. Lembre de pagar e enviar o comprovante.',
    reported: 'Uma mensagem do chat foi denunciada. Abra o chat para avaliar.',
    expSplit: '{name} comprou {title} ({total}). Sua parte: {share}.',
    expKitty: '{name} abriu uma vaquinha: {title}. Ajude se puder!',
    contribSent: '{name} enviou {amount} para {title}.',
    contribPaid: 'Seus {amount} para {title} foram confirmados. Valeu!',
    contribRejected: 'Seu pagamento para {title} não foi encontrado. Envie outro comprovante.',
  },
  es: {
    newGame: 'Nuevo partido {date}. Toca para confirmar tu cupo.',
    teamsOut: 'Equipos sorteados para {date}. Mira en qué equipo estás.',
    resultIn: 'Ya está el resultado de {date}. Revisa el ranking.',
    receiptSent: '{name} envió un comprobante de pago.',
    paid: 'Pago confirmado para {date}. ¡Nos vemos en la cancha!',
    rejected: 'No se encontró el pago de {date}. Envía otro comprobante.',
    spotOpened: 'Se liberó un cupo para {date}. ¡Ya estás dentro!',
    reminder: 'Partido {date}. Recuerda pagar y enviar el comprobante.',
    reported: 'Se denunció un mensaje del chat. Abre el chat para revisarlo.',
    expSplit: '{name} compró {title} ({total}). Tu parte: {share}.',
    expKitty: '{name} abrió una colecta: {title}. ¡Aporta si puedes!',
    contribSent: '{name} envió {amount} para {title}.',
    contribPaid: 'Se confirmaron tus {amount} para {title}. ¡Gracias!',
    contribRejected: 'No se encontró tu pago para {title}. Envía otro comprobante.',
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
      timeZone: timeZone || 'Australia/Sydney',
    }).format(new Date(when));
  } catch {
    return new Date(when).toISOString().slice(0, 16).replace('T', ' ');
  }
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
    return new Intl.NumberFormat(LOCALE[lang(l)], { style: 'currency', currency: currency || 'AUD' }).format(n || 0);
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

module.exports = { T, text, formatDate, formatMoney, shareOf, lang, promotedAfterDrop, sameTeams, chunk };
