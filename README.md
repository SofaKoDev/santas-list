# Santa's List — Levi's North Pole Tracker 🎅⭐

A magical, kid-friendly Naughty & Nice tracker built for 4-year-old Levi, designed to run directly on **GitHub Pages** with zero build step.

## Features
- **Visual Nice-O-Meter**: An animated sleigh & milestone bar (`❄️ Fresh Start` → `🦌 Warming Up` → `🎄 Nice List` → `🌟 Top Helper`) so Levi can see his progress without needing to read.
- **Interactive Santa & Star Jar**: Levi can tap Santa or his gold stars for sleigh-bell chimes, confetti bursts, and cheerful North Pole messages without accidentally changing his score.
- **Christmas Countdown**: Automatically counts down the sleeps until December 25th.
- **Kid-Proof Parent Mode**: Tap **🔒 Parents** in the top-right corner and enter the 4-digit PIN (default: **`1225`**) to log quick nice deeds, gentle "oops / try again" nudges, custom deeds, undo, or start a fresh day.
- **Automatic Saving**: All stars, meter progress, deeds, and custom PIN are saved locally in the browser (`localStorage`).

## Publishing to GitHub Pages
1. Create a new repository on GitHub (for example, `santas-list`).
2. Push this folder to the `main` branch:
   ```bash
   git init -b main
   git add .
   git commit -m "Initial commit: Levi's Santa's List"
   git remote add origin https://github.com/<your-username>/santas-list.git
   git push -u origin main
   ```
3. In your GitHub repository, go to **Settings → Pages** and under **Build and deployment**, set **Source** to **GitHub Actions** (the included `.github/workflows/deploy.yml` will automatically publish the site on every push to `main`).
