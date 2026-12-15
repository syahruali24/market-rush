# Market Rush — Play the Market on MagicBlock Ephemeral Rollups

Solana Blitz v11 (MagicBlock) · theme **“Play the Market: Entertainment Finance”** ·
deadline **22 Dec 2026 17:00 WIB** · solo · **devnet only, no real funds**

Predict **UP** or **DOWN**. Verifiable randomness (MagicBlock VRF) resolves the
market move on an **Ephemeral Rollup (ER)** at rollup latency; your player
state is delegated to the ER for the session and committed/undelegated back
to Solana devnet when you settle. Score and streak make it a game, not a
trading terminal: entertainment finance.

## Honest status (15 Dec 2026)

| Piece | Status |
|---|---|
| Concept, branding, client UI, game loop | ✅ built, original code in `app/` |
| Vite production build | ✅ `npm run build` succeeds (`app/dist/`) |
| Live devnet program verification | ✅ see `docs/PROOF.md` (executable checks, ER health, slots) |
| Anchor IDL discovery from chain | ✅ delegated VRF program IDL fetched on-chain at runtime |
| On-chain round (initialize → delegate → VRF on ER → undelegate) | ✅ **executed 15 Dec 2026** — initialize/delegate/2× VRF rounds on ER proven (see docs/PROOF.md); undelegate hits UnsupportedProgramId on current ER validators (documented) |
| Custom Anchor program | 📝 original skeleton in `programs/market-rush/` — **not compiled/deployed** (no Rust/Solana/Anchor toolchain on the VM) |
| Registration / submission / GitHub push | ❌ not done (by instruction) |

**Blocker to go live (one step):** fund the devnet pubkey
`23xtqM68tQU5j9ZeN7Moi9AbFxVcQGLa4FR4bDLjsU5Z`
at <https://faucet.solana.com> (GitHub login, devnet), then run
`cd app && node scripts/e2e.mjs`. That executes the full flow and prints tx
signatures + explorer links to paste into `docs/PROOF.md`. The in-page burner
wallet in the web app is separate; fund whichever pubkey the page shows to
play on-chain rounds in the browser.

Until funded, the web app runs rounds in **clearly labelled practice mode**
(local random). Practice results are never presented as on-chain.

## How it works

```text
Base layer (Solana devnet)                Ephemeral Rollup (devnet-as.magicblock.app)
─────────────────────────                 ───────────────────────────────────────────
initialize player PDA  ──delegate──▶      player state lives on ER
                                          predict UP/DOWN
                                          VRF request ──▶ callback writes last_result
settle: commit + undelegate ◀──────────   streak/score updated at ER latency
```

- Player PDA seeds: `["playerd2", payer]` on the deployed delegated VRF
  program `D74Ho1cWBHgZNpVG4FnBBA4JtjX4HFZ5QqqRXXVKA8gM` (devnet).
- The client fetches that program's **Anchor IDL from chain**
  (`Program.fetchIdl`) — no IDL file is vendored — and calls
  `initialize` / `delegate` on base, `roll_dice_delegated(client_seed)` and
  `undelegate` on the ER, then polls the player account for the VRF
  callback (`last_result`, `rollnum`).
- **Mapping (honest):** the deployed program stores a 1–6 result. Market
  Rush reads 1–3 as DOWN and 4–6 as UP, magnitude = distance from 3.5.
  This is a demo mapping over a real VRF/ER lifecycle, not a price oracle.
- A second deployed program, binary prediction
  (`7HHiv8th2wY24iZp2ReF7QkJyFJHwHWCgZWg7CWrQnnm`, oracle-priced up/down),
  was verified live on devnet but publishes **no on-chain IDL**, so it is
  shown in the proof panel only; integrating it needs its IDL or a custom
  program (see `programs/market-rush/`).

## Attribution

Based on MagicBlock's public examples and deployed devnet programs
(magicblock-labs/magicblock-engine-examples, MIT): roll-dice (VRF) and its
delegated variant (ER delegation), binary-prediction (theme reference).
All client code, branding, game design, scripts, and the program skeleton in
this repo are original. No example code was copied, built, or run: the
cloned examples repo failed an execution-risk check in this environment, so
it was only read as text for program IDs; everything else was derived from
on-chain IDL + public RPC.

## Run it

```bash
cd app
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # production bundle in dist/
node scripts/probe.mjs   # live devnet/ER verification + airdrop attempt
node scripts/e2e.mjs     # full on-chain flow (needs funded .keys/devnet.json)
```

Pinned deps: `@solana/web3.js 1.99.0`, `@coral-xyz/anchor 0.32.1`,
`@magicblock-labs/ephemeral-rollups-sdk 0.20.1`, `vite 8.4.3`, `buffer 6.0.3`.

## Layout

```text
app/                 Vite web client (in-page devnet burner, latency HUD,
                     live proof panel, UP/DOWN game, tx log)
app/scripts/         probe.mjs (verification), e2e.mjs (proof flow),
                     gen-keypair.mjs, idl-*.mjs (IDL discovery)
programs/market-rush/ original Anchor program skeleton (uncompiled)
docs/PROOF.md        live verification output + explorer links
.keys/devnet.json    devnet secret key (gitignored, mode 600, never printed)
```

## Next steps before 22 Dec 17:00 WIB

1. **Fund devnet wallet** via faucet (GitHub login) → run `e2e.mjs` →
   paste tx proof into `docs/PROOF.md`. (~5 min once funded)
2. Register for Solana Blitz v11 / confirm submission requirements
   (repo link? demo video? deployed program required?) — not done here.
3. If a custom deployed program is required: install Rust + Solana CLI +
   Anchor (avm) on a machine with disk/RAM headroom, finish
   `programs/market-rush/` (VRF CPI + delegation macros), deploy to devnet
   (needs ~2–5 devnet SOL), point the client at the new program ID.
4. Host `app/dist/` (any static host), record a short demo showing
   practice vs on-chain round + latency HUD + explorer links.
5. Optional upgrades: oracle-priced rounds (ephemeral-oracle feed),
   shared rounds/leaderboard PDA, session keys for gasless ER play.
