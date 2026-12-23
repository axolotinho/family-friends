import { memo, useEffect, useRef } from "react";

// Four continuous liquid edges. All measurements use logical screen pixels.
export default memo(function Ink({ tempo }) {
  const ref = useRef();
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    let w,
      h,
      frame,
      last = -100;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function size() {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const ratio = Math.min(1.5, devicePixelRatio, 2000 / w);
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    size();
    const { sin, cos, PI } = Math;
    function draw(ms) {
      frame = requestAnimationFrame(draw);
      if (ms - last < 32) return;
      last = ms;
      const t = ms * 0.001 * (reduced ? 0.22 : 1),
        beat = Math.pow((1 + cos((t * 2 * PI * (tempo || 90)) / 60)) / 2, 3);
      const unit = Math.min(w, h) * 0.01;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#111111";
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.translate(k === 1 || k === 2 ? w : 0, k >= 2 ? h : 0);
        ctx.rotate((k * PI) / 2);
        const length = k % 2 ? h : w,
          scale = k % 2 ? 1.14 : 0.72;
        const f = (x) => {
          const u = x / length,
            a = 2 * PI * u;
          const corner = 8 * Math.exp(-Math.min(u, 1 - u) * 18);
          return (
            unit *
            scale *
            (1.75 +
              corner +
              0.55 * sin(a * 4 + t * 2 + k) +
              0.35 * sin(a * 11 - t * 3) +
              (0.9 + beat * 1.5) *
                Math.pow(0.5 + 0.5 * sin(a * 6 - t * 2 + k), 3))
          );
        };
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let i = 0; i <= 140; i++) {
          let x = (length * i) / 140;
          ctx.lineTo(x, f(x));
        }
        ctx.lineTo(length, 0);
        ctx.fill();
        for (let j = 0; j < 9; j++) {
          const phase = j * 7.2 + k * 3.8,
            u = (j + 0.5 + 0.21 * sin(t * 1.25 + phase)) / 9,
            x = u * length;
          const stretch = 0.52 + 0.48 * sin(t * 2 + phase);
          const y = f(x) * 0.78,
            wide = unit * (1.3 + stretch),
            tipY = y + unit * scale * (1.8 + 4 * stretch + beat),
            dir = j % 2 ? 1 : -1;
          const dx = unit * (2 + 2 * sin(phase + t)) * dir,
            tipX = x + dx;
          ctx.beginPath();
          ctx.moveTo(x - wide, 0);
          ctx.lineTo(x - wide, y * 0.7);
          ctx.bezierCurveTo(
            x + dx * 0.15,
            y,
            x + dx * 0.36 - unit,
            tipY + unit * 0.5,
            tipX,
            tipY,
          );
          ctx.bezierCurveTo(
            x + dx * 0.55 + unit,
            tipY - unit * 0.3,
            x + dx * 0.15 + unit,
            y,
            x + wide,
            y * 0.7,
          );
          ctx.lineTo(x + wide, 0);
          ctx.fill();
          if (j % 2) {
            ctx.beginPath();
            ctx.arc(
              tipX + dir * unit,
              tipY + unit * (1.1 + stretch),
              unit * (0.22 + 0.38 * stretch),
              0,
              PI * 2,
            );
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }
    frame = requestAnimationFrame(draw);
    window.addEventListener("resize", size);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", size);
    };
  }, [tempo]);
  return <canvas aria-hidden="true" className="ink" ref={ref} />;
});
