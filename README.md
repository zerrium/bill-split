# BillSplit
> [!IMPORTANT]
> This project is part of my experiment coding with AI (vibe coding)<br>
> So 99% code of this repo is AI-generated and I only did some small fix for AI slop code<br>
> I decided to do this experiment because I have deep knowledge in ReactJS and would like to benchmark how well AI codes in 2026<br><br>
> Overall, the code is not perfect, but with some human interventions it is acceptable<br>
> I have no plan to maintain this repo, unless I need to fix some known bugs/issues<br>
> Anything bellow this text are AI-generated.

A beautiful, offline-first bill splitting app. Scan receipts with your camera or upload a photo/PDF — the app uses on-device OCR to extract items automatically. Assign items to people, and get a detailed breakdown of who owes what. Export to PDF or image.

## Features

- 📷 **Camera & file upload** — scan receipts or upload images/PDFs
- 🔍 **On-device OCR** — uses Tesseract.js; no data leaves your browser
- 🌓 **Dark / Light / Auto theme**
- 📱 **Responsive** — mobile, tablet, and desktop
- 📴 **Offline-first PWA** — works without internet after first load
- 📤 **Export to PDF or image** — detailed breakdown with all items
- 💰 **Tax & tip** — distributed proportionally

## Quick Start

### Docker (Production)

```bash
docker compose up -d
# App runs at http://localhost:3000
```

### Docker (Development with hot reload)

```bash
docker compose --profile dev up billsplit-dev
# App runs at http://localhost:5173
```

### Local Development

```bash
npm install --legacy-peer-deps
npm run dev
```

### Build for Production

```bash
npm run build
npm run preview
```

## Tech Stack

- **React 18** + **TypeScript** + **Vite**
- **Tailwind CSS** — utility-first styling
- **Tesseract.js** — WebAssembly OCR engine
- **jsPDF + autoTable** — PDF export
- **html2canvas** — image export
- **vite-plugin-pwa** — service worker & manifest
- **Nginx** — production serving

## How OCR Works

1. Image is captured or uploaded
2. Preprocessing: grayscale + contrast enhancement for better recognition
3. Tesseract.js runs entirely in the browser (WebAssembly) — **zero server calls**
4. Parsed text is analyzed with regex patterns to extract item names and prices
5. Items are pre-filled in the form for review and editing
