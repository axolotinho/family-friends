import { savedHistory, manage, participant, gameView } from "./auction.js";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { networkInterfaces } from "node:os";
const token = () => randomBytes(16).toString("hex"),
  rooms = new Map();
let ips = [];
try {
  ips = Object.values(networkInterfaces())
    .flat()
    .filter((i) => i.family === "IPv4" && !i.internal)
    .map((i) => i.address);
} catch {}
const port = Number(process.env.PORT || 3000);
const dev =
  process.argv.includes("--dev") &&
  (await import("vite").then((v) =>
    v.createServer({ server: { middlewareMode: true } }),
  ));
function check(ok, message = "Acesso indisponível") {
  if (!ok) throw Error(message);
}
function parse(link, by) {
  let u;
  try {
    u = new URL(link);
  } catch {}
  const host = u?.hostname.replace(/^(www\.|m\.|music\.)/, "");
  check(["youtube.com", "youtu.be"].includes(host), "Cole um link do YouTube.");
  const id =
    host === "youtu.be"
      ? u.pathname.slice(1)
      : u.searchParams.get("v") ||
        u.pathname.match(/^\/(?:live|shorts|embed)\/([^/]+)/)?.[1];
  const list = u.searchParams.get("list");
  check(
    list ? /^[\w-]{2,100}$/.test(list) : /^[\w-]{11}$/.test(id),
    "Vídeo ou playlist inválida.",
  );
  const item = {
    key: token(),
    by,
    id: list ? null : id,
    list,
    title: list ? "Playlist do YouTube" : "Vídeo " + id,
  };
  const url =
    "https://www.youtube.com/" +
    (list ? "playlist?list=" + list : "watch?v=" + id);
  fetch(
    "https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(url),
    { signal: AbortSignal.timeout(5000) },
  )
    .then((r) => r.json())
    .then((d) => {
      if (d.title) item.title = d.title;
    })
    .catch(() => {});
  return item;
}
function run({ room, secret, action: a, value: v }) {
  if (a === "create") {
    check(rooms.size < 500, "Servidor cheio");
    room = token();
    rooms.set(room, {
      seq: 0,
      history: savedHistory(v),
      rev: 0,
      tv: token(),
      pair: token(),
      last: Date.now(),
      s: {
        name: "",
        queue: [],
        pending: [],
        index: -1,
        volume: 70,
        loop: "off",
        events: [],
        playing: false,
        tempo: 110,
        output: "tv",
      },
    });
    const r = rooms.get(room);
    return { room, secret: r.tv, ip: process.env.LAN_IP || ips[0] };
  }
  const r = rooms.get(room);
  check(r, "Sala encerrada");
  const s = r.s,
    now = Date.now(),
    tv = secret === r.tv;
  if (!s.name && now - r.claimed > 120000) {
    delete r.owner;
    delete r.claimed;
    r.pair = token();
  }
  if (a === "claim" && secret === r.pair && !r.owner) {
    r.owner = token();
    r.claimed = now;
    return { secret: r.owner };
  }
  const owner = !!r.owner && secret === r.owner,
    guest = !!r.invite && secret === r.invite;
  if (!tv && !owner && !guest) {
    if (
      r.game &&
      typeof secret === "string" &&
      (secret === r.game.code || r.game.people.some((p) => p.secret === secret))
    )
      return participant(r, secret, a, v);
    throw Error("Link expirado, jogador removido ou controle já reservado.");
  }
  const event = (type, label, data) => {
    s.events = [
      ...s.events.slice(-29),
      { type, label, data, n: ++r.seq, time: now },
    ];
  };
  if (tv) r.last = now;
  const current = () => s.queue[s.index];
  function select(i) {
    check(s.queue[i], "Fim da fila");
    s.index = i;
    s.playing = true;
    s.track = token();
    s.error = "";
    s.info = null;
  }
  function advance(end) {
    let i = s.index + 1;
    if (end && s.loop === "one") i = s.index;
    if (i >= s.queue.length && s.loop === "all") i = 0;
    if (s.queue[i]) select(i);
    else if (end) {
      s.playing = false;
      s.finished = true;
    } else throw Error("Fim da fila");
  }
  if (a === "name" && owner && !s.name) {
    s.name = String(v).trim().slice(0, 26);
    check(s.name, "Digite seu nome");
  } else if (a === "add" && (guest || owner) && s.name) {
    const q = guest ? s.pending : s.queue;
    check(q.length < 100, "Fila cheia");
    check(!guest || !r.sent || now - r.sent > 2000, "Aguarde alguns segundos");
    const item = parse(
      v.link,
      guest ? String(v.name || "Convidado").slice(0, 24) : s.name,
    );
    q.push(item);
    if (guest) r.sent = now;
    else {
      if (!current()) select(0);
      event("add", "Na fila");
    }
  } else if ((tv || owner) && a === "report") {
    if (
      (tv ? "tv" : "phone") === (current()?.local ? "tv" : s.output) &&
      v.track === s.track &&
      current()
    ) {
      if (v.title) {
        s.info = { title: String(v.title).slice(0, 160), id: v.id };
        if (!current().list) current().title = s.info.title;
        s.error = "";
      }
      if (v.end && s.playing) advance(true);
      if (v.error) {
        s.error = v.error;
        s.playing = false;
      }
      if (v.playing) {
        s.playing = true;
        s.error = "";
      }
      if (v.paused) s.playing = false;
    }
  } else if (a !== "state") {
    check(owner && s.name);
    const i = s.queue.findIndex((x) => x.key === v),
      j = s.pending.findIndex((x) => x.key === v),
      old = current();
    let label;
    if (a.startsWith("game:")) manage(r, a.slice(5), v);
    else
      switch (a) {
        case "showQR":
          check(
            r.invite && !r.game,
            "Feche os jogos para mostrar o QR de pedidos",
          );
          s.showQR = !s.showQR;
          break;
        case "close":
          rooms.delete(room);
          return {};
        case "invite":
          s.showQR = false;
          r.invite = r.invite ? null : token();
          label = r.invite ? "Pedidos abertos" : "Pedidos fechados";
          break;
        case "approve":
        case "reject":
          check(j >= 0);
          check(a === "reject" || s.queue.length < 100, "Fila cheia");
          if (a === "approve") {
            s.queue.push(s.pending[j]);
            if (!old) select(0);
          }
          s.pending.splice(j, 1);
          label = a === "approve" ? "Pedido aceito" : "Pedido recusado";
          break;
        case "select":
          select(i);
          label = "Tocando agora";
          break;
        case "toggle":
          check(old, "Adicione uma música");
          if (s.finished || s.error) select(s.index);
          else s.playing = !s.playing;
          label = s.playing ? "Tocar" : "Pausa";
          break;
        case "next":
        case "prev":
          check(old, "Fila vazia");
          if (old.list && v !== "queue") {
            v = "playlist";
            s.playing = true;
            label = a === "next" ? "Próxima" : "Anterior";
            break;
          }
          if (a === "next") advance(false);
          else select(Math.max(0, s.index - 1));
          label = a === "next" ? "Próxima" : "Anterior";
          break;
        case "up":
        case "down": {
          const dest = i + (a === "up" ? -1 : 1);
          check(i >= 0 && s.queue[dest]);
          s.queue.splice(dest, 0, ...s.queue.splice(i, 1));
          s.index = s.queue.indexOf(old);
          label = "Fila atualizada";
          break;
        }
        case "remove":
          check(i >= 0);
          r.files?.delete(v);
          s.queue.splice(i, 1);
          if (s.queue.length === 0) {
            s.index = -1;
            s.playing = false;
            s.info = null;
            s.error = "";
            s.track = null;
          } else if (i === s.index) select(Math.min(i, s.queue.length - 1));
          else s.index = s.queue.indexOf(old);
          label = "Removida";
          break;
        case "loop":
          s.loop = { off: "all", all: "one", one: "off" }[s.loop];
          label = {
            off: "Sem repetição",
            all: "Repetir fila",
            one: "Repetir item",
          }[s.loop];
          break;
        case "output":
          check(["tv", "phone"].includes(v));
          s.output = v;
          if (old && !old.local) select(s.index);
          label = v === "tv" ? "Som na TV" : "Som no celular";
          break;
        case "tempo":
        case "volume":
          check(
            Number.isInteger(v) && v >= 0 && v <= (a === "tempo" ? 180 : 100),
          );
          s[a] = v;
          label = a === "tempo" ? v + " BPM" : "Volume " + v + "%";
          break;
        case "fx":
          check(["Buzina", "Boing", "Trombone", "Rufar"].includes(v));
          label = v;
          break;
        case "shuffle":
          s.queue = s.queue.sort(() => Math.random() - 0.5);
          s.index = s.queue.indexOf(old);
          label = "Fila misturada";
          break;
        default:
          throw Error("Comando inválido");
      }
    if (label) event(a, label, v);
  }
  if (s.playing) s.finished = false;
  return guest
    ? { name: s.name, queue: s.queue, index: s.index, info: s.info }
    : {
        ...s,
        game: gameView(r, tv),
        ...(tv && a === "state" && v !== r.rev
          ? { history: r.history, rev: r.rev }
          : {}),
        locked: !!r.owner,
        pair: tv && !r.owner ? r.pair : undefined,
        invite: owner || (tv && s.showQR) ? r.invite : undefined,
      };
}
setInterval(() => {
  for (const [id, r] of rooms)
    if (Date.now() - r.last > 3600000) rooms.delete(id);
}, 60000);
// Apenas a TV autenticada recebe os bytes. A fila serializada só leva metadados.
const MB = 1024 * 1024;
let pendingBytes = 0;
function bytes(r) {
  return [...(r.files?.values() || [])].reduce((n, f) => n + f.data.length, 0);
}
async function audioFile(req, res) {
  const h = req.headers,
    room = h["x-room"],
    key = h["x-key"],
    r = rooms.get(room);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    check(r && req.method === "POST");
    if (key) {
      check(r.tv === h["x-secret"]);
      const file = r.files?.get(key);
      check(file, "Arquivo indisponível");
      res.writeHead(200, {
        "Content-Type": file.type,
        "Content-Length": file.data.length,
      });
      return res.end(file.data);
    }
    check(r.owner && r.owner === h["x-secret"] && r.s.name);
    const title = decodeURIComponent(h["x-name"] || "")
      .trim()
      .slice(0, 120);
    const type = {
      "audio/mpeg": "audio/mpeg",
      "audio/mp3": "audio/mpeg",
      "audio/wav": "audio/wav",
      "audio/x-wav": "audio/wav",
      "audio/ogg": "audio/ogg",
      "audio/mp4": "audio/mp4",
      "audio/x-m4a": "audio/mp4",
      "audio/flac": "audio/flac",
    }[h["content-type"]];
    check(
      typeof type === "string" && title,
      "Escolha um arquivo de áudio compatível.",
    );
    const size = Number(h["content-length"]);
    check(size > 0 && size <= 25 * MB, "Limite de 25 MB por arquivo.");
    const capacity = () =>
      check(
        bytes(r) + size <= 100 * MB && r.s.queue.length < 100,
        "Fila cheia. Remova arquivos antes de enviar.",
      );
    capacity();
    check(
      [...rooms.values()].reduce((n, x) => n + bytes(x), pendingBytes) + size <=
        180 * MB,
      "Memória ocupada. Remova arquivos da fila.",
    );
    pendingBytes += size;
    try {
      const data = Buffer.alloc(size);
      let pos = 0;
      for await (const chunk of req) {
        check(pos + chunk.length <= size);
        chunk.copy(data, pos);
        pos += chunk.length;
      }
      check(pos === size && rooms.get(room) === r && r.owner === h["x-secret"]);
      capacity();
      const track = token(),
        s = r.s;
      r.files ??= new Map();
      r.files.set(track, { data, type });
      s.queue.push({ key: track, local: true, title, by: s.name });
      if (s.index < 0) {
        s.index = 0;
        s.track = token();
        s.playing = true;
        s.finished = false;
        s.error = "";
        s.info = null;
      }
      res.writeHead(201).end();
    } finally {
      pendingBytes -= size;
    }
  } catch (e) {
    res
      .writeHead(400, { "Content-Type": "text/plain; charset=utf-8" })
      .end(e.message);
  }
}
http
  .createServer(async (req, res) => {
    res.setHeader("Permissions-Policy", "picture-in-picture=()");
    if (req.url === "/audio") return audioFile(req, res);
    if (req.url === "/api") {
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      try {
        check(
          req.method === "POST" &&
            req.headers["content-type"] === "application/json",
        );
        let data = "";
        for await (const part of req) {
          data += part;
          check(data.length < 32000);
        }
        res.end(JSON.stringify(run(JSON.parse(data))));
      } catch (e) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: e.message }));
      }
      return;
    }
    if (
      /^\/imagens\/[a-zA-Z0-9_-]+\.(png|jpe?g|webp|avif)$/i.test(
        req.url.split("?")[0],
      )
    ) {
      const path = req.url.split("?")[0];
      try {
        const buf = await readFile("." + path);
        res.setHeader(
          "Content-Type",
          "image/" +
            path.split(".").pop().toLowerCase().replace(/^jpg$/, "jpeg"),
        );
        res.setHeader("Cache-Control", "no-cache");
        res.end(buf);
      } catch {
        res.writeHead(404).end();
      }
      return;
    }
    if (dev) return dev.middlewares(req, res);
    const path = req.url.split("?")[0];
    try {
      const file = /^\/assets\/[\w.-]+$/.test(path) ? path : "/index.html";
      const body = await readFile("dist" + file);
      res.setHeader(
        "Content-Type",
        {
          svg: "image/svg+xml",
          js: "text/javascript",
          css: "text/css",
          woff2: "font/woff2",
          woff: "font/woff",
        }[file.split(".").pop()] || "text/html",
      );
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(port, "0.0.0.0", () =>
    console.log(
      ["localhost", ...ips].map((i) => "http://" + i + ":" + port).join("\n"),
    ),
  );
