"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function MotionShell() {
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDesktopPointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const cleanups: Array<() => void> = [];

    if (!prefersReduced) {
      // Masked kinetic typography reveals
      gsap.utils.toArray<HTMLElement>("[data-reveal-text]").forEach((block) => {
        const targets = block.querySelectorAll(".reveal-item");
        gsap.fromTo(
          targets.length ? targets : block,
          { yPercent: 110, rotate: 2, opacity: 0 },
          {
            yPercent: 0,
            rotate: 0,
            opacity: 1,
            duration: 0.85,
            stagger: 0.07,
            ease: "power4.out",
            scrollTrigger: {
              trigger: block,
              start: "top 90%",
              once: true,
            },
          }
        );
      });

      // Magnetic CTAs & Cursor-Tracking Spotlight Cards (Desktop Pointer Only)
      if (isDesktopPointer) {
        document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((btn) => {
          const strength = parseFloat(btn.dataset.magnetic || "0.3") || 0.3;
          const xTo = gsap.quickTo(btn, "x", { duration: 0.45, ease: "elastic.out(1, 0.4)" });
          const yTo = gsap.quickTo(btn, "y", { duration: 0.45, ease: "elastic.out(1, 0.4)" });

          const onMove = (e: MouseEvent) => {
            const rect = btn.getBoundingClientRect();
            xTo((e.clientX - (rect.left + rect.width / 2)) * strength);
            yTo((e.clientY - (rect.top + rect.height / 2)) * strength);
          };
          const onLeave = () => {
            xTo(0);
            yTo(0);
          };
          btn.addEventListener("mousemove", onMove);
          btn.addEventListener("mouseleave", onLeave);
          cleanups.push(() => {
            btn.removeEventListener("mousemove", onMove);
            btn.removeEventListener("mouseleave", onLeave);
          });
        });

        document.querySelectorAll<HTMLElement>("[data-spotlight]").forEach((card) => {
          const onMove = (e: MouseEvent) => {
            const rect = card.getBoundingClientRect();
            card.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
            card.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
          };
          card.addEventListener("mousemove", onMove);
          cleanups.push(() => card.removeEventListener("mousemove", onMove));
        });
      }
    }

    return () => {
      cleanups.forEach((fn) => fn());
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  return <div aria-hidden="true" className="film-grain" />;
}
