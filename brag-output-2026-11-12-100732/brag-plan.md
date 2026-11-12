# MedAgent brag plan (2026-11-12)

## Answers

- **What it is:** a free web app that explains why a prescription cost more than the copay on your insurance card, and what you should have paid.
- **For whom:** US patients standing at a pharmacy counter with a bill that doesn't match their card.
- **What sets it apart:** it reads your plan (deductible, copays) and runs fixed, written-down rules. No AI decides what you owe; GoodRx-style sites only show cash prices.
- **Most impressive claim:** drag "deductible paid so far" and the answer recomputes from $250 to $102, with the real engine (core/diagnose.ts).
- **Visual hook:** two numbers that don't match: "Your card says $10." / "The pharmacy says $250."
- **Real UI / flow shown:** the corrected receipt from the home page (same rows, tokens, fonts), the eight reasons with their real statuses for this sample, the pharmacy map (real capture, public/home/map-light.webp).
- **Tone:** default, leaning polished: calm, precise, a little dry. Clean cuts, soft transitions.
- **Share caption:** see share-copy.txt.

## Angle

The receipt, corrected. The video is the home page's signature told in time: the bill, the question, then the same receipt fixing itself as the deductible slider moves.

## Visual identity (from app/tokens.css, light theme)

Paper oklch(97.5% 0.005 80) · cards oklch(99.5% 0.003 80) · wells oklch(94% 0.007 80) · ink oklch(20% 0.02 245) · muted oklch(45% 0.018 245) · rules oklch(88% 0.008 80) · accent orange oklch(71.5% 0.185 48), only on the action and the answer figure · accent ink oklch(52% 0.15 45) · overcharge coral oklch(50% 0.19 22) · possible amber oklch(50% 0.11 75). Libre Franklin 800 headings, 400/600 UI, Source Serif 4 for prose. Hairline rows, 12px card radius, pill buttons. No orange fields, no giant "Check" word.

## Data (real, from the engine on the home-page sample)

Medicare Part D, $615 deductible, $47 preferred-brand copay, Eliquis 5 mg, 60 tablets, charged $250. Should pay: $250 at $0 paid, $212 at $450, $102 at $560, $62 at $600, $47 at $615 (shouldPay = min(250, 615 − paid + 47), matches the engine at every sampled point). Reasons at $560: Deductible not met yet (Likely); Non-preferred or out-of-network pharmacy, Needs prior authorization, Step therapy required (Possible); Brand instead of generic, Copay card or lower price not used, Specialty drug, Copay card not counting (Ruled out). No personal data anywhere.

## Music

120 BPM (beat 0.5s, bar 2s), D major, I–vi–IV–V (D, Bm, G, A) per bar. Soft kick, quiet shaker, round bass, warm pad, a sine pluck arpeggio. Effects tuned to the key, mixed under the music, all on the same grid from frame 0. Every cut lands on a beat.

## Storyboard (21.0s, 30 fps, landscape 1920×1080)

| # | Time | Scene | On screen | Motion | Sound |
|---|---|---|---|---|---|
| 1 | 0.0–3.5 | Hook | "Your card says $10." then "The pharmacy says $250." ($250 in coral) | Lines rise in on beats 0.5 and 1.5; hold | Pad + pluck intro; soft tick per line |
| 2 | 3.5–7.0 | Reveal | Capsule mark + "MedAgent"; then "reads your plan, then tells you what to pay and where." | Mark scales in, wordmark slides, sentence rises | Kick enters on the cut; whoosh under the cut |
| 3 | 7.0–12.5 | Highlight 1: the corrected receipt | Left: "Your answer, from your own plan." Right: the receipt card; slider drags $0 → $560, "You should pay about" counts $250 → $102, "Charged $250" strikes through | Card rises, rows stagger, slider eases, number counts, strike draws | Slider ticks in key; swipe on the strike; chime when $102 lands |
| 4 | 12.5–16.0 | Highlight 2: eight rules | Left: "Eight rules check every price." / "No AI decides what you owe." Right: eight reason rows with Likely / Possible / Ruled out chips | Rows appear one by one | Soft pitched ticks per row |
| 5 | 16.0–18.5 | Highlight 3: pharmacies | Real map capture, "And the pharmacies near you." | Slow push-in on the map; nearest pin label | Pad opens up |
| 6 | 18.5–21.0 | Outro | Mark + "MedAgent", orange "Check my price" pill (pressed), "med-agent-21.vercel.app", "Free to use. A suggestion, not a quote." | Elements stagger in, simulated press | Final chord rings out; button click on the beat |

Muted: every beat carries its meaning in on-screen text, so the video works without sound (it will play muted on the home page).
