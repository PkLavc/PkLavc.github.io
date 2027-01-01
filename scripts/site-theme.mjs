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
  "1a1a2e": -.84, "16213e": -.82, "0f3460": -.73, "0a4668": -.65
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
    "\n  --brand-black-hole-rotation: " + rotation + "deg;\n}\n";
  return { css, recolor, script, html };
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
function transform(relative, source, theme) {
  if (/^(?:Autotrader|pinterest|lab)\//.test(relative)) return source;
  if (relative === "css/theme.css") return theme.css;
  if (relative.endsWith(".html")) return theme.html(source);
  if (relative.endsWith(".css") && !/(?:^|\/)(?:vendor|third-party)\//.test(relative) && !/\.min\.css$/.test(relative)) return theme.recolor(source,true);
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
  for (const file of walk(output)) {
    const relative = path.relative(output,file).split(path.sep).join("/");
    if (!/\.(?:html|css|js|svg|webmanifest)$/.test(relative)) continue;
    if (relative.endsWith(".svg") && !/^(?:favicon\.svg|images\/(?:techstack|og)\/|ads\/banners\/)/.test(relative)) continue;
    if (relative.endsWith(".js") && !ownScript.test(relative)) continue;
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
    const source = path.join(sourceRoot,relative);
    if (!fs.existsSync(source) || !fs.statSync(source).isFile()) continue;
    const original = fs.readFileSync(source,"utf8");
    const result = transform(relative,original,theme);
    if (result === original) continue;
    const target = path.join(reference,relative);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,result);
  }
}

export function testTheme() {
  const theme = makeTheme("ff9900");
  assert.match(theme.css,/--brand-primary: #ff9900;/);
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
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, sourceRoot, output, reference] = process.argv.slice(2);
  if (command === "--test") { testTheme(); console.log("Brand theme tests passed."); }
  else if (command === "--reference" && sourceRoot && output && reference) createThemeReference(sourceRoot,output,reference);
  else throw new Error("Use --test or --reference SOURCE OUTPUT REFERENCE.");
}
