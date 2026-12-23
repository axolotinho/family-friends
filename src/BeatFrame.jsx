import { memo, useEffect, useRef } from "react";

// A continuous row of equalizer bars on each edge, driven by the selected BPM.
export default memo(function BeatFrame({ tempo }) {
  const ref = useRef();
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    let width,
      height,
      frame,
      last = -100;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const bpm = Number(tempo) > 0 ? Number(tempo) : 110;
    function size() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const ratio = Math.min(1.5, devicePixelRatio, 2400 / width);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    size();
    function draw(ms) {
      frame = requestAnimationFrame(draw);
      if (ms - last < 32) return;
      last = ms;
      const beat = (ms * bpm) / 60000,
        unit = Math.min(width, height) / 100;
      const pitch = Math.max(6, unit * 1.58);
      const motion = reduced.matches ? 0.32 : 1;
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = "#111111";
      ctx.lineCap = "round";
      // The four corner medallions pulse in opposite pairs.
      for (let corner = 0; corner < 4; corner++) {
        const kick =
          motion *
          Math.pow(
            (1 + Math.cos(2 * Math.PI * beat + corner * Math.PI)) / 2,
            2,
          );
        const radius = unit * (1.24 + 0.93 * kick);
        ctx.save();
        ctx.translate(
          corner === 1 || corner === 2 ? width - unit * 2.98 : unit * 2.98,
          corner >= 2 ? height - unit * 2.98 : unit * 2.98,
        );
        ctx.fillStyle = "#111";
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, 2 * Math.PI);
        ctx.fill();
        ctx.lineWidth = unit * (0.19 + 0.13 * kick);
        ctx.beginPath();
        ctx.arc(0, 0, radius + unit * (0.58 + 0.04 * kick), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.33, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
      }
      for (let side = 0; side < 4; side++) {
        ctx.save();
        ctx.translate(
          side === 1 || side === 2 ? width : 0,
          side >= 2 ? height : 0,
        );
        ctx.rotate((side * Math.PI) / 2);
        const length = side % 2 ? height : width;
        const count = Math.max(1, Math.floor((length - 12 * unit) / pitch));
        const step = (length - 12 * unit) / count;
        ctx.lineWidth = step * 0.59;
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          const x = 6 * unit + (i + 0.5) * step;
          const d = Math.abs(i - (count - 1) * 0.5);
          const wave =
            0.5 + 0.5 * Math.cos(d * 0.39 - beat * motion * 2.1 + side);
          const accent = 0.5 + 0.5 * Math.sin(d * 1.71 + side * 0.81);
          const pulse = Math.pow(
            0.5 + 0.5 * Math.cos(2 * Math.PI * (beat - d * 0.021)),
            3,
          );
          const hit = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * beat), 2);
          const amplitude =
            (0.43 + wave * 0.34 + accent * 0.23) *
            (0.28 + 0.78 * motion * pulse + 0.43 * motion * hit);

          const taper = Math.min(1, (i + 1) / 5, (count - i) / 5);
          const angle = i * 0.29 + side * 1.5 - beat * motion * 3.1;
          const bob = (0.5 + 0.5 * Math.sin(angle)) * motion * taper;
          const swing =
            motion * Math.sin(angle + Math.PI / 3) * unit * 1.1 * taper;
          const base = unit * (0.82 + bob * 1.16);
          const top =
            base + unit * (0.24 + amplitude * taper * (side % 2 ? 5.2 : 4.6));
          ctx.moveTo(x, base);
          ctx.lineTo(x + swing, top);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
    frame = requestAnimationFrame(draw);
    const resize = window.ResizeObserver ? new ResizeObserver(size) : null;
    resize?.observe(canvas);
    window.addEventListener("resize", size);
    return () => {
      resize?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", size);
    };
  }, [tempo]);
  return <canvas className="beatFrame" aria-hidden="true" ref={ref} />;
});
