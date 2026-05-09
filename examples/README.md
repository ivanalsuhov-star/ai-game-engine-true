# Example Scenes

Each subdirectory contains a `scene.json` — a complete game playable by the
engine. Open it in the editor (Load…) or run it headlessly via the CLI:

```
pnpm aige -p examples/falling-tower simulate --seconds 3
```

## Scenes

- **spinning-cube** — minimal scene; demonstrates the `spin` script.
- **falling-tower** — physics demo: a tower of blocks knocked over by a wrecking ball.

## Scripts referenced

These example scenes reference scripts (`spin`, `launch`) that you must register
on the `Engine` before the scene runs (see the README for examples).
