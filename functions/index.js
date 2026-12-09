// Notificações push do Kickabout (Cloud Functions do Firebase).
// Enviadas pelo serviço de push da Expo, que entrega no iPhone (APNs) e no Android (FCM).

const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { setGlobalOptions } = require('firebase-functions/v2');
const { onDocumentCreated, onDocumentUpdated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const logger = require('firebase-functions/logger');
const {
  text,
  formatDate,
  formatMoney,
  shareOf,
  promotedAfterDrop,
  sameTeams,
  chunk,
  publicView,
  lang,
  publicClubView,
  clubRecord,
  summarize,
} = require('./lib');

initializeApp();
const db = getFirestore();
setGlobalOptions({ region: 'australia-southeast1', maxInstances: 5 });

const PUSH_URL = process.env.EXPO_PUSH_URL || 'https://exp.host/--/api/v2/push/send';

async function getUsers(uids) {
  const unique = [...new Set(uids)].filter(Boolean);
  if (!unique.length) return [];
  const snaps = await db.getAll(...unique.map((u) => db.doc(`users/${u}`)));
  return snaps.filter((s) => s.exists).map((s) => ({ uid: s.id, ...s.data() }));
}

// recipients: [{uid, ...userDoc}], build: (user) => {title, body}
async function send(recipients, build, data) {
  const messages = [];
  const owner = [];
  for (const u of recipients) {
    for (const token of u.pushTokens || []) {
      const { title, body } = build(u);
      messages.push({
        to: token,
        title,
        body,
        data,
        sound: 'default',
        channelId: 'default',
      });
      owner.push({ uid: u.uid, token });
    }
  }
  if (!messages.length) return 0;
  let i = 0;
  for (const part of chunk(messages, 100)) {
    try {
      const res = await fetch(PUSH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(part),
      });
      const json = await res.json().catch(() => ({}));
      const tickets = json.data || [];
      // remove tokens de celulares que desinstalaram o app
      await Promise.all(
        tickets.map((tk, j) => {
          const o = owner[i + j];
          if (tk && tk.status === 'error' && tk.details && tk.details.error === 'DeviceNotRegistered' && o) {
            return db
              .doc(`users/${o.uid}`)
              .update({ pushTokens: FieldValue.arrayRemove(o.token) })
              .catch(() => {});
          }
          return null;
        }),
      );
    } catch (e) {
      logger.error('push failed', e);
    }
    i += part.length;
  }
  return messages.length;
}

async function getGroup(gid) {
  const s = await db.doc(`groups/${gid}`).get();
  return s.exists ? { id: s.id, ...s.data() } : null;
}

// 0) Grupos abertos: cópia pública (só dados seguros) para a busca "perto de mim"
async function syncPublic(gid, group) {
  const ref = db.doc(`publicGroups/${gid}`);
  let nextAt = null;
  if (group && group.visibility === 'public') {
    const next = await db.collection(`groups/${gid}/games`).where('when', '>=', Date.now()).orderBy('when').limit(1).get();
    nextAt = next.empty ? null : next.docs[0].data().when;
  }
  const view = publicView(group, nextAt, Date.now());
  if (view) await ref.set(view);
  else await ref.delete().catch(() => {});
}

// Kickabout Pro: o status fica em users/{uid}.pro (só o servidor escreve) e é copiado para os grupos que a pessoa organiza
// (groups/{gid}.pro), para os recursos Pro valerem para todo mundo do grupo. ownedGroups limita o plano grátis a 1 grupo.
// Interruptor do Pro: enquanto a assinatura não está à venda nas lojas (PRO_ENFORCED != 1), todo mundo tem os recursos.
const PRO_ENFORCED = process.env.PRO_ENFORCED === '1';
const groupHasPro = (group) => !PRO_ENFORCED || !!(group && group.pro);
const proActive = (u) => !!(u && u.pro && u.pro.active && (!u.pro.until || u.pro.until > Date.now()));
async function ownerSync(uid) {
  if (!uid) return;
  const user = (await db.doc(`users/${uid}`).get()).data() || {};
  const owned = await db.collection('groups').where('ownerId', '==', uid).get();
  const pro = proActive(user);
  const batch = db.batch();
  batch.set(db.doc(`users/${uid}`), { ownedGroups: owned.size }, { merge: true });
  owned.forEach((g) => {
    if (!!g.data().pro !== pro) batch.update(g.ref, { pro });
  });
  await batch.commit();
}
async function setPro(uid, pro) {
  await db.doc(`users/${uid}`).set({ pro }, { merge: true });
  await ownerSync(uid);
}

exports.onGroupWritten = onDocumentWritten('groups/{gid}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  const owners = new Set();
  if ((before && before.ownerId) !== (after && after.ownerId)) {
    if (before) owners.add(before.ownerId);
    if (after) owners.add(after.ownerId);
  }
  for (const uid of owners) await ownerSync(uid).catch((e) => logger.warn('ownerSync', e));
  // grupo excluído pelo dono: apaga jogos, chat, caixinha etc.
  if (!after && before) await db.recursiveDelete(db.doc(`groups/${event.params.gid}`)).catch((e) => logger.warn('group cleanup', e));
  if (!after && !(before && before.visibility === 'public')) return;
  if (after && after.visibility !== 'public' && !(before && before.visibility === 'public')) return;
  await syncPublic(event.params.gid, after);
});

exports.onGameWrittenPublic = onDocumentWritten('groups/{gid}/games/{gameId}', async (event) => {
  const b = event.data.before.exists ? event.data.before.data() : null;
  const a = event.data.after.exists ? event.data.after.data() : null;
  if (b && a && b.when === a.when) return;
  const group = await getGroup(event.params.gid);
  if (group && group.visibility === 'public') await syncPublic(event.params.gid, group);
});

// Pedido para entrar num grupo aberto -> organizadores
exports.onJoinRequestCreated = onDocumentCreated('groups/{gid}/joinRequests/{uid}', async (event) => {
  const r = event.data && event.data.data();
  const group = await getGroup(event.params.gid);
  if (!r || !group) return;
  if ((group.members || []).includes(event.params.uid)) return event.data.ref.delete();
  const admins = await getUsers(group.admins || []);
  await send(
    admins,
    (u) => ({
      title: group.name,
      body: text('joinRequest', u.lang, { name: r.name || '?' }),
    }),
    { gid: group.id, tab: 'group' },
  );
});

// Organizador aceitou/recusou -> entra no grupo (com ficha de membro) e recebe o aviso
exports.onJoinRequestUpdated = onDocumentUpdated('groups/{gid}/joinRequests/{uid}', async (event) => {
  const r = event.data.after.data();
  const { gid, uid } = event.params;
  if (!r || !['approved', 'rejected'].includes(r.status)) return;
  const group = await getGroup(gid);
  if (!group) return event.data.after.ref.delete();
  if (r.status === 'approved') {
    const member = {
      name: String(r.name || '').slice(0, 40),
      joinedAt: Date.now(),
    };
    if (['gk', 'def', 'mid', 'fwd'].includes(r.pos)) member.pos = r.pos;
    if ([2, 3, 4].includes(r.selfLevel)) member.selfLevel = r.selfLevel;
    if (r.team && typeof r.team === 'object' && typeof r.team.name === 'string') {
      member.team = { id: String(r.team.id || '').slice(0, 80), name: r.team.name.slice(0, 60), cc: String(r.team.cc || '').slice(0, 3) };
    }
    const batch = db.batch();
    batch.update(db.doc(`groups/${gid}`), {
      members: FieldValue.arrayUnion(uid),
    });
    batch.set(db.doc(`groups/${gid}/members/${uid}`), member, {
      merge: true,
    });
    batch.delete(event.data.after.ref);
    await batch.commit();
  } else {
    await event.data.after.ref.delete();
  }
  const users = await getUsers([uid]);
  await send(
    users,
    (u) => ({
      title: group.name,
      body: text(r.status === 'approved' ? 'joinApproved' : 'joinRejected', u.lang, { group: group.name }),
    }),
    {
      gid,
      tab: 'game',
    },
  );
});

// Alguém entrou sozinho num grupo de entrada livre -> organizadores
exports.onMemberCreated = onDocumentCreated('groups/{gid}/members/{uid}', async (event) => {
  const m = event.data && event.data.data();
  const group = await getGroup(event.params.gid);
  if (!m || !group || group.visibility !== 'public' || group.joinMode !== 'open' || m.via !== 'explore') return;
  const admins = await getUsers((group.admins || []).filter((a) => a !== event.params.uid));
  await send(
    admins,
    (u) => ({
      title: group.name,
      body: text('joinOpen', u.lang, { name: m.name || '?' }),
    }),
    { gid: group.id, tab: 'group' },
  );
});

// ---------- times fixos e amistosos ----------
exports.onClubWritten = onDocumentWritten('clubs/{cid}', async (event) => {
  const after = event.data.after.exists ? event.data.after.data() : null;
  const before = event.data.before.exists ? event.data.before.data() : null;
  const ref = db.doc(`publicClubs/${event.params.cid}`);
  if (!after) {
    if (before && before.code)
      await db
        .doc(`clubCodes/${before.code}`)
        .delete()
        .catch(() => {});
    await db.recursiveDelete(db.collection(`clubs/${event.params.cid}/members`)).catch(() => {});
    return ref.delete().catch(() => {});
  }
  const view = publicClubView(after, Date.now());
  if (view) await ref.set(view);
  else if (before && before.open) await ref.delete().catch(() => {});
});

async function clubUsers(cid, onlyCaptains) {
  const s = await db.doc(`clubs/${cid}`).get();
  if (!s.exists) return [];
  const c = s.data();
  return getUsers(onlyCaptains ? c.captains || [] : c.members || []);
}

const chDate = (c, u) => formatDate(c.when, u.lang, u.timeZone || 'UTC');

exports.onChallengeCreated = onDocumentCreated('challenges/{chid}', async (event) => {
  const c = event.data && event.data.data();
  if (!c) return;
  const users = await clubUsers(c.toId, true);
  await send(users, (u) => ({ title: '⚔️ ' + c.fromName, body: text('chNew', u.lang, { team: c.fromName, you: c.toName, date: chDate(c, u) }) }), {
    cid: c.toId,
    chid: event.params.chid,
  });
});

exports.onChallengeUpdated = onDocumentUpdated('challenges/{chid}', async (event) => {
  const b = event.data.before.data();
  const c = event.data.after.data();
  const chid = event.params.chid;
  const title = `${c.fromName} x ${c.toName}`;
  if (b.status !== c.status) {
    if (c.status === 'accepted') {
      const users = [...(await clubUsers(c.fromId)), ...(await clubUsers(c.toId))];
      await send(users, (u) => ({ title, body: text('chAccepted', u.lang, { a: c.fromName, b: c.toName, date: chDate(c, u) }) }), {
        chid,
        clubs: `${c.fromId},${c.toId}`,
      });
    } else if (c.status === 'declined') {
      const users = await clubUsers(c.fromId, true);
      await send(users, (u) => ({ title, body: text('chDeclined', u.lang, { team: c.toName, date: chDate(c, u) }) }), { chid, clubs: `${c.fromId},${c.toId}` });
    } else if (c.status === 'cancelled') {
      const who = b.status === 'accepted' ? [...(await clubUsers(c.fromId)), ...(await clubUsers(c.toId))] : await clubUsers(c.toId, true);
      await send(who, (u) => ({ title, body: text('chCancelled', u.lang, { a: c.fromName, b: c.toName, date: chDate(c, u) }) }), {
        chid,
        clubs: `${c.fromId},${c.toId}`,
      });
    }
  }
  const scoreChanged = b.fromScore !== c.fromScore || b.toScore !== c.toScore;
  if (scoreChanged || b.status !== c.status) {
    for (const cid of [c.fromId, c.toId]) {
      const [x, y] = await Promise.all([
        db.collection('challenges').where('fromId', '==', cid).get(),
        db.collection('challenges').where('toId', '==', cid).get(),
      ]);
      const rec = clubRecord(
        cid,
        [...x.docs, ...y.docs].map((d) => d.data()),
      );
      await db
        .doc(`clubs/${cid}`)
        .update({ record: rec })
        .catch(() => {});
    }
  }
  if (scoreChanged && typeof c.fromScore === 'number' && !b.resultAt) {
    const users = [...(await clubUsers(c.fromId)), ...(await clubUsers(c.toId))].filter((u) => u.uid !== c.resultBy);
    await send(users, (u) => ({ title, body: text('chResult', u.lang, { a: c.fromName, b: c.toName, sa: c.fromScore, sb: c.toScore }) }), {
      chid,
      clubs: `${c.fromId},${c.toId}`,
    });
  }
});

// 1) Jogo novo -> todos do grupo (menos quem criou)
exports.onGameCreated = onDocumentCreated('groups/{gid}/games/{gameId}', async (event) => {
  const game = event.data && event.data.data();
  if (!game) return;
  const group = await getGroup(event.params.gid);
  if (!group) return;
  const users = await getUsers((group.members || []).filter((u) => u !== game.createdBy));
  await send(
    users,
    (u) => ({
      title: group.name,
      body: text('newGame', u.lang, {
        date: formatDate(game.when, u.lang, u.timeZone || group.timeZone),
      }),
    }),
    { gid: group.id, gameId: event.params.gameId, tab: 'game' },
  );
});

// 2) Times sorteados / resultado lançado -> jogadores do jogo
exports.onGameUpdated = onDocumentUpdated('groups/{gid}/games/{gameId}', async (event) => {
  const before = event.data.before.data();
  const after = event.data.after.data();
  const group = await getGroup(event.params.gid);
  if (!group) return;
  const players = (after.teams || []).flatMap((t) => (t && t.players) || []);
  const data = { gid: group.id, gameId: event.params.gameId, tab: 'teams' };

  if (after.teams && after.teams.length && !sameTeams(before.teams, after.teams)) {
    const users = await getUsers(players);
    await send(
      users,
      (u) => ({
        title: group.name,
        body: text('teamsOut', u.lang, {
          date: formatDate(after.when, u.lang, u.timeZone || group.timeZone),
        }),
      }),
      data,
    );
  } else if ((after.resultAt && !before.resultAt) || (after.stats && !before.stats && !after.resultAt)) {
    // primeiro resultado lançado: avisa quem jogou, menos quem lançou
    const users = await getUsers(players.filter((u) => u !== after.resultBy));
    await send(
      users,
      (u) => ({
        title: group.name,
        body: text('resultIn', u.lang, {
          date: formatDate(after.when, u.lang, u.timeZone || group.timeZone),
        }),
      }),
      {
        ...data,
        tab: 'ranking',
      },
    );
  }
});

// 3) Presença / pagamento
exports.onRsvpWritten = onDocumentWritten('groups/{gid}/games/{gameId}/rsvps/{uid}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after) return;
  const { gid, gameId, uid } = event.params;
  const [group, gameSnap] = await Promise.all([getGroup(gid), db.doc(`groups/${gid}/games/${gameId}`).get()]);
  if (!group || !gameSnap.exists) return;
  const game = gameSnap.data();
  const data = { gid, gameId, tab: 'game' };
  const date = (u) => formatDate(game.when, u.lang, u.timeZone || group.timeZone);
  const prev = before ? before.status : null;

  // comprovante enviado -> organizadores
  if (after.status === 'review' && after.receiptAt && (!before || before.receiptAt !== after.receiptAt)) {
    const member = await db.doc(`groups/${gid}/members/${uid}`).get();
    const name = (member.exists && member.data().name) || '?';
    const admins = await getUsers((group.admins || []).filter((a) => a !== uid));
    await send(
      admins,
      (u) => ({
        title: group.name,
        body: text('receiptSent', u.lang, { name }),
      }),
      data,
    );
  }
  // pago / recusado -> o jogador
  if (prev !== after.status && (after.status === 'paid' || after.status === 'rejected') && after.reviewedBy !== uid) {
    const users = await getUsers([uid]);
    await send(
      users,
      (u) => ({
        title: group.name,
        body: text(after.status, u.lang, { date: date(u) }),
      }),
      data,
    );
  }
  // saiu da lista -> avisa quem saiu da espera
  if (before && before.going && !after.going) {
    const q = await db.collection(`groups/${gid}/games/${gameId}/rsvps`).where('going', '==', true).get();
    const goingAfter = q.docs.map((d) => ({ uid: d.id, at: d.data().at })).sort((a, b) => a.at - b.at);
    const promoted = promotedAfterDrop({ uid, at: before.at }, goingAfter, game.spots === 0 ? Infinity : game.spots || 14);
    if (promoted) {
      const users = await getUsers([promoted]);
      await send(
        users,
        (u) => ({
          title: group.name,
          body: text('spotOpened', u.lang, { date: date(u) }),
        }),
        data,
      );
    }
  }
});

// 4) Chat -> todos do grupo, menos quem mandou e quem desligou o aviso do chat
// Tradução automática do chat (Google Cloud Translation). Em testes no emulador, FAKE_TRANSLATE=1 usa uma tradução de mentira.
let translator = null;
async function translateTo(textIn, target) {
  if (process.env.FAKE_TRANSLATE === '1') return { text: `[${target}] ${textIn}`, src: textIn.startsWith('Oi') ? 'pt' : 'en' };
  if (!translator) {
    const { Translate } = require('@google-cloud/translate').v2;
    translator = new Translate();
  }
  const [out, meta] = await translator.translate(textIn, { to: target, format: 'text' });
  const src = meta && meta.data && meta.data.translations && meta.data.translations[0] && meta.data.translations[0].detectedSourceLanguage;
  return { text: out, src: (src || '').slice(0, 2).toLowerCase() };
}

// Traduz para os idiomas de quem ligou "Traduzir mensagens" (só se a mensagem estiver em outro idioma).
async function translateMessage(textIn, targets) {
  const tr = {};
  let src = null;
  if (!textIn || !targets.length) return { tr, src };
  try {
    const first = await translateTo(textIn, targets[0]);
    src = first.src || null;
    if (src !== targets[0]) tr[targets[0]] = first.text;
    const rest = targets.slice(1).filter((l) => l !== src);
    const outs = await Promise.all(rest.map((l) => translateTo(textIn, l)));
    rest.forEach((l, i) => (tr[l] = outs[i].text));
  } catch (e) {
    logger.warn('translate failed', { message: e && e.message });
  }
  return { tr, src };
}

exports.onMessageCreated = onDocumentCreated('groups/{gid}/messages/{msgId}', async (event) => {
  const m = event.data && event.data.data();
  if (!m) return;
  const group = await getGroup(event.params.gid);
  if (!group) return;
  const member = await db.doc(`groups/${group.id}/members/${m.uid}`).get();
  const name = (member.exists && member.data().name) || m.name || '';
  const others = await getUsers((group.members || []).filter((u) => u !== m.uid));
  const original = String(m.text || '');
  // tradução do chat é recurso Pro: só nos grupos cujo organizador assina
  const targets = groupHasPro(group) ? [...new Set(others.filter((u) => u.translateChat).map((u) => lang(u.lang)))] : [];
  const { tr, src } = await translateMessage(original, targets);
  if (Object.keys(tr).length || src) await event.data.ref.update({ tr, ...(src ? { lang: src } : {}) }).catch(() => {});
  const users = others.filter((u) => u.notifyChat !== false);
  await send(users, (u) => ({ title: `${group.name} · ${name}`, body: String((u.translateChat && tr[lang(u.lang)]) || original).slice(0, 140) }), {
    gid: group.id,
    tab: 'chat',
  });
});

// 4a) Caixa: nova compra dividida / vaquinha -> quem participa
exports.onExpenseCreated = onDocumentCreated('groups/{gid}/expenses/{eid}', async (event) => {
  const e = event.data && event.data.data();
  if (!e) return;
  const group = await getGroup(event.params.gid);
  if (!group) return;
  const name = await memberName(group.id, e.createdBy);
  const to = (e.kind === 'split' ? e.participants || [] : group.members || []).filter((u) => u !== e.createdBy);
  const users = await getUsers(to);
  const share = shareOf(e.total, (e.participants || []).length);
  await send(
    users,
    (u) => ({
      title: group.name,
      body:
        e.kind === 'split'
          ? text('expSplit', u.lang, {
              name,
              title: e.title,
              total: formatMoney(e.total, group.currency, u.lang),
              share: formatMoney(share, group.currency, u.lang),
            })
          : text('expKitty', u.lang, { name, title: e.title }),
    }),
    { gid: group.id, tab: 'kitty' },
  );
});

// 4b) Caixa: comprovante enviado -> quem recebe; confirmado/recusado -> quem pagou
exports.onContribWritten = onDocumentWritten('groups/{gid}/expenses/{eid}/contribs/{uid}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after) return;
  const { gid, eid, uid } = event.params;
  const [group, eSnap] = await Promise.all([getGroup(gid), db.doc(`groups/${gid}/expenses/${eid}`).get()]);
  if (!group || !eSnap.exists) return;
  const e = eSnap.data();
  const data = { gid, tab: 'kitty' };
  const amount = (u) => formatMoney(after.amount, group.currency, u.lang);
  if (after.status === 'review' && after.receiptAt && (!before || before.receiptAt !== after.receiptAt)) {
    const name = await memberName(gid, uid);
    const receivers = await getUsers([e.createdBy].filter((x) => x !== uid));
    await send(
      receivers,
      (u) => ({
        title: group.name,
        body: text('contribSent', u.lang, {
          name,
          amount: amount(u),
          title: e.title,
        }),
      }),
      data,
    );
  }
  const prev = before ? before.status : null;
  if (prev !== after.status && (after.status === 'paid' || after.status === 'rejected') && after.reviewedBy !== uid) {
    const users = await getUsers([uid]);
    await send(
      users,
      (u) => ({
        title: group.name,
        body: text(after.status === 'paid' ? 'contribPaid' : 'contribRejected', u.lang, { amount: amount(u), title: e.title }),
      }),
      data,
    );
  }
});

async function memberName(gid, uid) {
  const m = await db.doc(`groups/${gid}/members/${uid}`).get();
  return (m.exists && m.data().name) || '?';
}

// 4c) Mensagem denunciada -> organizadores do grupo
exports.onReportCreated = onDocumentCreated('groups/{gid}/reports/{reportId}', async (event) => {
  const group = await getGroup(event.params.gid);
  if (!group) return;
  const admins = await getUsers(group.admins || []);
  await send(admins, (u) => ({ title: group.name, body: text('reported', u.lang) }), { gid: group.id, tab: 'chat' });
  logger.warn('message reported', {
    gid: group.id,
    report: event.data && event.data.data(),
  });
});

// 5) Lembrete ~24h antes para quem confirmou e ainda não pagou
exports.paymentReminder = onSchedule({ schedule: 'every 60 minutes', timeZone: 'UTC' }, async () => {
  const now = Date.now();
  const q = await db
    .collectionGroup('games')
    .where('when', '>=', now)
    .where('when', '<=', now + 24 * 3600 * 1000)
    .get();
  for (const g of q.docs) {
    const game = g.data();
    if (game.reminderSent || !(game.price > 0)) continue; // jogo grátis não tem lembrete de pagamento
    const gid = g.ref.parent.parent.id;
    const group = await getGroup(gid);
    if (!group) continue;
    const rs = await g.ref.collection('rsvps').where('going', '==', true).get();
    const unpaid = rs.docs
      .map((d) => ({ uid: d.id, ...d.data() }))
      .sort((a, b) => a.at - b.at)
      .slice(0, game.spots === 0 ? Infinity : game.spots || 14)
      .filter((r) => r.status === 'pending' || r.status === 'rejected')
      .map((r) => r.uid);
    const users = await getUsers(unpaid);
    await send(
      users,
      (u) => ({
        title: group.name,
        body: text('reminder', u.lang, {
          date: formatDate(game.when, u.lang, u.timeZone || group.timeZone),
        }),
      }),
      {
        gid,
        gameId: g.id,
        tab: 'game',
      },
    );
    await g.ref.update({ reminderSent: true });
  }
});

// 5b) Painel do app (só para ADMIN_UIDS, em functions/.env.<projeto>): números agregados, sem dados pessoais.
const ADMIN_UIDS = (process.env.ADMIN_UIDS || '')
  .split(',')
  .map((x) => x.trim())
  .filter(Boolean);
const STATS_TZ = process.env.STATS_TZ || 'Australia/Sydney';

async function computeStats() {
  const now = Date.now();
  const seen = {};
  (await db.collection('users').select('lastSeenAt', 'platform').get()).forEach((d) => (seen[d.id] = d.data()));
  const accounts = [];
  let token;
  do {
    const page = await getAuth().listUsers(1000, token);
    for (const u of page.users) {
      const s = seen[u.uid] || {};
      const refresh = Date.parse(u.metadata.lastRefreshTime || u.metadata.lastSignInTime || u.metadata.creationTime) || 0;
      accounts.push({ created: Date.parse(u.metadata.creationTime) || 0, active: Math.max(s.lastSeenAt || 0, refresh), platform: s.platform || '' });
    }
    token = page.pageToken;
  } while (token);
  const summary = summarize(accounts, now, STATS_TZ);
  const count = async (q) => (await q.count().get()).data().count;
  summary.groups = await count(db.collection('groups'));
  summary.openGroups = await count(db.collection('publicGroups'));
  summary.games = await count(db.collectionGroup('games'));
  summary.upcoming = await count(db.collectionGroup('games').where('when', '>=', now));
  summary.clubs = await count(db.collection('clubs'));
  summary.challenges = await count(db.collection('challenges'));
  summary.pro = await count(db.collection('users').where('pro.active', '==', true));
  summary.proGroups = await count(db.collection('groups').where('pro', '==', true));
  // o app e as regras leem o interruptor daqui
  await db.doc('config/app').set({ proEnforced: PRO_ENFORCED }, { merge: true });
  await db.doc('adminStats/summary').set(summary);
  await db.doc(`adminStats/summary/days/${summary.day}`).set({ day: summary.day, today: summary.today, total: summary.total, groups: summary.groups });
  // marca quem vê o painel (as regras não deixam ninguém marcar a si mesmo)
  for (const uid of ADMIN_UIDS) {
    await db.doc(`users/${uid}`).set({ appAdmin: true }, { merge: true });
    // os donos do app têm Pro liberado (para testar)
    const u = (await db.doc(`users/${uid}`).get()).data() || {};
    if (!proActive(u)) await setPro(uid, { active: true, source: 'admin', since: now });
    else await ownerSync(uid);
  }
  return summary;
}

exports.statsHourly = onSchedule({ schedule: 'every 60 minutes', timeZone: 'UTC' }, async () => {
  await computeStats();
});

// botão "Atualizar" do painel
exports.onStatsRequest = onDocumentCreated('adminStats/summary/requests/{id}', async (event) => {
  const by = event.data && event.data.data().by;
  if (ADMIN_UIDS.includes(by)) await computeStats();
  await event.data.ref.delete().catch(() => {});
});

// garante o painel mesmo antes do agendador rodar: quando o dono abre o app (markSeen grava users/{uid})
exports.onAdminSeen = onDocumentWritten('users/{uid}', async (event) => {
  const uid = event.params.uid;
  if (!ADMIN_UIDS.includes(uid)) return;
  const after = event.data && event.data.after && event.data.after.data();
  if (!after || after.appAdmin === true) return;
  await computeStats();
});

// 6) Amigos e conversas diretas
exports.onFriendshipWritten = onDocumentWritten('friendships/{pid}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after) return;
  const names = after.names || {};
  if (!before && after.status === 'pending') {
    const to = (after.users || []).find((u) => u !== after.requestedBy);
    const users = (await getUsers([to])).filter((u) => !(u.blocked || []).includes(after.requestedBy));
    await send(users, (u) => ({ title: 'Kickabout', body: text('friendReq', u.lang, { name: names[after.requestedBy] || '?' }) }), { people: 'friends' });
  } else if (before && before.status === 'pending' && after.status === 'accepted') {
    const by = (after.users || []).find((u) => u !== after.requestedBy);
    const users = await getUsers([after.requestedBy]);
    await send(users, (u) => ({ title: 'Kickabout', body: text('friendOk', u.lang, { name: names[by] || '?' }) }), { people: 'friends' });
  }
});

exports.onDmMessageCreated = onDocumentCreated('dms/{pid}/messages/{mid}', async (event) => {
  const m = event.data && event.data.data();
  if (!m) return;
  const dm = (await db.doc(`dms/${event.params.pid}`).get()).data();
  if (!dm) return;
  const to = (dm.users || []).find((u) => u !== m.uid);
  const [user] = await getUsers([to]);
  if (!user || (user.blocked || []).includes(m.uid)) return;
  const original = String(m.text || '');
  let tr = {};
  if (user.translateChat && (!PRO_ENFORCED || proActive(user))) {
    const out = await translateMessage(original, [lang(user.lang)]);
    tr = out.tr;
    if (Object.keys(tr).length || out.src) await event.data.ref.update({ tr, ...(out.src ? { lang: out.src } : {}) }).catch(() => {});
  }
  if (user.notifyDm === false) return;
  const name = (dm.names && dm.names[m.uid]) || 'Kickabout';
  await send([user], (u) => ({ title: name, body: String(tr[lang(u.lang)] || original).slice(0, 140) }), { dm: event.params.pid });
});

exports.onDmReport = onDocumentCreated('reports/{id}', async (event) => {
  const r = event.data && event.data.data();
  logger.warn('direct message reported', { report: r });
  const admins = await getUsers(ADMIN_UIDS);
  await send(admins, (u) => ({ title: 'Kickabout', body: text('dmReported', u.lang) }), {});
});

// 5c) Pro: cobrança automática. Quem estava na lista e não pagou recebe lembrete 1, 2 e 3 dias depois do jogo.
exports.paymentDunning = onSchedule({ schedule: 'every 60 minutes', timeZone: 'UTC' }, async () => {
  const now = Date.now();
  const DAY = 864e5;
  const q = await db
    .collectionGroup('games')
    .where('when', '>=', now - 3.5 * DAY)
    .where('when', '<=', now - DAY)
    .get();
  for (const g of q.docs) {
    const game = g.data();
    const n = game.dunning || 0;
    if (!(game.price > 0) || n >= 3 || now < game.when + (n + 1) * DAY) continue;
    const gid = g.ref.parent.parent.id;
    const group = await getGroup(gid);
    if (!group || !groupHasPro(group)) continue;
    const going = (await g.ref.collection('rsvps').where('going', '==', true).get()).docs
      .map((d) => ({ uid: d.id, ...d.data() }))
      .sort((a, b) => a.at - b.at)
      .slice(0, game.spots === 0 ? Infinity : game.spots || 14);
    const amount = game.split ? shareOf(game.price, going.length) : game.price;
    const unpaid = going.filter((r) => r.status === 'pending' || r.status === 'rejected').map((r) => r.uid);
    await g.ref.update({ dunning: n + 1, dunningAt: now });
    if (!unpaid.length) continue;
    const users = await getUsers(unpaid);
    await send(
      users,
      (u) => ({
        title: group.name,
        body: text('owe', u.lang, {
          amount: formatMoney(amount, group.currency, u.lang),
          date: formatDate(game.when, u.lang, u.timeZone || group.timeZone),
        }),
      }),
      { gid, gameId: g.id, tab: 'game' },
    );
  }
});

// 6) Conta excluída -> apaga comprovantes, mensagens do chat, presenças e o perfil da pessoa.
//    O histórico de jogos (placar, gols) continua, mas sem o nome dela.
const functionsV1 = require('firebase-functions/v1');
const { getStorage } = require('firebase-admin/storage');
exports.onAccountDeleted = functionsV1
  .region('australia-southeast1')
  .auth.user()
  .onDelete(async (user) => {
    const uid = user.uid;
    const bucket = getStorage().bucket();
    const [files] = await bucket.getFiles({ prefix: 'receipts/' }).catch(() => [[]]);
    await Promise.all(
      files
        .filter((f) =>
          f.name
            .split('/')
            .pop()
            .startsWith(uid + '-'),
        )
        .map((f) => f.delete().catch(() => {})),
    );

    const msgs = await db.collectionGroup('messages').where('uid', '==', uid).get();
    const rsvps = await db.collectionGroup('rsvps').where('uid', '==', uid).get();
    const contribs = await db.collectionGroup('contribs').where('uid', '==', uid).get();
    const groups = await db.collection('groups').where('members', 'array-contains', uid).get();
    const requests = await db.collectionGroup('joinRequests').where('uid', '==', uid).get();
    const squads = await db.collectionGroup('squads').where('members', 'array-contains', uid).get();
    const writer = db.bulkWriter();
    msgs.docs.forEach((d) => writer.delete(d.ref));
    rsvps.docs.forEach((d) => writer.delete(d.ref));
    contribs.docs.forEach((d) => writer.delete(d.ref));
    requests.docs.forEach((d) => writer.delete(d.ref));
    squads.docs.forEach((d) => ((d.data().members || []).length <= 1 ? writer.delete(d.ref) : writer.update(d.ref, { members: FieldValue.arrayRemove(uid) })));
    const clubs = await db.collection('clubs').where('members', 'array-contains', uid).get();
    const emptyClubs = [];
    clubs.docs.forEach((c) => {
      const data = c.data();
      const others = (data.members || []).filter((m) => m !== uid);
      if (!others.length) return emptyClubs.push(c);
      if (data.ownerId === uid) {
        const next = (data.captains || []).find((a) => a !== uid) || others[0];
        writer.update(c.ref, { ownerId: next });
        writer.update(c.ref, { captains: FieldValue.arrayUnion(next) });
      }
      writer.update(c.ref, { members: FieldValue.arrayRemove(uid), captains: FieldValue.arrayRemove(uid) });
      writer.delete(c.ref.collection('members').doc(uid));
    });
    const emptyGroups = [];
    groups.docs.forEach((g) => {
      const data = g.data();
      const others = (data.members || []).filter((m) => m !== uid);
      if (!others.length) return emptyGroups.push(g); // só ele: apaga o grupo todo
      const update = {
        members: FieldValue.arrayRemove(uid),
        admins: FieldValue.arrayRemove(uid),
      };
      if (data.ownerId === uid) {
        // passa o grupo para outro organizador, ou para o membro mais antigo da lista
        const next = (data.admins || []).find((a) => a !== uid) || others[0];
        writer.update(g.ref, { ownerId: next });
        writer.update(g.ref, { admins: FieldValue.arrayUnion(next) });
      }
      writer.update(g.ref, update);
      writer.delete(g.ref.collection('members').doc(uid));
    });
    // amigos, conversas diretas e perfil público
    const friends = await db.collection('friendships').where('users', 'array-contains', uid).get();
    friends.docs.forEach((d) => writer.delete(d.ref));
    const profile = (await db.doc(`profiles/${uid}`).get()).data();
    if (profile && profile.handle) writer.delete(db.doc(`handles/${profile.handle}`));
    writer.delete(db.doc(`profiles/${uid}`));
    const dms = await db.collection('dms').where('users', 'array-contains', uid).get();
    writer.delete(db.doc(`users/${uid}`));
    await writer.close();
    for (const c of emptyClubs) await c.ref.delete();
    for (const d of dms.docs) await db.recursiveDelete(d.ref);
    for (const g of emptyGroups) {
      if (g.data().code)
        await db
          .doc(`codes/${g.data().code}`)
          .delete()
          .catch(() => {});
      await db.recursiveDelete(g.ref);
    }
    logger.info('account data deleted', {
      uid,
      receipts: files.length,
      messages: msgs.size,
      rsvps: rsvps.size,
      groupsDeleted: emptyGroups.length,
    });
  });
