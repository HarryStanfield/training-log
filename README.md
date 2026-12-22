# Harry's Training Log

A static web app: no build step or dependencies. Based on the ChatGPT export of 22 December 2026.

## Run locally

    py -m http.server 8001

Run it in this folder, then open http://localhost:8001/

## Files
- index.html, style.css: page shell and styling
- storage.js: loading, saving, damaged-log recovery and photo storage
- app.js: workouts, progress, history, settings, backup and restore
- nutrition.js: food list, meals and totals
- lifecycle.js: start-up, day changes, notices and offline registration
- sw.js: offline copy. Change VERSION in it whenever any file changes, or phones will keep the old version

## Data
Data stays on the device, separately for each web address. Workouts and meals are in localStorage under
harry-training-log-v1; meal photos are in IndexedDB. Backups keep the original format, with photos included.
Offline use needs HTTPS (or localhost).