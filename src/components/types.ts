export type AliasMode = 'dot' | 'normal';

export interface SessionItem {
  alias: string;
  token: string;
  expiresAt: number;
  type: AliasMode;
}

export interface MessageSummary {
  id: string;
  from: string;
  subject: string;
  date: string;
  preview: string;
  code: string | null;
}

export interface MessageFull extends MessageSummary {
  html: string;
  text: string;
}

export type ConnectionState = 'idle' | 'connecting' | 'live' | 'retrying' | 'expired' | 'degraded';
