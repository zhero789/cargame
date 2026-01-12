# cargame

Scenic Drive — a high-quality 2D car demo with procedurally generated scenery and smooth visuals.

Features
- Procedural parallax scenery: clouds, mountains, hills, trees, and a perspective road.
- Smooth car physics with acceleration, braking, steering, and visual wheel rotation.
- Particles (dust), soft lighting, and layered rendering for depth.
- Responsive canvas, touch controls for mobile, and an in-page HUD.

Quick preview (local)
1. Start a simple HTTP server from the project root:

```bash
python3 -m http.server 8000
```

2. Open the preview in your browser:

http://localhost:8000

Optional: open directly from VS Code Live Server or use `npx serve .` if you prefer Node tooling.

Deploy (GitHub Pages)
- Push this repo to GitHub and enable Pages from the `main` branch (root). The game is a static site and will work without any build step.

Files
- `index.html` — main page and overlay UI
- `style.css` — layout and HUD styles
- `main.js` — game engine, renderer, input and particle systems

Controls
- Move: `ArrowLeft` / `ArrowRight` or `A` / `D`
- Throttle: `ArrowUp` or `W`
- Brake/Reverse: `ArrowDown` or `S`
- Pause: `Space` or `P`
- Touch: on-screen buttons (mobile)

Developer notes
- Tweak the car parameters in `main.js` under the `car` object (maxSpeed, accel, braking).
- Parallax density and particle counts are in `setup()` and particle spawn code.
- The main loop is capped to prevent frame jump issues and uses a simple normalized `dt`.

Want more?
- I can add obstacles, AI traffic, sound effects, saveable high scores, multiple levels, or an options/settings panel. Tell me which feature to prioritize.