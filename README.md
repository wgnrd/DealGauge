# DealGauge

[![Build Extension](https://github.com/wgnrd/DealGauge/actions/workflows/build-extension.yml/badge.svg)](https://github.com/wgnrd/DealGauge/actions/workflows/build-extension.yml)
![License: GPL v3](https://img.shields.io/badge/license-GPLv3-blue.svg)

**A browser extension that tells you whether a used car on willhaben.at is a good deal, based on the listings you have already looked at.**

<p align="center"><img src="./logo.png" alt="DealGauge logo" width="160" /></p>

<p align="center"><img src="./docs/demo.gif" alt="DealGauge rating search results on willhaben.at, then showing the analysis panel on a listing" width="800" /><br/><sub>Photos and seller details are blurred.</sub></p>

## Why I built this

When I was looking for a car myself, the hardest part wasn't finding listings. It was knowing what a fair price is. Is €15,990 for a 2019 Octavia with 120,000 km cheap or expensive? What about the same car with 60,000 km, or two years older?

It took me weeks of scrolling before I had a feel for how mileage and age move the price. DealGauge does that work for me. It remembers every listing I look at and compares each new car against similar ones I've already seen. The result shows up right next to the price.

## What it does

- **Price badges on search results.** Every listing card gets a label: **Top**, **Gut**, **Okay**, **Zu teuer**, or **k.A.** when there isn't enough data. Hovering shows the expected price, the difference and how many comparable cars the estimate is based on.
- **A panel on every listing page** shows:
  - the expected price and the deal score
  - the car's specs and its price history
  - the closest comparable cars and cheaper alternatives
- **Filters** narrow the comparison to cars with the same fuel type, drivetrain or transmission.
- **A popup** shows the same analysis plus data management: export to JSON/CSV, import, delete old entries.
- **Price history.** When a seller changes the price, DealGauge records it.

## How the price estimate works

Every time you view a search page or a listing, DealGauge saves the cars on it. To rate a car, it looks for **comparable listings** among the ones you've saved:

| Rule | Comparable if… |
|---|---|
| Brand, model, trim | identical (e.g. `skoda / octavia / rs`) |
| Year | within ±2 years |
| Mileage | within ±25 % |
| Power | same PS, if both listings state it |
| Optional filters | same fuel, drivetrain, transmission |

From those comparables it estimates an **expected price**:

- **Fewer than 10 comparables:** the median price, marked as "not enough data". No badge rating is shown.
- **10 or more:**
  1. Drop the cheapest and most expensive 10 % (outliers, damaged cars, typos).
  2. Take a weighted average of the rest. Cars closer in age and mileage count more: `weight = 1 / (1 + Δyears + 4 × Δmileage%)`.

The **deal score** is `(expected − price) / expected`. A score of +12 % means the car is listed 12 % below what similar cars cost.

| Badge | Deal score |
|---|---|
| Top | ≥ +10 % |
| Gut | ≥ +3 % |
| Okay | −3 % … +3 % |
| Zu teuer | < −3 % |

The estimate only knows what you have seen. The more listings you browse for a model, the better it gets.

## Privacy

- **Everything stays in your browser.** Listings are stored in the extension's local storage and never sent anywhere.
- **No crawling.** DealGauge only reads pages you open yourself. It never fetches pages in the background.
- **No external requests.** No analytics, no tracking, no remote fonts.

## Architecture

```mermaid
flowchart LR
  subgraph Page["willhaben.at tab"]
    CS["Content script<br/>reads the page, draws badges and panel"]
  end
  subgraph Ext["Extension"]
    BG["Background script<br/>message handler"]
    ST[("storage.local<br/>all saved listings")]
    AN["Pricing<br/>comparables + estimate"]
    PU["Popup"]
    IM["Import page"]
  end
  CS -- "save listings / ask for analysis" --> BG
  PU --> BG
  IM --> BG
  BG <--> ST
  BG --> AN
```

```
src/
├── entrypoints/
│   ├── content.ts       # on-page UI: badges, panel, page-change detection
│   ├── background.ts    # message handler, the only writer of listings
│   ├── popup/           # Svelte popup
│   └── import/          # JSON import page
└── lib/
    ├── willhaben.ts     # reads listing and search pages into Listings
    ├── classify.ts      # brand / model / trim from the title
    ├── parse.ts         # price, year, mileage, PS parsing; merging price history
    ├── compare.ts       # comparables, expected price, deal score
    ├── storage.ts       # listing store (writes are queued)
    ├── analysisFilters.ts
    └── format.ts
```

Design choices:

- **Reading the page is separate from the UI.** All willhaben-specific DOM logic lives in `lib/willhaben.ts`, so a markup change on the site only touches one file.
- **The pricing logic is pure.** `analyzeListing(target, listings, filters)` has no browser dependencies, so it's covered by unit tests.
- **Only the background script writes listings, one write at a time.** The content script, popup and import page send it messages, so saves can't overwrite each other.

## Tech stack

[WXT](https://wxt.dev) (Manifest V3, Chrome and Firefox) · TypeScript · Svelte 5 · Vitest · GitHub Actions

## Getting started

**Try it without building:** download the latest zip from [Releases](https://github.com/wgnrd/DealGauge/releases) and unpack it. Open `chrome://extensions`, turn on *Developer mode*, then *Load unpacked*.

**Run from source:**

```sh
pnpm install
pnpm dev            # opens Chrome with the extension loaded
pnpm dev:firefox    # same for Firefox
```

Then browse a few willhaben car searches and listings. Badges show "k.A." until DealGauge has seen at least 10 comparable cars.

**Other commands:**

```sh
pnpm test     # unit tests (Vitest)
pnpm check    # type check (svelte-check)
pnpm build    # production build
pnpm zip      # packaged zip for Chrome (zip:firefox for Firefox)
```

## Limitations and next steps

- Trim levels are only detected for the Skoda Octavia (RS vs. standard). For other models, all trims are compared together.
- The estimate only uses data you've seen yourself. A shared, anonymised dataset would make it useful from day one.
- Equipment and condition (accident damage, service history) aren't taken into account yet.
- The UI is in German, because willhaben is an Austrian marketplace.

## Disclaimer

DealGauge is a personal project. It is not affiliated with, endorsed by or connected to willhaben. It only reads pages the user opens in their own browser.

## License

[GPL-3.0](./LICENSE)
