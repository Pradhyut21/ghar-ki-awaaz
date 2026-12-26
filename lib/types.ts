export type Note = {
  transcript: string;
  translated: string;
  summary: [string, string];
  reminders: string[];
  questions: [string, string];
  probability: number;
  quote: string;
  ms: number;
  quotedReminder?: boolean;
};
export type Reply = {
  transcript: string;
  translated: string;
  audio: string;
  ms: number;
};
export type Result = Note | Reply;
export type Action = "note" | "reply";
