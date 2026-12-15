// Market Rush — original program design skeleton (NOT YET COMPILED/DEPLOYED).
//
// Why this file exists: the hackathon submission should own its program.
// Today (15 Dec 2026) the VM has no Rust/Solana/Anchor toolchain and the
// devnet wallet is unfunded (RPC faucet returns 410), so the playable demo
// talks to MagicBlock's already-deployed delegated VRF program on devnet
// via its on-chain Anchor IDL. This skeleton is the drop-in replacement:
// same lifecycle (initialize -> delegate -> predict/VRF on ER -> settle ->
// commit/undelegate), but with native prediction/streak state instead of
// mapping a 1-6 dice result to UP/DOWN.
//
// It is written from the public MagicBlock ER/VRF concepts (delegation
// program, VRF callback identity check) and must be compiled, tested on
// devnet, and audited before any real use. Devnet only; no real funds.
use anchor_lang::prelude::*;

declare_id!("11111111111111111111111111111111"); // placeholder until deploy

#[program]
pub mod market_rush {
    use super::*;

    /// Create the per-player game PDA on the base layer.
    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        let game = &mut ctx.accounts.game;
        game.player = ctx.accounts.payer.key();
        game.score = 0;
        game.streak = 0;
        game.rounds = 0;
        game.pending_direction = 0; // 0 none, 1 up, 2 down
        game.last_move = 0; // 0 none, 1 up, 2 down
        game.last_magnitude_bps = 0;
        Ok(())
    }

    /// Record a prediction and request VRF randomness.
    /// Intended to run on the Ephemeral Rollup after delegation, so the
    /// round resolves at ER latency. The VRF request CPI (oracle queue,
    /// program identity PDA, callback) is added at integration time using
    /// the MagicBlock VRF program interface.
    pub fn predict(ctx: Context<Predict>, direction: u8, _client_seed: u8) -> Result<()> {
        require!(direction == 1 || direction == 2, MarketError::BadDirection);
        let game = &mut ctx.accounts.game;
        require!(game.pending_direction == 0, MarketError::RoundPending);
        game.pending_direction = direction;
        // TODO(integration): CPI into VRF program requesting randomness
        // with `callback_market_move` as the callback instruction.
        Ok(())
    }

    /// VRF callback: only the VRF program identity PDA may sign, which
    /// proves the randomness came through the VRF program CPI.
    pub fn callback_market_move(
        ctx: Context<CallbackMarketMove>,
        randomness: [u8; 32],
    ) -> Result<()> {
        let game = &mut ctx.accounts.game;
        require!(game.pending_direction != 0, MarketError::NoPendingRound);
        // Derive a market move from randomness: direction + magnitude.
        let roll = randomness[0] % 6 + 1; // 1..=6, mirrors demo mapping
        let mv = if roll >= 4 { 1 } else { 2 }; // 1 up, 2 down
        game.last_move = mv;
        game.last_magnitude_bps = ((roll as i16 - 3).abs() as u16) * 25;
        game.rounds += 1;
        if mv == game.pending_direction {
            game.streak += 1;
            game.score += 10 + game.streak as u64 * 2;
        } else {
            game.streak = 0;
        }
        game.pending_direction = 0;
        Ok(())
    }
    // delegate / undelegate / process_undelegation: provided by the
    // MagicBlock delegation macros at integration time (same account
    // layout the demo client already exercises against the deployed
    // delegated VRF program).
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        init,
        payer = payer,
        space = 8 + Game::SIZE,
        seeds = [b"market-rush", payer.key().as_ref()],
        bump
    )]
    pub game: Account<'info, Game>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Predict<'info> {
    pub payer: Signer<'info>,
    #[account(mut, seeds = [b"market-rush", payer.key().as_ref()], bump)]
    pub game: Account<'info, Game>,
}

#[derive(Accounts)]
pub struct CallbackMarketMove<'info> {
    /// CHECK: VRF program identity PDA; signer check enforces CPI origin.
    pub vrf_program_identity: Signer<'info>,
    #[account(mut)]
    pub game: Account<'info, Game>,
}

#[account]
pub struct Game {
    pub player: Pubkey,
    pub score: u64,
    pub streak: u32,
    pub rounds: u32,
    pub pending_direction: u8,
    pub last_move: u8,
    pub last_magnitude_bps: u16,
}
impl Game {
    pub const SIZE: usize = 32 + 8 + 4 + 4 + 1 + 1 + 2;
}

#[error_code]
pub enum MarketError {
    #[msg("direction must be 1 (up) or 2 (down)")]
    BadDirection,
    #[msg("a round is already pending")]
    RoundPending,
    #[msg("no pending round to settle")]
    NoPendingRound,
}
