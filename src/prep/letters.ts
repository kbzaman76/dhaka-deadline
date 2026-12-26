/** The faces the signs are painted with, as src/ui/ui.css declares them, for a worker that has no style sheets. */
export interface Letters { family: string; src: string; size: string; look: FontFaceDescriptors }
export function letters(): Letters[] {
  const out: Letters[] = [];
  for (const s of document.styleSheets) {
    let rules: CSSRuleList; try { rules = s.cssRules; } catch { continue; }
    for (const r of rules) {
      if (!(r instanceof CSSFontFaceRule)) continue; const v = (n: string, or: string) => r.style.getPropertyValue(n) || or, family = v('font-family', '').replace(/["']/g, ''), weight = v('font-weight', '400');
      if (family !== 'Saira Variable' && (family !== 'Deadline Bangla' || weight !== '600 900')) continue;
      const src = v('src', '').replace(/url\(["']?([^"')]+)["']?\)/g, (_, u: string) => `url("${new URL(u, s.href ?? location.href).href}")`);
      out.push({ family, src, size: v('size-adjust', '100%'), look: { weight, stretch: v('font-stretch', 'normal'), unicodeRange: v('unicode-range', 'U+0-10FFFF'), ascentOverride: v('ascent-override', 'normal'), descentOverride: v('descent-override', 'normal'), lineGapOverride: v('line-gap-override', 'normal') } });
    }
  }
  return out.length === 2 ? out : [];
}
