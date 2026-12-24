import BeatFrame from "./BeatFrame";
import { useState, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  BriefcaseBusiness,
  Gavel,
  Weight,
  Coins,
  Refrigerator,
  Film,
  Trophy,
  Car,
  Sparkles,
  Clapperboard,
  Landmark,
  ShoppingCart,
  Gem,
  Monitor,
  PawPrint,
  Music2,
  X,
} from "lucide-react";
import "./games.css";
const topics = [
  "Misturado",
  "Arte e história",
  "Mercado",
  "Luxo",
  "Eletrônicos",
  "Animais",
  "Música",
  "Carros",
  "Beleza",
];
const duel = (g) => ["wealth", "clt"].includes(g.kind);
const question = (g) =>
  g.kind === "clt"
    ? "Qual profissão tem o maior piso salarial?"
    : "Quem tem a maior fortuna?";
const isAge = (g) => g.kind === "age";
const title = (g) =>
  ({
    movies: "Cinéfilo",
    weight: "Quilomania",
    wealth: "Fortuna",
    clt: "CLT",
    records: "Recordes",
    age: "Etarismo",
    auction: "Leilão",
  })[g.kind];
const quiz = (g) => g.kind !== "auction";
const answer = (g, value) => {
  if (duel(g)) return g.names[value - 1];
  if (g.kind === "records" || g.kind === "weight")
    return (
      value.toLocaleString("pt-BR", {
        minimumFractionDigits:
          g.phase === "result" && value === g.price ? g.digits || 0 : 0,
        maximumFractionDigits: 2,
      }) +
      " " +
      g.unit
    );
  if (g.kind === "movies") return String(value);
  return isAge(g) ? value + " anos" : cash(value);
};
const cash = (n) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const QR = ({ link }) => (
  <a className="scan" href={link} target="_blank" rel="noreferrer">
    <QRCodeSVG value={link} level="M" size={340} fgColor="#111111" />
  </a>
);
export function RequestQR({ link }) {
  return (
    <section className="cornerQR">
      <QR link={link} />
      <b>Peça uma música</b>
    </section>
  );
}
function Art({ item }) {
  const [broken, set] = useState(false);
  return (
    <div className="art">
      {item.imagem && !broken ? (
        <img
          key={item.imagem}
          src={"/imagens/" + encodeURIComponent(item.imagem)}
          alt={item.nome}
          style={{ "--face": item.foco, "--zoom": item.zoom || 1 }}
          onError={() => set(true)}
        />
      ) : (
        <b>{item.nome}</b>
      )}
    </div>
  );
}
function Duel({ g }) {
  const result = g.phase === "result";
  return (
    <section
      className={
        "duel" + (result ? " revealed" : "") + (g.kind === "clt" ? " jobs" : "")
      }
    >
      <h2>{question(g)}</h2>
      <div>
        {g.item.choices.map((c, i) => (
          <article
            className={result && g.price === i + 1 ? "won" : ""}
            key={c.nome}
          >
            <img src={"/imagens/" + c.imagem} alt={c.nome} />
            <b>
              {result && g.price === i + 1 ? "★" : i ? "B" : "A"} · {c.nome}
            </b>
            <span>{c.descricao}</span>
            {result && (
              <>
                <strong>
                  {g.kind === "clt"
                    ? cash(c.valor)
                    : c.faixa ||
                      "R$ " +
                        (c.valor >= 1000
                          ? c.valor / 1000
                          : c.valor
                        ).toLocaleString("pt-BR", {
                          maximumFractionDigits: 3,
                        }) +
                        (c.valor >= 1000 ? " bi" : " mi")}
                </strong>
                <small>
                  {g.kind === "clt" ? "CBO " + c.cbo : c.fonte + " · " + c.ano}
                </small>
              </>
            )}
          </article>
        ))}
      </div>
      <small>
        {g.kind === "clt"
          ? "Piso mensal de referência · Portal Salário · dez/2026"
          : "Patrimônio estimado · US$ 1 = R$ 5 no jogo"}
      </small>
      {result && (
        <b>
          {g.winners.length ? "★ " + g.winners.join(" e ") : "Ninguém acertou"}
        </b>
      )}
    </section>
  );
}
function Scores({ people }) {
  const sorted = [...people].sort((a, b) => b.score - a.score);
  return (
    <div className="scores">
      {sorted.map((p) => (
        <div key={p.id}>
          <b>{1 + sorted.findIndex((x) => x.score === p.score)}º</b> {p.name}{" "}
          <strong>{p.score} pt</strong>
        </div>
      ))}
    </div>
  );
}
function clock(g) {
  return g.remaining == null ? "Sem limite" : g.remaining + " s";
}
function BidStrip({ bids, g }) {
  const [page, change] = useState(0);
  const pages = Math.ceil(bids.length / 4);
  useEffect(() => {
    change(0);
    if (pages > 1) {
      const timer = setInterval(() => change((p) => (p + 1) % pages), 3000);
      return () => clearInterval(timer);
    }
  }, [bids.length, pages]);
  return (
    <div className="bids">
      {bids.slice(page * 4, page * 4 + 4).map((p) => (
        <div
          className={g.winners?.includes(p.name) ? "won" : ""}
          key={p.id + g.roundId}
        >
          <span>{p.name}</span>
          {quiz(g) && g.phase === "bid" ? "✓" : answer(g, p.bid / 100)}
        </div>
      ))}
    </div>
  );
}
export function Board({ g, owner, url, tempo }) {
  const { phase, item, people, rank, round, total } = g;
  const age = quiz(g);
  const theme =
    g.kind === "weight"
      ? 12
      : duel(g)
        ? 13
        : item?.tema === "Eletrodomésticos"
          ? 14
          : g.kind === "movies"
            ? 10
            : g.kind === "records"
              ? 11
              : age && g.kind === "age"
                ? 9
                : topics.indexOf(item?.tema);
  const Motif = [
    Gavel,
    Landmark,
    ShoppingCart,
    Gem,
    Monitor,
    PawPrint,
    Music2,
    Car,
    Sparkles,
    Clapperboard,
    Film,
    Trophy,
    Weight,
    g.kind === "clt" ? BriefcaseBusiness : Coins,
    Refrigerator,
  ][Math.max(0, theme)];
  const bids = people.filter((p) => p.bid != null).sort((a, b) => b.at - a.at);
  return (
    <section className={"board theme" + theme}>
      <div className="texture">
        {Array.from({ length: 100 }, (_, i) => (
          <Motif key={i} />
        ))}
      </div>
      <BeatFrame tempo={tempo} />
      {phase === "waiting" ? (
        <h1>Aguardando o sinal do {owner}</h1>
      ) : phase === "lobby" ? (
        <div className="inviteTV">
          <div className="eyebrow">
            {g.kind === "weight"
              ? "Quanto pesa?"
              : duel(g)
                ? question(g)
                : g.kind === "movies"
                  ? "Adivinhe o ano de lançamento"
                  : g.kind === "records"
                    ? "Qual é a marca?"
                    : age
                      ? "Adivinhe a idade de hoje"
                      : "Descubra o valor disso"}
          </div>
          <h1>{title(g)}</h1>
          <section className="cornerQR">
            <QR link={url("play", g.code)} />
            <b>Entre no jogo</b>
          </section>
          <b>{people.length} na sala</b>
          <p>
            {!total ? (
              g.kind === "auction" ? (
                "Todos os lotes desta seleção já apareceram."
              ) : (
                "Todas as rodadas desta seleção já apareceram."
              )
            ) : (
              <>
                {g.theme} · {total} rodada{total === 1 ? "" : "s"} ·{" "}
                {g.seconds ? g.seconds + " s" : "Sem limite"}
              </>
            )}
          </p>
        </div>
      ) : phase === "final" ? (
        <div className="final">
          <Motif size={54} />
          <h1>{rank ? "Placar final" : "Fim da partida"}</h1>
          {rank && <Scores people={people} />}
        </div>
      ) : (
        <div className="lot">
          <div className="eyebrow">
            {item.tema} · {round} / {total} ·{" "}
            {phase === "bid"
              ? clock(g)
              : age
                ? "Resultado"
                : bids.length
                  ? "Vendido!"
                  : "Encerrado"}
          </div>
          {duel(g) ? (
            <Duel g={g} />
          ) : (
            <div className="showcase">
              <Art key={item.id} item={item} />
              <div className="clue">
                <h1>{item.nome}</h1>
                <p>
                  {isAge(g)
                    ? phase === "result"
                      ? "Nascimento em " + g.born.split("-").reverse().join("/")
                      : "Quantos anos tem hoje?"
                    : item.descricao}
                </p>
                {phase === "result" ? (
                  <>
                    <strong>{answer(g, g.price)}</strong>
                    <b>
                      {g.limit && bids.length && !g.winners.length
                        ? "Todos estouraram"
                        : g.winners.length
                          ? "★ " + g.winners.join(" e ")
                          : age
                            ? "Sem palpites"
                            : "Sem lances"}
                    </b>
                  </>
                ) : (
                  <b>
                    {bids.length} de {people.length}{" "}
                    {age ? "palpites" : "lances"}
                  </b>
                )}
                {g.kind === "weight" ? (
                  <small>
                    Peso de referência em {g.unit} · Vence o palpite mais
                    próximo.
                  </small>
                ) : g.kind === "movies" ? (
                  <small>Em que ano o filme estreou?</small>
                ) : g.kind === "records" ? (
                  <small>
                    Responda em {g.unit} ·{" "}
                    {g.limit
                      ? "Só vale até a marca, inclusive."
                      : "Vence o palpite mais próximo."}
                  </small>
                ) : age ? (
                  <small>
                    {phase === "result"
                      ? "A menor diferença vence."
                      : "A foto pode ser antiga. Os palpites só aparecem no fim."}
                  </small>
                ) : (
                  <small>
                    Valor de referência do jogo{" "}
                    {theme === 1 ? "· estimativa fictícia" : ""}
                  </small>
                )}
              </div>
            </div>
          )}
          <BidStrip bids={bids} g={g} />
        </div>
      )}
    </section>
  );
}
export function Games({ g, send, url }) {
  const act = (a, v) => send("game:" + a, v);
  if (!g)
    return (
      <div className="gameMenu">
        <h2>Jogos</h2>
        <p>A música continua enquanto vocês jogam.</p>
        <button onClick={() => act("games")}>Iniciar jogos na TV</button>
      </div>
    );
  const { phase, people, rank, round, total } = g;
  const age = quiz(g);
  const host = people.find((p) => p.id === "host");
  const option = (key, label, values) => (
    <label>
      {label}
      <select
        value={g[key]}
        onChange={(e) =>
          act("setup", {
            [key]: key === "theme" ? e.target.value : +e.target.value,
          })
        }
      >
        {values.map((n) => (
          <option value={n} key={n}>
            {key === "seconds" ? (n ? n + " segundos" : "Sem limite") : n}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="gameMenu">
      {phase === "waiting" ? (
        <>
          <h2>Biblioteca de jogos</h2>
          <button className="library" onClick={() => act("weight")}>
            <Weight size={35} />
            <span>
              Quilomania<small>Adivinhe o peso · 60 itens</small>
            </span>
          </button>
          <button className="library" onClick={() => act("clt")}>
            <BriefcaseBusiness size={35} />
            <span>
              CLT<small>Quem tem o maior piso? · 60 profissões</small>
            </span>
          </button>
          <button className="library" onClick={() => act("wealth")}>
            <Coins size={35} />
            <span>
              Fortuna<small>Quem tem o maior patrimônio? · 30 pessoas</small>
            </span>
          </button>
          <button className="library" onClick={() => act("movies")}>
            <Film size={35} />
            <span>
              Cinéfilo<small>Ano de estreia · 40 filmes</small>
            </span>
          </button>
          <button className="library" onClick={() => act("records")}>
            <Trophy size={35} />
            <span>
              Recordes<small>Acerte a marca · 60 perguntas</small>
            </span>
          </button>
          <button className="library" onClick={() => act("auction")}>
            <Gavel size={35} />
            <span>
              Leilão<small>Descubra o valor disso · 200 itens</small>
            </span>
          </button>
          <button className="library" onClick={() => act("age")}>
            <Clapperboard size={35} />
            <span>
              Etarismo<small>Adivinhe a idade · 60 artistas</small>
            </span>
          </button>
        </>
      ) : (
        <>
          <h2>{title(g)}</h2>
          {phase === "lobby" ? (
            <>
              <a target="_blank" rel="noreferrer" href={url("play", g.code)}>
                Link para entrar no jogo
              </a>
              {g.kind === "auction" ? (
                <fieldset className="themeChoices">
                  <legend>Temas · {g.maxRounds} itens</legend>
                  {Object.entries(g.counts).map(([name, count]) => {
                    const all = name === "Misturado",
                      checked = all
                        ? !g.themes.length
                        : g.themes.includes(name);
                    return (
                      <label key={name} className={checked ? "chosen" : ""}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            act(
                              "setup",
                              all ? { theme: name } : { toggleTheme: name },
                            )
                          }
                        />
                        <span>{all ? "Todos os temas" : name}</span>
                        <small>{count}</small>
                      </label>
                    );
                  })}
                </fieldset>
              ) : (
                option("theme", "Tema", Object.keys(g.counts))
              )}
              {option("seconds", "Tempo", [0, 10, 15, 20, 30, 45, 60, 90, 120])}
              {g.maxRounds > 0 &&
                option(
                  "total",
                  "Rodadas",
                  Array.from(
                    {
                      length: g.maxRounds,
                    },
                    (_, i) => i + 1,
                  ),
                )}
              {g.kind === "records" && (
                <>
                  <label>
                    Modo estouro
                    <input
                      type="checkbox"
                      checked={g.limit}
                      onChange={(e) =>
                        act("setup", { limit: e.target.checked })
                      }
                    />
                  </label>
                  <small>
                    {g.limit
                      ? "Quem passar da marca fica de fora. Para valores negativos, números menores valem."
                      : "O palpite mais próximo vence, por cima ou por baixo."}
                  </small>
                </>
              )}
              <label>
                Ranking
                <input
                  type="checkbox"
                  checked={rank}
                  onChange={(e) => act("setup", { rank: e.target.checked })}
                />
              </label>
              {g.kind === "clt" && (
                <small>
                  Compare os pisos mensais da pesquisa de dezembro de 2026. Os
                  valores variam por região, jornada e acordo coletivo. Cada
                  acerto vale um ponto.
                </small>
              )}
              {g.kind === "wealth" && (
                <small>
                  Estimativas de épocas diferentes. Para comparar, US$ 1 vale R$
                  5 no jogo. Acertou, ganhou um ponto.
                </small>
              )}
              {!g.maxRounds ? (
                <p role="alert">
                  {g.counts.Misturado
                    ? "Você já viu todos os itens desta seleção. Escolha outro tema."
                    : g.kind === "auction"
                      ? "Você já viu todos os itens do Leilão nesta TV."
                      : "Você já viu todas as rodadas de " +
                        title(g) +
                        " nesta TV."}
                </p>
              ) : (
                <p>
                  {g.maxRounds}{" "}
                  {g.maxRounds === 1
                    ? "rodada inédita disponível"
                    : "rodadas inéditas disponíveis"}
                </p>
              )}
              <button
                disabled={!people.length || !g.maxRounds}
                onClick={() => act("start")}
              >
                Começar
              </button>
              <button
                className="plain"
                onClick={() =>
                  confirm(
                    "Apagar o histórico de " +
                      title(g) +
                      " nesta TV e liberar todos os itens deste jogo?",
                  ) && act("resetSeen", g.kind)
                }
              >
                Limpar histórico de {title(g)}
              </button>
            </>
          ) : phase === "final" ? (
            <>
              <h3>Fim da partida</h3>
              {rank && <Scores people={people} />}
              <button onClick={() => act("again")}>Jogar novamente</button>
            </>
          ) : (
            <>
              <b>
                Rodada {round} de {total}
              </b>
              {phase === "bid" ? (
                <>
                  <p>
                    {people.filter((p) => p.bid != null).length} de{" "}
                    {people.length} {age ? "palpites" : "lances"}
                  </p>
                  {host?.bid == null ? (
                    <Bid key={g.roundId} g={g} send={act} />
                  ) : (
                    <p>
                      {age ? "Seu palpite" : "Seu lance"}{" "}
                      <b>{answer(g, host.bid / 100)}</b> · {clock(g)}
                    </p>
                  )}
                  <button
                    className="plain"
                    onClick={() => {
                      if (
                        host?.bid != null ||
                        confirm(
                          age
                            ? "Encerrar sem dar seu palpite?"
                            : "Encerrar sem dar seu lance?",
                        )
                      )
                        act("reveal");
                    }}
                  >
                    {age ? "Encerrar palpites" : "Encerrar lances"}
                  </button>
                </>
              ) : (
                <>
                  <p>
                    {answer(g, g.price)} ·{" "}
                    {g.winners.join(", ") ||
                      (g.limit && people.some((p) => p.bid != null)
                        ? "Todos estouraram"
                        : "") ||
                      (age ? "Sem palpites" : "Sem lances")}
                  </p>
                  <button onClick={() => act("advance", g.roundId)}>
                    {round === total ? "Finalizar partida" : "Próxima rodada"}
                  </button>
                </>
              )}
            </>
          )}
          <h3>Jogadores · {people.length}</h3>
          {people.map((p) => (
            <article key={p.id}>
              <div>
                {p.name}
                {p.id === "host" ? " (você)" : ""}{" "}
                {rank ? " · " + p.score + " pt" : ""}
              </div>
              {p.id !== "host" && (
                <button
                  aria-label={"Retirar " + p.name}
                  onClick={() =>
                    confirm("Retirar " + p.name + "?") && act("kick", p.id)
                  }
                >
                  <X />
                </button>
              )}
            </article>
          ))}
          {phase !== "waiting" && (
            <button
              className="plain"
              onClick={() =>
                confirm("Voltar à biblioteca e remover os jogadores?") &&
                act("games")
              }
            >
              Biblioteca
            </button>
          )}
        </>
      )}
      <button
        className="plain"
        onClick={() => {
          if (!people.length || confirm("Encerrar o jogo para todos?"))
            act("leaveGame");
        }}
      >
        Voltar à música
      </button>
    </div>
  );
}
export function Bidder({ g, join, send }) {
  const age = quiz(g);
  const [name, set] = useState("");
  return (
    <main className="remote paddle">
      <section className="panel">
        {age ? <Clapperboard size={42} /> : <Gavel size={42} />}
        <h2>{title(g)}</h2>
        {g.phase === "join" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              join(name);
            }}
          >
            <input
              placeholder="Seu nome"
              maxLength={18}
              required
              value={name}
              onChange={(e) => set(e.target.value)}
            />
            <button>Entrar no jogo</button>
          </form>
        ) : (
          <>
            <b>{g.me}</b>
            {g.phase === "lobby" ? (
              <p>Você entrou! Aguarde o início na TV.</p>
            ) : g.phase === "final" ? (
              <p>Partida encerrada. Confira a TV.</p>
            ) : (
              <>
                <p>
                  Rodada {g.round} de {g.total}
                </p>
                {g.phase === "bid" && g.bid == null ? (
                  <Bid key={g.roundId} g={g} send={send} />
                ) : (
                  <>
                    <h2>
                      {g.bid == null
                        ? age
                          ? "Sem palpite"
                          : "Sem lance"
                        : answer(g, g.bid / 100)}
                    </h2>
                    <p>
                      {g.phase === "bid"
                        ? age
                          ? "Palpite enviado!"
                          : "Lance enviado!"
                        : g.won
                          ? "Você venceu a rodada!"
                          : "Rodada encerrada"}
                    </p>
                  </>
                )}
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
function Bid({ g, send }) {
  const [value, set] = useState(""),
    [busy, wait] = useState(false);
  if (duel(g))
    return (
      <div className="pick">
        <small>
          {clock(g)} · {question(g)}
        </small>
        {g.names.map((name, i) => (
          <button
            key={name}
            disabled={busy}
            onClick={async () => {
              wait(true);
              await send("bid", { roundId: g.roundId, cents: (i + 1) * 100 });
              wait(false);
            }}
          >
            {i ? "B" : "A"} · {name}
            <small>{g.bios[i]}</small>
          </button>
        ))}
      </div>
    );
  if (g.kind === "movies" || g.kind === "records" || g.kind === "weight") {
    const film = g.kind === "movies";
    const number = Number(value.replace(",", "."));
    const valid =
      value !== "" &&
      Number.isFinite(number) &&
      (film
        ? value.length === 4 &&
          number >= 1888 &&
          number <= new Date().getFullYear()
        : (g.kind !== "weight" || number >= 0.01) && Math.abs(number) < 1e9);
    return (
      <form
        className="years"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid || busy) return;
          wait(true);
          await send("bid", {
            cents: Math.round(number * 100),
            roundId: g.roundId,
          });
          wait(false);
        }}
      >
        <small>
          {clock(g)} · {film ? "Ano de lançamento" : g.unit}
        </small>
        <div className="numericEntry">
          {!film && g.unit === "°C" && (
            <button
              type="button"
              aria-label="Inverter sinal"
              onClick={() =>
                set(value.startsWith("-") ? value.slice(1) : "-" + value)
              }
            >
              ±
            </button>
          )}
          <input
            inputMode={film ? "numeric" : "decimal"}
            aria-label="Seu palpite"
            value={value}
            placeholder={film ? "Ano (4 dígitos)" : "Valor em " + g.unit}
            onChange={(e) => {
              let n = e.target.value.trim();
              if (!film && /^-?\d{1,3}(\.\d{3})+(,\d{0,2})?$/.test(n))
                n = n.replaceAll(".", "");
              if (
                film ? /^\d{0,4}$/.test(n) : /^-?\d{0,9}([.,]\d{0,2})?$/.test(n)
              )
                set(n);
            }}
          />
        </div>
        <button disabled={busy || !valid}>
          Enviar palpite {valid && answer(g, number)}
        </button>
      </form>
    );
  }
  if (isAge(g)) {
    const years = Number(value);
    return (
      <form
        className="years"
        onSubmit={async (e) => {
          e.preventDefault();
          if (years < 1 || years > 120 || busy) return;
          wait(true);
          await send("bid", { years, roundId: g.roundId });
          wait(false);
        }}
      >
        <small>{clock(g)}</small>
        <input
          type="text"
          inputMode="numeric"
          aria-label="Seu palpite"
          placeholder="Idade em anos"
          maxLength={3}
          required
          value={value}
          onChange={(e) => {
            if (/^\d{0,3}$/.test(e.target.value)) set(e.target.value);
          }}
        />
        <button disabled={busy || years < 1 || years > 120}>
          Enviar palpite
        </button>
      </form>
    );
  }
  const cents = Math.round(
    Number(value.replaceAll(".", "").replace(",", ".")) * 100,
  );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        await send("bid", { cents, roundId: g.roundId });
        wait(false);
      }}
    >
      <small>{clock(g)}</small>
      <input
        inputMode="decimal"
        placeholder="R$ 0,00"
        aria-label="Seu lance"
        value={value}
        onChange={(e) => {
          const n = e.target.value;
          if (/^[\d.]{0,16}(,\d{0,2})?$/.test(n)) set(n);
        }}
      />
      <button disabled={busy || !cents || cents > 99999999999999}>
        Dar lance {cents > 0 && cash(cents / 100)}
      </button>
    </form>
  );
}
