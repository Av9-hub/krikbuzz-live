export interface ChatMessage {
  id: string;
  name: string;
  text: string;
  createdAt: string;
}
export interface ChatEvent {
  type: "chat";
  matchId: string;
  cycleId: number;
  message: ChatMessage;
}
export interface ChatHistory {
  messages: ChatMessage[];
  nextCursor: string | null;
}
export interface ChatRequest {
  text: string;
}
export interface ChatResponse {
  message: ChatMessage;
}
