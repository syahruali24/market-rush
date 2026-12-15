// Market Rush — original client for Solana Blitz v11 (devnet only).
// On-chain path: fetches the Anchor IDL of the already-deployed MagicBlock
// delegated VRF program from devnet at runtime (no copied program code),
// initializes a per-player PDA, delegates it to the Ephemeral Rollup,
// requests VRF randomness on the ER, and reads back `last_result`.
// Mapping: 1-3 = DOWN, 4-6 = UP. Practice mode (unfunded wallet) is local
// and always labelled as such.
import { Buffer } from "buffer";
globalThis.Buffer = globalThis.Buffer || Buffer;
import { Connection, Keypair, PublicKey, LAMPORTS_PER_SOL } from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
import { DELEGATION_PROGRAM_ID } from "@magicblock-labs/ephemeral-rollups-sdk";

const BASE_RPC = "https://api.devnet.solana.com";
const ER_RPC = "https://devnet-as.magicblock.app";
const PROGRAM_ID = new PublicKey("D74Ho1cWBHgZNpVG4FnBBA4JtjX4HFZ5QqqRXXVKA8gM"); // delegated VRF (devnet)
const PROOF_PROGRAMS = [
  ["Delegated VRF program (ER)", PROGRAM_ID.toBase58()],
  ["Binary prediction program", "7HHiv8th2wY24iZp2ReF7QkJyFJHwHWCgZWg7CWrQnnm"],
  ["Delegation program", DELEGATION_PROGRAM_ID.toBase58()],
];
const $ = (id) => document.getElementById(id);
const base = new Connection(BASE_RPC, "confirmed");
const er = new Connection(ER_RPC, "confirmed");

// --- in-page devnet burner wallet ---
function loadWallet() {
  try {
    const raw = localStorage.getItem("market-rush-devnet-burner");
    if (raw) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
  } catch {}
  const kp = Keypair.generate();
  localStorage.setItem("market-rush-devnet-burner", JSON.stringify([...kp.secretKey]));
  return kp;
}
let wallet = loadWallet();
const playerPda = () =>
  PublicKey.findProgramAddressSync(
    [Buffer.from("playerd2"), wallet.publicKey.toBuffer()],
    PROGRAM_ID
  )[0];

let balanceSol = 0;
let score = Number(localStorage.getItem("mr-score") || 0);
let streak = Number(localStorage.getItem("mr-streak") || 0);
let rounds = Number(localStorage.getItem("mr-rounds") || 0);
let price = 100;
const history = Array.from({ length: 60 }, () => 100);

function renderStats() {
  $("score").textContent = score;
  $("streak").textContent = streak;
  $("rounds").textContent = rounds;
  $("price").textContent = price.toFixed(2);
  localStorage.setItem("mr-score", score);
  localStorage.setItem("mr-streak", streak);
  localStorage.setItem("mr-rounds", rounds);
}
function drawChart() {
  const c = $("chart"), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  const min = Math.min(...history) - 1, max = Math.max(...history) + 1;
  ctx.strokeStyle = "#7c5cff"; ctx.lineWidth = 2; ctx.beginPath();
  history.forEach((p, i) => {
    const x = (i / (history.length - 1)) * c.width;
    const y = c.height - ((p - min) / (max - min)) * c.height;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.stroke();
}
setInterval(() => { // display-only ticker
  price = Math.max(1, price + (Math.random() - 0.5) * 0.6);
  history.push(price); history.shift(); drawChart(); renderStats();
}, 900);

function logTx(label, sig, cluster = "devnet") {
  const li = document.createElement("li");
  li.innerHTML = `${label}: <a target="_blank" rel="noreferrer" href="https://explorer.solana.com/tx/${sig}?cluster=${cluster}">${sig}</a>`;
  $("txlog").prepend(li);
}
function logMsg(msg) {
  const li = document.createElement("li"); li.textContent = msg; $("txlog").prepend(li);
}

async function refreshBalance() {
  $("pubkey").textContent = wallet.publicKey.toBase58();
  $("player-pda").textContent = playerPda().toBase58();
  try {
    balanceSol = (await base.getBalance(wallet.publicKey)) / LAMPORTS_PER_SOL;
  } catch { balanceSol = 0; }
  $("balance").textContent = balanceSol.toFixed(6);
  const b = $("fund-banner");
  if (balanceSol > 0.001) {
    b.textContent = "✅ Funded — on-chain VRF rounds are enabled.";
    b.className = "ok";
  } else {
    b.textContent = "⚠️ Unfunded devnet wallet — rounds run in PRACTICE mode (local, not on-chain). Fund via the faucet (GitHub login) to enable real ER/VRF rounds. RPC airdrop is closed (410).";
    b.className = "warn";
  }
  renderStats();
}

async function ping() {
  for (const [conn, latId, slotId] of [[base, "base-lat", "base-slot"], [er, "er-lat", "er-slot"]]) {
    const t0 = performance.now();
    try {
      const slot = await conn.getSlot();
      $(latId).textContent = Math.round(performance.now() - t0);
      $(slotId).textContent = slot;
    } catch { $(latId).textContent = "error"; }
  }
}

async function proofChecks() {
  const ul = $("proof"); ul.innerHTML = "";
  for (const [name, id] of PROOF_PROGRAMS) {
    const li = document.createElement("li");
    try {
      const info = await base.getAccountInfo(new PublicKey(id));
      li.innerHTML = `${info?.executable ? "✅" : "❌"} ${name}: <a target="_blank" rel="noreferrer" href="https://explorer.solana.com/address/${id}?cluster=devnet" class="mono">${id}</a> executable=${!!info?.executable}`;
    } catch (e) { li.textContent = `${name}: check failed (${e.message})`; }
    ul.appendChild(li);
  }
}

// --- Anchor program from on-chain IDL ---
function anchorWallet() {
  return {
    publicKey: wallet.publicKey,
    signTransaction: async (tx) => { tx.partialSign(wallet); return tx; },
    signAllTransactions: async (txs) => { txs.forEach((t) => t.partialSign(wallet)); return txs; },
  };
}
async function getProgram(conn) {
  const provider = new anchor.AnchorProvider(conn, anchorWallet(), { commitment: "confirmed" });
  const idl = await anchor.Program.fetchIdl(PROGRAM_ID, provider);
  if (!idl) throw new Error("No on-chain IDL for delegated VRF program");
  return new anchor.Program(idl, provider);
}
async function readPlayer(conn) {
  try {
    const program = await getProgram(conn);
    const acc = await program.account.player.fetch(playerPda());
    return { lastResult: acc.lastResult, rollnum: acc.rollnum };
  } catch { return null; }
}

$("setup").onclick = async () => {
  if (balanceSol <= 0.001) { $("result").textContent = "Fund the devnet wallet first (faucet link above)."; return; }
  $("setup").disabled = true;
  try {
    const program = await getProgram(base);
    const existing = await base.getAccountInfo(playerPda());
    if (!existing) {
      const sig = await program.methods.initialize().accounts({ payer: wallet.publicKey }).rpc();
      logTx("initialize player PDA", sig);
    } else logMsg("player PDA already exists: " + playerPda().toBase58());
    const sig2 = await program.methods.delegate().accounts({ user: wallet.publicKey }).rpc();
    logTx("delegate player to ER", sig2);
    $("result").textContent = "Player delegated to the Ephemeral Rollup. Predict UP or DOWN for a VRF round on the ER.";
  } catch (e) {
    $("result").textContent = "Setup failed: " + e.message;
    logMsg("setup error: " + e.message);
  } finally { $("setup").disabled = false; refreshBalance(); }
};

$("settle").onclick = async () => {
  if (balanceSol <= 0.001) { $("result").textContent = "Fund the devnet wallet first."; return; }
  $("settle").disabled = true;
  try {
    const program = await getProgram(er);
    const sig = await program.methods.undelegate().accounts({ payer: wallet.publicKey }).rpc();
    logTx("commit + undelegate (ER)", sig);
    $("result").textContent = "Committed back to base layer. Run setup again to re-delegate for more ER rounds.";
  } catch (e) {
    $("result").textContent = "Undelegate failed: " + e.message;
  } finally { $("settle").disabled = false; }
};

async function playRound(direction) {
  const funded = balanceSol > 0.001;
  rounds++;
  let result, source;
  if (funded) {
    $("result").textContent = `Requesting VRF on the Ephemeral Rollup for your ${direction} call…`;
    try {
      const before = await readPlayer(er);
      const program = await getProgram(er);
      const seed = Math.floor(Math.random() * 256);
      const t0 = performance.now();
      const sig = await program.methods.rollDiceDelegated(seed).accounts({ payer: wallet.publicKey }).rpc();
      logTx("VRF request (ER)", sig);
      // VRF callback updates last_result/rollnum asynchronously; poll ER.
      let after = before;
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 700));
        after = await readPlayer(er);
        if (after && (!before || after.rollnum !== before.rollnum)) break;
      }
      if (!after) throw new Error("Player account not readable on ER — run setup (initialize + delegate) first.");
      result = after.lastResult;
      source = `on-chain VRF (ER, ${Math.round(performance.now() - t0)} ms incl. callback poll)`;
    } catch (e) {
      $("result").textContent = "On-chain round failed: " + e.message + " (did you run setup first?)";
      renderStats(); return;
    }
  } else {
    result = 1 + Math.floor(Math.random() * 6);
    source = "PRACTICE mode (local random, NOT on-chain — fund wallet for real VRF)";
  }
  const move = result >= 4 ? "UP" : "DOWN";
  const magnitude = Math.abs(result - 3.5).toFixed(1);
  const won = move === direction;
  streak = won ? streak + 1 : 0;
  score += won ? 10 + streak * 2 : 0;
  price = Math.max(1, price * (1 + (move === "UP" ? 1 : -1) * Number(magnitude) * 0.004));
  history.push(price); history.shift(); drawChart();
  $("result").textContent = `${won ? "🎉 Correct!" : "💥 Wrong."} Market moved ${move} (VRF result ${result}/6, magnitude ${magnitude}) — source: ${source}. Streak ${streak}.`;
  renderStats();
}
$("up").onclick = () => playRound("UP");
$("down").onclick = () => playRound("DOWN");
$("refresh").onclick = refreshBalance;
$("ping").onclick = ping;
$("new-wallet").onclick = () => {
  localStorage.removeItem("market-rush-devnet-burner");
  wallet = loadWallet(); refreshBalance();
};

refreshBalance(); ping(); proofChecks(); drawChart(); renderStats();
setInterval(ping, 15000);
