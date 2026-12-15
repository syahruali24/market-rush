// Original probe: balance, airdrop attempt, Anchor IDL discovery from chain (not from any repo).
import { Connection, PublicKey, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
import { readFileSync } from "node:fs";

const BASE = "https://api.devnet.solana.com";
const ER = "https://devnet-as.magicblock.app";
const PROGRAMS = {
  "binary-prediction": "7HHiv8th2wY24iZp2ReF7QkJyFJHwHWCgZWg7CWrQnnm",
  "roll-dice": "8xgZ1hY7TnVZ4Bbh7v552Rs3BZMSq3LisyWckkBsNLP",
  "roll-dice-delegated": "D74Ho1cWBHgZNpVG4FnBBA4JtjX4HFZ5QqqRXXVKA8gM",
  "delegation-program": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh",
};
const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(new URL("../../.keys/devnet.json", import.meta.url), "utf8"))));
console.log("pubkey:", kp.publicKey.toBase58());
const conn = new Connection(BASE, "confirmed");
const er = new Connection(ER, "confirmed");
for (const [name, url, c] of [["base", BASE, conn], ["er", ER, er]]) {
  const t0 = Date.now();
  try { console.log(name, url, "slot", await c.getSlot(), "ms", Date.now() - t0); }
  catch (e) { console.log(name, "slot ERR", e.message); }
}
console.log("balance SOL:", (await conn.getBalance(kp.publicKey)) / LAMPORTS_PER_SOL);
for (const [name, id] of Object.entries(PROGRAMS)) {
  const info = await conn.getAccountInfo(new PublicKey(id));
  console.log(name, id, info ? `executable=${info.executable} owner=${info.owner.toBase58()}` : "NOT FOUND");
}
// Anchor IDL on chain?
const wallet = new anchor.Wallet(kp);
const provider = new anchor.AnchorProvider(conn, wallet, { commitment: "confirmed" });
for (const name of ["binary-prediction", "roll-dice"]) {
  try {
    const idl = await anchor.Program.fetchIdl(new PublicKey(PROGRAMS[name]), provider);
    console.log("IDL", name, idl ? `found name=${idl.metadata?.name || idl.name} instructions=${(idl.instructions||[]).map(i=>i.name).join(",")}` : "null (no on-chain IDL)");
  } catch (e) { console.log("IDL", name, "ERR", e.message.slice(0, 200)); }
}
// Airdrop attempt (devnet only, small)
try {
  const sig = await conn.requestAirdrop(kp.publicKey, 1 * LAMPORTS_PER_SOL);
  console.log("airdrop sig:", sig);
  const bh = await conn.getLatestBlockhash();
  await conn.confirmTransaction({ signature: sig, ...bh }, "confirmed");
  console.log("airdrop confirmed, balance SOL:", (await conn.getBalance(kp.publicKey)) / LAMPORTS_PER_SOL);
} catch (e) {
  console.log("airdrop FAILED:", e.message.slice(0, 400));
}
