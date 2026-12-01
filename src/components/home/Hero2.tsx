import { useRef, useEffect, useState, useMemo, useCallback } from "react";
import { motion, useScroll, useTransform, useSpring } from "framer-motion";
import { useT, useI18n } from "@/lib/i18n";
import { useSlotVideoSrc, Editable, useEditMode } from "@/lib/EditMode";
import { usePageContent } from "@/lib/useCmsContent";
import { HeroMediaShowcase } from "@/components/home/HeroMediaShowcase";

const SAND = "#AEAEAC";
const PEARL = "#B9B9B7";

/* Honour data-saver / reduced-motion: skip the autoplay hero video (a heavy
   .mp4 download + continuous motion) and show the high-quality poster still
   instead. Pure performance + a11y win; the default experience is unchanged. */
function useLightHero() {
  const [light, setLight] = useState(false);
  useEffect(() => {
    const dataQ   = window.matchMedia("(prefers-reduced-data: reduce)");
    const motionQ = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as any)?.connection?.saveData === true;
    const update = () => setLight(saveData || dataQ.matches || motionQ.matches);
    update();
    dataQ.addEventListener?.("change", update);
    motionQ.addEventListener?.("change", update);
    return () => {
      dataQ.removeEventListener?.("change", update);
      motionQ.removeEventListener?.("change", update);
    };
  }, []);
  return light;
}

const HERO_OVERLAY = {
  en: { line1: "Al Hamra", line2: "Tower", subtitle: "Discover a place where ambition meets distinction." },
  ar: { line1: "الحمرا", line2: "برج", subtitle: "اكتشف مكاناً يلتقي فيه الطموح بالتميّز." },
} as const;

/* Every lockup line is justified to the same width with SVG textLength, which
   only adds letter-spacing — a line wider than the target gets its words
   squeezed together instead. So each line is measured first: anything too wide
   is wrapped at the word boundary nearest its midpoint, and a single word that
   still overflows is scaled down. The lockup therefore never crushes copy,
   whatever an editor types into the Content Studio. */
const HERO_TEXT_WIDTH = 940;
const HERO_LINE_GAP   = 54;
const SVG_NS = "http://www.w3.org/2000/svg";

function useHeroTextMeasurer() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  // Font metrics change once the brand face loads, so re-measure at that point.
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    let alive = true;
    document.fonts?.ready
      .then(() => alive && setFontsReady(true))
      .catch(() => alive && setFontsReady(true));
    return () => {
      alive = false;
      svgRef.current?.remove();
      svgRef.current = null;
    };
  }, []);

  const measure = useCallback((text: string, size: number, weight: number) => {
    if (!text) return 0;
    if (!svgRef.current) {
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("aria-hidden", "true");
      svg.style.cssText = "position:absolute;left:-9999px;top:0;width:0;height:0";
      document.body.appendChild(svg);
      svgRef.current = svg;
    }
    const t = document.createElementNS(SVG_NS, "text");
    t.textContent = text;
    t.style.fontFamily = "var(--font-brand)";
    t.style.fontSize = String(size);
    t.setAttribute("font-weight", String(weight));
    svgRef.current.appendChild(t);
    const width = t.getComputedTextLength();
    t.remove();
    return width || 0;
  }, []);

  return { measure, fontsReady };
}

/** Split a line into at most two at the word boundary nearest its midpoint. */
function wrapHeroLine(text: string, measure: (t: string, s: number, w: number) => number, size: number, weight: number) {
  if (measure(text, size, weight) <= HERO_TEXT_WIDTH) return [text];
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < 2) return [text];
  let best = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(" ").length - text.length / 2);
    if (diff < bestDiff) { bestDiff = diff; best = i; }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

/** Shrink a line that no wrap can fit (a single long word) to the target width. */
function fitHeroSize(text: string, measure: (t: string, s: number, w: number) => number, size: number, weight: number) {
  const width = measure(text, size, weight);
  return width > HERO_TEXT_WIDTH ? Math.max(20, size * (HERO_TEXT_WIDTH / width) * 0.98) : size;
}

export function Hero2() {
  const t = useT();
  const { lang } = useI18n();
  const { enabled } = useEditMode();
  const ov = usePageContent<any>("home2hero", (HERO_OVERLAY as any)[lang] ?? HERO_OVERLAY.en, lang);
  const isAr = lang === "ar";
  const { measure: measureHeroText, fontsReady } = useHeroTextMeasurer();
  // Lines forced to the same width via SVG textLength. EN is uppercased and
  // letter-spacing auto-stretches each line to match; AR keeps natural
  // (connected) glyphs centred, since Arabic must not be letter-spread.
  const { lines: heroLines, height: heroHeight } = useMemo(() => {
    const base = isAr
      ? [
          { t: ov.line1 as string, size: 150, weight: 300, y: 130, op: 1 },
          { t: ov.line2 as string, size: 104, weight: 700, y: 254, op: 1 },
        ]
      : [
          { t: (ov.line1 as string).toUpperCase(), size: 150, weight: 300, y: 125, op: 1 },
          { t: (ov.line2 as string).toUpperCase(), size: 92, weight: 700, y: 250, op: 1 },
        ];
    const subSize = isAr ? 46 : 44;
    const subTop  = isAr ? 340 : 338;
    const sub     = isAr ? (ov.subtitle as string) : (ov.subtitle as string).toUpperCase();
    const parts   = wrapHeroLine(sub, measureHeroText, subSize, 300);
    const subY    = parts.map((_, i) =>
      subTop - (HERO_LINE_GAP * (parts.length - 1)) / 2 + i * HERO_LINE_GAP,
    );
    const lines = [
      ...base.map((l) => ({ ...l, size: fitHeroSize(l.t, measureHeroText, l.size, l.weight) })),
      ...parts.map((t, i) => ({
        t,
        size: fitHeroSize(t, measureHeroText, subSize, 300),
        weight: 300,
        y: subY[i],
        op: 0.9,
      })),
    ];
    return { lines, height: 370 + (parts.length - 1) * HERO_LINE_GAP };
  }, [ov.line1, ov.line2, ov.subtitle, isAr, measureHeroText, fontsReady]);
  // Legacy single hero video (set via the old CMS slot) — used as the fallback
  // when the multi-media gallery is empty, so nothing is lost.
  const heroVideoSrc = useSlotVideoSrc("home.heroVideo", "/assets/tower-drone.mp4");
  const lightHero = useLightHero();
  const ref      = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const rawY   = useTransform(scrollYProgress, [0, 1], ["0%", "25%"]);
  const mediaY = useSpring(rawY, { stiffness: 60, damping: 18 });

  return (
    <section ref={ref} style={{
      position: "relative", width: "100%", height: "100vh",
      minHeight: 600, overflow: "hidden", background: "#0c0b09",
    }}>
      {/* Full-bleed media — a rotating showcase of admin-managed videos &
          images (falls back to the original single hero video when empty). */}
      <HeroMediaShowcase
        fallbackVideo={heroVideoSrc}
        fallbackPoster="/assets/tower-sunset.jpg"
        lightHero={lightHero}
        mediaY={mediaY}
        pauseLabel={t("hero.pauseVideoAria")}
        playLabel={t("hero.playVideoAria")}
      />

      {/* Gradient overlays — lightened so the media reads brighter; just enough
          bottom scrim for the CTAs and the stats strip, minimal top/left. */}
      <div style={{ position: "absolute", inset: 0,
        background: "linear-gradient(to bottom, rgba(12,11,9,0.12) 0%, transparent 32%, transparent 62%, rgba(12,11,9,0.7) 100%)",
        pointerEvents: "none" }} />
      <div style={{ position: "absolute", inset: 0,
        background: "linear-gradient(to right, rgba(12,11,9,0.38) 0%, rgba(12,11,9,0.1) 35%, transparent 60%)",
        pointerEvents: "none" }} />
      <div style={{ position: "absolute", inset: 0,
        background: `linear-gradient(to top right, rgba(174,174,172,0.1) 0%, transparent 60%)`,
        pointerEvents: "none" }} />

      {/* Scan line */}
      <motion.div
        initial={{ x: "-100%", opacity: 0 }}
        animate={{ x: "120vw", opacity: [0, 0.6, 0] }}
        transition={{ duration: 2.2, delay: 1.6, ease: "easeInOut" }}
        style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 1,
          background: `linear-gradient(to bottom, transparent, ${SAND}88, transparent)`,
          pointerEvents: "none", zIndex: 5 }}
      />

      {/* Red rule */}
      <motion.div
        initial={{ scaleY: 0 }} animate={{ scaleY: 1 }}
        transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
        style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 3,
          background: `linear-gradient(to bottom, ${PEARL}, #D4CFC9 50%, ${PEARL})`, transformOrigin: "top", zIndex: 10 }}
      />

      {/* Headline overlay — centred over the media. The nav carries the
          ENQUIRE CTA, so the hero stays a single quiet statement. */}
      <div style={{
        position: "absolute", inset: 0, zIndex: 8,
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center", textAlign: "center",
        padding: "0 clamp(28px,6vw,96px)", pointerEvents: "none",
      }}>
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
          style={{ margin: 0 }}
          aria-label={`${ov.line1} ${ov.line2}. ${ov.subtitle}`}
        >
          <svg
            viewBox={`0 0 1000 ${heroHeight}`}
            role="img"
            aria-hidden="true"
            style={{
              width: "clamp(340px,60vw,780px)", height: "auto", display: "block",
              margin: "0 auto",
              filter: "drop-shadow(0 2px 30px rgba(0,0,0,0.42))",
            }}
          >
            {heroLines.map((l, i) => (
              <text
                key={i}
                x={isAr ? 500 : 30}
                y={l.y}
                textAnchor={isAr ? "middle" : "start"}
                {...(isAr ? {} : { textLength: HERO_TEXT_WIDTH, lengthAdjust: "spacing" as const })}
                style={{
                  fontFamily: "var(--font-brand)",
                  fontSize: l.size,
                  fontWeight: l.weight as any,
                  fill: "#fff",
                  fillOpacity: l.op,
                }}
              >
                {l.t}
              </text>
            ))}
          </svg>
        </motion.h1>

        {enabled && (
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 6, alignItems: "center", pointerEvents: "auto" }}>
            <Editable id="page_prose:home2hero:line1"><span style={{ color: "#fff", fontFamily: "var(--font-brand)", fontSize: 14 }}>{ov.line1}</span></Editable>
            <Editable id="page_prose:home2hero:line2"><span style={{ color: "#fff", fontFamily: "var(--font-brand)", fontSize: 14 }}>{ov.line2}</span></Editable>
            <Editable id="page_prose:home2hero:subtitle"><span style={{ color: "#fff", fontFamily: "var(--font-brand)", fontSize: 14 }}>{ov.subtitle}</span></Editable>
          </div>
        )}
      </div>

      <style>{`
        .hero-pause-btn { display: flex; }
      `}</style>
    </section>
  );
}
