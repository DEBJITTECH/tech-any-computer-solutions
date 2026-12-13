<div align="center">

<img src="public/assets/cover.jpg" alt="Tech Any Computer Solutions Banner" width="100%" />

<br />

<img src="public/assets/logo.jpg" alt="Tech Any Computer Solutions Logo" width="88" />

# Tech Any Computer Solutions

**Full-Stack Service Website, Interactive KPI Estimator, Booking & Ticket Tracker, Customer Reviews API, and Admin Console for Karandih, Jamshedpur**

[![Live Site](https://img.shields.io/badge/Live_Site-Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://techany-computer-solutions.netlify.app)
[![Backend](https://img.shields.io/badge/API-Netlify_Functions-0B132B?style=for-the-badge&logo=typescript&logoColor=00D4FF)](netlify/functions)
[![Storage](https://img.shields.io/badge/Storage-Netlify_Blobs-2563EB?style=for-the-badge)](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)
[![License: MIT](https://img.shields.io/badge/License-MIT-FFB703?style=for-the-badge)](LICENSE)

[**Live Website**](https://techany-computer-solutions.netlify.app) · [**Admin Portal**](/public/admin.html) · [**YouTube Channel**](https://www.youtube.com/channel/UCUTZQCl3F_dCCey_AJEK4EA) · [**Google Business Profile**](https://www.google.com/search?q=TECH+ANY+COMPUTER+SOLUTIONS)

</div>

---

## Overview

**Tech Any Computer Solutions** serves laptop, desktop, and custom PC users in **Karandih, Jugsalai, and Jamshedpur, Jharkhand** (plus remote IT support across India). This repository powers the production website and serverless backend deployed on Netlify.

### Key Features

- **Interactive KPI Lab & Upgrade Estimator (`#kpi-lab`)** — Animated workshop KPIs plus a live calculator that computes estimated cost (`₹`), turnaround time, projected speed gain (`%`), and Windows boot-time before/after comparison (`95s → 11s`) with 1-click booking pre-fill and WhatsApp quote export.
- **Online Service Booking & Live Ticket Tracker (`#booking`)** — Validates 10-digit Indian mobile numbers, persists bookings to **Netlify Blobs** via `/api/bookings`, issues a `TA-YYMMDD-XXXX` ticket ID, and lets customers track live repair status (`Pending` → `Confirmed` → `In Progress` → `Ready` → `Completed`).
- **6-Photo Repair Workbench Gallery + Lightbox (`#repair-gallery`)** — Showcases motherboard IC diagnostics, thermal cooling service, screen/battery swaps, NVMe SSD upgrades, ESD bench servicing, and custom PC builds with click-to-zoom preview.
- **Customer Reviews & Ratings Backend (`#reviews`)** — Live 1–5 star review submission and rating summary backed by `/api/reviews` with `VERIFIED BOOKING` badges when linked to a valid ticket ID.
- **PIN-Protected Admin Dashboard (`/admin.html`)** — Manage incoming bookings, update repair statuses, export CSV reports, inspect KPI quote leads, moderate customer reviews, and message customers on WhatsApp in one click.
- **WhatsApp Quick-Connect (`+91 77819 55847`) & Live IST Status** — Real-time `Asia/Kolkata` operating hours indicator (`Mon–Sat 6:00 PM – 10:00 PM IST`) and floating expandable WhatsApp chat widget.

---

## Visual Preview

### Live App & Admin Console

| Desktop Hero & WhatsApp Widget | Mobile Responsive (`375×812`) | Admin Dashboard (`/admin.html`) |
| :---: | :---: | :---: |
| <img src="docs/preview-desktop.png" alt="Desktop View" width="320" /> | <img src="docs/preview-mobile.png" alt="Mobile View" width="180" /> | <img src="docs/preview-admin.png" alt="Admin Console" width="320" /> |

### Inside Our Karandih Repair Workbench

| Motherboard Diagnostics | Thermal Paste & Cooling | Screen & Battery Swap |
| :---: | :---: | :---: |
| <img src="public/assets/motherboard-diagnostics.jpg" alt="Motherboard Diagnostics" width="260" /> | <img src="public/assets/thermal-paste-repair.jpg" alt="Thermal Paste Service" width="260" /> | <img src="public/assets/screen-battery-repair.jpg" alt="Screen and Battery Repair" width="260" /> |
| **NVMe SSD & RAM Upgrades** | **ESD Repair Workbench** | **Custom PC Builds** |
| <img src="public/assets/hardware-upgrade.jpg" alt="SSD and RAM Upgrade" width="260" /> | <img src="public/assets/repair-bench.jpg" alt="ESD Workbench" width="260" /> | <img src="public/assets/custom-pc.jpg" alt="Custom PC Setup" width="260" /> |

---

## System Architecture

```mermaid
flowchart LR
  U["Customer Browser (public/index.html)"] -->|"GET / POST"| B["/api/bookings (bookings.mts)"]
  U -->|"GET / POST"| L["/api/leads (leads.mts)"]
  U -->|"GET / POST"| R["/api/reviews (reviews.mts)"]
  U -->|"wa.me/917781955847"| W["WhatsApp Direct Chat"]
  A["Admin Portal (public/admin.html)"] -->|"x-admin-pin header"| AD["/api/admin/bookings (admin-bookings.mts)"]
  A -->|"x-admin-pin DELETE"| R
  B <-->|"Strong Consistency"| SB[("Netlify Blobs: techany-bookings")]
  AD <-->|"Strong Consistency"| SB
  L <-->|"Strong Consistency"| SQ[("Netlify Blobs: techany-quotes")]
  AD -->|"Read Quotes"| SQ
  R <-->|"Strong Consistency"| SR[("Netlify Blobs: techany-reviews")]
```

### Repository Structure

```text
tech-any-computer-solutions/
├── public/                        # Static published frontend (publish = "public")
│   ├── index.html                 # Main landing page, KPI estimator, gallery, reviews, booking
│   ├── admin.html                 # PIN-protected admin console UI
│   ├── thank-you.html             # Non-JS form fallback page
│   ├── styles.css                 # Responsive Dark Tech & Clean Light theme CSS
│   ├── app.js                     # Interactive KPI, booking, tracker, reviews, WhatsApp JS
│   ├── admin.js                   # Admin dashboard controller
│   └── assets/                    # Brand logo, cover, and 6 workshop repair photos
├── netlify/
│   └── functions/                 # Serverless TypeScript API endpoints
│       ├── bookings.mts           # /api/bookings (create booking + public ticket lookup)
│       ├── leads.mts              # /api/leads (KPI quote logging + aggregate counts)
│       ├── reviews.mts            # /api/reviews (list, submit, admin delete)
│       └── admin-bookings.mts     # /api/admin/bookings (PIN-protected management API)
├── docs/                          # README preview screenshots (excluded from public deploy)
├── netlify.toml                   # Netlify build, publish ("public"), esbuild & security headers
├── package.json                   # Dependencies (@netlify/blobs, @netlify/functions)
├── .gitignore                     # Ignores .netlify/, node_modules/, .env
├── LICENSE                        # MIT License
└── README.md
```

---

## API Reference

| Endpoint | Methods | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/bookings` | `GET`, `POST` | Public | Create a booking (`POST`) or track status by `ticket` + last 4 digits of `phone` (`GET`). |
| `/api/leads` | `GET`, `POST` | Public | Log KPI estimator quote leads (`POST`) and read aggregate booking/quote counts (`GET`). |
| `/api/reviews` | `GET`, `POST`, `DELETE` | Public (`GET`/`POST`), Admin PIN (`DELETE`) | List customer reviews, publish new reviews, or delete moderated reviews. |
| `/api/admin/bookings` | `GET`, `PATCH`, `DELETE` | `x-admin-pin` header | List/filter bookings & leads, update ticket status, or delete test/spam records. |

---

## Local Development & Deployment

### Prerequisites

- **Node.js 20+** and **npm**
- **Netlify CLI** (`npx netlify-cli`) linked to your Netlify site

### Setup & Run Locally

```powershell
git clone https://github.com/DEBJITTECH/tech-any-computer-solutions.git
cd tech-any-computer-solutions
npm install
npx netlify link
npx netlify dev
```

### Environment Variables & Production Deploy

Configure your Admin PIN in Netlify (never commit secrets into the repository):

```powershell
npx netlify env:set ADMIN_PIN <your-strong-admin-pin>
npx netlify deploy --prod
```

---

## Project Rules & Security Guidelines

All contributors and maintainers must follow these rules when editing or deploying this project:

1. **Never Commit Secrets or Local State:** `.env`, `.netlify/` (`state.json`), and `node_modules/` must remain in `.gitignore`. Always store `ADMIN_PIN` and future keys in Netlify Environment Variables, never in `netlify.toml` or client JS.
2. **Keep Backend Code Outside `public/`:** All serverless functions live in `netlify/functions/` and config/docs live at root or `docs/` so server source files are never exposed as static assets.
3. **Protect Customer PII:** Public `GET /api/bookings` requires **both** a matching `ticketId` and at least the last 4 digits of `phone`. Never return full customer phone lists without `ADMIN_PIN` verification (`crypto.timingSafeEqual`).
4. **Validate All Inputs & Use Strong Consistency:** Validate 10-digit Indian mobile numbers, lengths, and allowed statuses on the server, and open `@netlify/blobs` stores with `{ consistency: "strong" }`.
5. **Respect Google Business Profile Accuracy:** Keep business hours (`Mon–Sat 6:00 PM – 10:00 PM IST`), service areas (`Karandih, Jugsalai, Jamshedpur 831002`), and contact details (`+91 77819 55847`) consistent across the website, schema markup, and Google Business Profile.
6. **Workflow & Testing Before Production:** Test JS syntax (`node --check`), verify all DOM IDs/assets, test endpoints (`200`/`201`/`401`), and verify desktop (`1280×800`) + mobile (`375×812`) views before pushing to `main` or deploying `--prod`.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for full details.

© 2026 **Tech Any Computer Solutions** (`DEBJIT DHAL`) — Karandih, Jamshedpur, Jharkhand.
