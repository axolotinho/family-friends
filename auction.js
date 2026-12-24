import { readFileSync } from "node:fs";
import { randomUUID, randomInt } from "node:crypto";
const must = (ok, msg = "Ação indisponível nesta etapa") => {
  if (!ok) throw Error(msg);
};
const nameOf = (v) =>
  String(v || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 18);
export function ageOn(birth, day) {
  const years = Number(day.slice(0, 4)) - Number(birth.slice(0, 4));
  return years - Number(day.slice(5) < birth.slice(5));
}
const brasilia = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const kinds = [
  "auction",
  "age",
  "movies",
  "records",
  "weight",
  "wealth",
  "clt",
];
export function savedHistory(input) {
  return Object.fromEntries(
    kinds.map((k) => [
      k,
      Array.isArray(input?.[k])
        ? [...new Set(input[k].filter(Number.isSafeInteger))]
        : [],
    ]),
  );
}
function remaining(r, kind) {
  const used = new Set(r.history?.[kind]);
  return catalog(kind).filter((x) => !used.has(x.id));
}
function refreshLobby(r) {
  const g = r.game;
  const counts = { Misturado: 0 },
    used = new Set(r.history?.[g.kind]);
  for (const row of catalog(g.kind)) {
    counts[row.tema] ??= 0;
    if (!used.has(row.id)) {
      counts[row.tema]++;
      counts.Misturado++;
    }
  }
  g.counts = counts;
  g.maxRounds = g.themes.length
    ? g.themes.reduce((n, t) => n + counts[t], 0)
    : counts.Misturado;
  g.total = Math.min(g.total || 5, g.maxRounds);
}
// Faixas sobrepostas ou empatadas não têm resposta inequívoca.
const beats = (a, b) =>
  (a.minimo ?? a.valor) > (b.semTeto ? Infinity : (b.maximo ?? b.valor));
const duel = (kind) => kind === "wealth" || kind === "clt";
function catalog(kind) {
  if (kind === "weight")
    return JSON.parse(readFileSync("quilomania.json", "utf8"));
  if (duel(kind)) {
    const people = JSON.parse(
        readFileSync(kind === "clt" ? "clt.json" : "fortuna.json", "utf8"),
      ),
      pairs = [];
    for (const a of people)
      for (const b of people)
        if (a.id < b.id && (beats(a, b) || beats(b, a)))
          pairs.push({
            id: a.id * 1000 + b.id,
            tema:
              a.pais === b.pais
                ? a.pais
                : kind === "clt"
                  ? "Áreas diferentes"
                  : "Brasil × Mundo",
            choices: [a, b],
          });
    return pairs;
  }

  if (kind === "movies" || kind === "records")
    return JSON.parse(
      readFileSync(
        kind === "movies" ? "cinefilo.json" : "recordes.json",
        "utf8",
      ),
    );
  if (kind === "age") return JSON.parse(readFileSync("etarismo.json", "utf8"));

  const all = JSON.parse(readFileSync("leilao.json", "utf8"));
  must(
    all.every(
      (x) =>
        Number.isFinite(x.valor) && x.valor > 0 && typeof x.imagem === "string",
    ),
    "Confira os valores de leilao.json",
  );
  return all;
}
function reveal(g) {
  const bids = g.people.filter(
    (p) =>
      p.bid != null && (!g.limit || p.bid <= Math.round(g.item.valor * 100)),
  );
  const gap = (p) => Math.abs(p.bid - Math.round(g.item.valor * 100));
  const best = Math.min(...bids.map(gap));
  g.winners = bids
    .filter((p) => (duel(g.kind) ? gap(p) === 0 : gap(p) === best))
    .map((p) => {
      p.score++;
      return p.name;
    });
  g.phase = "result";
  g.until = null;
}
function open(r) {
  const g = r.game;
  g.item = g.deck[g.round++];
  r.history ??= savedHistory();
  r.history[g.kind].push(g.item.id);
  r.rev = (r.rev || 0) + 1;
  if (duel(g.kind)) {
    if (randomInt(2)) g.item.choices.reverse();
    const [a, b] = g.item.choices;
    g.item.valor = beats(a, b) ? 1 : 2;
  }
  if (g.kind === "age") {
    g.item.valor = ageOn(g.item.nascimento, brasilia.format(new Date()));
  }
  g.roundId = randomUUID();
  g.people.forEach((p) => {
    p.bid = null;
    p.at = null;
  });
  g.phase = "bid";
  g.winners = [];
  g.until = g.seconds ? Date.now() + 1000 * g.seconds : null;
}
function tick(g) {
  if (
    g.phase === "bid" &&
    ((g.until && Date.now() >= g.until) || g.people.every((p) => p.bid != null))
  )
    reveal(g);
}
function view(g, role, me) {
  tick(g);
  const { phase, round, roundId, total, rank, theme, seconds, until, winners } =
    g;
  const data = {
    kind: g.kind,
    ...(duel(g.kind) && g.item
      ? {
          names: g.item.choices.map((x) => x.nome),
          bios: g.item.choices.map((x) => x.descricao),
        }
      : {}),
    limit: g.limit,
    unit: g.item?.unidade,
    digits: g.item?.casas,
    ...(phase === "lobby" && role === "owner"
      ? { counts: g.counts, themes: g.themes, maxRounds: g.maxRounds }
      : {}),
    phase,
    round,
    roundId,
    total,
    rank,
    theme,
    seconds,
    remaining: until
      ? Math.max(0, Math.ceil((until - Date.now()) / 1000))
      : null,
  };
  if (me)
    return {
      ...data,
      me: me.name,
      bid: me.bid,
      won: winners?.includes(me.name),
    };
  data.people = g.people.map(({ id, name, bid, at, score }) => ({
    id,
    name,
    bid:
      g.kind !== "auction" &&
      phase === "bid" &&
      bid != null &&
      !(role === "owner" && id === "host")
        ? true
        : bid,
    at,
    score: rank ? score : undefined,
  }));
  if (phase === "lobby") data.code = g.code;
  if (phase === "result" || phase === "final") {
    data.winners = winners;
    data.price = g.item.valor;
    if (g.kind === "age") data.born = g.item.nascimento;
  }
  if (role === "tv" && g.item) {
    const { id, nome, descricao, imagem, tema, foco, zoom } = g.item;
    data.item = { id, nome, descricao, imagem, tema, foco, zoom };
    if (duel(g.kind))
      data.item.choices = g.item.choices.map(
        ({ nome, imagem, valor, ano, fonte, faixa, cbo, descricao }) => ({
          descricao,
          nome,
          imagem,
          ...(phase === "result" ? { valor, ano, fonte, faixa, cbo } : {}),
        }),
      );
  }
  return data;
}
export function gameView(r, tv) {
  return r.game ? view(r.game, tv ? "tv" : "owner") : null;
}
export function participant(r, secret, a, v) {
  const g = r.game;
  must(g, "Partida encerrada.");
  if (secret === g.code) {
    must(g.phase === "lobby", "As inscrições estão fechadas.");
    if (a === "state") return { phase: "join", kind: g.kind };
    must(a === "join");
    const name = nameOf(v);
    must(name, "Informe seu nome");
    must(g.people.length < 40, "Sala cheia");
    must(
      !g.people.some((p) => p.name.toLowerCase() === name.toLowerCase()),
      "Esse nome já está em uso",
    );
    const p = {
      name,
      id: randomUUID(),
      secret: randomUUID(),
      bid: null,
      score: 0,
    };
    g.people.push(p);
    return { secret: p.secret };
  }
  const p = g.people.find((x) => x.secret === secret);
  must(p, "Acesso encerrado ou jogador removido.");
  tick(g);
  if (a === "bid") {
    placeBid(g, p, v);
  } else must(a === "state");
  return view(g, "player", p);
}
function placeBid(g, p, v) {
  must(
    g.phase === "bid" && g.roundId === v.roundId && p.bid == null,
    g.kind !== "auction" ? "Palpites encerrados" : "Lance encerrado",
  );
  if (duel(g.kind)) must([100, 200].includes(v.cents), "Escolha A ou B.");
  else if (g.kind === "movies")
    must(
      Number.isInteger(v.cents) &&
        v.cents % 100 === 0 &&
        v.cents >= 188800 &&
        v.cents <= new Date().getFullYear() * 100,
      "Digite o ano de lançamento com quatro algarismos.",
    );
  else if (g.kind === "records")
    must(
      Number.isSafeInteger(v.cents) && Math.abs(v.cents) <= 99999999999,
      "Digite um valor válido.",
    );
  else if (g.kind === "age")
    must(
      Number.isInteger(v.years) && v.years >= 1 && v.years <= 120,
      "Digite uma idade de 1 a 120 anos.",
    );
  else
    must(
      Number.isSafeInteger(v.cents) && v.cents > 0 && v.cents <= 99999999999999,
      "Confira o valor",
    );
  p.bid = g.kind === "age" ? v.years * 100 : v.cents;
  p.at = Date.now();
  tick(g);
}
export function manage(r, a, v) {
  const g = r.game;
  if (a === "games") {
    r.s.showQR = false;
    r.game = { phase: "waiting", people: [] };
    return;
  }
  if (a === "leaveGame") {
    r.game = null;
    return;
  }
  must(g);
  tick(g);
  if (a === "resetSeen") {
    must(g.phase === "lobby" && v === g.kind);
    r.history ??= savedHistory();
    r.history[g.kind] = [];
    r.rev = (r.rev || 0) + 1;
    refreshLobby(r);
    return;
  }
  if (kinds.includes(a)) {
    const counts = {};
    r.game = {
      phase: "lobby",
      kind: a,
      counts,
      limit: false,
      people: [{ id: "host", name: r.s.name, bid: null, score: 0 }],
      code: randomUUID(),
      round: 0,
      total: 5,
      rank: true,
      theme: "Misturado",
      themes: [],
      maxRounds: 0,
      seconds: 30,
    };
    refreshLobby(r);
    return;
  }
  if (a === "bid") {
    const host = g.people.find((p) => p.id === "host");
    must(host);
    placeBid(g, host, v);
    return;
  }
  if (a === "kick") {
    must(v !== "host", "O proprietário permanece no jogo.");
    g.people = g.people.filter((p) => p.id !== v);
    tick(g);
    return;
  }
  if (a === "setup") {
    must(g.phase === "lobby");
    const options = { ...g, total: g.total || 5, ...v };
    let themes = g.themes;
    const valid = (key) =>
      typeof key === "string" && Object.hasOwn(g.counts, key);
    if (v.toggleTheme !== undefined) {
      const key = v.toggleTheme;
      must(g.kind === "auction" && key !== "Misturado" && valid(key));
      themes = themes.includes(key)
        ? themes.filter((t) => t !== key)
        : [...themes, key];
    } else if (v.theme !== undefined) {
      must(valid(v.theme));
      themes = v.theme === "Misturado" ? [] : [v.theme];
    }
    must(
      Number.isInteger(options.seconds) &&
        options.seconds >= 0 &&
        options.seconds <= 600,
    );
    must(
      Number.isInteger(options.total) &&
        options.total >= 1 &&
        typeof options.rank === "boolean",
    );
    if (g.kind === "records" && typeof options.limit === "boolean")
      g.limit = options.limit;
    g.themes = themes;
    g.theme =
      themes.length > 1 ? themes.length + " temas" : themes[0] || "Misturado";
    g.maxRounds = themes.length
      ? themes.reduce((n, t) => n + g.counts[t], 0)
      : g.counts.Misturado;
    g.rank = options.rank;
    g.seconds = options.seconds;
    g.total = Math.min(options.total, g.maxRounds);
    return;
  }
  if (a === "start") {
    must(
      g.phase === "lobby" && g.people.length,
      "Aguarde pelo menos um jogador",
    );
    must(g.total > 0, "Não há itens inéditos nessa seleção.");
    g.deck = remaining(r, g.kind).filter(
      (x) => !g.themes.length || g.themes.includes(x.tema),
    );
    must(
      g.deck.length >= g.total,
      "Itens inéditos insuficientes. Reduza as rodadas.",
    );
    for (let i = g.deck.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [g.deck[i], g.deck[j]] = [g.deck[j], g.deck[i]];
    }
    open(r);
    return;
  }
  if (a === "reveal") {
    must(g.phase === "bid");
    reveal(g);
    return;
  }
  if (a === "advance") {
    must(g.phase === "result" && g.roundId === v);
    if (g.round < g.total) open(r);
    else g.phase = "final";
    return;
  }
  if (a === "again") {
    must(g.phase === "final");
    g.round = 0;
    g.item = null;
    g.phase = "lobby";
    refreshLobby(r);
    g.people.forEach((p) => {
      p.score = 0;
      p.bid = null;
    });
    return;
  }
  must(false);
}
