# Proof of integration — Market Rush (devnet)

Verified 15 Dec 2026 ~12:36 WIB from this VM via public RPC
(`app/scripts/probe.mjs`). Re-run any time: `cd app && node scripts/probe.mjs`.

## Live program checks (Solana devnet, `getAccountInfo`)

| Program | Address | Executable |
|---|---|---|
| Delegated VRF (ER) | [`D74Ho1cWBHgZNpVG4FnBBA4JtjX4HFZ5QqqRXXVKA8gM`](https://explorer.solana.com/address/D74Ho1cWBHgZNpVG4FnBBA4JtjX4HFZ5QqqRXXVKA8gM?cluster=devnet) | ✅ true |
| Roll-dice VRF (base) | [`8xgZ1hY7TnVZ4Bbh7v552Rs3BZMSq3LisyWckkBsNLP`](https://explorer.solana.com/address/8xgZ1hY7TnVZ4Bbh7v552Rs3BZMSq3LisyWckkBsNLP?cluster=devnet) | ✅ true |
| Binary prediction | [`7HHiv8th2wY24iZp2ReF7QkJyFJHwHWCgZWg7CWrQnnm`](https://explorer.solana.com/address/7HHiv8th2wY24iZp2ReF7QkJyFJHwHWCgZWg7CWrQnnm?cluster=devnet) | ✅ true |
| Delegation program | [`DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh`](https://explorer.solana.com/address/DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh?cluster=devnet) | ✅ true |

Owner for all: `BPFLoaderUpgradeab1e11111111111111111111111`.

## RPC health / latency (single sample, this VM)

- Base `https://api.devnet.solana.com`: health `ok`, slot 533239289, ~826 ms `getSlot`
- ER `https://devnet-as.magicblock.app`: health `ok`, slot 1333663862, ~1465 ms `getSlot`
  (VM-to-RPC round trip, not ER block time; the app HUD measures live.)

## On-chain IDL discovery (`Program.fetchIdl`)

- Delegated VRF: **IDL found** — instructions `initialize`, `delegate`,
  `roll_dice_delegated`, `callback_roll_dice_simple`, `undelegate`,
  `process_undelegation`; account `Player { last_result: u8, rollnum: u8 }`;
  player PDA seeds `["playerd2", payer]` → permissionless per-user initialize.
- Roll-dice (base): IDL found (`random_dice`): `initialize`, `roll_dice`,
  `callback_roll_dice`.
- Binary prediction: **no on-chain IDL** (`fetchIdl` → null).

## Wallet / faucet blocker

- Devnet pubkey: `23xtqM68tQU5j9ZeN7Moi9AbFxVcQGLa4FR4bDLjsU5Z` (secret in
  `.keys/devnet.json`, mode 600, never printed/committed)
- Balance: **5 SOL devnet** (funded via faucet.solana.com 15 Dec 2026)
- `requestAirdrop` → `410 Gone: The RPC faucet is closed on this cluster.
  Request test SOL at https://faucet.solana.com`
- `node scripts/e2e.mjs` exits 2 with the funding instruction until funded.

## Transaction proof (executed 15 Dec 2026 ~12:49–12:55 WIB, devnet)

Player PDA `6a69fmTcscX9t8jkiAB7JY65mnUEYV4bnTDykVv3gc5z`, wallet
`23xtqM68tQU5j9ZeN7Moi9AbFxVcQGLa4FR4bDLjsU5Z`.

| Step | Signature | Result |
|---|---|---|
| initialize (base) | [`66KjsNp8csGwxj1HhG3fXWbjshDzAouG8jnNDczWSYmjbV6WmVrrSz7mnayf35nkSV5vwkajW8iTeUDLYGU4oUWq`](https://explorer.solana.com/tx/66KjsNp8csGwxj1HhG3fXWbjshDzAouG8jnNDczWSYmjbV6WmVrrSz7mnayf35nkSV5vwkajW8iTeUDLYGU4oUWq?cluster=devnet) | finalized, err null |
| delegate (base → ER) | [`4ALp8P3XxHKgBWxknnBGfWe8qLWUokmrewbumQ55oAgjqqUdkk22ivDqN1D8GB9UbCQkq4ymtr5AyC4vHnZmaFqD`](https://explorer.solana.com/tx/4ALp8P3XxHKgBWxknnBGfWe8qLWUokmrewbumQ55oAgjqqUdkk22ivDqN1D8GB9UbCQkq4ymtr5AyC4vHnZmaFqD?cluster=devnet) | confirmed |
| roll_dice_delegated VRF (ER) #1 | [`3UehvfRbHgZSeMazBfGPkNAoDXnNWwTj8PrEzPepYB8Kh7Vj18D8d4eT9ZcGZNKopFKJmehyFbCDgEhaihLhPWCa`](https://explorer.solana.com/tx/3UehvfRbHgZSeMazBfGPkNAoDXnNWwTj8PrEzPepYB8Kh7Vj18D8d4eT9ZcGZNKopFKJmehyFbCDgEhaihLhPWCa?cluster=devnet) | last_result 5 → UP, rollnum 1, ~2.8 s to callback |
| roll_dice_delegated VRF (ER) #2 | [`3Q4ir1YbecCdLoGgo6svKUxqrVnV2FXDSHc1bKydAMJHZRg4uZgpK5jSi32ixmVnKm82G2SvF1x1d3QzNkPVCc8J`](https://explorer.solana.com/tx/3Q4ir1YbecCdLoGgo6svKUxqrVnV2FXDSHc1bKydAMJHZRg4uZgpK5jSi32ixmVnKm82G2SvF1x1d3QzNkPVCc8J?cluster=devnet) | last_result 2 → DOWN, rollnum 2 |
| undelegate (ER → base) | — | ⚠️ `UnsupportedProgramId` on devnet-as + devnet-us validators for this program build's Magic CPI (tried skipPreflight + Magic Router; router: delegated to unknown ER node). Documented limitation; session state stays delegated and readable on ER. |

Re-run: `cd app && node scripts/e2e.mjs` (idempotent; each run plays one
more VRF round on the ER).

## Build proof

- `npm run build` (Vite 8.4.3): ✅ built in 1.53s, `dist/index.html` +
  908 kB JS bundle (gzip 271 kB). Preview server returned HTTP 200.
- Screenshot: ❌ no headless Chrome/Chromium on this VM.
