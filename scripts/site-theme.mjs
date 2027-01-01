import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

// Explicit migration palette: site-owned accent, glow and surface colors only.
// The legacy values are lookup keys, not independent theme settings.
const tones = {
  "00d1ff": 0, "00a8cc": -.2, "ff2aaa": 0,
  "13d8ff": .08, "ff4fb8": .22, "8d6bff": .30,
  "00d8ff": 0, "00f3ff": .09, "50e3e9": .18,
  "91fbfa": .55, "7cebed": .40, "7ee5f1": .40,
  "60e1f5": .24, "347a7e": -.45, "173035": -.86,
  "68c7ff": .28, "6ad7ff": .30, "6ebeff": .28,
  "40dfff": .18, "12d8ff": .06, "7fdaff": .50,
  "7fd5ff": .46, "5baeed": .14, "ff9bd2": .55,
  "f235a1": .12, "541555": -.67, "ff42ad": .18,
  "ff0066": .10, "0033ff": -.18, "7767ff": .25,
  "8f4bff": .20, "dffaff": .83, "e8fbff": .90,
  "fff7fd": .94, "b5dbff": .66, "eaf7fb": .92,
  "06121f": -.93, "0b2237": -.86, "081a2b": -.90,
  "06080f": -.97, "090b14": -.95, "120717": -.94,
  "50174d": -.76, "0a1928": -.90, "041014": -.95,
  "071015": -.94, "17333e": -.82, "20323c": -.78,
  "0d2026": -.88, "0b1216": -.94, "040c1c": -.95,
  "1a1a2e": -.84, "16213e": -.82, "0f3460": -.73, "0a4668": -.65,
  "75e9ff": 0, "7edff5": 0, "7ce7fb": 0, "6fe7ff": 0,
  "a5dcff": .48, "5deaff": .25, "0eb0e5": -.12, "0b559f": -.50,
  "9f78ff": .38, "8b5cf6": .25, "88d6ff": .36,
  "41b5da": .10, "55cef4": .25, "4db1d3": .14, "5ac2e2": .24,
  "acf7ff": .66, "68e8ff": .28
};
const keyOf = rgb => rgb.map(v => v.toString(16).padStart(2, "0")).join("");
const rgbOf = key => [0, 2, 4].map(i => parseInt(key.slice(i, i + 2), 16));
// Former pink accents and related violet shades now derive from secondary blue.
const secondaryKeys = new Set(["ff2aaa","ff4fb8","8d6bff","ff9bd2","f235a1","541555","ff42ad","ff0066","7767ff","8f4bff","fff7fd","120717","50174d"]);
const token = key => key === "00d1ff" ? "--brand-primary" : key === "ff2aaa" ? "--brand-secondary" : "--brand-tone-" + key;
const rgbToken = key => "--brand-rgb-" + key;

export function readBrand(root) {
  const source = fs.readFileSync(path.join(root, "css/theme.css"), "utf8");
  const matches = [...source.matchAll(/--brand-(primary|secondary)\s*:\s*#([0-9a-f]{6})\s*;/gi)];
  const values = Object.fromEntries(matches.map(m => [m[1].toLowerCase(),m[2].toLowerCase()]));
  if (matches.length !== 2 || !values.primary || !values.secondary) throw new Error("css/theme.css must declare one six-digit primary and secondary color.");
  return values;
}

export function makeTheme(primary, secondary = "00d1ff") {
  if (![primary,secondary].every(v => /^[0-9a-f]{6}$/i.test(v))) throw new Error("Invalid brand color.");
  const base = rgbOf(primary), secondaryBase = rgbOf(secondary);
  const palette = Object.fromEntries(Object.entries(tones).map(([key, amount]) => [
    key, (secondaryKeys.has(key) ? secondaryBase : base).map(v => Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount))
  ]));
  // One monotonic scale for visitor analytics; both the map and legend
  // consume the same generated stops. The secondary color is not involved.
  const visitorHeat = [0.24,0.48,0.72,1].map(weight =>
    keyOf(base.map(v => Math.round(v*weight)))).concat([
      keyOf(base.map(v => Math.round(v+(255-v)*.38)))
    ]);
  const [r,g,b] = base.map(v => v / 255);
  const max = Math.max(r,g,b), min = Math.min(r,g,b), d = max - min;
  const hue = !d ? 0 : 60 * (max === r ? ((g-b)/d+6)%6 : max === g ? (b-r)/d+2 : (r-g)/d+4);
  const rotation = Math.round(hue - 191);
  const hexPattern = /#([0-9a-f]{6})([0-9a-f]{2})?(?![0-9a-f\w-])/gi;
  const rgbaPattern = /\b(rgba?)\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(\s*,|\s*\))/gi;
  const spacePattern = /\b(rgb|rgba)\(\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(\s*\/|\s*\))/gi;
  const validKey = (r,g,b) => [r,g,b].every(v => +v <= 255) ? keyOf([+r,+g,+b]) : "";
  function recolor(text, css = false) {
    if (css) text = text.replace(/(--clr-secondary\s*:\s*)#(?:00d1ff|ff2aaa)\b/gi, "$1var(--brand-secondary)");
    return text.replace(hexPattern, (match, raw, alpha) => {
      const key = raw.toLowerCase();
      if (!Object.hasOwn(palette, key)) return match;
      if (!css) return "#" + keyOf(palette[key]) + (alpha || "");
      return alpha ? "rgba(var(" + rgbToken(key) + "), " + (parseInt(alpha, 16) / 255).toFixed(4) + ")" : "var(" + token(key) + ")";
    }).replace(rgbaPattern, (match, kind, r,g,b,end) => {
      const key = validKey(r,g,b);
      if (!Object.hasOwn(palette, key)) return match;
      return kind + "(" + (css ? "var(" + rgbToken(key) + ")" : palette[key].join(", ")) + end;
    }).replace(spacePattern, (match, kind, r,g,b,end) => {
      const key = validKey(r,g,b);
      if (!Object.hasOwn(palette, key)) return match;
      // Space-separated CSS color syntax cannot use comma-separated RGB tokens.
      return kind + "(" + (css ? "var(--brand-space-" + key + ")" : palette[key].join(" ")) + end;
    });
  }
  function script(text, preserveSelene = false) {
    if (preserveSelene) {
      const start = text.indexOf("    function drawSelene(");
      const end = text.indexOf("    function render(", start);
      if (start < 0 || end < 0) throw new Error("Selene drawing boundary not found.");
      return script(text.slice(0,start)) + text.slice(start,end) + script(text.slice(end));
    }
    return recolor(text).replace(/\b0x([0-9a-f]{6})\b/gi, (match, raw) =>
      Object.hasOwn(palette, raw.toLowerCase()) ? "0x" + keyOf(palette[raw.toLowerCase()]) : match)
      .replace(/Math\.round\(255 \* pinkAmount\) \+ ' ' \+ Math\.round\(209 - 167 \* pinkAmount\) \+ ' ' \+ Math\.round\(255 - 85 \* pinkAmount\)/g,
        base.map((v,i) => "Math.round(" + v + " + (" + (palette.ff2aaa[i]-v) + ") * pinkAmount)").join(" + ' ' + "))
      .replace(/vec3\(0\.3, 0\.6, 1\.0\) \* intensity/g,
        "vec3(" + base.map(v => (v/255).toFixed(5)).join(", ") + ") * intensity");
  }
  function html(text) {
    let result = text.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style\s*>)/gi,
      (_,open,body,close) => open + recolor(body,true) + close)
      .replace(/(\bstyle\s*=\s*)(["'])([\s\S]*?)\2/gi,
        (_,prefix,quote,body) => prefix + quote + recolor(body,true) + quote)
      .replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi, (match,open,body,close) =>
        /\b(?:src\s*=|type\s*=\s*["'](?:application\/ld\+json|application\/json|importmap)["'])/i.test(open)
          ? match : open + script(body) + close);
    if (/<\/head\s*>/i.test(result) && !/href=["']\/css\/theme\.css(?:\?[^"']*)?["']/i.test(result)) {
      result = result.replace(/<\/head\s*>/i, '<link rel="stylesheet" href="/css/theme.css">\n</head>');
    }
    return result;
  }
  const css = ":root {\n  --brand-primary: #" + primary + ";\n  --brand-secondary: #" + secondary + ";\n  --selene-pink: #ff2aaa;\n  --selene-pink-rgb: 255, 42, 170;\n" +
    Object.entries(palette).map(([key,value]) =>
      (["00d1ff","ff2aaa"].includes(key) ? "" : "  " + token(key) + ": #" + keyOf(value) + ";\n") +
      "  " + rgbToken(key) + ": " + value.join(", ") + ";\n" +
      "  --brand-space-" + key + ": " + value.join(" ") + ";").join("\n") +
    "\n" + visitorHeat.map((value,i) => "  --brand-visitor-heat-"+i+": #"+value+";").join("\n") +
    "\n  --brand-black-hole-rotation: " + rotation + "deg;\n}\n";
  // Only change color-bearing Lottie properties. Coordinates, time, opacity,
  // masks and geometry are never interpreted as colors. Preserve red/green
  // state colors and neutral whites/blacks.
  function iconColor(rgb) {
    if (rgb.length < 3 || !rgb.slice(0,3).every(v => Number.isFinite(v) && v >= 0 && v <= 1)) return null;
    const [r,g,b] = rgb.slice(0,3);
    const max = Math.max(r,g,b), min = Math.min(r,g,b), delta = max-min;
    if (max < .20 || delta < .15 || (delta/max) < .20) return null;
    const h = 60*(max === r ? ((g-b)/delta+6)%6 : max === g ? (b-r)/delta+2 : (r-g)/delta+4);
    if (h < 165 || h > 250) return null;
    // All site-owned monochrome blue/cyan icon strokes follow the primary
    // brand color, rather than the secondary or an approximate CSS filter.
    return base.map(v => +(v/255).toFixed(10));
  }
  function animation(source) {
    const data = JSON.parse(source);
    let changed = false;
    function arrayColor(values, offset=0) {
      if (!Array.isArray(values)) return;
      const newColor = iconColor(values.slice(offset,offset+3));
      if (newColor && newColor.some((v,i)=>Math.abs(v-values[offset+i])>1e-8)) {
        values.splice(offset,3,...newColor);
        changed = true;
      }
    }
    function property(prop, convert) {
      if (!prop || !Array.isArray(prop.k)) return;
      if (typeof prop.k[0] === "number") convert(prop.k);
      else for (const frame of prop.k) {
        if (Array.isArray(frame?.s)) convert(frame.s);
        if (Array.isArray(frame?.e)) convert(frame.e);
      }
    }
    function visit(value) {
      if (!value || typeof value !== "object") return;
      if (value.ty === "fl" || value.ty === "st") property(value.c, arrayColor);
      if ((value.ty === "gf" || value.ty === "gs") && value.g && Number.isInteger(value.g.p)) {
        property(value.g.k, values => {
          for (let i=0;i<value.g.p && 4*i+3<values.length;i++) arrayColor(values,4*i+1);
        });
      }
      if (typeof value.sc === "string" && /^#[0-9a-f]{6}$/i.test(value.sc)) {
        const rgb = iconColor(rgbOf(value.sc.slice(1)).map(v=>v/255));
        if (rgb) { value.sc = "#"+keyOf(rgb.map(v=>Math.round(v*255))); changed = true; }
      }
      for (const child of Object.values(value)) visit(child);
    }
    visit(data);
    return changed ? JSON.stringify(data) + "\n" : source;
  }
  function svgIcon(source) {
    return source.replace(/#([0-9a-f]{6})(?![0-9a-f\w-])/gi, (match,key) => {
      const next=iconColor(rgbOf(key).map(v=>v/255));
      return next ? "#"+keyOf(next.map(v=>Math.round(v*255))) : match;
    });
  }
  return { css, recolor, script, html, animation, svgIcon };
}

// Shared widget controls must also cover the legacy inline homepage CSS and
// the mirrored blog widget, without touching chat behavior or the blog horizon.
const skyletControlCss = "\n/* Skylet controls: shared accessible foreground and a solid brand send button. */\n#about-chat-widget .about-chat-actions .about-chat-action-btn {\n    color: #ffffff !important;\n    -webkit-text-fill-color: #ffffff !important;\n    background: rgba(255, 255, 255, .065) !important;\n    border-color: rgba(255, 255, 255, .22) !important;\n}\n#about-chat-widget .about-chat-actions .about-chat-action-btn:hover,\n#about-chat-widget .about-chat-actions .about-chat-action-btn:focus-visible,\n#about-chat-widget .about-chat-actions .about-chat-action-btn.is-active {\n    color: #ffffff !important;\n    background: rgba(var(--brand-rgb-00d1ff), .14) !important;\n    border-color: var(--brand-primary) !important;\n}\n#about-chat-widget .about-chat-voice-slash {\n    background: #ffffff !important;\n    box-shadow: none !important;\n}\n#about-chat-widget .about-chat-send {\n    background: var(--brand-primary) !important;\n    color: #141414 !important;\n    -webkit-text-fill-color: #141414 !important;\n}\n#about-chat-widget .about-chat-send:hover:not(:disabled),\n#about-chat-widget .about-chat-send:focus-visible {\n    background: color-mix(in srgb, var(--brand-primary) 88%, white) !important;\n}\n#about-chat-widget .about-chat-actions .about-chat-action-btn:focus-visible,\n#about-chat-widget .about-chat-send:focus-visible {\n    outline: 2px solid #ffffff;\n    outline-offset: 2px;\n}\n";
function styleSkyletControls(source) {
  if (!/\.about-chat-send\s*\{/.test(source) || !/\.about-chat-action-btn\s*\{/.test(source) ||
      source.includes("/* Skylet controls: shared accessible foreground")) return source;
  return source + "\n" + skyletControlCss;
}
function styleSkyletHtml(source) {
  return source.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style\s*>)/gi,
    (_,open,body,close) => open + styleSkyletControls(body) + close);
}

function* walk(root) {
  if (!fs.existsSync(root)) return;
  for (const entry of fs.readdirSync(root, {withFileTypes:true})) {
    const file = path.join(root,entry.name);
    if (entry.isDirectory()) yield* walk(file);
    else if (entry.isFile()) yield file;
  }
}

const ownScript = /^(?:js\/(?:home-particles|index|lottie-playback|visitor-map|interactive-globe|blog-horizon|about-effects|skylet-widget|spotlight-navigation)\.js|store\/assets\/(?:store-runtime|spotlight-navigation)\.js|ads\/(?:config|ads)\.js)$/;
// The blog keeps its original blue horizon, backgrounds and graphics, while
// editorial text accents follow the primary brand color. Mirror only local theme-bearing resources
// (not photos, vendor libraries, article data or external brand graphics).
const blogPrefix = "blog-theme/";
const blogAssetPattern = /^(?:css\/(?!theme\.css$)[\w.-]+\.css|js\/(?:home-particles|index|lottie-playback|visitor-map|interactive-globe|blog-horizon(?:-loader)?|blog-ads-loader|about-effects|skylet-widget|spotlight-navigation|newsletter|reader-recirculation|blog-related-posts)\.js|images\/(?:lottie\/[^/]+\.json|techstack\/[^/]+\.svg)|assets\/icons\/[^/]+\/[^/]+\.svg|ads\/(?:ads\.css|config\.js|ads\.js|banners\/[^/]+\.svg))$/i;
const isBlog = relative => /^(?:(?:pt|es)\/)?blog\//i.test(relative);
function blogAssetReferences(source) {
  return source.replace(/(^|["'(\s=])((?:https:\/\/pklavc\.com)?\/)((?:css|js|images|assets|ads)\/[a-z0-9_./-]+\.(?:css|js|svg|json)|favicon\.svg)(?![a-z0-9_./-])/gi,
    (match,boundary,origin,relative) => blogAssetPattern.test(relative) ? boundary+origin+blogPrefix+relative : match);
}
// Change foreground declarations only; do not run the general recolorer on
// the blog's landscape, card backgrounds, navigation icons or editorial states.
const blogTextStyles = /^(?:css\/(?:blog|global|newsletter|reader-recirculation)\.css)$/i;
function blogTextCss(source) {
  const blue = new Set(["00d1ff","00a8cc","68e8ff","2eddff","13d8ff","00d8ff","00f3ff","7ecfff","6ad7ff","75e9ff","7edff5","7ce7fb","6fe7ff","50e3e9"]);
  const textAccent = /^(?:var\(\s*--clr-primary(?:-variant)?(?:\s*,\s*#[0-9a-f]{3,8})?\s*\)|#(?:[0-9a-f]{6}))$/i;
  return source.replace(/(^|[;{]\s*)(\s*(?:color|-webkit-text-fill-color)\s*:\s*)([^;}\r\n]+?)(\s*!important)?(\s*)(?=[;}]|$)/gim,
    (match,start,prop,value,important,space) => {
      const v=value.trim();
      if (!textAccent.test(v)) return match;
      if (v[0]==="#" && !blue.has(v.slice(1).toLowerCase()) && !["ff4b7d","ff2aaa"].includes(v.slice(1).toLowerCase())) return match;
      return start+prop+"var(--brand-primary)"+(important||"")+space;
    }).replace(/(text-shadow\s*:[^;{}]*?)rgba\(\s*(?:255\s*,\s*75\s*,\s*125|46\s*,\s*221\s*,\s*255)\s*,\s*([\d.]+)\s*\)/gi,
      (_,prefix,alpha)=>prefix+"rgba(var(--brand-rgb-00d1ff), "+alpha+")");
}
function blogHtml(source) {
  let out=blogAssetReferences(source)
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style\s*>)/gi,(_,open,body,close)=>open+blogTextCss(body)+close)
    .replace(/(\bstyle\s*=\s*)(["'])([\s\S]*?)\2/gi,(_,prefix,quote,body)=>prefix+quote+blogTextCss(body)+quote);
  if (/<\/head\s*>/i.test(out) && !/href=["']\/css\/theme\.css(?:\?[^"']*)?["']/i.test(out))
    out=out.replace(/<\/head\s*>/i,'<link rel="stylesheet" href="/css/theme.css">\n</head>');
  return out;
}
function blogCopy(relative, source) {
  if (blogTextStyles.test(relative)) return styleSkyletControls(blogTextCss(blogAssetReferences(source)));
  if (relative === "css/skylet-widget.css") return styleSkyletControls(blogAssetReferences(source));
  return /\.(?:css|js)$/i.test(relative) ? blogAssetReferences(source) : source;
}
function writeBlogAssets(output, sourceRoot) {
  for (const folder of ["css","js","images/lottie","images/techstack","assets/icons","ads"]) {
    for (const file of walk(path.join(sourceRoot,folder))) {
      const relative=path.relative(sourceRoot,file).split(path.sep).join("/");
      if (!blogAssetPattern.test(relative)) continue;
      const target=path.join(output,blogPrefix,relative);
      fs.mkdirSync(path.dirname(target),{recursive:true});
      fs.writeFileSync(target,blogCopy(relative,fs.readFileSync(file,"utf8")));
    }
  }
  const favicon=path.join(sourceRoot,"favicon.svg");
  if (fs.existsSync(favicon)) fs.copyFileSync(favicon,path.join(output,blogPrefix,"favicon.svg"));
}
// Use one first-party portrait icon set across browsers and home-screen apps.
const siteIconLinks = [
  '<link rel="icon" href="/favicon.ico" sizes="any">',
  '<link rel="icon" type="image/png" sizes="32x32" href="/images/icons/favicon-32.png">',
  '<link rel="icon" type="image/svg+xml" href="/favicon.svg">',
  '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
  '<link rel="manifest" href="/manifest.webmanifest">'
].join("\n");
function siteIcons(html) {
  return html.replace(/(<head\b[^>]*>)([\s\S]*?)(<\/head\s*>)/i, (_,open,body,close) => {
    // Leave all other link relations (stylesheet, preload, canonical, etc.) alone.
    const rest = body.replace(/<link\b[^>]*>/gi, tag => {
      const match=tag.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const rel=(match?.[1]||match?.[2]||match?.[3]||"").toLowerCase().trim();
      return /^(?:(?:shortcut\s+)?icon|apple-touch-icon(?:-precomposed)?|manifest)$/.test(rel) ? "" : tag;
    });
    return open+rest.replace(/\s+$/,"")+"\n"+siteIconLinks+"\n"+close;
  });
}
function transform(relative, source, theme) {
  if (relative.startsWith(blogPrefix)) return source;
  if (isBlog(relative)) {
    if (/\.html$/i.test(relative)) return siteIcons(styleSkyletHtml(blogHtml(source)));
    if (/\.css$/i.test(relative)) return blogTextCss(blogAssetReferences(source));
    return /\.js$/i.test(relative) ? blogAssetReferences(source) : source;
  }
  if (/^images\/lottie\/[^/]+\.json$/i.test(relative)) return theme.animation(source);
  if (/^(?:images\/techstack\/[^/]+\.svg|assets\/icons\/[^/]+\/[^/]+\.svg)$/i.test(relative)) return theme.svgIcon(source);
  if (/^(?:Autotrader|pinterest|lab)\//.test(relative)) return source;
  if (relative === "css/theme.css") return theme.css;
  if (relative.endsWith(".html")) return siteIcons(styleSkyletHtml(theme.html(source)));
  if (relative.endsWith(".css") && !/(?:^|\/)(?:vendor|third-party)\//.test(relative) && !/\.min\.css$/.test(relative)) return styleSkyletControls(theme.recolor(source,true));
  if (ownScript.test(relative)) return theme.script(source, relative === "js/interactive-globe.js");
  if (relative === "manifest.webmanifest" || relative === "favicon.svg" ||
      /^images\/(?:techstack\/[^/]+-icon\.svg|og\/og-default\.svg)$/.test(relative) ||
      /^ads\/banners\/[^/]+\.svg$/.test(relative)) return theme.recolor(source);
  return source;
}

export function applySiteTheme(output, sourceRoot) {
  const {primary,secondary} = readBrand(sourceRoot);
  const theme = makeTheme(primary,secondary);
  let changed = 0;
  writeBlogAssets(output,sourceRoot);
  for (const file of walk(output)) {
    const relative = path.relative(output,file).split(path.sep).join("/");
    if (relative.startsWith(blogPrefix)) continue;
    if (!/\.(?:html|css|js|svg|webmanifest|json)$/.test(relative)) continue;
    if (relative.endsWith(".json") && !/^images\/lottie\/[^/]+\.json$/i.test(relative)) continue;
    if (relative.endsWith(".svg") && !/^(?:favicon\.svg|images\/(?:techstack|og)\/|assets\/icons\/|ads\/banners\/)/.test(relative)) continue;
    if (relative.endsWith(".js") && !ownScript.test(relative) && !isBlog(relative)) continue;
    const original = fs.readFileSync(file,"utf8");
    const result = transform(relative,original,theme);
    if (original !== result) { fs.writeFileSync(file,result); changed++; }
  }
  return changed;
}

// Independently derive expected HTML/CSS from the checked-out source for SEO
// visual-contract auditing. Never use transformed artifact bytes as expected data.
export function createThemeReference(sourceRoot, output, reference) {
  const {primary,secondary} = readBrand(sourceRoot);
  const theme = makeTheme(primary,secondary);
  for (const file of walk(output)) {
    const relative = path.relative(output,file).split(path.sep).join("/");
    if (!/\.(?:html|css)$/.test(relative)) continue;
    const mirrored = relative.startsWith(blogPrefix);
    const originalPath = mirrored ? relative.slice(blogPrefix.length) : relative;
    if (mirrored && !blogAssetPattern.test(originalPath)) continue;
    const source = path.join(sourceRoot,originalPath);
    if (!fs.existsSync(source) || !fs.statSync(source).isFile()) continue;
    const original = fs.readFileSync(source,"utf8");
    const result = mirrored ? blogCopy(originalPath,original) : transform(relative,original,theme);
    if (!mirrored && result === original) continue;
    const target = path.join(reference,relative);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,result);
  }
}

export function testTheme() {
  const theme = makeTheme("ff9900");
  assert.match(theme.css,/--brand-primary: #ff9900;/);
  const oldIcons='<html><head><link rel="icon" href="/old.svg"><link rel="apple-touch-icon" href="/old.png"><link rel="manifest" href="/old.webmanifest"><link rel="stylesheet" href="/css/global.css"></head></html>';
  const freshIcons=siteIcons(oldIcons);
  assert.match(freshIcons,/rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon.png"/);
  assert.match(freshIcons,/rel="manifest" href="\/manifest.webmanifest"/);
  assert.match(freshIcons,/rel="stylesheet" href="\/css\/global.css"/);
  assert.equal(freshIcons.includes("/old."),false);
  assert.equal(siteIcons(freshIcons),freshIcons);
  assert.match(transform("blog/pt/index.html",oldIcons,theme),/href="\/favicon.svg"/);
  assert.match(theme.css,/--brand-visitor-heat-0: #3d2500;/);
  assert.match(theme.css,/--brand-visitor-heat-1: #7a4900;/);
  assert.match(theme.css,/--brand-visitor-heat-2: #b86e00;/);
  assert.match(theme.css,/--brand-visitor-heat-3: #ff9900;/);
  assert.match(theme.css,/--brand-visitor-heat-4: #ffc061;/);
  assert.match(makeTheme("2277aa","ff00ff").css,/--brand-visitor-heat-3: #2277aa;/);
  assert.match(theme.css,/--brand-secondary: #00d1ff;/);
  assert.equal(theme.recolor("color:#ff2aaa",true),"color:var(--brand-secondary)");
  assert.equal(theme.recolor("--clr-secondary: #00d1ff;",true),"--clr-secondary: var(--brand-secondary);");
  assert.equal(theme.script('["#00d1ff","#ff2aaa"]'),'["#ff9900","#00d1ff"]');
  assert.equal(theme.script("    function drawSelene() { moon('#ff9bd2'); }\n    function render() { glow('#ff2aaa'); }",true),"    function drawSelene() { moon('#ff9bd2'); }\n    function render() { glow('#00d1ff'); }");
  assert.match(makeTheme("ff9900","abcdef").css,/--brand-secondary: #abcdef;/);
  assert.equal(theme.recolor("color:#00d1ff;background:rgba(0, 209, 255,.25)",true),
    "color:var(--brand-primary);background:rgba(var(--brand-rgb-00d1ff),.25)");
  assert.equal(theme.recolor("color:#ff0000;fill:#00ff00",true),"color:#ff0000;fill:#00ff00");
  assert.equal(theme.script('color: "#00d1ff"'),'color: "#ff9900"');
  const source = '<html><head><style>.x{color:#00d1ff}</style></head><body><code>#00d1ff</code></body></html>';
  const result = theme.html(source);
  assert.match(result,/href="\/css\/theme\.css"/);
  assert.match(result,/<code>#00d1ff<\/code>/);
  assert.equal(theme.html(result),result);
  assert.match(makeTheme("2277aa").css,/--brand-primary: #2277aa;/);
  const icon = {layers:[{shapes:[{ty:"st",c:{a:0,k:[0,.8196078431,1,1]}},{ty:"fl",c:{a:0,k:[.294,.882,.925,1]}},{ty:"fl",c:{a:0,k:[1,0,0,1]}},{ty:"tr",p:{k:[0,.8196078431,1,1]}},{ty:"gs",g:{p:2,k:{a:0,k:[0,0,.8196078431,1,1,1,0,0,0,.5,1,1]}}}]}]};
  const painted = JSON.parse(theme.animation(JSON.stringify(icon))).layers[0].shapes;
  assert.deepEqual(painted[0].c.k,[1,.6,0,1]);
  assert.deepEqual(painted[1].c.k,[1,.6,0,1]);
  assert.deepEqual(painted[2],icon.layers[0].shapes[2]);
  assert.deepEqual(painted[3],icon.layers[0].shapes[3]);
  assert.deepEqual(painted[4].g.k.k,[0,1,.6,0,1,1,0,0,0,.5,1,1]);
  assert.equal(theme.svgIcon('<path stroke="#00d1ff"/>'),'<path stroke="#ff9900"/>');
  const blog = '<head><link rel="stylesheet" href="/css/global.css"><style>.hero{color:#00d1ff}</style></head><body><script src="/js/blog-horizon.js"></script><img src="/images/lottie/copy.json"><a href="/blog/pt/">Blog</a></body>';
  const originalBlog = transform("blog/pt/index.html",blog,theme);
  assert.match(originalBlog,/\/blog-theme\/css\/global\.css/);
  assert.match(originalBlog,/\/blog-theme\/js\/blog-horizon\.js/);
  assert.match(originalBlog,/\/blog-theme\/images\/lottie\/copy\.json/);
  assert.match(originalBlog,/color:var\(--brand-primary\)/);
  assert.match(originalBlog,/href="\/blog\/pt\/"/);
  assert.equal(originalBlog.includes("/css/theme.css"),true);
  assert.equal(blogHtml(originalBlog),originalBlog);
  assert.equal(blogAssetReferences(originalBlog),originalBlog);
  assert.equal(transform("blog-theme/css/global.css","color:#00d1ff",theme),"color:#00d1ff");
  assert.equal(blogCopy("js/index.js","src='/images/lottie/copy.json'"),"src='/blog-theme/images/lottie/copy.json'");
  const sample=".hero{color:#ff4b7d;text-shadow:0 0 32px rgba(255,75,125,.25);background:linear-gradient(#0033ff,#ff0066)}.kicker{color:#68e8ff}.post a{color:var(--clr-primary,#00d1ff) !important}.status{color:#ffd58a}.text{color:#fff}";
  const paintedText=blogCopy("css/blog.css",sample);
  assert.equal(paintedText,".hero{color:var(--brand-primary);text-shadow:0 0 32px rgba(var(--brand-rgb-00d1ff), .25);background:linear-gradient(#0033ff,#ff0066)}.kicker{color:var(--brand-primary)}.post a{color:var(--brand-primary) !important}.status{color:#ffd58a}.text{color:#fff}");
  assert.equal(blogCopy("css/blog.css",paintedText),paintedText);
  assert.equal(blogCopy("css/spotlight-navigation.css",".nav{color:#00d1ff}"),".nav{color:#00d1ff}");
  assert.equal(blogCopy("js/blog-horizon.js","new THREE.Color(0x0033ff)"),"new THREE.Color(0x0033ff)");
  const widget = ".about-chat-action-btn{color:#000}.about-chat-send{background:linear-gradient(#00d1ff,#ff2aaa)}";
  const fixed = transform("css/skylet-widget.css",widget,theme);
  assert.match(fixed,/#about-chat-widget \.about-chat-actions \.about-chat-action-btn \{\s*color: #ffffff !important/);
  assert.match(fixed,/#about-chat-widget \.about-chat-send \{\s*background: var\(--brand-primary\) !important/);
  assert.equal(styleSkyletControls(fixed),fixed);
  assert.match(blogCopy("css/skylet-widget.css",widget),/Skylet controls: shared accessible foreground/);
  assert.match(transform("index.html","<head><style>"+widget+"</style></head>",theme),/Skylet controls: shared accessible foreground/);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, sourceRoot, output, reference] = process.argv.slice(2);
  if (command === "--test") { testTheme(); console.log("Brand theme tests passed."); }
  else if (command === "--reference" && sourceRoot && output && reference) createThemeReference(sourceRoot,output,reference);
  else throw new Error("Use --test or --reference SOURCE OUTPUT REFERENCE.");
}
