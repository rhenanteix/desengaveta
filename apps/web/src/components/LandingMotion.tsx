"use client";

import { useEffect } from "react";

/** Progressive enhancement: content remains visible without JavaScript.
 * - reveals .reveal elements on scroll
 * - animates [data-count] numbers when visible
 * - subtle 3D tilt on [data-tilt] (pointer devices only)
 * All disabled under prefers-reduced-motion. */
export default function LandingMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const elements = document.querySelectorAll<HTMLElement>(".reveal");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.remove("reveal-pending");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08 },
    );
    elements.forEach((element) => {
      if (element.getBoundingClientRect().top > window.innerHeight) {
        element.classList.add("reveal-pending");
        observer.observe(element);
      }
    });

    const counters = document.querySelectorAll<HTMLElement>("[data-count]");
    const countObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          countObserver.unobserve(el);
          const target = Number(el.dataset.count ?? "0");
          if (!Number.isFinite(target) || target <= 0) continue;
          const duration = 1100;
          const start = performance.now();
          const tick = (now: number) => {
            const p = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = String(Math.round(target * eased));
            if (p < 1) requestAnimationFrame(tick);
            else el.textContent = String(target);
          };
          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.4 },
    );
    counters.forEach((el) => countObserver.observe(el));

    const fine = window.matchMedia("(pointer: fine)").matches;
    const tiltTargets = document.querySelectorAll<HTMLElement>("[data-tilt]");
    const cleanups: Array<() => void> = [];
    if (fine) {
      tiltTargets.forEach((el) => {
        const group = el.closest<HTMLElement>("[data-tilt-group]") ?? el;
        const onMove = (e: PointerEvent) => {
          const rect = group.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width - 0.5;
          const y = (e.clientY - rect.top) / rect.height - 0.5;
          el.style.transform = `rotate(-3deg) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg)`;
        };
        const onLeave = () => {
          el.style.transform = "";
        };
        group.addEventListener("pointermove", onMove);
        group.addEventListener("pointerleave", onLeave);
        cleanups.push(() => {
          group.removeEventListener("pointermove", onMove);
          group.removeEventListener("pointerleave", onLeave);
        });
      });
    }

    return () => {
      observer.disconnect();
      countObserver.disconnect();
      cleanups.forEach((fn) => fn());
      elements.forEach((element) => element.classList.remove("reveal-pending"));
    };
  }, []);
  return null;
}
