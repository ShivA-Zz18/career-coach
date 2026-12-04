import { useEffect, useRef, useMemo } from "react";
import { motion } from "framer-motion";

function DeepSpaceCanvas() {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const lastRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let W = window.innerWidth;
    let H = window.innerHeight;
    canvas.width = W;
    canvas.height = H;

    const STAR_CONFIGS = [
      { count: 110, minSize: 0.4, maxSize: 0.9, speed: 0.007, minA: 0.2, maxA: 0.5, col: "255,255,255", glowChance: 0 },
      { count: 50, minSize: 0.8, maxSize: 1.6, speed: 0.013, minA: 0.3, maxA: 0.7, col: "200,235,255", glowChance: 0.15 },
      { count: 20, minSize: 1.2, maxSize: 2.2, speed: 0.022, minA: 0.4, maxA: 0.8, col: "180,210,255", glowChance: 0.35 },
    ];
    const stars = [];
    STAR_CONFIGS.forEach((cfg) => {
      for (let i = 0; i < cfg.count; i++) {
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          size: cfg.minSize + Math.random() * (cfg.maxSize - cfg.minSize),
          baseA: cfg.minA + Math.random() * (cfg.maxA - cfg.minA),
          speed: cfg.speed,
          twinkle: 0.006 + Math.random() * 0.018,
          phase: Math.random() * Math.PI * 2,
          col: cfg.col,
          glows: Math.random() < cfg.glowChance,
        });
      }
    });

    const PALETTE = [[0, 210, 255], [168, 85, 247], [236, 72, 153], [57, 255, 20]];
    const MAX_DIST = 140;
    const particles = Array.from({ length: 28 }, () => {
      const col = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.28,
        r: 1.2 + Math.random() * 1.3,
        col,
        baseA: 0.55 + Math.random() * 0.45,
        pulse: Math.random() * Math.PI * 2,
      };
    });

    const FPS_INTERVAL = 1000 / 30;

    const draw = (ts) => {
      animRef.current = requestAnimationFrame(draw);
      const delta = ts - lastRef.current;
      if (delta < FPS_INTERVAL) return;
      lastRef.current = ts - (delta % FPS_INTERVAL);

      ctx.clearRect(0, 0, W, H);
      const t = ts * 0.001;

      stars.forEach((s) => {
        s.y -= s.speed;
        if (s.y < -s.size * 2) s.y = H + s.size;
        const flicker = Math.sin(t * s.twinkle * 60 + s.phase);
        const a = Math.max(0.04, s.baseA + flicker * 0.22);

        if (s.glows) {
          const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * 4.5);
          g.addColorStop(0, `rgba(${s.col},${a})`);
          g.addColorStop(0.4, `rgba(${s.col},${a * 0.25})`);
          g.addColorStop(1, `rgba(${s.col},0)`);
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 4.5, 0, Math.PI * 2);
          ctx.fillStyle = g;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.col},${a})`;
        ctx.fill();
      });

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        p.pulse += 0.022;
      });

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < MAX_DIST * MAX_DIST) {
            const s = 1 - Math.sqrt(d2) / MAX_DIST;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(${a.col[0]},${a.col[1]},${a.col[2]},${s * 0.16})`;
            ctx.lineWidth = s * 1.1;
            ctx.stroke();
          }
        }
      }

      particles.forEach((p) => {
        const pulse = 0.78 + Math.sin(p.pulse) * 0.22;
        const [r, g, b] = p.col;
        const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
        grd.addColorStop(0, `rgba(${r},${g},${b},${p.baseA * pulse * 0.55})`);
        grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 5, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * pulse, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${p.baseA * pulse})`;
        ctx.fill();
      });
    };

    animRef.current = requestAnimationFrame(draw);

    const onResize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W;
      canvas.height = H;
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-[1]"
      style={{ opacity: 0.85 }}
    />
  );
}

function DriftOrbs() {
  const orbs = useMemo(
    () => [
      { id: 0, x: "10%", y: "15%", w: 600, h: 480, r: "0,210,255", a: 0.05, dur: 28, dx: 55, dy: 35 },
      { id: 1, x: "65%", y: "52%", w: 650, h: 520, r: "168,85,247", a: 0.045, dur: 36, dx: -48, dy: -32 },
      { id: 2, x: "35%", y: "72%", w: 480, h: 380, r: "236,72,153", a: 0.038, dur: 22, dx: 38, dy: -28 },
      { id: 3, x: "75%", y: "6%", w: 380, h: 320, r: "0,210,255", a: 0.035, dur: 26, dx: -28, dy: 42 },
    ],
    []
  );

  return (
    <div className="fixed inset-0 pointer-events-none z-[2] overflow-hidden">
      {orbs.map((o) => (
        <motion.div
          key={o.id}
          style={{
            position: "absolute",
            left: o.x,
            top: o.y,
            width: o.w,
            height: o.h,
            borderRadius: "50%",
            background: `radial-gradient(ellipse, rgba(${o.r},${o.a}) 0%, rgba(${o.r},${o.a * 0.3}) 50%, transparent 70%)`,
            filter: "blur(60px)",
            willChange: "transform",
          }}
          animate={{ x: [0, o.dx, 0], y: [0, o.dy, 0], scale: [1, 1.1, 1] }}
          transition={{ duration: o.dur, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

function Comets() {
  const comets = useMemo(
    () =>
      Array.from({ length: 4 }, (_, i) => ({
        id: i,
        startX: 8 + Math.random() * 60,
        startY: 3 + Math.random() * 25,
        length: 85 + Math.random() * 110,
        angle: 18 + Math.random() * 26,
        dur: 1.6 + Math.random() * 1.2,
        delay: i * 4 + Math.random() * 5,
        col: i % 3 === 0 ? "168,85,247" : i % 3 === 1 ? "0,210,255" : "236,72,153",
      })),
    []
  );

  return (
    <div className="fixed inset-0 pointer-events-none z-[3] overflow-hidden">
      {comets.map((c) => (
        <motion.div
          key={c.id}
          style={{
            position: "absolute",
            left: `${c.startX}%`,
            top: `${c.startY}%`,
            width: c.length,
            height: 1.5,
            borderRadius: 9999,
            background: `linear-gradient(90deg, rgba(${c.col},0.9), rgba(${c.col},0.3) 60%, transparent)`,
            boxShadow: `0 0 6px rgba(${c.col},0.7)`,
            transformOrigin: "left center",
            rotate: c.angle,
            willChange: "transform, opacity",
          }}
          initial={{ scaleX: 0, opacity: 0, x: 0 }}
          animate={{ scaleX: [0, 1, 1, 0], opacity: [0, 1, 0.85, 0], x: [0, c.length * 2.6] }}
          transition={{
            duration: c.dur,
            delay: c.delay,
            repeat: Infinity,
            repeatDelay: 10 + Math.random() * 9,
            ease: "easeOut",
            times: [0, 0.1, 0.82, 1],
          }}
        />
      ))}
    </div>
  );
}

function HexMesh() {
  return (
    <svg className="fixed inset-0 w-full h-full pointer-events-none z-[4]" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="hg" x="0" y="0" width="90" height="75" patternUnits="userSpaceOnUse">
          <line x1="0" y1="37.5" x2="90" y2="37.5" stroke="rgba(255,255,255,0.018)" strokeWidth="0.5" />
          <line x1="0" y1="0" x2="45" y2="37.5" stroke="rgba(255,255,255,0.014)" strokeWidth="0.5" />
          <line x1="45" y1="37.5" x2="90" y2="0" stroke="rgba(255,255,255,0.014)" strokeWidth="0.5" />
          <line x1="0" y1="75" x2="45" y2="37.5" stroke="rgba(255,255,255,0.014)" strokeWidth="0.5" />
          <line x1="45" y1="37.5" x2="90" y2="75" stroke="rgba(255,255,255,0.014)" strokeWidth="0.5" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#hg)" />
    </svg>
  );
}

export default function AmbientBackground() {
  return (
    <>
      <div
        className="fixed inset-0 z-0"
        style={{
          background:
            "linear-gradient(155deg, hsl(235 65% 7%) 0%, hsl(228 55% 10%) 40%, hsl(242 50% 7%) 70%, hsl(222 60% 6%) 100%)",
        }}
      />
      <DeepSpaceCanvas />
      <DriftOrbs />
      <Comets />
      <HexMesh />
      <div
        className="fixed inset-0 pointer-events-none z-[5]"
        style={{
          background: "radial-gradient(ellipse at 50% 40%, transparent 30%, rgba(4,6,16,0.7) 100%)",
        }}
      />
    </>
  );
}
