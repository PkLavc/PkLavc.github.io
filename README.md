# PkLavc - Solutions Architect & Technical Owner

Official repository for my professional portfolio. 
Focusing on high-reliability systems, SRE-aware automation, and complex API ecosystems.

## Production SEO

Build the deployed site with `node scripts/build-pages-artifact.mjs`. The build normalizes page metadata and author identity, removes trailing hidden keyword paragraphs, and regenerates sitemaps, RSS and optional AI-readable directories from the published HTML. It preserves the visible page content and styles. Validate with `python scripts/audit-seo.py --root .pages-dist --compare-source .`.

See [SEO-AUDIT.md](SEO-AUDIT.md) for verified findings, current crawler guidance, limitations and the follow-up steps in the existing Search Console and Bing accounts. Generated production HTML lives in `.pages-dist`; edit the original HTML to change content.

## Brand theme

Edit `--brand-primary` and `--brand-secondary` in `css/theme.css` (six-digit hex), then run `node scripts/build-pages-artifact.mjs`. The build derives accent tones, RGB transparencies, selected first-party animation colors and the About black-hole hue; it also normalizes legacy embedded CSS and compiled store pages. The blog deliberately retains its original blue animated horizon, backgrounds, navigation and icons through a generated `/blog-theme/` mirror of its shared legacy assets. Blog title, kicker, article links and other editorial accent text consume `--brand-primary` from `css/theme.css`; text shadows follow the same accent while editorial warning colors remain independent. First-party Lottie fill/stroke and gradient colors in the rest of the site are compiled from `--brand-primary`, preserving animation geometry and functional colors. Third-party logos and functional status colors are not globally hue-shifted. Validate the theme compiler with `node scripts/site-theme.mjs --test`. The visual SEO audit independently applies the same theme transformation to the source reference before comparison. Visitor analytics uses a single logarithmic intensity scale (dark primary to light primary); map and legend share generated color stops, while zero-visit countries use neutral gray. The former cyan accents map to the primary color, and former pink brand accents to the secondary color. Selene’s moon drawing and CSS glow retain their original pink palette. Separate hosted applications and fixed photographic assets are outside the theme compiler.

## Overview

This repository contains a static portfolio website for Patrick Araujo, focused on solutions architecture, systems engineering, API integration, automation, and data pipelines. The website is built using HTML, CSS and JavaScript and includes modern SEO improvements, structured data, and social sharing metadata.

The site includes three main pages:

- `index.html` — homepage with profile, skills and contact links
- `about/index.html` — detailed profile, professional history, clients and certifications
- `projects/index.html` — portfolio showcase of backend and integration projects

Additional files:

- `robots.txt` — indexation policy
- `sitemap.xml` — crawlable site map
- `css/` — stylesheet collection
- `js/` — frontend script assets
- `images/` — visual and icon assets

---

## Technology Stack

### Core Web Technologies

- **HTML5** — semantic page structure
- **CSS3** — responsive layout, color theme, and visual styling
- **JavaScript** — dynamic interactions, page behavior, and animations

### Libraries and frameworks

- **GSAP** — animation library loaded from CDN for motion effects
- **particles.js** — particle background animation engine
- **jQuery** — legacy DOM helper for existing page scripts

### SEO and Metadata

- **Open Graph** tags for rich social sharing
- **Twitter Card** metadata for Twitter previews
- **Canonical links** to avoid duplicate content issues
- **Schema.org JSON-LD** profile and page structured data
- **robots** index/follow instructions
- **Sitemap** configuration for search engines

---

## Page Structure and Purpose

### `index.html`

- Serves as the main landing page for a solutions and integration architect
- Contains a visible `<h1>` with the name, followed by descriptive `<h2>` content
- Implements particle background animation using `particles.js`
- Uses social media icons with descriptive `alt` text
- The production build removes the legacy trailing hidden keyword paragraph
- Contains multiple JSON-LD blocks to represent profile and page schema

### `about/index.html`

- Provides the candidate’s professional profile, certifications, and company affiliations
- Uses detailed Open Graph and Twitter metadata
- Includes client logos and project references with proper `alt` descriptions
- Maintains a hidden `h1` plus visible `h2` for SEO semantics without altering layout
- The production build removes the legacy trailing hidden keyword paragraph

### `projects/index.html`

- Displays a portfolio of backend, API integration, automation, and data pipeline work
- Uses `CollectionPage` JSON-LD with individual `CreativeWork` items defined in structured data
- Includes Open Graph and Twitter metadata tuned for project discovery
- Contains a hidden `h1` and visible `h2` heading for SEO semantics without visual change
- The production build removes the legacy trailing hidden keyword paragraph

---

## File Structure

```text
PkLavc.github.io/
├── index.html
├── about/
│   └── index.html
├── projects/
│   ├── index.html
│   ├── google-auth-worker/
│   ├── zoho-integration-worker/
│   └── ...
├── robots.txt
├── sitemap.xml
├── css/
├── js/
├── images/
├── README.md
└── LICENSE.txt
```

---

## SEO Architecture

### Metadata and social sharing

- `meta name="description"` — supports search engine snippets
- `meta property="og:title"` — controls Facebook and LinkedIn shared title
- `meta property="og:description"` — supports enterprise and systems architecture messaging
- `meta property="og:image"` — profile image for social cards
- `meta name="twitter:card"` — summary_large_image for rich Twitter previews
- `meta property="og:image:alt"` and `meta name="twitter:image:alt"` — accessible image descriptions
- `canonical` — resolves the preferred URL

### Structured Data

Implemented JSON-LD schema types:

- `ProfilePage` for `index.html`
- `AboutPage` for `about/index.html`
- `CollectionPage` for `projects/index.html`
- `Person` profile metadata inside page schemas
- `CreativeWork` items for featured projects

### Robots and Sitemap

- `robots.txt` currently allows indexing for all crawlers and points to the sitemap
- `sitemap.xml` includes canonical indexable pages, verified language alternatives and `lastmod` from available source history

---

## Accessibility and Semantic Enhancements

- `alt` attributes applied to all `<img>` tags with descriptive phrases
- `aria-label` used on key profile and contact elements
- Legitimate accessible labels are preserved; trailing hidden keyword paragraphs are removed during the build
- visible page headings preserved while adding hidden `h1` for SEO semantics on secondary pages

---

## Performance and Script Loading

### Script loading strategy

- `jquery.min.js` loaded with `defer` to avoid render-blocking
- `particles.min.js` intentionally loaded without `defer` for inline `particlesJS(...)` initialization compatibility
- `index.js` loaded with `defer`
- `gsap.min.js` loaded from CDN with `defer`

### Observations

- The particle background depends on `particles.min.js`, so correct load order is essential
- SEO normalization preserves visible layout and removes trailing hidden keyword text
- The site uses client-side animations and progressive enhancement

---

## Visual / Interaction Design

The design uses:

- a dark theme with two brand colors in `css/theme.css`, compiled into CSS, legacy inline styles and selected graphics by `scripts/site-theme.mjs`
- particle animation in the hero section
- social media icon links for GitHub, LinkedIn, and email
- skill badges and technology icons in the core profile panel
- slide carousels and logo grids on the about page

---

## Mermaid Diagrams

### Site structure

```mermaid
flowchart TB
    A[index.html]
    B[about/index.html]
    C[projects/index.html]
    A -->|profile| B
    A -->|portfolio| C
    A -->|shared assets| css/
    A -->|shared assets| js/
    A -->|meta data| robots.txt
    A -->|meta data| sitemap.xml
```

### SEO data flow

```mermaid
flowchart LR
    SearchEngine[Search Engine]
    Page[HTML Pages]
    Meta[Open Graph + Twitter]
    JSONLD[Structured Data]
    Robots[robots.txt / sitemap.xml]
    Alt[Alt Text]
    Hidden[Hidden Keyword Block]

    Page --> Meta
    Page --> JSONLD
    Page --> Alt
    Page --> Hidden
    Page --> Robots
    SearchEngine --> Page
    SearchEngine --> Robots
```

---

## References and Resources

### Technology references

- [HTML5](https://developer.mozilla.org/docs/Web/Guide/HTML/HTML5)
- [CSS3](https://developer.mozilla.org/docs/Web/CSS)
- [JavaScript](https://developer.mozilla.org/docs/Web/JavaScript)
- [GSAP](https://greensock.com/gsap/)
- [particles.js](https://vincentgarreau.com/particles.js/)
- [jQuery](https://jquery.com/)
- [Schema.org JSON-LD](https://schema.org/docs/gs.html)
- [Open Graph protocol](https://ogp.me/)
- [Twitter Cards](https://developer.twitter.com/en/docs/twitter-for-websites/cards/overview/abouts-cards)

### SEO best practices used

- remove obsolete `meta keywords`
- include `canonical` links
- use `robots` and `sitemap`
- apply accessible image descriptions
- add structured data for profile and project pages
- use page-specific social metadata descriptions

---

## Notes

This README is designed to document the current portfolio site state and provide a full technical overview. If you want, I can also create a smaller `README` for GitHub deployment or a project-specific `README` for developers.

### Browser and home-screen icons

The shared portrait favicon uses a transparent circular crop. The Apple touch icon is opaque on a dark backing because iOS applies its own rounding; Android maskable icons use a separate padded opaque image. The Pages build normalizes icon/manifest links across first-party pages and locales (including blog and Connect), and fingerprints the files for cache invalidation. Existing installed shortcuts may need to be removed and added again.
