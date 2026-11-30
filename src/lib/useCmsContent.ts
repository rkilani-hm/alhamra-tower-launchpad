/* ──────────────────────────────────────────────────────────────────────────
   CMS read layer — Supabase-backed content with static fallback.

   Philosophy: the database is an OVERRIDE, never a hard dependency. Every hook
   returns the static value first and swaps in published DB content once it
   arrives. If Supabase is unreachable, a row is unpublished, or the query
   fails, the site silently keeps the original locale-file content. The site
   can never be worse than it was before the CMS existed.

   Only rows with status='published' are ever read (RLS also enforces this for
   anon visitors). Draft content stays invisible until a manager publishes.
────────────────────────────────────────────────────────────────────────── */

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Lang } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n";
import { applyVariant } from "@/lib/previewVariants";

/* Shape the Stats component already consumes (see components/home/Stats.tsx) */
export interface Counter {
  key: string;
  start: number;
  end: number;
  step: number;
  display: string;
  unit: string;
}

export interface CmsAward {
  year: string;
  ribbon: string;
  title: string;
  org: string;
  category: string;
  body: string;
  image: string | null;
  hero?: boolean;
}

/** Overlay the published Awards CMS rows onto the complete static collection. */
export function useAwardsContent(pageKey: string, base: CmsAward[], lang: Lang): CmsAward[] {
  const [awards, setAwards] = useState<CmsAward[]>(base);
  const { variant } = useI18n();

  useEffect(() => {
    let cancelled = false;
    // Do NOT reset to `base` here: on a language/variant switch that would flash
    // the static fallback before the overlay re-applies. Keep the current value
    // until the fresh overlay lands below.
    (async () => {
      const { data: rows, error } = await supabase
        .from("awards")
        .select("year,ribbon_en,ribbon_ar,title_en,title_ar,organization_en,organization_ar,category,body_en,body_ar,image_id,is_featured,sort_order,status,page_key")
        .eq("page_key", pageKey)
        .eq("status", "published")
        .order("sort_order", { ascending: true });
      if (cancelled || error || !rows?.length) return;

      const mediaIds = rows.map((row) => row.image_id).filter((id): id is string => Boolean(id));
      const mediaMap = new Map<string, string>();
      if (mediaIds.length) {
        const { data: media } = await supabase.from("media_assets").select("id,public_url").in("id", mediaIds);
        for (const item of media ?? []) if (item.public_url) mediaMap.set(item.id, item.public_url);
      }
      const pick = (ref: string, en: string | null, ar: string | null) =>
        lang === "ar" ? (applyVariant(variant, ref, ar) || en || "") : (en || "");
      const byOrder = new Map(rows.map((row) => [row.sort_order, row]));
      setAwards(base.map((original, index) => {
        const row = byOrder.get(index);
        if (!row) return original;
        const r = `awards|${pageKey}|${row.sort_order}`;
        return {
          ...original,
          year: row.year ?? original.year,
          ribbon: pick(`${r}|ribbon_ar`, row.ribbon_en, row.ribbon_ar) || original.ribbon,
          title: pick(`${r}|title_ar`, row.title_en, row.title_ar) || original.title,
          org: pick(`${r}|organization_ar`, row.organization_en, row.organization_ar) || original.org,
          category: row.category || original.category,
          body: pick(`${r}|body_ar`, row.body_en, row.body_ar) || original.body,
          image: (row.image_id && mediaMap.get(row.image_id)) || original.image,
          hero: row.is_featured ?? original.hero,
        };
      }));
    })();
    return () => { cancelled = true; };
  }, [pageKey, lang, base, variant]);

  return awards;
}

/* Fetch published stat_counters for a given group (e.g. "home") and map them
   into the Counter[] shape the component already uses. Returns `null` until
   loaded OR if anything fails — caller falls back to its static list on null. */
export function useStatCounters(groupKey: string, lang: Lang): Counter[] | null {
  const [data, setData] = useState<Counter[] | null>(null);
  const { variant } = useI18n();

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { data: rows, error } = await supabase
          .from("stat_counters")
          .select(
            "stat_key,start,end,step,display_en,display_ar,unit_en,unit_ar,sort_order,status,group_key"
          )
          .eq("group_key", groupKey)
          .eq("status", "published")
          .order("sort_order", { ascending: true });

        if (cancelled) return;
        if (error || !rows || rows.length === 0) {
          setData(null); // fall back to static
          return;
        }

        const mapped: Counter[] = rows.map((r) => ({
          key: r.stat_key ?? "",
          start: r.start ?? 0,
          end: r.end ?? 0,
          step: r.step ?? 1,
          display: (lang === "ar"
            ? (applyVariant(variant, `stat_counters|${groupKey}|${r.stat_key}|display_ar`, r.display_ar) ?? r.display_en)
            : r.display_en) ?? "",
          unit: (lang === "ar"
            ? (applyVariant(variant, `stat_counters|${groupKey}|${r.stat_key}|unit_ar`, r.unit_ar) ?? r.unit_en)
            : r.unit_en) ?? "",
        }));

        setData(mapped);
      } catch {
        if (!cancelled) setData(null); // network/other failure → static fallback
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [groupKey, lang, variant]);

  return data;
}

/* Fetch published label/sub text for a stat group, keyed by stat_key, in the
   active language. Returns {} until loaded or on failure (caller falls back to
   t() for each label). */
export function useStatLabels(
  groupKey: string,
  lang: Lang
): Record<string, { label: string; sub: string }> {
  const [labels, setLabels] = useState<Record<string, { label: string; sub: string }>>({});
  const { variant } = useI18n();

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { data: rows, error } = await supabase
          .from("stat_counters")
          .select("stat_key,label_en,label_ar,sub_en,sub_ar,status,group_key")
          .eq("group_key", groupKey)
          .eq("status", "published");

        if (cancelled || error || !rows) return;

        const map: Record<string, { label: string; sub: string }> = {};
        for (const r of rows) {
          if (!r.stat_key) continue;
          map[r.stat_key] = {
            label: (lang === "ar"
              ? (applyVariant(variant, `stat_counters|${groupKey}|${r.stat_key}|label_ar`, r.label_ar) ?? r.label_en)
              : r.label_en) ?? "",
            sub: (lang === "ar"
              ? (applyVariant(variant, `stat_counters|${groupKey}|${r.stat_key}|sub_ar`, r.sub_ar) ?? r.sub_en)
              : r.sub_en) ?? "",
          };
        }
        if (!cancelled) setLabels(map);
      } catch {
        /* keep {} → caller uses static t() */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [groupKey, lang, variant]);

  return labels;
}

/* ──────────────────────────────────────────────────────────────────────────
   usePageContent — full structured-page override via OVERLAY (not rebuild).

   The 8 dict-pages each consume a deep `content.<page>` object. The database
   split that object across typed tables (page_prose, stat_counters,
   feature_cards, timeline_entries, spec_rows). Some fields (tabs, contactRows,
   crumbs) were never migrated and live ONLY in the static JSON.

   Strategy: start from the COMPLETE static JSON object (passed in by the
   component via useContent) and overlay only the fields that are published in
   the DB. Nothing can go missing — un-migrated/unpublished fields keep their
   JSON value. This is strictly safer than rebuilding the object from tables.

   Returns the merged object, or the static base unchanged until the DB loads
   / if anything fails.
────────────────────────────────────────────────────────────────────────── */

type AnyObj = Record<string, any>;

/* Which page maps to which feature_cards collections / timeline collections,
   and the field name each array occupies in the page object. */
const PAGE_CARD_FIELDS: Record<string, { collection: string; field: string }[]> = {
  invitation:     [{ collection: "invitation.tenants", field: "tenants" }],
  towerSustain:   [{ collection: "towerSustain.pillars", field: "pillars" }],
  businessCentre: [
    { collection: "businessCentre.advantages", field: "advantages" },
    { collection: "businessCentre.facilities", field: "facilities" },
  ],
  alHamraHotel:   [
    { collection: "alHamraHotel.advantages", field: "advantages" },
    { collection: "alHamraHotel.services",   field: "services" },
  ],
  workplace:      [{ collection: "workplace.features", field: "features" }],
};
const PAGE_TIMELINE_FIELDS: Record<string, { collection: string; field: string }[]> = {
  architecture: [{ collection: "architecture.milestones", field: "milestones" }],
  towerRising:  [{ collection: "towerRising.eras",        field: "eras" }],
};

/* Some pages render their stat group into a NON-default array path (not the
   top-level `stats`). Map page_key → dotted path the stat overlay should target. */
const PAGE_STAT_TARGET: Record<string, string> = {
  towerRising: "lamella.facts",
};

/* Stale-while-revalidate for page content: cache the last merged CMS result per
   page+lang so a revisit paints real content immediately instead of flashing the
   static fallback (which can be badly out of date vs. published content). Keyed by
   a fingerprint of the static base, so a code deploy that changes the base
   invalidates stale cache. Mirrors the image-slot cache further below. */
const _PAGE_LS_PREFIX = "ah_pagecontent_v1:";
function _hashStr(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
function _readPageLS(key: string): { fp: string; data: any } | null {
  try {
    const s = typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
    const o = s ? JSON.parse(s) : null;
    return o && typeof o === "object" && "data" in o ? o : null;
  } catch { return null; }
}
function _writePageLS(key: string, val: { fp: string; data: any }) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* quota / unavailable */ }
}

export function usePageContent<T extends AnyObj = AnyObj>(pageKey: string, base: T, lang: Lang): T {
  // Some page components assemble their fallback object inline. Depending on
  // that object by reference restarts this effect after every setMerged call,
  // briefly (or continuously) replacing published CMS values with fallbacks.
  // Use a content fingerprint so equivalent fallback objects remain stable.
  const baseFingerprint = JSON.stringify(base ?? {});
  const stableBase = useMemo<T>(() => JSON.parse(baseFingerprint) as T, [baseFingerprint]);
  const cacheKey = `${_PAGE_LS_PREFIX}${pageKey}:${lang}`;
  const baseFp = _hashStr(baseFingerprint);
  // SWR seed: paint the last-known merged CMS result for this page+lang right
  // away so a revisit shows real content with no flash; fall back to the static
  // base when there is no valid cache for the current base version.
  const [merged, setMerged] = useState<T>(() => {
    const c = _readPageLS(cacheKey);
    return c && c.fp === baseFp ? (c.data as T) : stableBase;
  });
  const { variant } = useI18n();

  useEffect(() => {
    let cancelled = false;
    // Do NOT re-seed to `stableBase` here. On a language/variant switch that
    // flashes the static fallback before the overlay re-applies (the "old text
    // reappears" glitch). Keep the current merged value until the freshly built
    // overlay is applied at the end of this effect.
    // If we have cached CMS content for the new page+lang, show it immediately
    // (covers language switches); otherwise keep the current merged value.
    const cached = _readPageLS(cacheKey);
    if (cached && cached.fp === baseFp) setMerged(cached.data as T);

    (async () => {
      try {
        const pick = (en: any, ar: any) => (lang === "ar" ? (ar ?? en) : en);
        /* Ref-aware pick: in a preview Arabic variant (AR2/AR3), an overlay entry
           for this field's Ref wins; otherwise falls back to the DB Arabic. */
        const pickV = (ref: string, en: any, ar: any) =>
          (lang === "ar" ? (applyVariant(variant, ref, ar) ?? en) : en);

        const [prose, stats, cards, timeline, specs, media] = await Promise.all([
          supabase.from("page_prose")
            .select("field_key,value_en,value_ar,sort_order,status,page_key")
            .eq("page_key", pageKey).eq("status", "published")
            .order("sort_order", { ascending: true }),
          supabase.from("stat_counters")
            .select("stat_key,display_en,display_ar,unit_en,unit_ar,label_en,label_ar,sub_en,sub_ar,sort_order,status,group_key")
            .eq("group_key", pageKey).eq("status", "published")
            .order("sort_order", { ascending: true }),
          supabase.from("feature_cards")
            .select("collection,num,title_en,title_ar,body_en,body_ar,image_id,image_caption_en,image_caption_ar,sort_order,status")
            .eq("status", "published")
            .order("sort_order", { ascending: true }),
          supabase.from("timeline_entries")
            .select("collection,year,title_en,title_ar,body_en,body_ar,image_id,sort_order,status")
            .eq("status", "published")
            .order("sort_order", { ascending: true }),
          supabase.from("spec_rows")
            .select("category_en,category_ar,label_en,label_ar,value_en,value_ar,sort_order,status")
            .eq("status", "published")
            .order("sort_order", { ascending: true }),
          supabase.from("media_assets").select("id,public_url"),
        ]);

        if (cancelled) return;

        // id → public_url map so structured rows can resolve their image_id.
        const mediaMap: Record<string, string> = {};
        for (const m of media.data ?? []) if (m.id && m.public_url) mediaMap[m.id] = m.public_url;

        // Deep clone the static base so we never mutate the JSON import.
        const out: AnyObj = JSON.parse(JSON.stringify(stableBase ?? {}));
        let changed = false;

        // 1. Prose fields — support dot-notation field_key (e.g. "hero.title",
        //    "heroSub.0") by walking/creating the path.
        for (const r of prose.data ?? []) {
          if (!r.field_key || r.value_en == null) continue;
          const val = pickV(`page_prose|${pageKey}|${r.field_key}|value_ar`, r.value_en, r.value_ar);
          const parts = r.field_key.split(".");
          let node = out;
          for (let i = 0; i < parts.length - 1; i++) {
            const p = parts[i];
            // numeric segment → ensure array
            if (/^\d+$/.test(parts[i + 1])) { if (!Array.isArray(node[p])) node[p] = node[p] ?? []; }
            else if (typeof node[p] !== "object" || node[p] == null) node[p] = {};
            node = node[p];
          }
          const last = parts[parts.length - 1];
          node[last] = val;
          changed = true;
        }

        // 2. Stat counters → page's stat array (default `stats`, or a custom
        //    dotted path via PAGE_STAT_TARGET, e.g. towerRising → lamella.facts).
        //    Overlay onto existing entries by index, matching the existing shape.
        const statRows = stats.data ?? [];
        const statPath = PAGE_STAT_TARGET[pageKey] ?? "stats";
        // resolve the target array node by walking the dotted path
        let statTarget: AnyObj | null = out;
        const sp = statPath.split(".");
        for (let i = 0; i < sp.length - 1; i++) {
          statTarget = (statTarget && typeof statTarget[sp[i]] === "object") ? statTarget[sp[i]] : null;
          if (!statTarget) break;
        }
        const statKey = sp[sp.length - 1];
        const statArr = statTarget ? statTarget[statKey] : null;
        if (statRows.length && Array.isArray(statArr)) {
          // Align each published stat to the static entry at the SAME sort_order —
          // not by filtered-array index. Otherwise a missing/reordered row (e.g.
          // only 5 of 6 stats seeded) shifts the survivors onto the wrong stats,
          // so the last one (Tower Overview's 351 Sky Lounge) never overlays.
          const byOrder = new Map<number, AnyObj>();
          statRows.forEach((r, idx) => byOrder.set(r.sort_order ?? idx, r));
          statTarget![statKey] = statArr.map((orig: AnyObj, i: number) => {
            const r = byOrder.get(i);
            if (!r) return orig;
            const next = { ...orig };
            const sref = `stat_counters|${pageKey}|${r.stat_key}`;
            const n = pickV(`${sref}|display_ar`, r.display_en, r.display_ar);
            const u = pickV(`${sref}|unit_ar`, r.unit_en, r.unit_ar);
            const l = pickV(`${sref}|label_ar`, r.label_en, r.label_ar);
            const sub = pickV(`${sref}|sub_ar`, r.sub_en, r.sub_ar);
            if ("n" in orig) next.n = n; else if ("number" in orig) next.number = n;
            if ("u" in orig && u != null) next.u = u;
            if ("l" in orig) next.l = l; else if ("label" in orig) next.label = l;
            if ("sub" in orig && sub != null) next.sub = sub;
            return next;
          });
          changed = true;
        }

        // Guard: CMS inline edits save page_prose rows like `stats.3.number`, and
        // the dot-notation prose overlay (step 1) CREATES that array index — which
        // resurrects a stat cell that was deliberately removed from the static
        // base. Clamp the stat array back to the static length so the code stays
        // the single source of truth for how many stats a row shows.
        if (statTarget && Array.isArray(statTarget[statKey])) {
          let baseNode: any = stableBase;
          for (let i = 0; i < sp.length && baseNode != null; i++) baseNode = baseNode[sp[i]];
          if (Array.isArray(baseNode) && statTarget[statKey].length > baseNode.length) {
            statTarget[statKey] = statTarget[statKey].slice(0, baseNode.length);
            changed = true;
          }
        }

        // 3. feature_cards → page's array fields (tenants/advantages/facilities/
        //    services/pillars). Align published rows to their saved sort_order so
        //    an unpublished row cannot shift every later card into the wrong box.
        for (const map of PAGE_CARD_FIELDS[pageKey] ?? []) {
          const rows = (cards.data ?? []).filter((c) => c.collection === map.collection);
          const byOrder = new Map<number, AnyObj>();
          rows.forEach((r, idx) => byOrder.set(r.sort_order ?? idx, r));
          if (rows.length && Array.isArray(out[map.field])) {
            out[map.field] = out[map.field].map((orig: AnyObj, i: number) => {
              const r = byOrder.get(i);
              if (!r) return orig;
              const next = { ...orig };
              const cref = `feature_cards|${map.collection}|${r.num ?? i}`;
              const title = pickV(`${cref}|title_ar`, r.title_en, r.title_ar);
              const body  = pickV(`${cref}|body_ar`, r.body_en, r.body_ar);
              const cap   = pickV(`${cref}|image_caption_ar`, r.image_caption_en, r.image_caption_ar);
              if (r.num != null && "num" in orig) next.num = r.num;
              if (title != null) { if ("title" in orig) next.title = title; else if ("label" in orig) next.label = title; }
              if (body != null)  { if ("body" in orig) next.body = body; else if ("text" in orig) next.text = body; else if ("desc" in orig) next.desc = body; }
              if (cap != null && "imageCaption" in orig) next.imageCaption = cap;
              // Resolve the card's edited image (feature_cards.image_id → URL) so
              // changing a card image in the CMS actually shows on the page.
              const imgUrl = r.image_id ? mediaMap[r.image_id] : null;
              if (imgUrl) { if ("image" in orig) next.image = imgUrl; else if ("img" in orig) next.img = imgUrl; }
              return next;
            });
            changed = true;
          }
        }

        // 4. timeline_entries → milestones / eras. Overlay by index.
        for (const map of PAGE_TIMELINE_FIELDS[pageKey] ?? []) {
          const rows = (timeline.data ?? []).filter((c) => c.collection === map.collection);
          // Align each published row to the static entry at the SAME sort_order —
          // not by filtered-array index. Otherwise, when only some rows are
          // published (drafts excluded), the survivors shift onto the wrong
          // entries. sort_order matches the static array index by construction.
          const byOrder = new Map<number, AnyObj>();
          rows.forEach((r, idx) => byOrder.set(r.sort_order ?? idx, r));
          if (rows.length && Array.isArray(out[map.field])) {
            out[map.field] = out[map.field].map((orig: AnyObj, i: number) => {
              const r = byOrder.get(i);
              if (!r) return orig;
              const next = { ...orig };
              const tref = `timeline_entries|${map.collection}|${i}`;
              const title = pickV(`${tref}|title_ar`, r.title_en, r.title_ar);
              const body  = pickV(`${tref}|body_ar`, r.body_en, r.body_ar);
              const imgUrl = r.image_id ? mediaMap[r.image_id] : null;
              // milestones use {y,e}; eras use {year,title,body,img}. The `year`
              // column is single-value (not bilingual), so we keep the localized
              // static year and never overlay it — otherwise EN shows AR digits.
              if ("e" in orig && title != null) next.e = title;
              if ("title" in orig && title != null) next.title = title;
              if ("body" in orig && body != null) next.body = body;
              if (imgUrl && "img" in orig) next.img = imgUrl;
              return next;
            });
            changed = true;
          }
        }

        // 5. spec_rows → towerDesign.specs. OVERLAY published values onto the
        //    static grouped specs BY CATEGORY + row position — never rebuild &
        //    replace. A partial DB set (one inline edit, or a category whose
        //    rows were cleared) must not wipe the un-edited static rows.
        if (pageKey === "towerDesign" && (specs.data ?? []).length && Array.isArray(out.specs)) {
          const rowsByCat = new Map<string, any[]>();
          for (const r of specs.data!) {
            const cat = pick(r.category_en, r.category_ar) ?? "";
            if (!rowsByCat.has(cat)) rowsByCat.set(cat, []);
            rowsByCat.get(cat)!.push(r);
          }
          out.specs = out.specs.map((g: AnyObj) => {
            const drows = rowsByCat.get(g.cat);
            if (!drows || !Array.isArray(g.rows)) return g;
            const sorted = [...drows].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
            const rows = g.rows.map((pair: any[], i: number) => {
              const r = sorted[i];
              if (!r) return pair;                       // keep static row (no DB override)
              const pref = `spec_rows|${g.cat}|${r.sort_order}`;
              const label = pickV(`${pref}|label_ar`, r.label_en, r.label_ar);
              const value = pickV(`${pref}|value_ar`, r.value_en, r.value_ar);
              return [
                (label != null && String(label).trim() !== "") ? label : pair[0],
                (value != null) ? value : pair[1],
              ];
            });
            return { ...g, rows };
          });
          changed = true;
        }

        // Always apply the freshly built object (even if no DB overlay changed
        // anything) so a language/variant switch resolves to the correct base
        // without first flashing it mid-fetch. `out` starts as a clone of the
        // current-language base, so this is safe when nothing was overlaid.
        if (!cancelled) {
          setMerged(out as T);
          // Cache only when the DB actually overlaid something, so a transient
          // empty/failed fetch never overwrites a good cache with bare static.
          if (changed) _writePageLS(cacheKey, { fp: baseFp, data: out });
        }
      } catch {
        /* any failure → keep seeded value (cache or static), already set */
      }
    })();

    return () => { cancelled = true; };
  }, [pageKey, lang, stableBase, variant]);

  return merged;
}

/* ──────────────────────────────────────────────────────────────────────────
   Image slots — resolves a slot name (e.g. "workplace.lobby") to its current
   image URL. Published image_slots override the hardcoded fallback path.
   One fetch on mount, shared via a module cache so many <SlotImage> instances
   don't each query.
────────────────────────────────────────────────────────────────────────── */
/* Stale-while-revalidate: the resolved slot→URL map is persisted to
   localStorage and seeded synchronously at module load, so a reload paints the
   last-known (correct) media immediately instead of flashing the hardcoded
   fallback for a moment before the network fetch lands. The background fetch
   still runs once per page load and updates the cache if anything changed. */
const _SLOT_LS_KEY = "ah_slotmap_v1";

function _readSlotLS(): Record<string, string> | null {
  try {
    const s = typeof localStorage !== "undefined" ? localStorage.getItem(_SLOT_LS_KEY) : null;
    const o = s ? JSON.parse(s) : null;
    return o && typeof o === "object" ? (o as Record<string, string>) : null;
  } catch { return null; }
}
function _writeSlotLS(map: Record<string, string>) {
  try { localStorage.setItem(_SLOT_LS_KEY, JSON.stringify(map)); } catch { /* quota / unavailable */ }
}

let _slotCache: Record<string, string> | null = _readSlotLS();
let _slotPromise: Promise<Record<string, string>> | null = null;

async function fetchSlots(): Promise<Record<string, string>> {
  if (_slotPromise) return _slotPromise;
  _slotPromise = (async () => {
    const map: Record<string, string> = {};
    try {
      const { data } = await ((supabase as any).from("image_slots"))
        .select("slot,media_id,media_assets(public_url)")
        .eq("status", "published");
      for (const r of data ?? []) {
        const url = r.media_assets?.public_url;
        if (url) map[r.slot] = url;
      }
      _slotCache = map;
      _writeSlotLS(map);
    } catch {
      /* network/RLS failure — keep whatever we already had (seeded or empty) */
      if (!_slotCache) _slotCache = map;
    }
    return _slotCache!;
  })();
  return _slotPromise;
}

/* Returns the resolved URL for a slot. Initialised synchronously from the
   persisted cache (no fallback flash on reload once seeded), then revalidated;
   only re-renders if the resolved URL actually differs from what's shown. */
export function useSlotImage(slot: string, fallback: string): string {
  const [url, setUrl] = useState<string>(() => _slotCache?.[slot] ?? fallback);
  useEffect(() => {
    let active = true;
    fetchSlots().then((m) => {
      if (!active) return;
      const resolved = m[slot] ?? fallback;
      setUrl((prev) => (prev === resolved ? prev : resolved));
    });
    return () => { active = false; };
  }, [slot, fallback]);
  return url;
}

/* Allow the edit layer to force a fresh fetch after a swap. The persisted
   cache is intentionally kept so the post-swap reload still paints instantly;
   the refetch then corrects the one slot that changed. */
export function invalidateSlotCache() { _slotPromise = null; }
