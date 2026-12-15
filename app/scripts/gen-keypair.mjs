// Devnet-only burner keypair. Secret stays in .keys/ (gitignored), never printed.
import { Keypair } from "@solana/web3.js";
import { existsSync, writeFileSync, readFileSync, chmodSync } from "node:fs";
const path = new URL("../../.keys/devnet.json", import.meta.url).pathname;
let kp;
if (existsSync(path)) {
  kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, "utf8"))));
  console.log("existing devnet pubkey:", kp.publicKey.toBase58());
} else {
  kp = Keypair.generate();
  writeFileSync(path, JSON.stringify([...kp.secretKey]), { mode: 0o600 });
  chmodSync(path, 0o600);
  console.log("created devnet pubkey:", kp.publicKey.toBase58());
  console.log("secret saved to .keys/devnet.json (mode 600, not printed)");
}
