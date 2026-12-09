import React, { useState } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { drawGame, suggestTeams, teamStrength } from "../draw";
import { saveDraw, useRsvps, saveResult, useSquads } from "../data";
import { Squads } from "./Squads";
import { useI18n } from "../i18n";
import type { PlayerStat } from "../types";
import {
  Avatar,
  Btn,
  Card,
  H2,
  P,
  Row,
  Stepper,
  useColors,
  useToast,
  brand,
} from "../ui";
import { GameChips } from "./common";
import { useG } from "./GroupScreen";

const TEAM_COLORS = [
  "#FF6A1F",
  "#1C7A3C",
  "#2F6FDE",
  "#8A3FFC",
  "#D72660",
  "#111827",
];

export function TeamsTab() {
  const g = useG();
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const game = g.games.find((x) => x.id === g.selId) ?? null;
  const rsvps = useRsvps(g.gid, game?.id ?? null);
  const [chosenCount, setCount] = useState<number | null>(null);
  const [onlyPaid, setOnlyPaid] = useState(false);
  const [balanced, setBalanced] = useState(true);
  const [benchExtra, setBenchExtra] = useState(true);
  const [keepSquads, setKeepSquads] = useState(true);
  const squads = useSquads(g.gid);
  const [busy, setBusy] = useState(false);

  const going = Object.values(rsvps)
    .filter((r) => r.going)
    .sort((a, b) => a.at - b.at)
    .slice(0, game?.spots === 0 ? Infinity : (game?.spots ?? 14));
  const free = !!game && !(game.price > 0);
  const pool = going.filter((r) => free || !onlyPaid || r.status === "paid");
  const fmt = game?.format ?? g.group.format;
  // sugere quantos times cabem: ex. 14 jogadores no campo de 7 = 2 times; 15 no futsal (5) = 3 times
  const suggested = suggestTeams(pool.length, fmt);
  const count = chosenCount ?? suggested;
  // quem sobra: ex. 18 no campo de 5 = 3 times de 5 e 3 de fora
  const leftover =
    fmt && pool.length >= fmt * 2 ? pool.length - Math.min(count, Math.floor(pool.length / fmt)) * fmt : 0;
  const activeSquads = squads
    .map((s) => s.members.filter((u) => pool.some((r) => r.uid === u)))
    .filter((m) => m.length >= 2);
  // organizador sempre; quem confirmou presença, se o grupo deixar
  const canDraw =
    g.isAdmin ||
    (g.group.playersCanScore !== false &&
      !!rsvps[g.me]?.going &&
      !game?.resultAt);

  const draw = async () => {
    if (!game || pool.length < 2) return toast(t("notEnough"));
    setBusy(true);
    try {
      const { teams, bench } = drawGame(
        pool.map((r) => ({
          uid: r.uid,
          rating: g.ratingOf(r.uid),
          pos: g.members[r.uid]?.pos,
        })),
        {
          teamCount: count,
          teamSize: fmt,
          balanced,
          benchExtra: benchExtra && leftover > 0,
          squads: keepSquads ? activeSquads : [],
        },
      );
      await saveDraw(g.gid, game.id, g.me, teams, bench);
      toast(t("teamsSaved"));
    } catch {
      toast(t("saveError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={{
        padding: 16,
        paddingBottom: 40,
        maxWidth: 720,
        width: "100%",
        alignSelf: "center",
      }}
    >
      <GameChips />
      {!game ? (
        <Card>
          <P muted>{t("noGame")}</P>
        </Card>
      ) : (
        <>
          {canDraw && (
            <Card>
              <H2>{t("drawTitle")}</H2>
              <P muted>{t("drawHint")}</P>
              {!!fmt && (
                <P muted>
                  🥅 {t("formatLabel", { n: fmt })} ·{" "}
                  {t("formatHint", { n: fmt })}
                </P>
              )}
              <Row style={{ justifyContent: "space-between", marginTop: 12 }}>
                <P>{t("numTeams")}</P>
                <Stepper value={count} onChange={setCount} min={2} max={6} />
              </Row>
              {!free && (
                <Row style={{ justifyContent: "space-between", marginTop: 8 }}>
                  <P>{t("onlyPaid")}</P>
                  <Switch
                    value={onlyPaid}
                    onValueChange={setOnlyPaid}
                    trackColor={{ true: brand.green }}
                  />
                </Row>
              )}
              {leftover > 0 && (
                <Row style={{ justifyContent: "space-between", marginTop: 8, flexWrap: "nowrap" }}>
                  <View style={{ flex: 1 }}>
                    <P>{t("benchExtra")}</P>
                    <P muted>{t("benchExtraHint", { n: leftover })}</P>
                  </View>
                  <Switch
                    value={benchExtra}
                    onValueChange={setBenchExtra}
                    trackColor={{ true: brand.green }}
                  />
                </Row>
              )}
              {activeSquads.length > 0 && (
                <Row style={{ justifyContent: "space-between", marginTop: 8 }}>
                  <P>
                    {t("keepSquads")} ({activeSquads.length})
                  </P>
                  <Switch
                    value={keepSquads}
                    onValueChange={setKeepSquads}
                    trackColor={{ true: brand.green }}
                  />
                </Row>
              )}
              <Row style={{ justifyContent: "space-between", marginTop: 8 }}>
                <P>{t("balanced")}</P>
                <Switch
                  value={balanced}
                  onValueChange={setBalanced}
                  trackColor={{ true: brand.green }}
                />
              </Row>
              <P muted style={{ marginTop: 6 }}>
                {t("confirmed")}: {pool.length}
              </P>
              <Btn
                title={game.teams?.length ? t("redraw") : t("drawLive")}
                kind="accent"
                loading={busy}
                disabled={pool.length < 2}
                onPress={draw}
                style={{ marginTop: 12, alignSelf: "flex-start" }}
              />
            </Card>
          )}

          {!game.teams?.length ? (
            <Card>
              <P muted>{t("noTeamsYet")}</P>
            </Card>
          ) : (
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 12,
                marginBottom: 14,
              }}
            >
              {game.teams.map((team, i) => (
                <View
                  key={i}
                  style={{
                    flexGrow: 1,
                    flexBasis: 220,
                    backgroundColor: c.card,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: c.line,
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      backgroundColor: TEAM_COLORS[i % TEAM_COLORS.length],
                      padding: 12,
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{ color: "#fff", fontWeight: "800", fontSize: 18 }}
                    >
                      {t("team", { n: i + 1 })}
                    </Text>
                    {game.stats ? (
                      <Text
                        style={{
                          color: "#fff",
                          fontWeight: "800",
                          fontSize: 24,
                        }}
                      >
                        {game.scores?.[i] ?? 0}
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ padding: 12, gap: 8 }}>
                    {team.map((u) => (
                      <Row key={u} style={{ flexWrap: "nowrap" }}>
                        <Avatar name={g.nameOf(u)} size={30} />
                        <Text
                          style={{ color: c.ink, fontWeight: "600", flex: 1 }}
                          numberOfLines={1}
                        >
                          {g.nameOf(u)}
                          {game.mvp === u ? " ⭐" : ""}
                        </Text>
                        {game.stats?.[u] &&
                        (game.stats[u].goals || game.stats[u].assists) ? (
                          <Text style={{ color: c.mut, fontSize: 13 }}>
                            ⚽{game.stats[u].goals} 🅰️{game.stats[u].assists}
                          </Text>
                        ) : null}
                      </Row>
                    ))}
                    {g.isAdmin && (
                      <P muted>
                        {t("strength", { n: teamStrength(team, g.ratingOf) })}
                      </P>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}

          {!!game.bench?.length && (
            <Card>
              <H2>{t("benchTitle")}</H2>
              {game.bench.map((u) => (
                <Row key={u} style={{ flexWrap: "nowrap", marginTop: 6 }}>
                  <Avatar name={g.nameOf(u)} size={30} />
                  <Text style={{ color: c.ink, fontWeight: "600", flex: 1 }}>{g.nameOf(u)}</Text>
                </Row>
              ))}
            </Card>
          )}
          {!!game.teams?.length && !!game.drawnBy && (
            <P muted style={{ marginBottom: 12 }}>
              🎲 {t("drawnBy", { name: g.nameOf(game.drawnBy) })}
            </P>
          )}

          {!!game.teams?.length &&
            (g.isAdmin ||
              (g.group.playersCanScore !== false && !!rsvps[g.me]?.going)) && (
              <ResultEditor key={game.id + JSON.stringify(game.teams)} />
            )}
          <Squads />
        </>
      )}
    </ScrollView>
  );
}

function ResultEditor() {
  const g = useG();
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const game = g.games.find((x) => x.id === g.selId)!;
  const teams = game.teams ?? [];
  const [scores, setScores] = useState<number[]>(
    teams.map((_, i) => game.scores?.[i] ?? 0),
  );
  const [stats, setStats] = useState<Record<string, PlayerStat>>(
    game.stats ?? {},
  );
  const [mvp, setMvp] = useState<string | undefined>(game.mvp);
  const [busy, setBusy] = useState(false);
  // gols/assistências/craque são opcionais: abertos só se o jogo já tiver
  const hadStats =
    !!game.mvp ||
    Object.values(game.stats ?? {}).some((s) => s.goals || s.assists);
  const [showStats, setShowStats] = useState(hadStats);

  const st = (u: string) => stats[u] ?? { goals: 0, assists: 0 };
  const setSt = (u: string, k: keyof PlayerStat, v: number) =>
    setStats({ ...stats, [u]: { ...st(u), [k]: v } });

  const save = async () => {
    setBusy(true);
    try {
      const clean: Record<string, PlayerStat> = {};
      teams.flat().forEach((u) => (clean[u] = st(u)));
      await saveResult(
        g.gid,
        game.id,
        g.me,
        showStats ? { scores, stats: clean, mvp: mvp ?? null } : { scores },
      );
      toast(t("resultSaved"));
    } catch {
      toast(t("saveError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <H2>{t("resultTitle")}</H2>
      {!!game.resultAt && !!game.resultBy && (
        <P muted>{t("resultBy", { name: g.nameOf(game.resultBy) })}</P>
      )}
      <Text style={{ color: c.ink, fontWeight: "700", marginTop: 6 }}>
        {t("score")}
      </Text>
      {teams.map((_, i) => (
        <Row key={i} style={{ justifyContent: "space-between", marginTop: 6 }}>
          <P>{t("team", { n: i + 1 })}</P>
          <Stepper
            value={scores[i] ?? 0}
            onChange={(v) => setScores(scores.map((s, j) => (j === i ? v : s)))}
          />
        </Row>
      ))}
      {!showStats ? (
        <Btn
          small
          kind="ghost"
          title={t("addStats")}
          onPress={() => setShowStats(true)}
          style={{ marginTop: 14, alignSelf: "flex-start" }}
        />
      ) : (
        <>
          <Row
            style={{
              marginTop: 16,
              justifyContent: "flex-end",
              gap: 26,
              paddingRight: 4,
            }}
          >
            <Text style={{ color: c.mut, fontWeight: "700" }}>
              {t("goals")}
            </Text>
            <Text style={{ color: c.mut, fontWeight: "700" }}>
              {t("assists")}
            </Text>
          </Row>
          {teams.flat().map((u) => (
            <View
              key={u}
              style={{
                paddingVertical: 8,
                borderBottomWidth: 1,
                borderBottomColor: c.line,
              }}
            >
              <Row style={{ justifyContent: "space-between" }}>
                <Pressable
                  onPress={() => setMvp(mvp === u ? undefined : u)}
                  style={{
                    flex: 1,
                    minWidth: 120,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    minHeight: 36,
                  }}
                >
                  <Text style={{ fontSize: 16, opacity: mvp === u ? 1 : 0.25 }}>
                    ⭐
                  </Text>
                  <Text
                    style={{ color: c.ink, fontWeight: "600" }}
                    numberOfLines={1}
                  >
                    {g.nameOf(u)}
                  </Text>
                </Pressable>
                <Row style={{ flexWrap: "nowrap", gap: 12 }}>
                  <Stepper
                    value={st(u).goals}
                    onChange={(v) => setSt(u, "goals", v)}
                  />
                  <Stepper
                    value={st(u).assists}
                    onChange={(v) => setSt(u, "assists", v)}
                  />
                </Row>
              </Row>
            </View>
          ))}
          <P muted style={{ marginTop: 8 }}>
            ⭐ = {t("mvp")}
          </P>
        </>
      )}
      <Btn
        title={t("saveResult")}
        kind="accent"
        loading={busy}
        onPress={save}
        style={{ marginTop: 12, alignSelf: "flex-start" }}
      />
    </Card>
  );
}
