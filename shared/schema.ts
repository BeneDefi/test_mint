import { pgTable, text, serial, integer, boolean, timestamp, real, json, bigint, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  displayName: text("display_name"),
  profilePicture: text("profile_picture"),
  farcasterFid: integer("farcaster_fid"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastActive: timestamp("last_active").defaultNow().notNull(),
});

// Player statistics table
export const playerStats = pgTable("player_stats", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  totalScore: integer("total_score").default(0).notNull(),
  highScore: integer("high_score").default(0).notNull(),
  enemiesDestroyed: integer("enemies_destroyed").default(0).notNull(),
  gamesPlayed: integer("games_played").default(0).notNull(),
  timePlayedMinutes: integer("time_played_minutes").default(0).notNull(),
  streakDays: integer("streak_days").default(1).notNull(),
  maxStreak: integer("max_streak").default(1).notNull(),
  dailyLogins: integer("daily_logins").default(1).notNull(),
  socialShares: integer("social_shares").default(0).notNull(),
  friendsInvited: integer("friends_invited").default(0).notNull(),
  lastLoginAt: timestamp("last_login_at").defaultNow().notNull(),
  lastPlayedAt: timestamp("last_played_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Game sessions for detailed tracking
export const gameSessions = pgTable("game_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  score: integer("score").notNull(),
  level: integer("level").notNull(),
  enemiesKilled: integer("enemies_killed").notNull(),
  gameTime: integer("game_time").notNull(), // in milliseconds
  powerUpsCollected: integer("power_ups_collected").default(0).notNull(),
  accuracy: real("accuracy"), // percentage
  gameData: json("game_data"), // encrypted game state for validation
  isValid: boolean("is_valid").default(true).notNull(),
  playedAt: timestamp("played_at").defaultNow().notNull(),
});

// High score schema for game leaderboard (keeping for compatibility)
export const highScores = pgTable("high_scores", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  score: integer("score").notNull(),
  level: integer("level").notNull(),
  gameTime: integer("game_time").notNull(), // in milliseconds
  timestamp: text("timestamp").notNull(),
});

// Achievements tracking
export const userAchievements = pgTable("user_achievements", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  achievementId: text("achievement_id").notNull(),
  unlockedAt: timestamp("unlocked_at").defaultNow().notNull(),
  rewardClaimed: boolean("reward_claimed").default(false).notNull(),
});

// Player rankings cache for performance
export const playerRankings = pgTable("player_rankings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  globalRank: integer("global_rank").notNull(),
  weeklyRank: integer("weekly_rank"),
  monthlyRank: integer("monthly_rank"),
  category: text("category").notNull(), // 'score', 'level', 'enemies', etc.
  value: integer("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  displayName: true,
  profilePicture: true,
  farcasterFid: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type PlayerStats = typeof playerStats.$inferSelect;
export type GameSession = typeof gameSessions.$inferSelect;
export type HighScore = typeof highScores.$inferSelect;
export type UserAchievement = typeof userAchievements.$inferSelect;
export type PlayerRanking = typeof playerRankings.$inferSelect;

// Daily login tracking
export const dailyLogins = pgTable("daily_logins", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  loginDate: text("login_date").notNull(), // YYYY-MM-DD format
  loginCount: integer("login_count").default(1).notNull(),
  streakDay: integer("streak_day").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Purchase history table
export const purchaseHistory = pgTable("purchase_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  itemId: integer("item_id").notNull(),
  itemName: text("item_name").notNull(),
  itemType: text("item_type").notNull(), // weapon, defense, upgrade
  price: integer("price").notNull(),
  currency: text("currency").default("STARMINT").notNull(),
  purchasedAt: timestamp("purchased_at").defaultNow().notNull(),
});

export type DailyLogin = typeof dailyLogins.$inferSelect;
export type PurchaseHistory = typeof purchaseHistory.$inferSelect;

export const swapTransactions = pgTable("swap_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  txHash: text("tx_hash").notNull().unique(),
  chain: text("chain").default("base").notNull(),
  fromToken: text("from_token").notNull(),
  toToken: text("to_token").notNull(),
  fromAmount: text("from_amount").notNull(),
  toAmount: text("to_amount").notNull(),
  usdNotionalCents: integer("usd_notional_cents").notNull(),
  feeAmountCents: integer("fee_amount_cents").notNull(),
  feeType: text("fee_type").notNull(),
  walletAddress: text("wallet_address").notNull(),
  verified: boolean("verified").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const swapPoints = pgTable("swap_points", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  pointsDelta: integer("points_delta").notNull(),
  reason: text("reason").notNull(),
  swapTransactionId: integer("swap_transaction_id").references(() => swapTransactions.id),
  txHash: text("tx_hash"),
  balanceAfter: integer("balance_after").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const swapPointsBalance = pgTable("swap_points_balance", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id).unique(),
  totalPoints: integer("total_points").default(0).notNull(),
  lifetimeEarned: integer("lifetime_earned").default(0).notNull(),
  lifetimeRedeemed: integer("lifetime_redeemed").default(0).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const pointsRedemptions = pgTable("points_redemptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  pointsSpent: integer("points_spent").notNull(),
  starMintAmount: text("starmint_amount").notNull(),
  txHash: text("tx_hash"),
  status: text("status").default("pending").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type SwapTransaction = typeof swapTransactions.$inferSelect;
export type SwapPoint = typeof swapPoints.$inferSelect;
export type SwapPointsBalance = typeof swapPointsBalance.$inferSelect;
export type PointsRedemption = typeof pointsRedemptions.$inferSelect;

export const insertSwapTransactionSchema = createInsertSchema(swapTransactions).omit({
  id: true,
  createdAt: true,
});

export const insertSwapPointSchema = createInsertSchema(swapPoints).omit({
  id: true,
  createdAt: true,
});

export type InsertSwapTransaction = z.infer<typeof insertSwapTransactionSchema>;
export type InsertSwapPoint = z.infer<typeof insertSwapPointSchema>;

export const nftMints = pgTable("nft_mints", {
  id: serial("id").primaryKey(),
  tokenId: integer("token_id").notNull().unique(),
  userId: integer("user_id").notNull().references(() => users.id),
  playerAddress: text("player_address").notNull(),
  score: integer("score").notNull(),
  level: integer("level").notNull(),
  enemiesDefeated: integer("enemies_defeated").default(0).notNull(),
  timestamp: integer("timestamp").notNull(),
  screenshotHash: text("screenshot_hash"),
  rarity: text("rarity").notNull(),
  txHash: text("tx_hash"),
  ipfsImageHash: text("ipfs_image_hash"),
  ipfsMetadataHash: text("ipfs_metadata_hash"),
  mintedAt: timestamp("minted_at").defaultNow().notNull(),
});

export type NFTMint = typeof nftMints.$inferSelect;
export type InsertNFTMint = typeof nftMints.$inferInsert;