# PRD – Wei Xin Personal Profile Website

Dec 7, 2026 · @Astral Modulator · Status: Draft v1 · Scope: Front end only

## 1. Overview

A personal profile website that introduces Wei Xin to visitors (lecturers, recruiters, internship hosts, friends). It has three pages: a **Home** page with a profile picture, an About section and navigation cards; a **Life Roadmap** page showing each education stage as an editable, image-rich timeline; and a **Certifications** page showing certificates earned, each with a name and picture.

Visitors can only view. Only the site owner (Wei Xin) can add, edit, reorder or delete content, through a private admin mode.

## 2. Goals and non-goals

**Goals**

- Give visitors a clear, attractive picture of who Wei Xin is, his education journey and his certifications within about 30 seconds of landing.
- Let the owner update content (text and images) from the browser without touching code.
- Look polished on phone, tablet and desktop.

**Non-goals (v1)**

- No visitor accounts, comments, likes or contact form.
- No blog, project showcase or work-experience page (candidates for v2).
- No multi-language support.
- No back-end design in this PRD (databases, APIs, authentication services, file storage). These will be planned separately.

## 3. Users and roles

| Role | Who | Can do |
| --- | --- | --- |
| Visitor | Anyone with the link | View all public pages; open certificate images; navigate between pages |
| Owner (Admin) | Wei Xin only | Everything a visitor can, plus log in, edit profile picture and About text, add/edit/delete/reorder roadmap stages, add/edit/delete certifications, upload images |

There is exactly **one** admin account.

## 4. Site map

- `/` – Home
- `/roadmap` – Life Roadmap
- `/certifications` – Certifications
- `/admin/login` – Owner login (not linked in the main nav)

A persistent top navigation bar (collapsing to a hamburger menu on mobile) links Home, Roadmap and Certifications. When the owner is logged in, an "Edit mode" toggle and "Log out" button appear in the nav.

## 5. Functional requirements

### 5.1 Home page

| ID | Requirement | Priority |
| --- | --- | --- |
| H-1 | Hero section shows the owner's profile picture (circular crop), name, and a one-line tagline (e.g. "Applied AI & Analytics student at Republic Polytechnic"). | Must |
| H-2 | Owner can upload or replace the profile picture (JPG/PNG/WebP, max 5 MB). The image is auto-cropped to a square; a default avatar shows if none is set. | Must |
| H-3 | About section with a heading and rich-ish text (paragraphs, bold, italics, bullet lists, links). Owner edits it inline in edit mode. | Must |
| H-4 | Navigation cards section: at least two large interactive cards — "My Life Roadmap" and "My Certifications" — each with an icon or image, short description and a call to action that routes to the page. | Must |
| H-5 | Cards respond to hover/tap (lift, shadow or image zoom) and are fully keyboard-focusable. | Must |
| H-6 | Cards show a small live stat where useful, e.g. "5 stages" or "8 certificates", pulled from the data. | Should |
| H-7 | Optional quick-links row (LinkedIn, GitHub, email) editable by the owner; hidden if empty. | Could |
| H-8 | Footer with name, year and nav links. | Must |

### 5.2 Life Roadmap page

The roadmap is a vertical timeline (horizontal on wide screens is acceptable) of education stages, ordered chronologically, e.g. Primary School → Secondary School → Republic Polytechnic (Diploma in Applied AI & Analytics) → future goals.

**Each stage (milestone) contains:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| Stage label | Text, ≤ 40 chars | Yes | e.g. "Secondary School" |
| School / institution name | Text, ≤ 80 chars | Yes |  |
| Course / programme | Text, ≤ 100 chars | No | e.g. "Diploma in Applied AI & Analytics" |
| Period | Start year/month, end year/month or "Present" | Yes | Drives the timeline order by default |
| Description | Rich text, ≤ 1,000 chars | No | What this stage was about, highlights, CCAs, lessons |
| Background image | Image upload | No | Blends into the page (see R-4) |
| Status | Completed / Current / Future goal | Yes | Styled differently on the timeline |

| ID | Requirement | Priority |
| --- | --- | --- |
| R-1 | Display all stages as connected nodes on a timeline line, with the current stage visually highlighted. | Must |
| R-2 | Each node shows stage label, school name and period; clicking/tapping expands it (or opens a side panel/modal) to show course and full description. | Must |
| R-3 | Stages animate in as the visitor scrolls (fade/slide), respecting the user's "reduce motion" setting. | Should |
| R-4 | Background image blending: when a stage is in view or expanded, its image appears as a full-width background behind that section, faded with a gradient overlay and reduced opacity/blur so text stays readable (minimum 4.5:1 contrast). Images cross-fade between stages. | Must |
| R-5 | Owner can **add** a stage via a form (all fields above) and **edit** any existing stage inline or in a modal. | Must |
| R-6 | Owner can **delete** a stage, with a confirmation dialog. | Must |
| R-7 | Owner can **reorder** stages by drag-and-drop (or up/down buttons), overriding date order. | Should |
| R-8 | Owner can replace or remove a stage's background image; uploads show a preview before saving. | Must |
| R-9 | Future goals (e.g. university, career aspirations) render with a dashed line/outline style. | Could |
| R-10 | Empty state for visitors: "Roadmap coming soon"; for owner: "Add your first stage" button. | Must |

### 5.3 Certifications page

**Each certification contains:**

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| Certificate name | Text, ≤ 100 chars | Yes |  |
| Image | Image upload (JPG/PNG/WebP, ≤ 5 MB) | Yes | Photo/scan of the cert or badge |
| Issuing organisation | Text | No | e.g. AWS, Google, Coursera, RP |
| Date obtained | Month/year | No | Used for default sort (newest first) |
| Credential link | URL | No | Shows a "Verify" button if set |
| Short description | Text, ≤ 300 chars | No |  |

| ID | Requirement | Priority |
| --- | --- | --- |
| C-1 | Responsive grid of certificate cards (1 column mobile, 2 tablet, 3–4 desktop), each showing the image and certificate name. | Must |
| C-2 | Clicking a card opens a lightbox/modal with the full-size image and all details. Closes with Esc, the X button or clicking outside. | Must |
| C-3 | **Only the owner** can add a new certification via an "Add certificate" button (visible only in edit mode) that opens a form with image upload and preview. | Must |
| C-4 | Owner can edit or delete any certification (delete needs confirmation). | Must |
| C-5 | Sort by newest/oldest; optional filter by issuing organisation. | Should |
| C-6 | Card count shown in the page header, e.g. "8 certifications". | Could |
| C-7 | Empty state: "No certifications yet" for visitors; "Add your first certificate" for owner. | Must |

### 5.4 Owner / admin mode

| ID | Requirement | Priority |
| --- | --- | --- |
| A-1 | Login page at `/admin/login` with an email + password form. Not linked from public nav. | Must |
| A-2 | When logged in, an "Edit mode" toggle reveals edit/add/delete controls across all pages; when off, the owner sees exactly what visitors see. | Must |
| A-3 | Edit/add/delete controls are never shown to logged-out visitors. | Must |
| A-4 | Forms validate required fields and file types/sizes, and show clear error messages. | Must |
| A-5 | Save shows a success toast; a failed save keeps the form data and shows an error. | Must |
| A-6 | "Log out" is always visible in the nav while logged in. | Must |

## 6. Design and UX requirements

- **Look and feel:** clean, modern, personal. One primary accent colour, one neutral palette, two fonts max (one display, one body). Light theme required; dark theme optional (Could).
- **Layout:** max content width \~1,200 px, generous whitespace, 8 px spacing grid.
- **Images:** all uploaded images are compressed/resized on upload (e.g. max 2,000 px wide, WebP) and lazy-loaded. Background images on the roadmap use an overlay gradient matching the site's background colour so they "melt" into the page.
- **Motion:** subtle transitions (150–300 ms). Respect `prefers-reduced-motion`.
- **Responsive:** breakpoints at \~640 px, \~1,024 px and \~1,280 px. Tap targets ≥ 44 × 44 px.
- **Accessibility:** WCAG 2.1 AA — alt text field on every image upload, keyboard navigation, visible focus states, semantic headings, colour contrast ≥ 4.5:1.

## 7. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | Lighthouse Performance ≥ 90 on desktop, ≥ 80 on mobile; first page load < 2.5 s on 4G. |
| SEO / sharing | Page titles, meta descriptions and an Open Graph image so links preview nicely on LinkedIn/WhatsApp. |
| Security | HTTPS only; no secrets in front-end code; image pickers accept image file types only. |
| Browser support | Latest Chrome, Edge, Safari, Firefox; iOS Safari and Android Chrome. |
| Hosting | Static hosting, free tier is fine (e.g. Vercel or Netlify). |

## 8. Suggested tech stack

- **Framework:** React + Vite (or Next.js) with Tailwind CSS.
- **Animation:** Framer Motion for scroll animations and transitions.
- **Reordering:** a drag-and-drop library (e.g. dnd-kit) for roadmap stages.

## 9. Acceptance criteria (v1 done when…)

- A visitor can land on Home, see the profile picture, About section and navigation cards, and reach Roadmap and Certifications in one click each.
- In edit mode, the owner can change the profile picture and About text and see the change on the page after saving.
- In edit mode, the owner can add, edit, reorder and delete roadmap stages, each with an optional background image that visibly blends into the page while text stays readable.
- In edit mode, the owner can add a certification with a name and image, and it appears in the grid; visitors can open it in a lightbox.
- A logged-out visitor sees no edit controls.
- The site works and looks correct on a phone and a desktop browser.

## 10. Build phases (for vibecoding)

1. Static layout: nav, Home, Roadmap and Certifications pages with hard-coded sample data and final styling.
2. Owner mode UI: login page, edit-mode toggle and log-out button (using sample data for now).
3. Editing UI: forms for profile, roadmap stages and certifications, including image pickers with previews.
4. Polish: animations, background blending, empty states, accessibility and performance pass.
5. Deploy and test on phone + desktop.

Tip: give your vibecoding tool one phase at a time, with the relevant sections of this PRD pasted in, rather than the whole document at once.

## 11. Future ideas (v2+)

- Projects page (e.g. competition entries, school projects) with links and screenshots.
- Skills section with tags.
- Downloadable résumé (PDF).
- Contact form.
- Dark mode toggle.

## 12. Open questions

- Should the roadmap include non-education milestones (CCAs, competitions, internships) or stay education-only?
- Will certificate images be photos of physical certificates, digital badges, or both? (Affects card aspect ratio.)
- Custom domain name, or the free hosting subdomain?
- Any colour scheme or reference websites you like?
