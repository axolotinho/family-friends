
import { useEffect, useState, useRef } from "react";

let audio, loading;

export function unlock() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  audio.resume();
}

export function sound(name, volume) {
  unlock();
  if (!audio) return;

  function note(start, end, delay, length, type) {
    const oscillator = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime + delay;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start, t);
    oscillator.frequency.exponentialRampToValueAtTime(
      end,
      t + length,
    );

    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(
      0.002 * volume,
      t + 0.008,
    );
    gain.gain.exponentialRampToValueAtTime(
      0.00001,
      t + length,
    );

    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(t);
    oscillator.stop(t + length);
  }

  if (name === "Buzina")
    for (const f of [315, 396, 472])
      for (const t of [0, 0.18, 0.36])
        note(
          f,
          f * 0.96,
          t,
          t === 0.36 ? 1 : 0.2,
          "sawtooth",
        );

  if (name === "Boing")
    for (let i = 0; i < 9; i++)
      note(
        i % 2 ? 700 : 160,
        i % 2 ? 160 : 700,
        i * 0.075,
        0.16,
        "sine",
      );

  if (name === "Trombone")
    [330, 310, 294, 247].forEach((f, i) =>
      note(
        f,
        i === 3 ? 145 : f * 0.97,
        i * 0.29,
        i === 3 ? 1.4 : 0.37,
        "sawtooth",
      ),
    );

  if (name === "Rufar")
    for (let i = 0; i < 22; i++)
      note(
        220,
        55,
        i * 0.065,
        i === 21 ? 0.8 : 0.12,
        "triangle",
      );
}

function youtube() {
  if (window.YT?.Player) return Promise.resolve();

  return (loading ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = resolve;

    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.onerror = reject;

    document.head.appendChild(tag);
  }));
}

export default function Player({ s, item, send, skip }) {
  const box = useRef(),
    p = useRef(),
    latest = useRef(s),
    [ready, set] = useState(false),
    [hint, h] = useState("");

  latest.current = s;

  function enableSound() {
    unlock();

    const t = p.current;

    if (!ready || !t) return;

    const level = latest.current.volume || 70;

    if (!latest.current.volume)
      send("volume", level);

    t.setVolume(level);
    t.unMute?.();
    t.playVideo();

    h("");
  }

  function report(v) {
    send("report", {
      ...v,
      track: latest.current.track,
    });
  }

  useEffect(() => {
    let stopped = false;

    youtube()
      .then(() => {
        if (stopped) return;

        p.current = new window.YT.Player(
          box.current.appendChild(
            document.createElement("div"),
          ),
          {
            width: "100%",
            height: "100%",
            playerVars: {
              playsinline: 1,
              origin: location.origin,
            },
            events: {
              onReady: () => set(true),

              onAutoplayBlocked: () => h("blocked"),

              onError: () => {
                h("Vídeo indisponível");

                report({
                  error:
                    "Não foi possível reproduzir. Escolha outra música.",
                });
              },

              onStateChange: ({ data, target: t }) => {
                if (stopped) return;

                const d = t.getVideoData(),
                  current = latest.current,
                  entry = current.queue[current.index];

                if (
                  !entry ||
                  (entry.id &&
                    d.video_id &&
                    entry.id !== d.video_id)
                )
                  return;

                if (data === 1) {
                  h(
                    t.isMuted?.() && current.volume > 0
                      ? "blocked"
                      : "",
                  );

                  report({
                    title: d.title,
                    id: d.video_id,
                    playing: true,
                  });
                }

                if (data === 2 && current.playing)
                  report({ paused: true });

                if (
                  data === 0 &&
                  (!entry.list ||
                    t.getPlaylistIndex() >=
                      (t.getPlaylist()?.length || 1) - 1)
                )
                  report({ end: true });
              },
            },
          },
        );
      })
      .catch(() => {
        loading = null;

        h("Não foi possível conectar ao YouTube");

        report({
          error: "YouTube indisponível. Recarregue a TV.",
        });
      });

    return () => {
      stopped = true;
      p.current?.destroy();
    };
  }, []);

  // Tenta aplicar opacity 0 a cada 5 segundos.
  // Quando conseguir, encerra as tentativas.
  useEffect(() => {
    console.log("[Player] Monitor iniciado");

    function applyOpacity() {
      const el = box.current;

      if (!el) {
        console.log("[Player] Elemento não encontrado");
        return;
      }

      const before = getComputedStyle(el).opacity;

      el.style.setProperty("opacity", "0", "important");

      console.log("[Player opacity]", {
        elemento: el,
        antes: before,
        depois: getComputedStyle(el).opacity,
      });
    }

    applyOpacity();

    const id = setInterval(applyOpacity, 5000);

    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!ready) return;

    h("");

    const t = p.current;

    if (item.list)
      t.loadPlaylist({
        list: item.list,
        listType: "playlist",
        index: 0,
      });
    else t.loadVideoById(item.id);
  }, [ready, s.track]);

  useEffect(() => {
    if (ready) {
      p.current.setVolume(s.volume);

      if (s.volume > 0)
        p.current.unMute?.();
    }
  }, [ready, s.volume]);

  useEffect(() => {
    if (!ready) return;

    const t = p.current;

    if (!s.playing) t.pauseVideo();
    else {
      t.playVideo();

      const id = setTimeout(() => {
        if (t.getPlayerState() !== 1)
          h("blocked");
      }, 4500);

      return () => clearTimeout(id);
    }
  }, [ready, s.track, s.playing]);

  useEffect(() => {
    if (!ready || !skip || !item.list) return;

    const t = p.current;

    if (skip.type === "prev")
      t.previousVideo();
    else if (
      t.getPlaylistIndex() >=
      (t.getPlaylist()?.length || 1) - 1
    )
      report({ end: true });
    else t.nextVideo();
  }, [skip]);

  return (
    <aside>
      {hint === "blocked" ? (
        <button
          className="release"
          autoFocus
          onClick={enableSound}
        >
          Ativar som {s.output === "tv" ? "na TV" : "no celular"}
        </button>
      ) : (
        hint && <small>{hint}</small>
      )}

      <div
        className="player"
        ref={box}
      />
    </aside>
  );
}
