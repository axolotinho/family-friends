import test from "node:test";
import assert from "node:assert/strict";
import { manage, participant, gameView } from "./auction.js";
function setup(settings) {
  const r = { s: { name: "Gabi" } };
  manage(r, "games");
  manage(r, "auction");
  const players = ["Ana", "Leo"].map(
    (name) => participant(r, r.game.code, "join", name).secret,
  );
  manage(r, "setup", settings);
  manage(r, "start");
  return { r, players };
}
test("180 lotes sem repetição, sigilo, empate, lance duplicado", () => {
  const { r, players } = setup({ total: 180, seconds: 0 });
  const ids = new Set();
  for (let i = 0; i < 180; i++) {
    const g = gameView(r, true);
    assert.equal(g.price, undefined);
    assert.equal(g.remaining, null);
    ids.add(g.item.id);
    assert.equal(participant(r, players[0], "state").item, undefined);
    const bid = { cents: 2600, roundId: g.roundId };
    participant(r, players[0], "bid", bid);
    assert.throws(() => participant(r, players[0], "bid", bid));
    participant(r, players[1], "bid", bid);
    manage(r, "bid", bid);
    assert.equal(gameView(r, true).winners.length, 3);
    manage(r, "advance", g.roundId);
  }
  assert.equal(ids.size, 180);
  assert.equal(gameView(r, true).phase, "final");
  assert.equal(gameView(r, true).people[0].score, 180);
});
test("tempo, tema e ranking desativado", () => {
  const { r, players } = setup({ theme: "Animais", seconds: 10, rank: false });
  assert.equal(gameView(r, true).item.tema, "Animais");
  r.game.until = Date.now() - 1;
  assert.throws(() =>
    participant(r, players[0], "bid", { cents: 1, roundId: r.game.roundId }),
  );
  const result = gameView(r, true);
  assert.deepEqual(result.winners, []);
  assert.equal(result.people[0].score, undefined);
});

test("o proprietário entra sozinho, joga e permanece na próxima partida", () => {
  const r = { s: { name: "Gabi" } };
  manage(r, "games");
  manage(r, "auction");
  assert.equal(r.game.people.length, 1);
  assert.throws(() => manage(r, "kick", "host"));
  assert.throws(() => participant(r, r.game.code, "join", "gabi"));
  manage(r, "setup", { total: 1, seconds: 0 });
  manage(r, "start");
  manage(r, "bid", { roundId: r.game.roundId, cents: 100 });
  assert.deepEqual(gameView(r, true).winners, ["Gabi"]);
  manage(r, "advance", r.game.roundId);
  manage(r, "again");
  assert.equal(r.game.people[0].name, "Gabi");
  assert.equal(r.game.people[0].score, 0);
  assert.equal(r.game.people[0].bid, null);
});
import { ageOn } from "./auction.js";
test("idade na véspera, aniversário e virada do ano", () => {
  assert.equal(ageOn("1996-06-01", "2026-05-31"), 29);
  assert.equal(ageOn("1996-06-01", "2026-06-01"), 30);
  assert.equal(ageOn("1962-12-31", "2027-01-01"), 64);
});
test("Etarismo mantém os palpites em segredo até revelar o resultado", () => {
  const r = { s: { name: "Nina" } };
  manage(r, "games");
  manage(r, "age");
  const key = participant(r, r.game.code, "join", "Lia").secret;
  manage(r, "setup", { total: 60, seconds: 0 });
  manage(r, "start");
  const ids = new Set();
  for (let i = 0; i < 60; i++) {
    const g = gameView(r, true);
    ids.add(g.item.id);
    assert.equal(g.item.nascimento, undefined);
    assert.equal(g.price, undefined);
    const roundId = g.roundId,
      years = r.game.item.valor;
    assert.throws(() => manage(r, "bid", { years: 130, roundId }));
    manage(r, "bid", { years, roundId });
    assert.equal(gameView(r, true).people[0].bid, true);
    assert.equal(gameView(r, false).people[0].bid, years * 100);
    assert.equal(participant(r, key, "state").item, undefined);
    participant(r, key, "bid", { roundId, years: years + 1 });
    assert.deepEqual(gameView(r, true).winners, ["Nina"]);
    assert.equal(gameView(r, true).price, years);
    manage(r, "advance", roundId);
  }
  assert.equal(ids.size, 60);
  assert.equal(gameView(r, true).phase, "final");
});
import { readFileSync, existsSync } from "node:fs";
test("os oito temas do Leilão e os dois grupos de Etarismo têm imagens locais", () => {
  for (const [kind, groups, n] of [
    ["leilao", 8, 20],
    ["etarismo", 2, 30],
  ]) {
    const rows = JSON.parse(readFileSync(kind + ".json", "utf8"));
    assert.equal(
      new Set(rows.map((x) => x.id)).size,
      kind === "leilao" ? 180 : groups * n,
    );
    const themes = new Set(rows.map((x) => x.tema));
    assert.equal(themes.size, groups);
    for (const theme of themes)
      assert.equal(
        rows.filter((x) => x.tema === theme).length,
        theme === "Mercado" ? 40 : n,
      );
    for (const row of rows) assert.ok(existsSync("imagens/" + row.imagem));
  }
});

for (const [kind, count] of [
  ["movies", 40],
  ["records", 60],
]) {
  test(
    kind +
      " • catálogo completo, fotos, palpites ocultos e desempate por distância",
    () => {
      const r = { s: { name: "Gabi" } };
      manage(r, "games");
      manage(r, kind);
      const key = participant(r, r.game.code, "join", "Lu").secret;
      manage(r, "setup", { total: count, seconds: 0 });
      manage(r, "start");
      const ids = new Set();
      for (let i = 0; i < count; i++) {
        const g = gameView(r, true),
          roundId = g.roundId;
        ids.add(g.item.id);
        assert.ok(g.item.descricao && existsSync("imagens/" + g.item.imagem));
        assert.equal(g.item.valor, undefined);
        const cents = Math.round(r.game.item.valor * 100);
        if (kind === "movies")
          assert.throws(() => manage(r, "bid", { roundId, cents: 198420 }));
        participant(r, key, "bid", { roundId, cents: cents - 100 });
        assert.equal(gameView(r, false).people[1].bid, true);
        manage(r, "bid", { roundId, cents });
        assert.deepEqual(gameView(r, true).winners, ["Gabi"]);
        assert.equal(gameView(r, true).price, cents / 100);
        manage(r, "advance", roundId);
      }
      assert.equal(ids.size, count);
      assert.equal(gameView(r, true).phase, "final");
    },
  );
}
test("estouro • valor menor que −89,2 vale, valor maior não vale", () => {
  const r = { s: { name: "Gabi" } };
  manage(r, "games");
  manage(r, "records");
  const key = participant(r, r.game.code, "join", "Lu").secret;
  manage(r, "setup", { limit: true, theme: "Animais e natureza", total: 60 });
  assert.equal(r.game.total, 7);
  manage(r, "start");
  r.game.item = r.game.deck.find((x) => x.id === 18);
  const { roundId } = r.game;
  manage(r, "bid", { roundId, cents: -9000 });
  participant(r, key, "bid", { roundId, cents: -8910 });
  assert.deepEqual(gameView(r, true).winners, ["Gabi"]);
});
test("Leilão combina Mercado com Carros e respeita o limite do conjunto", () => {
  const r = { s: { name: "Ana" } };
  manage(r, "games");
  manage(r, "auction");
  const toggle = (toggleTheme) => manage(r, "setup", { toggleTheme });
  assert.throws(() => toggle("inválido"));
  toggle("Mercado");
  toggle("Carros");
  manage(r, "setup", { total: 180 });
  assert.equal(r.game.total, 60);
  toggle("Mercado");
  assert.equal(r.game.total, 20);
  manage(r, "setup", { theme: "Misturado" });
  assert.equal(r.game.maxRounds, 180);
  toggle("Mercado");
  toggle("Carros");
  manage(r, "setup", { total: 60 });
  manage(r, "start");
  assert.equal(new Set(r.game.deck.map((x) => x.id)).size, 60);
  assert.ok(r.game.deck.every((x) => ["Mercado", "Carros"].includes(x.tema)));
});
