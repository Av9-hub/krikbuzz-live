export type HealthResponse = { status: "ok" };

export type Role = "fan" | "admin";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export type * from "./matches.js";
export type * from "./chat.js";
export type * from "./ai.js";
export type * from "./predictions.js";
