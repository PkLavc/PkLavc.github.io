import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { normalizeSeoDirectory } from "./normalize-seo.mjs";
import { generateDiscovery } from "./generate-discovery.mjs";
import { generateSkyletKnowledge } from "./generate-skylet-knowledge.mjs";
import { enhanceStoreArtifact } from "./enhance-store-artifact.mjs";
import { injectStoreTelegramInBlog } from "./inject-blog-store-telegram.mjs";
import { applySiteTheme, testTheme } from "./site-theme.mjs";

const root = process.cwd();
const outDir = path.join(root, ".pages-dist");

const publicEntries = [
  "404.html",
  "410.html",
  "503.html",
  ".well-known",
  "ads.txt",
  "ai.txt",
  "apple-touch-icon.png",
  "browserconfig.xml",
  "certifications",
  "changelog",
  "context.txt",
  "credits",
  "development",
  "editorial-policy",
  "favicon.ico",
  "favicon.svg",
  "humans.txt",
  "llms-full.txt",
  "llms.txt",
  "indexnow-key.txt",
  "index.html",
  "maintenance",
  "manifest.webmanifest",
  "push-sw.js",
  "media-kit",
  "now",
  "opensearch.xml",
  "portfolio-context.txt",
  "privacy-policy",
  "resume",
  "robots.txt",
  "search",
  "sitemap.xml",
  "sitemap-index.xml",
  "sitemaps",
  "status",
  "terms-of-use",
  "uses",
  "about",
  "adm",
  "ads",
  "assets",
  "blog",
  "collections",
  "connect",
  "css",
  "es",
  "images",
  "js",
  "lab",
  "projects",
  "pinterest",
  "pt",
  "ia",
  "stacks",
  "store",
  "tiktok",
  "visitors",
  "ags",
];

const textExtensions = new Set([".html", ".css", ".js"]);
const assetExtensions = new Set([
  ".css",
  ".js",
  ".svg",
  ".webp",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".ico",
  ".json",
  ".webmanifest",
  ".glb",
  ".wasm",
]);

const localAssetPattern =
  /(?<prefix>["'(=\s])(?<url>https:\/\/pklavc\.com\/[^"'\s<>?#)]+\.(?:css|js|svg|webp|png|jpg|jpeg|gif|ico|json|webmanifest|glb|wasm)|(?:\/|\.\.?\/|[A-Za-z0-9_.-]+\/)[^"'\s<>?#)]+\.(?:css|js|svg|webp|png|jpg|jpeg|gif|ico|json|webmanifest|glb|wasm))(\?v=(?<version>[A-Za-z0-9._-]+))?/gi;


function removeDirectory(target) {
  if (path.resolve(target) !== path.join(root, ".pages-dist") || (fs.existsSync(target) && fs.lstatSync(target).isSymbolicLink())) {
    throw new Error("Refusing to clean an unexpected Pages output directory.");
  }
  fs.rmSync(target, { recursive: true, force: true });
}

function copyEntry(source, target) {
  if (!fs.existsSync(source)) return;

  const stat = fs.statSync(source);
  if (stat.isDirectory()) {
    fs.mkdirSync(target, { recursive: true });
    for (const name of fs.readdirSync(source)) {
      if (name === "desktop.ini" || name === ".DS_Store" || name === "Thumbs.db") {
        continue;
      }
      copyEntry(path.join(source, name), path.join(target, name));
    }
    return;
  }

  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}

function publishAutotraderDashboard() {
  const source = path.join(root, ".autotrader-dashboard");
  const target = path.join(outDir, "Autotrader");

  const index = path.join(source, "index.html");
  const assets = path.join(source, "assets");
  const account = path.join(source, "account");

  if (!fs.existsSync(index) || !fs.existsSync(assets) || !fs.existsSync(path.join(account, "index.html"))) {
    throw new Error("Autotrader dashboard checkout is missing index.html, assets/, or account/index.html.");
  }

  copyEntry(index, path.join(target, "index.html"));
  copyEntry(assets, path.join(target, "assets"));
  copyEntry(account, path.join(target, "account"));
}

function walkFiles(dir) {
  const result = [];
  if (!fs.existsSync(dir)) return result;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      result.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      result.push(fullPath);
    }
  }

  return result;
}

function toPosixPath(filePath) {
  return filePath.split(path.sep).join("/");
}

function getHash(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex").slice(0, 10);
}

function resolveAsset(fromFile, rawUrl) {
  if (rawUrl.includes("*")) return null;

  let urlPath = rawUrl;
  if (urlPath.startsWith("https://pklavc.com/")) {
    urlPath = urlPath.replace("https://pklavc.com", "");
  }

  const cleanPath = urlPath.split("?")[0];
  let candidate;
  if (cleanPath.startsWith("/")) {
    candidate = path.join(outDir, cleanPath.slice(1));
  } else {
    candidate = path.resolve(path.dirname(fromFile), cleanPath);
  }

  if (!candidate.startsWith(outDir) || !fs.existsSync(candidate)) {
    return null;
  }

  const stat = fs.statSync(candidate);
  if (!stat.isFile() || !assetExtensions.has(path.extname(candidate).toLowerCase())) {
    return null;
  }

  return candidate;
}

function updateCacheBusting() {
  const hashCache = new Map();
  let updatedFiles = 0;
  let updatedRefs = 0;

  for (const file of walkFiles(outDir)) {
    if (!textExtensions.has(path.extname(file).toLowerCase())) continue;

    const original = fs.readFileSync(file, "utf8");
    const updated = original.replace(localAssetPattern, (match, ...args) => {
      const groups = args[args.length - 1];
      const rawUrl = groups.url;
      const asset = resolveAsset(file, rawUrl);
      if (!asset) return match;

      if (!hashCache.has(asset)) {
        hashCache.set(asset, getHash(asset));
      }

      const hash = hashCache.get(asset);
      const next = `${groups.prefix}${rawUrl}?v=${hash}`;
      if (next !== match) updatedRefs += 1;
      return next;
    });

    if (updated !== original) {
      fs.writeFileSync(file, updated);
      updatedFiles += 1;
    }
  }

  return { updatedFiles, updatedRefs, assets: hashCache.size };
}


function injectWebPushControls() {
  let modified = 0;
  for (const section of ["blog", "store"]) {
    for (const file of walkFiles(path.join(outDir, section))) {
      if (path.extname(file).toLowerCase() !== ".html") continue;
      const original = fs.readFileSync(file, "utf8");
      if (!/<\/body>/i.test(original) || original.includes('src="/js/pklavc-push.js"')) continue;
      const next = original.replace(/<\/body>/i,
        '  <script id="pklavc-push-preferences" src="/js/pklavc-push.js" defer></script>\n</body>');
      if (next !== original) { fs.writeFileSync(file, next); modified++; }
    }
  }
  return modified;
}

function main() {
  removeDirectory(outDir);
  fs.mkdirSync(outDir, { recursive: true });

  for (const entry of publicEntries) {
    copyEntry(path.join(root, entry), path.join(outDir, entry));
  }

  // Blog is synced as compiled public HTML by the private blog workflow.
  // Never build or publish its private source code here.
  if (!fs.existsSync(path.join(outDir, "blog", "index.html"))) {
    console.warn("Blog output is not synced yet; keeping the rest of the website deployable.");
  }

  const injected = injectStoreTelegramInBlog(outDir, process.env.TELEGRAM_CHAT_STORE || "");
  console.log(`Blog Store community links inserted into ${injected} article(s).`);

  publishAutotraderDashboard();

  const storeStats = enhanceStoreArtifact(outDir);
  console.log(`Store prerender: ${storeStats.pages} page(s), ${storeStats.products} product(s).`);

  const pushPages = injectWebPushControls();
  console.log(`Web Push opt-in: ${pushPages} blog/store page(s).`);

  // Generate discovery from the exact HTML that will be deployed on every build.
  const seoStats = normalizeSeoDirectory(outDir);
  console.log(`SEO normalization: ${seoStats.updated} of ${seoStats.pages} HTML files updated.`);
  // Run once to remove stale hreflang targets from HTML after SEO normalization.
  execFileSync(process.execPath, [path.join(root, "scripts", "generate-sitemaps.mjs"), "--root", outDir], { cwd: root, stdio: "inherit" });
  // Rebuild from the cleaned HTML so the sitemap and page alternates match.
  execFileSync(process.execPath, [path.join(root, "scripts", "generate-sitemaps.mjs"), "--root", outDir], { cwd: root, stdio: "inherit" });
  generateDiscovery(outDir);
  const skylet = generateSkyletKnowledge(outDir);
  console.log(`Skylet static knowledge: ${skylet.pages} pages, ${skylet.posts} posts, ${skylet.products} products, ${skylet.channels} public links (${Math.round(skylet.bytes / 1024)} KB).`);
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  fs.mkdirSync(path.join(outDir, ".well-known"), { recursive: true });
  fs.writeFileSync(path.join(outDir, ".well-known", "site-deployment.json"), JSON.stringify({ commit }) + "\n");

  const files = walkFiles(outDir);
  const totalBytes = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
  testTheme();
  const themedFiles = applySiteTheme(outDir, root);
  console.log(`Brand theme: ${themedFiles} file(s) normalized from css/theme.css.`);
  const cacheStats = updateCacheBusting();
  const finalFiles = walkFiles(outDir);
  const finalBytes = finalFiles.reduce((sum, file) => sum + fs.statSync(file).size, 0);

  console.log(`Pages artifact: ${toPosixPath(outDir)}`);
  console.log(`Copied files: ${files.length}`);
  console.log(`Initial size: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Cache-busted files: ${cacheStats.updatedFiles}`);
  console.log(`Cache-busted refs: ${cacheStats.updatedRefs}`);
  console.log(`Referenced assets hashed: ${cacheStats.assets}`);
  console.log(`Final files: ${finalFiles.length}`);
  console.log(`Final size: ${(finalBytes / 1024 / 1024).toFixed(2)} MB`);
}

main();
