import { Board, Games, Bidder, RequestQR } from "./Games";
import {
  memo,
  useState as state,
  useEffect as effect,
  useRef as ref,
} from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Repeat,
  Repeat1,
  Shuffle,
  ArrowUp,
  ArrowDown,
  X,
  Plus,
  Check,
  Share2,
  Disc3,
  Volume2,
  Music2,
  Music,
  Maximize,
  LockKeyhole,
  ChevronRight,
  ChevronLeft,
  AudioLines,
  Smartphone,
  Copy,
} from "lucide-react";
import Player, { unlock, sound } from "./Player";
const [role = "tv", room, key] = location.hash.slice(1).split("/");
const bidder = role === "play";
const tv = !role || role === "tv",
  guest = role === "guest";
const seenKey = "family-friends:seen:v1";
let revision = -1;
function readHistory() {
  try {
    return JSON.parse(localStorage.getItem(seenKey) || "{}");
  } catch {
    return {};
  }
}
let auth = { room, secret: key },
  serial = 0,
  applied = 0;
async function api(action, value) {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...auth, action, value }),
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(Error(data.error), { status: res.status });
  return data;
}
const url = (type, k) =>
  location.origin.replace(/localhost|127\.0\.0\.1/, auth.ip || "localhost") +
  "/#" +
  type +
  "/" +
  auth.room +
  "/" +
  k;
function Tile({ alt }) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        d={
          alt
            ? "M0 50Q50 50 50 0Q50 50 100 50Q50 50 50 100Q50 50 0 50Z"
            : "M3 50 50 3 97 50 50 97Z M9 50 50 9 91 50 50 91Z"
        }
      />
      {[0, 90, 180, 270].map((d) => (
        <g key={d} transform={"rotate(" + d + " 50 50)"}>
          <path
            d={
              alt
                ? "M50 45C14 35 35 14 45 37Q50 17 55 37C65 14 86 35 50 45M0 0Q32 0 27 14Q23 22 17 12Q18 18 12 17Q22 23 14 27Q0 32 0 0"
                : "M50 45C29 15 71 15 50 45M5 5Q35 0 28 9Q23 13 11 11Q13 23 9 28Q0 35 5 5M14 14Q26 15 23 23Q15 26 14 14"
            }
          />
          <path d="M46 46Q26 38 32 32Q38 26 46 46" />
          <circle cx="50" cy={alt ? 13 : 17} r="2.5" />
        </g>
      ))}
      <circle cx="50" cy="50" r="3.5" />
    </svg>
  );
}
const Decor = memo(function Decor({ active }) {
  return (
    <div className={"decor " + (active ? "active" : "")} aria-hidden="true">
      <div className="tiles">
        {Array.from({ length: 144 }, (_, i) => (
          <Tile key={i} alt={(i + Math.floor(i / 12)) % 2} />
        ))}
      </div>
    </div>
  );
});
function Brand() {
  return (
    <div className="brand">
      Family <i>&amp;</i> Friends
    </div>
  );
}
const icons = {
  next: ChevronRight,
  prev: ChevronLeft,
  fx: AudioLines,
  loop: Repeat,
  volume: Volume2,
  add: Plus,
  shuffle: Shuffle,
  reject: X,
  remove: X,
};
function AudioTrack({ s, item, send }) {
  const el = ref(null),
    [blocked, setBlocked] = state(false),
    [loaded, ready] = state(false);
  const report = (data) => send("report", { track: s.track, ...data });
  function start() {
    const a = el.current;
    if (!a) return;
    a.play()
      .then(() => setBlocked(false))
      .catch((e) => {
        if (e.name === "NotAllowedError") setBlocked(true);
        else if (e.name !== "AbortError" && el.current)
          report({ error: "Formato indisponível nesta TV." });
      });
  }
  effect(() => {
    const controller = new AbortController();
    let src;
    const a = el.current;
    fetch("/audio", {
      method: "POST",
      headers: {
        "X-Room": auth.room,
        "X-Secret": auth.secret,
        "X-Key": item.key,
      },
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const blob = await r.blob();
        if (controller.signal.aborted) return;
        src = URL.createObjectURL(blob);
        a.src = src;
        ready(true);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          report({ error: "Falha ao carregar o áudio. Tente novamente." });
      });
    return () => {
      controller.abort();
      a.pause();
      a.removeAttribute("src");
      if (src) URL.revokeObjectURL(src);
    };
  }, []);
  effect(() => {
    el.current.volume = s.volume / 100;
  }, [s.volume]);
  effect(() => {
    if (!loaded) return;
    if (s.playing) start();
    else {
      el.current.pause();
      setBlocked(false);
    }
  }, [loaded, s.playing]);
  return (
    <>
      <audio
        ref={el}
        onEnded={() => report({ end: true })}
        onError={() => {
          if (el.current?.hasAttribute("src"))
            report({ error: "A TV não conseguiu ler este áudio." });
        }}
      />
      {blocked && (
        <button className="releaseLocal" onClick={start}>
          Ativar som na TV
        </button>
      )}
    </>
  );
}
function AudioUpload({ toast, send }) {
  const [progress, show] = state("");
  async function upload(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    try {
      for (const [idx, file] of files.entries()) {
        if (file.size > 25 * 1024 * 1024)
          throw Error("Limite de 25 MB por arquivo.");
        show("Enviando " + (idx + 1) + " de " + files.length + "…");
        const response = await fetch("/audio", {
          method: "POST",
          headers: {
            "X-Room": auth.room,
            "X-Secret": auth.secret,
            "X-Name": encodeURIComponent(file.name.replace(/\.[^.]+$/, "")),
            "Content-Type": file.type,
          },
          body: file,
        });
        if (!response.ok) throw Error(await response.text());
      }
      if (files.length) toast("Áudio adicionado à fila");
    } catch (err) {
      toast(err.message);
    } finally {
      show("");
      await send("state");
    }
  }
  return (
    <label className="localFile">
      <Music2 />
      <span>
        {progress || "Enviar áudio para a TV"}
        <small>Sem vídeo · MP3, M4A, WAV, FLAC ou OGG · até 25 MB</small>
      </span>
      <input
        type="file"
        multiple
        accept="audio/mpeg,audio/mp4,audio/wav,audio/x-wav,audio/ogg,audio/flac,.m4a,.mp3"
        disabled={!!progress}
        onChange={upload}
      />
    </label>
  );
}
function Screen({ s, send }) {
  const item = s.queue[s.index],
    [flash, show] = state(null),
    [full, set] = state(false),
    last = ref(s.events.at(-1)?.n || 0),
    [skip, setSkip] = state(null);
  effect(() => {
    const f = () => set(!!document.fullscreenElement);
    f();
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  effect(() => {
    for (const e of s.events)
      if (e.n > last.current) {
        last.current = e.n;
        show(e);
        if (e.type === "fx" && (s.output === "tv" || item?.local))
          sound(e.data, s.volume);
        if (
          ["next", "prev"].includes(e.type) &&
          item?.list &&
          e.data === "playlist"
        )
          setSkip(e);
      }
  }, [s.events]);
  const Icon =
    flash?.type === "toggle"
      ? flash.label === "Pausa"
        ? Pause
        : Play
      : icons[flash?.type] || Check;
  return (
    <main
      className={
        "screen " +
        (item ? "live " : "") +
        (item && s.playing ? "spinning " : "") +
        (s.game ? "gaming " : "") +
        (s.output === "tv" && item && !item.local ? "video" : "")
      }
      onPointerDown={unlock}
    >
      <Decor active={!!item && !s.game} />
      {s.game && <Board tempo={s.tempo} g={s.game} owner={s.name} url={url} />}
      {s.showQR && <RequestQR link={url("guest", s.invite)} />}
      {!full && !(s.locked && !s.name) && (
        <button
          className="full"
          title="Tela cheia"
          onClick={() => document.documentElement.requestFullscreen?.()}
        >
          <Maximize />
        </button>
      )}
      {s.locked && !s.name ? (
        <h1>Aguarde o proprietário</h1>
      ) : !item ? (
        <section className="welcome">
          <div className="emblem">
            <span />
            <Disc3 size={48} strokeWidth={2.6} />
            <span />
          </div>
          <Brand />
          <div className="center">
            <div className="notes left">
              <Music />
              <Music2 />
              <b>✦</b>
            </div>
            {!s.locked ? (
              <a
                target="_blank"
                rel="noreferrer"
                href={url("owner", s.pair)}
                className="qr"
                aria-label="Assumir o controle"
              >
                <QRCodeSVG
                  value={url("owner", s.pair)}
                  size={320}
                  fgColor="#111111"
                  level="M"
                />
              </a>
            ) : (
              <div className="waiting">
                {s.name ? <Disc3 /> : <LockKeyhole />}
              </div>
            )}
            <div className="notes right">
              <Music2 />
              <Music />
              <b>✦</b>
            </div>
          </div>
          <h1>
            {s.name
              ? s.name + " está no controle"
              : s.locked
                ? "Aguarde o proprietário"
                : "Escaneie para assumir o controle"}
          </h1>
          {!s.locked ? (
            <p>
              <Smartphone size={18} /> Use a câmera do seu celular
            </p>
          ) : (
            <p>
              {s.name
                ? "Aguardando a primeira música…"
                : "Conectando o celular…"}
            </p>
          )}
        </section>
      ) : (
        <>
          <div className="host">
            <Disc3 />
            {s.name} está no controle
          </div>
          <div
            className="waves"
            style={{
              "--beat": 60 / (s.tempo || 110) + "s",
              animationPlayState: s.playing && s.tempo ? "running" : "paused",
            }}
          >
            {Array.from({ length: 91 }, (_, i) => (
              <i
                key={i}
                style={{
                  height:
                    32 +
                    Math.abs(Math.sin(i * 17) * Math.cos(i * 0.32)) * 68 +
                    "%",
                  animationDelay:
                    (-(Math.abs(i - 45) * 0.037 + Math.sin(i * 11) * 0.055) *
                      60) /
                      (s.tempo || 110) +
                    "s",
                }}
              />
            ))}
          </div>
          <div
            className="record"
            style={{ animationPlayState: s.playing ? "running" : "paused" }}
          >
            <div
              style={{
                backgroundImage: item.local
                  ? "url(/assets/rotulo.svg)"
                  : "url(https://i.ytimg.com/vi/" +
                    (s.info?.id || item.id) +
                    "/hqdefault.jpg), url(/assets/rotulo.svg)",
              }}
            />
          </div>
          <div className="caption">
            <strong>{s.info?.title || item.title}</strong>
            <span>
              {s.error ||
                (s.finished
                  ? "Fim da fila"
                  : s.playing
                    ? "Tocando agora"
                    : "Em pausa")}
            </span>
          </div>
          {item.local ? (
            <AudioTrack key={s.track} s={s} item={item} send={send} />
          ) : (
            s.output === "tv" && (
              <Player s={s} item={item} send={send} skip={skip} />
            )
          )}
        </>
      )}
      {flash && (
        <div key={flash.n} className={"flash " + flash.type}>
          <Icon size={48} />
          {flash.label}
        </div>
      )}
    </main>
  );
}
function Btn({ icon: I, title, fn, disabled, cls = "" }) {
  return (
    <button
      className={cls}
      aria-label={title}
      title={title}
      disabled={disabled}
      onClick={fn}
    >
      <I size={20} />
    </button>
  );
}
function PhonePlayer({ s, item, send }) {
  const last = ref(s.events.at(-1)?.n || 0),
    [skip, setSkip] = state(null);
  effect(() => {
    for (const e of s.events)
      if (e.n > last.current) {
        last.current = e.n;
        if (e.type === "fx") sound(e.data, s.volume);
        if (
          item?.list &&
          e.data === "playlist" &&
          ["next", "prev"].includes(e.type)
        )
          setSkip(e);
      }
  }, [s.events]);
  return item ? <Player s={s} item={item} send={send} skip={skip} /> : null;
}
function Remote({ s, send, toast }) {
  const [name, setName] = state(""),
    [link, setLink] = state(""),
    [tab, setTab] = state("Fila"),
    [busy, setBusy] = state(false);
  const item = s.queue[s.index],
    invite = url("guest", s.invite);
  function row(x, i, pending = false) {
    return (
      <article
        key={x.key}
        className={!pending && i === s.index ? "selected" : ""}
      >
        <div>
          {x.local ? (
            <b>{x.title}</b>
          ) : (
            <a
              target="_blank"
              rel="noreferrer"
              href={
                "https://www.youtube.com/" +
                (x.list ? "playlist?list=" + x.list : "watch?v=" + x.id)
              }
            >
              {x === item ? s.info?.title || x.title : x.title}
            </a>
          )}
          <small>
            {x.by}
            {x.list ? " · Playlist" : ""}
          </small>
        </div>
        {!guest &&
          (pending ? (
            <>
              <Btn
                icon={Check}
                title="Aprovar"
                fn={() => send("approve", x.key)}
              />
              <Btn icon={X} title="Recusar" fn={() => send("reject", x.key)} />
            </>
          ) : (
            <>
              <Btn
                icon={Play}
                title="Tocar item"
                fn={() => send("select", x.key)}
              />
              <Btn
                icon={ArrowUp}
                disabled={!i}
                title="Subir"
                fn={() => send("up", x.key)}
              />
              <Btn
                icon={ArrowDown}
                disabled={i === s.queue.length - 1}
                title="Descer"
                fn={() => send("down", x.key)}
              />
              <Btn icon={X} title="Remover" fn={() => send("remove", x.key)} />
            </>
          ))}
      </article>
    );
  }
  return (
    <main className="remote" onPointerDown={guest ? undefined : unlock}>
      <Decor />
      <Brand />
      <section className="panel">
        {!s.name ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send("name", name);
            }}
          >
            <LockKeyhole />
            <h2>Quem está no controle?</h2>
            <input
              required
              maxLength={26}
              placeholder="Seu nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button>Assumir o controle</button>
          </form>
        ) : (
          <>
            <small>{s.name} está no controle</small>
            {guest ? (
              <h2>Peça uma música</h2>
            ) : (
              <>
                <h2>
                  {s.info?.title || item?.title || "Escolha a primeira música"}
                </h2>
                {item?.local ? (
                  <small>Arquivo de áudio · Som na TV</small>
                ) : (
                  <button
                    className="outputToggle"
                    aria-pressed={s.output === "phone"}
                    onClick={() =>
                      send("output", s.output === "phone" ? "tv" : "phone")
                    }
                  >
                    {s.output === "phone"
                      ? "TV sem vídeo · Som no celular"
                      : "TV com vídeo e som"}
                    <span>
                      {s.output === "phone"
                        ? "Tocar na TV"
                        : "Mover para o celular"}
                    </span>
                  </button>
                )}
                {!item?.local && s.output === "phone" && (
                  <PhonePlayer s={s} item={item} send={send} />
                )}
                {s.error && <p>{s.error}</p>}
                <nav>
                  <Btn
                    icon={Shuffle}
                    title="Misturar"
                    fn={() => send("shuffle")}
                  />
                  <Btn
                    icon={SkipBack}
                    title="Anterior"
                    fn={() => send("prev")}
                  />
                  <Btn
                    cls="big"
                    icon={s.playing ? Pause : Play}
                    title={s.playing ? "Pausar" : "Tocar"}
                    fn={() => send("toggle")}
                  />
                  <Btn
                    icon={SkipForward}
                    title="Próxima"
                    fn={() => send("next")}
                  />
                  <Btn
                    cls={s.loop === "off" ? "" : "chosen"}
                    icon={s.loop === "one" ? Repeat1 : Repeat}
                    title="Repetir"
                    fn={() => send("loop")}
                  />
                </nav>
                <small>
                  {
                    {
                      off: "Repetição desligada",
                      one: "Repetir item",
                      all: "Repetir fila",
                    }[s.loop]
                  }
                </small>
                {item?.list && (
                  <button onClick={() => send("next", "queue")}>
                    Pular playlist
                  </button>
                )}
                <label>
                  <Volume2 />
                  <input
                    type="range"
                    aria-label="Volume"
                    key={s.volume}
                    defaultValue={s.volume}
                    onPointerUp={(e) => send("volume", +e.target.value)}
                    onKeyUp={(e) => send("volume", +e.target.value)}
                  />
                  {s.volume}%
                </label>
                <nav>
                  {["Fila", "Pedidos", "Efeitos", "Jogos"].map((t) => (
                    <button
                      className={tab === t ? "chosen" : ""}
                      key={t}
                      onClick={() => setTab(t)}
                    >
                      {t}
                      {t === "Pedidos" ? " " + s.pending.length : ""}
                    </button>
                  ))}
                </nav>
              </>
            )}
            {tab === "Jogos" && !guest && (
              <Games g={s.game} send={send} url={url} />
            )}
            {tab === "Fila" && (
              <>
                {!guest && <AudioUpload toast={toast} send={send} />}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    if (await send("add", { link, name })) {
                      setLink("");
                      toast(
                        guest
                          ? "Pedido enviado para aprovação"
                          : "Adicionado à fila",
                      );
                    }
                    setBusy(false);
                  }}
                >
                  {guest && (
                    <input
                      placeholder="Seu nome"
                      maxLength={24}
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  )}
                  <input
                    type="url"
                    required
                    placeholder="Link de vídeo ou playlist do YouTube"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                  />
                  <button disabled={busy}>
                    <Plus />
                    {guest ? "Enviar sugestão" : "Adicionar à fila"}
                  </button>
                </form>
                <h3>Fila de músicas · {s.queue.length}</h3>
                {s.queue.map((x, i) => row(x, i))}
              </>
            )}
            {tab === "Pedidos" && (
              <>
                <button onClick={() => send("invite")}>
                  {s.invite ? "Fechar pedidos" : "Abrir pedidos"}
                </button>
                {s.invite && (
                  <>
                    <button disabled={!!s.game} onClick={() => send("showQR")}>
                      {s.game
                        ? "Encerre os jogos para exibir o QR"
                        : s.showQR
                          ? "Ocultar QR na TV"
                          : "Mostrar QR na TV"}
                    </button>
                    <input
                      readOnly
                      value={invite}
                      onFocus={(e) => e.target.select()}
                    />
                    <nav>
                      <button
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(invite);
                            toast("Link copiado");
                          } catch {
                            prompt("Copie o link", invite);
                          }
                        }}
                      >
                        <Copy />
                        Copiar
                      </button>
                      {navigator.share && (
                        <button
                          onClick={() =>
                            navigator.share({ url: invite }).catch(() => {})
                          }
                        >
                          <Share2 />
                          Enviar
                        </button>
                      )}
                    </nav>
                  </>
                )}
                <h3>Aguardando aprovação</h3>
                {s.pending.length
                  ? s.pending.map((x, i) => row(x, i, true))
                  : "Nenhum pedido ainda."}
              </>
            )}
            {tab === "Efeitos" && (
              <>
                <h3>Onde tocar o YouTube</h3>
                <nav>
                  {["tv", "phone"].map((x) => (
                    <button
                      key={x}
                      className={s.output === x ? "chosen" : ""}
                      onClick={() => s.output !== x && send("output", x)}
                    >
                      {x === "tv" ? "TV com vídeo" : "Celular · TV sem vídeo"}
                    </button>
                  ))}
                </nav>
                <small>
                  {s.output === "phone"
                    ? "Mantenha o painel aberto. A TV mostra apenas o disco."
                    : "O áudio e o vídeo saem na TV. Se necessário, selecione Ativar som na TV."}{" "}
                  Trocar de aparelho reinicia o item.
                </small>
                <h3>Efeitos sonoros</h3>
                <nav className="sounds">
                  {["Buzina", "Boing", "Trombone", "Rufar"].map((f) => (
                    <button key={f} onClick={() => send("fx", f)}>
                      {f}
                    </button>
                  ))}
                </nav>
                <h3>Pulsação do fundo</h3>
                <select
                  value={s.tempo}
                  onChange={(e) => send("tempo", +e.target.value)}
                >
                  {[0, 75, 90, 110, 120, 130, 150, 180].map((n) => (
                    <option key={n} value={n}>
                      {n ? n + " BPM" : "Parada"}
                    </option>
                  ))}
                </select>
              </>
            )}
          </>
        )}
      </section>
      {s.name && !guest && (
        <button
          className="exit"
          onClick={() =>
            confirm("Encerrar a sala e apagar a fila?") && send("close")
          }
        >
          Encerrar sala
        </button>
      )}
    </main>
  );
}
export default function App() {
  const [s, set] = state(null),
    [msg, notify] = state(""),
    [error, fail] = state(""),
    timer = ref();
  function toast(t) {
    notify(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 3000);
  }
  async function send(a, v) {
    const n = ++serial;
    try {
      const data = await api(a, tv && a === "state" ? revision : v);
      if (tv && data.history && data.rev > revision) {
        try {
          localStorage.setItem(seenKey, JSON.stringify(data.history));
        } catch {
          toast("Sem acesso ao armazenamento. O histórico só vale nesta sala.");
        }
        revision = data.rev;
      }
      if (a === "close") {
        fail("Sala encerrada");
        return;
      }
      if (n > applied) {
        applied = n;
        set(data);
        fail("");
      }
      return true;
    } catch (e) {
      if (a !== "state") toast(e.message);
      else if (tv && e.message === "Sala encerrada") {
        sessionStorage.removeItem("tv");
        location.reload();
      } else {
        fail(e.message);
        if (e.status === 400) return "stop";
      }
    }
  }
  effect(() => {
    async function init() {
      try {
        if (tv) {
          const saved = sessionStorage.tv;
          auth = saved ? JSON.parse(saved) : await api("create", readHistory());
          sessionStorage.tv = JSON.stringify(auth);
        } else if (bidder) {
          auth.secret = localStorage["player" + key] || key;
        } else if (!guest) {
          const id = "owner" + room;
          if (!localStorage[id]) localStorage[id] = (await api("claim")).secret;
          auth.secret = localStorage[id];
        }
      } catch (e) {
        fail(e.message);
        return;
      }
      async function refresh() {
        if ((await send("state")) === "stop") return;
        setTimeout(refresh, tv || bidder ? 350 : 650);
      }
      refresh();
    }
    init();
  }, []);

  return (
    <>
      {error || !s ? (
        <main className="screen">
          <h2>{error || "Conectando…"}</h2>
        </main>
      ) : bidder ? (
        <Bidder
          g={s}
          send={send}
          join={async (name) => {
            try {
              const answer = await api("join", name);
              auth.secret = answer.secret;
              localStorage["player" + key] = answer.secret;
              await send("state");
            } catch (e) {
              toast(e.message);
            }
          }}
        />
      ) : tv ? (
        <Screen s={s} send={send} />
      ) : (
        <Remote s={s} send={send} toast={toast} />
      )}
      {msg && <div className="toast">{msg}</div>}
    </>
  );
}
