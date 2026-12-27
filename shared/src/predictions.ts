export type Bucket = "0-5" | "6-10" | "11+";
export interface PredictionWindow {
  cycleId: number;
  innings: number;
  over: number;
}
export interface MyPrediction extends PredictionWindow {
  bucket: Bucket;
  status: "PENDING" | "SETTLED" | "VOID";
}
export interface RecentPrediction extends MyPrediction {
  points: number;
}
export interface PredictionRequest extends Omit<PredictionWindow, "cycleId"> {
  cycleId?: number;
  bucket: Bucket;
}
export interface Leaderboard {
  cycleId: number;
  lastSeq: number;
  open: PredictionWindow | null;
  leaderboard: { userId: string; name: string; points: number; rank: number }[];
}
export interface LeaderboardEvent {
  type: "leaderboard";
  matchId: string;
  cycleId: number;
}
