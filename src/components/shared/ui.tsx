import { ReactNode, useRef } from "react";
import { motion }    from "framer-motion";
import { useInView } from "framer-motion";
import { fadeUp } from "@/lib/motion";
import { Editable } from "@/lib/EditMode";

const CG = "'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif";

/* ── SCROLL REVEAL ───────────────────────── */
interface RvProps { children: ReactNode; delay?: number; style?: React.CSSProperties; className?: string; }
export function Rv({ children, delay=0, style, className }: RvProps) {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" as Parameters<typeof useInView>[1]["margin"] });
  return (
    <motion.div ref={ref} style={style} className={className}
      variants={fadeUp}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1], delay }}
    >{children}</motion.div>
  );
}


/* ── STATS BAR ───────────────────────────── */
interface Stat { number: string; unit?: string; label: string; }
export function StatsBar({ stats, editKey, editField = "stats" }: { stats: Stat[]; editKey?: string; editField?: string }) {
  // Size the whole row uniformly, driven by the longest value so every cell
  // in a row matches while the longest entry still fits.
  const sizeFor = (l: number) => l <= 4 ? "clamp(36px,4vw,52px)" : l <= 9 ? "clamp(26px,2.8vw,40px)" : "clamp(19px,2.1vw,30px)";
  const maxLen = stats.reduce((m, s) => Math.max(m, String(s.number ?? "").replace(/\s+/g, "").length), 0);
  const numberSize = sizeFor(maxLen);
  return (
    <div className="stats-bar" style={{ gridTemplateColumns: `repeat(${stats.length},1fr)` }}>
      {stats.map(({ number, unit, label }, i) => (
        <Rv key={label} delay={i*0.08}>
          <div className="stats-bar-cell"
            style={{ borderRight: i<stats.length-1 ? "1px solid rgba(29,29,27,0.09)" : "none", transition:"background 0.3s", cursor:"default" }}
            onMouseEnter={e=>((e.currentTarget as HTMLDivElement).style.background="#FAFAFA")}
            onMouseLeave={e=>((e.currentTarget as HTMLDivElement).style.background="#fff")}
          >
            <div style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize: numberSize, fontWeight:300, lineHeight:1.1, color:"#1D1D1B", marginBottom:8 }}>
              {editKey ? <Editable id={`page_prose:${editKey}:${editField}.${i}.number`}>{number}</Editable> : number}{unit && <span style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"clamp(14px,2vw,20px)", fontWeight:200, color:"#6B6B6B" }}>{editKey ? <Editable id={`page_prose:${editKey}:${editField}.${i}.unit`}>{unit}</Editable> : unit}</span>}
            </div>
            <div style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize: "10px", letterSpacing:"0.3em", textTransform:"uppercase", color:"#6B6B6B" }}>{editKey ? <Editable id={`page_prose:${editKey}:${editField}.${i}.label`}>{label}</Editable> : label}</div>
          </div>
        </Rv>
      ))}
    </div>
  );
}

/* ── FEATURE GRID ────────────────────────── */
interface Feature { number: string; title: string; body: string; }
export function FeatureGrid({ features, editKey, editField = "features" }: { features: Feature[]; editKey?: string; editField?: string }) {
  return (
    <div className="feature-grid">
      {features.map(({ number, title, body }, i) => (
        <div key={number} className="ah-card-hover" style={{ background:"#fff", padding:"clamp(28px,2.4vw,40px) clamp(24px,2.2vw,34px)" }}
          onMouseEnter={e=>((e.currentTarget as HTMLDivElement).style.background="#FAFAFA")}
          onMouseLeave={e=>((e.currentTarget as HTMLDivElement).style.background="#fff")}
        >
          <div style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize: "10px", color:"#6B6B6B", letterSpacing:"0.2em", marginBottom:10 }}>{editKey ? <Editable id={`page_prose:${editKey}:${editField}.${i}.number`}>{number}</Editable> : number}</div>
          <div style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"13px", fontWeight:500, color:"#1D1D1B", marginBottom:8, letterSpacing:"0.04em" }}>{editKey ? <Editable id={`page_prose:${editKey}:${editField}.${i}.title`}>{title}</Editable> : title}</div>
          <div style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"12px", color:"#6B6B6B", lineHeight:1.8 }}>{editKey ? <Editable id={`page_prose:${editKey}:${editField}.${i}.body`}>{body}</Editable> : body}</div>
        </div>
      ))}
    </div>
  );
}

/* ── SPEC TABLE ──────────────────────────── */
interface Spec { label: string; value: string; }
export function SpecTable({ specs }: { specs: Spec[] }) {
  return (
    <div>
      {specs.map(({ label, value }, i) => (
        <div key={label} style={{ display:"flex", flexWrap:"wrap", alignItems:"baseline", gap:"8px 24px", padding:"14px 0", borderBottom: i<specs.length-1 ? "1px solid rgba(29,29,27,0.07)":"none" }}>
          <div style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize: "10.5px", letterSpacing:"0.22em", textTransform:"uppercase", color:"#6B6B6B", minWidth:"clamp(130px,20vw,200px)", flexShrink:0 }}>{label}</div>
          <div style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"14px", fontWeight:300, color:"#1D1D1B" }}>{value}</div>
        </div>
      ))}
    </div>
  );
}

/* ── TWO-COL SECTION ─────────────────────── */
interface TwoColProps { left: ReactNode; right: ReactNode; flip?: boolean; bg?: string; }
export function TwoCol({ left, right, flip=false, bg="#fff" }: TwoColProps) {
  return (
    <div className="grid-2col" style={{ background:bg, borderTop:"1px solid rgba(29,29,27,0.09)" }}>
      {flip ? <>{right}{left}</> : <>{left}{right}</>}
    </div>
  );
}

/* ── SECTION WRAPPER ─────────────────────── */
import { PatternBackground } from "@/components/shared/PatternBand";
interface SWProps { children: ReactNode; bg?: string; style?: React.CSSProperties; withPattern?: boolean; patternOpacity?: number; title?: string; tag?: string; }
export function Section({ children, bg="#fff", style, withPattern=true, patternOpacity=0.25, title, tag }: SWProps) {
  const isLight = bg === "#fff" || bg === "#FAFAFA" || bg === "white" || bg.startsWith("#F");
  
  const content = (
    <div style={{ maxWidth: 1360, margin: "0 auto" }}>
      {tag && <Rv><Tag>{tag}</Tag></Rv>}
      {title && <Rv delay={0.1}><H2>{title}</H2></Rv>}
      {children}
    </div>
  );

  if (withPattern && isLight) {
    return (
      <PatternBackground opacity={patternOpacity} className="ah-section" style={{ background: bg, borderTop: "1px solid rgba(29,29,27,0.09)", ...style }}>
        {content}
      </PatternBackground>
    );
  }
  return (
    <section className="ah-section" style={{ background: bg, borderTop: "1px solid rgba(29,29,27,0.09)", ...style }}>
      {content}
    </section>
  );
}

/* ── SECTION TAG ─────────────────────────── */
export function Tag({ children }: { children: ReactNode }) {
  const ref    = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" as Parameters<typeof useInView>[1]["margin"] });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, x: -16 }}
      animate={inView ? { opacity: 1, x: 0 } : {}}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 20 }}
    >
      <motion.span
        initial={{ scaleX: 0 }}
        animate={inView ? { scaleX: 1 } : {}}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        style={{ display: "block", width: 24, height: 1, background: "#B9B9B7", transformOrigin: "left", flexShrink: 0 }}
        aria-hidden="true"
      />
      <span style={{ fontFamily: CG, fontSize: "10.5px", letterSpacing: "0.4em", textTransform: "uppercase", color: "#6B6B6B" }}>
        {children}
      </span>
    </motion.div>
  );
}

/* ── HEADING ─────────────────────────────── */
export function H2({ children }: { children: ReactNode }) {
  const ref    = useRef<HTMLHeadingElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" as Parameters<typeof useInView>[1]["margin"] });
  return (
    <motion.h2
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.05 }}
      style={{ fontFamily: CG, fontSize: "clamp(24px,3vw,48px)", fontWeight: 200, lineHeight: 1.16, letterSpacing: "-0.018em", color: "#1D1D1B", marginBottom: 28 }}
    >
      {children}
    </motion.h2>
  );
}

/* ── BODY TEXT ───────────────────────────── */
export function Body({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return <p style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"14.5px", fontWeight:300, color:"#6B6B6B", lineHeight:1.95, ...style }}>{children}</p>;
}

/* ── DARK BAND ───────────────────────────── */
interface DarkBandProps { title: string; subtitle?: string; ctaLabel: string; ctaHref: string; }
export function DarkBand({ title, subtitle, ctaLabel, ctaHref, editKey, editFields }: DarkBandProps & { editKey?: string; editFields?: { title?: string; subtitle?: string; cta?: string; kicker?: string } }) {
  const kTitle = editFields?.title ?? "darkTitle";
  const kSub   = editFields?.subtitle ?? "darkSubtitle";
  const kCta   = editFields?.cta ?? "darkCta";
  const kKicker = editFields?.kicker ?? "darkKicker";
  const h3Style = { fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"clamp(20px,2.5vw,38px)", fontWeight:200, color:"#fff", lineHeight:1.3 } as React.CSSProperties;
  return (
    <section className="dark-band" style={{ background:"#1D1D1B" }}>
      <div>
        <div style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize: "10px", letterSpacing:"0.4em", textTransform:"uppercase", color:"rgba(255,255,255,0.35)", marginBottom:16 }}>{editKey ? <Editable id={`page_prose:${editKey}:${kKicker}`}>Next Step</Editable> : "Next Step"}</div>
        {editKey
          ? <h3 style={h3Style}><Editable id={`page_prose:${editKey}:${kTitle}`}><span dangerouslySetInnerHTML={{ __html:title }} /></Editable></h3>
          : <h3 style={h3Style} dangerouslySetInnerHTML={{ __html:title }} />}
        {subtitle && <p style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"14px", fontWeight:300, color:"rgba(255,255,255,0.45)", lineHeight:1.8, marginTop:12, maxWidth:480 }}>{editKey ? <Editable id={`page_prose:${editKey}:${kSub}`}>{subtitle}</Editable> : subtitle}</p>}
      </div>
      <a href={ctaHref}
        style={{ display:"inline-flex", alignItems:"center", gap:10, background:"#fff", color:"#1D1D1B", fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"10.5px", fontWeight:500, letterSpacing:"0.22em", textTransform:"uppercase", padding:"15px 30px", textDecoration:"none", flexShrink:0, whiteSpace:"nowrap", transition:"opacity 0.3s" }}
        onMouseEnter={e=>(e.currentTarget.style.opacity="0.88")}
        onMouseLeave={e=>(e.currentTarget.style.opacity="1")}
      >
        {editKey ? <Editable id={`page_prose:${editKey}:${kCta}`}>{ctaLabel}</Editable> : ctaLabel}
        <svg width="12" height="9" viewBox="0 0 12 9" fill="none"><path d="M1 4.5H11M7 1L11 4.5L7 8" stroke="#1D1D1B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </a>
    </section>
  );
}

/* ── AWARD TABLE ─────────────────────────── */
interface Award { year: string; award: string; org: string; notes?: string; }
export function AwardTable({ awards }: { awards: Award[] }) {
  return (
    <div style={{ borderTop:"1px solid rgba(29,29,27,0.09)" }}>
      <div className="award-table-row" style={{ padding:"14px 0", borderBottom:"1px solid rgba(29,29,27,0.09)" }}>
        {["Year","Award","Organisation","Notes"].map(h => (
          <div key={h} className={h==="Notes"?"award-table-notes":h==="Organisation"?"award-table-org":""} style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize: "10px", letterSpacing:"0.25em", textTransform:"uppercase", color:"#6B6B6B" }}>{h}</div>
        ))}
      </div>
      {awards.map(({ year, award, org, notes }) => (
        <Rv key={year+award}>
          <div className="award-table-row"
            style={{ padding:"18px 0", borderBottom:"1px solid rgba(29,29,27,0.06)", transition:"background 0.2s" }}
            onMouseEnter={e=>((e.currentTarget as HTMLDivElement).style.background="#FAFAFA")}
            onMouseLeave={e=>((e.currentTarget as HTMLDivElement).style.background="transparent")}
          >
            <div style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"22px", fontWeight:300, color:"#1D1D1B" }}>{year}</div>
            <div style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"13px", fontWeight:400, color:"#1D1D1B" }}>{award}</div>
            <div className="award-table-org" style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"12px", color:"#6B6B6B" }}>{org}</div>
            <div className="award-table-notes" style={{ fontFamily:"'Century Gothic','AppleGothic','Gill Sans MT','Gill Sans',Futura,'Trebuchet MS',sans-serif", fontSize:"11.5px", color:"#6B6B6B", fontStyle:"italic" }}>{notes}</div>
          </div>
        </Rv>
      ))}
    </div>
  );
}
