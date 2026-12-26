export interface Commentary {
  source: "fallback" | "ai";
  text: string;
}
export interface CommentaryItem {
  ballSeq: number;
  cycleId: number;
  commentary: Commentary;
}
export interface CommentaryEvent extends CommentaryItem {
  type: "commentary";
  matchId: string;
}
export interface AskRequest {
  question: string;
}
export interface AskResponse {
  answer: string;
}
