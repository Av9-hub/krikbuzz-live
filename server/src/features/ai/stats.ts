import { economy, strikeRate, teams, type Match } from "../cricket/cricket.js";

export const batting = [
  "runs",
  "balls",
  "fours",
  "sixes",
  "strikeRate",
  "status",
] as const;
export const bowling = [
  "wickets",
  "economy",
  "legalBalls",
  "conceded",
  "maidens",
] as const;
export const metrics = [...batting, ...bowling] as const;
export type Metric = (typeof metrics)[number];
export type Filter = { metric: Metric; operator: string; value: number };
export type Scope = { innings?: 1 | 2; team?: string };
export interface StatsQuery {
  op:
    | "get"
    | "compare"
    | "highest"
    | "lowest"
    | "sum"
    | "count"
    | "average"
    | "list";
  metric: Metric;
  players: string[];
  filter?: Filter;
  limit?: number;
}

export function statistics(
  state: Match,
  scope: Scope,
  query: StatsQuery,
  maidens?: Map<string, number>,
) {
  const { op, metric, players, filter, limit = 1 } = query;
  const bowlingMetric = bowling.some((m) => m === metric);
  if (filter && bowlingMetric !== bowling.some((m) => m === filter.metric))
    return;
  if (metric === "status" && !["get", "compare", "list", "count"].includes(op))
    return;
  if (
    (op === "get" && players.length !== 1) ||
    (op === "compare" && players.length < 2)
  )
    return;
  if (op === "sum" && ["economy", "strikeRate"].includes(metric)) return;
  const sides = state.firstInnings
    ? [state.firstInnings, state.current]
    : [state.current];
  const rows = [];
  for (const [index, side] of sides.entries()) {
    if (scope.innings && index + 1 !== scope.innings) continue;
    if (
      scope.team &&
      (bowlingMetric ? teams[1 - index].name : side.team) !== scope.team
    )
      continue;
    if (bowlingMetric) {
      for (const b of side.bowlers) {
        if (!b.legalBalls && !b.runs) continue;
        rows.push({
          name: b.name,
          wickets: b.wickets,
          legalBalls: b.legalBalls,
          conceded: b.runs,
          economy: economy(b.runs, b.legalBalls),
          maidens: maidens?.get(b.name) ?? 0,
        });
      }
    } else {
      for (const [i, b] of side.batters.entries()) {
        if (!b.balls && !b.out && i !== side.striker && i !== side.nonStriker)
          continue;
        if (
          !b.balls &&
          !b.out &&
          metric !== "status" &&
          !players.includes(b.name)
        )
          continue;
        rows.push({
          name: b.name,
          runs: b.runs,
          balls: b.balls,
          fours: b.fours,
          sixes: b.sixes,
          strikeRate: strikeRate(b.runs, b.balls),
          status: Number(b.out),
        });
      }
    }
  }
  const selected = rows.filter(
    (r) => !players.length || players.includes(r.name),
  );
  if (players.some((name) => !selected.some((row) => row.name === name)))
    return;
  const values = selected.flatMap((row) => {
    if (filter) {
      const n = row[filter.metric];
      if (n == null || !matches(n, filter)) return [];
    }
    const value = row[metric];
    return value == null ? [] : [{ name: row.name, value }];
  });
  if (!values.length || (players.length && values.length !== players.length))
    return;
  const label = metric.replace(/[A-Z]/g, (c) => " " + c.toLowerCase());
  const format = (n: number) =>
    metric === "status"
      ? n
        ? "out"
        : "not out"
      : ["strikeRate", "economy"].includes(metric)
        ? n.toFixed(2)
        : String(n);
  const describe = (v: { name: string; value: number }) =>
    v.name + " " + format(v.value);
  if (op === "count")
    return (
      values.length +
      " " +
      (bowlingMetric ? "bowler" : "batter") +
      (values.length === 1 ? "" : "s") +
      "."
    );
  if (op === "sum" || op === "average") {
    const sum = values.reduce((total, row) => total + row.value, 0);
    return (
      (op === "sum" ? "Total " : "Mean ") +
      label +
      ": " +
      (op === "sum" ? sum : (sum / values.length).toFixed(2)) +
      "."
    );
  }
  if (op === "highest" || op === "lowest") {
    values.sort((a, b) =>
      op === "highest" ? b.value - a.value : a.value - b.value,
    );
    const best = values[0].value;
    if (op === "highest" && metric === "wickets" && best === 0)
      return "No bowler has taken a wicket yet.";
    const heading = (op === "highest" ? "Highest " : "Lowest ") + label + ": ";
    const cutoff = values[Math.min(values.length, limit) - 1].value;
    const ranked = values.filter((v, i) => i < limit || v.value === cutoff);
    if (limit > 1) return heading + ranked.map(describe).join(", ") + ".";
    return (
      heading +
      ranked.map((r) => r.name).join(", ") +
      " (" +
      format(best) +
      (metric === "economy" ? " runs per over" : "") +
      ")."
    );
  }
  return (
    label.charAt(0).toUpperCase() +
    label.slice(1) +
    ": " +
    values.map(describe).join(", ") +
    "."
  );
}

function matches(n: number, { operator, value }: Filter) {
  switch (operator) {
    case ">":
      return n > value;
    case ">=":
      return n >= value;
    case "<":
      return n < value;
    case "<=":
      return n <= value;
    case "=":
      return n === value;
    default:
      return false;
  }
}
