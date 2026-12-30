"use client";

import { useEffect, useRef } from "react";
import styles from "./page.module.css";

// Coordonnées du tranchant dans l’illustration de 1672 × 941.
const blade = "M1325 313 L1385 315 Q1370 625 1315 941 H1258 Q1310 625 1325 313 Z";

export function Katana() {
  const reflection = useRef<SVGGElement>(null);

  const spark = useRef<SVGGElement>(null);

  useEffect(() => {
    const flare = spark.current;
    const light = reflection.current;

    let frame = 0;
    let position = 0;
    let target = 0;

    function paint() {
      position += (target - position) * 0.16;
      if (Math.abs(target - position) < 0.001) position = target;

      // Même courbe quadratique que le bord gauche du masque, parcourue depuis la garde.
      const t = 0.09 + position * 0.86;
      const x = 1325 - 30 * t - 37 * t * t;
      const y = 313 + 624 * t + 4 * t * t;
      const transform = `translate(${x} ${y})`;
      light?.setAttribute("transform", transform);
      flare?.setAttribute("transform", transform);
      frame = position === target ? 0 : requestAnimationFrame(paint);
    }

    function followScroll() {
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      target = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
      if (!frame) frame = requestAnimationFrame(paint);
    }

    followScroll();
    window.addEventListener("scroll", followScroll, { passive: true });
    window.addEventListener("resize", followScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", followScroll);
      window.removeEventListener("resize", followScroll);
    };
  }, []);

  return (
    <svg aria-hidden="true" viewBox="1156 0 400 941" className={styles.katana}>
      <defs>
        <clipPath id="sword">
          <path d="M1325 0 H1389 L1391 255 L1414 257 Q1427 263 1415 266 H1387 L1385 315 L1324 314 V265 L1291 262 Q1282 257 1291 253 H1322 Z" />
          <path d={blade} />
        </clipPath>
        <clipPath id="steel">
          <path d={blade} />
        </clipPath>
        <linearGradient id="glint" x2="0" y2="100%">
          <stop stopColor="#92bbff" stopOpacity="0" />
          <stop offset=".38" stopColor="#b5ddff" stopOpacity=".35" />
          <stop offset=".49" stopColor="#fff" stopOpacity=".98" />
          <stop offset=".54" stopColor="#fff2cc" stopOpacity=".68" />
          <stop offset="1" stopColor="#ffdc97" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="halo">
          <stop stopColor="white" />
          <stop offset=".12" stopColor="#fff5df" stopOpacity=".85" />
          <stop offset=".4" stopColor="#ffd99b" stopOpacity=".24" />
          <stop offset="1" stopColor="#ffcd91" stopOpacity="0" />
        </radialGradient>
        <g ref={reflection} id="reflection" transform="translate(1322 369)">
          <rect
            x="-32"
            y="-75"
            width="145"
            height="150"
            fill="url(#glint)"
            transform="skewY(-28)"
          />
        </g>
      </defs>
      <g className={styles.swing}>
        <image href="/katana.webp" width="1672" height="941" clipPath="url(#sword)" />
        <g className={styles.light}>
          <g clipPath="url(#steel)">
            <use href="#reflection" />
          </g>
          <g ref={spark} transform="translate(1322 369)">
            <circle r="55" fill="url(#halo)" />
            <ellipse rx="146" ry="3" fill="url(#halo)" transform="rotate(-9)" />
            <path
              d="M-44 0 L-2 -1 L0 -23 L2 -1 L44 0 L2 1 L0 23 L-2 1 Z"
              fill="white"
              transform="rotate(-9)"
            />
          </g>
        </g>
      </g>
    </svg>
  );
}
