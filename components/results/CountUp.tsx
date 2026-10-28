"use client";

import { useEffect, useState } from "react";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

// The verdict price counts up briefly when it appears. Server-rendered at the final value; skipped with
// prefers-reduced-motion. Sits inside a .rise card, which hides the jump back to $0 on the first frame.
export default function CountUp({ value, ms = 600 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setShown(value * (1 - (1 - t) ** 3)); // ease-out
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);

  return (
    <>
      <span aria-hidden>{usd(shown)}</span>
      <span className="sr-only">{usd(value)}</span>
    </>
  );
}
