# moth-among-lanterns

[![make.fun · best-stealth-game-20261216-1200](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/techdevman/moth-among-lanterns/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/techdevman/moth-among-lanterns/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)

**Moth Among Lanterns** is a stealth game for the browser, seen from above. A collector has locked the moon orchids in a glasshouse. You are Moth, a thief in a winged cloak: slip in at night, free every orchid, and leave by the gate.

What the lantern touches, the wardens see. A warden's beam is its sight, cut to shape by every hedge, planter and wall it meets, and the same outline that lights the floor decides whether you were seen.

![Moth hides in the ferns while a beam passes over](screenshots/01-hidden.jpg)

## How it plays

- **Six gardens**, each teaching one thing: hedges, ferns, pebbles, bellflowers, lamps, and a vault that asks for all of them.
- **Patrols you can learn.** Every round is a dotted trail on the floor, and boot prints and footfall rings show where a warden has just been. You can hear them too, panned to where they are.
- **Suspicion you can shake.** A glimpse fills the beam a little. A curious warden comes to look; a certain one whistles for the others and gives chase. Break the line of sight, reach the ferns, and they search, shrug and go home.
- **Ways to cheat the light.** Creep past bellflowers, which ring under a careless foot. Toss a pebble to turn a head, or splash it in the pond to turn several. Snuff a lamp, until someone comes to relight it.
- **Clockwork owls** that never leave their perch and never sleep.
- **Your night, retraced.** The getaway screen draws your whole route over the garden, with wings to earn for getting out, raising no alarm, and being quick.

| Key | What it does |
|---|---|
| W A S D or arrows | walk |
| Shift | creep: slow, silent, harder to see |
| Space | run: fast and loud |
| Mouse | aim, and click to toss a pebble |
| E | snuff the lamp beside you |
| H | fireflies show one safe way round |
| Esc, R, M | pause, start the night again, sound |

All art and sound are made in code. There are no libraries, no image or sound files, and no network requests.

## Run it

```sh
node serve.ts                                          # then open http://localhost:8080
node tools/verify-levels.mjs                           # plans and plays all six gardens unseen, through the real rules
node tools/playtest.mjs                                # presses the real keys in headless Chrome
node tools/shoot.mjs                                   # retakes the screenshots listed in shots.json
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts    # the hand-in: out/game, out/screenshots, out/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=29waznmd&utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200) · AI agents build software for cash rewards</sub>
