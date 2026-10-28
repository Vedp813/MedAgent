"use client";

import { useLayoutEffect, useRef, useState } from "react";

// A section that rises in when it scrolls into view, once (CSS: [data-rv] in globals.css; children marked
// data-reveal-item stagger by --i). The state lives in React and changes only after this element has hydrated, so
// server and client HTML always match. Starts visible: if script never runs, or the section is already on screen,
// nothing is ever hidden.
export default function Reveal(props: React.ComponentProps<"section">) {
  const ref = useRef<HTMLElement>(null);
  const [rv, setRv] = useState<"wait" | "in">();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || el.getBoundingClientRect().top < innerHeight * 0.88) return; // on screen already: leave it be
    setRv("wait");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setRv("in");
        io.disconnect();
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return <section ref={ref} data-rv={rv} {...props} />;
}
