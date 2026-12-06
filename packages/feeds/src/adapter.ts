/** Feed adapter contract (BUILD_SHEET 6.4). No adapters are built in Phase 0. */
export interface FeedContext {
  now: Date;
  fetch: typeof fetch;
  /** One limiter per host; adapters await this before each request. */
  rateLimit(host: string): Promise<void>;
}

export interface RawResult {
  fetchedAt: string;
  url: string;
  status: number;
  body: string;
}

export interface FeedAdapter<T> {
  id: string;
  schedule: string;
  fetch(ctx: FeedContext): Promise<RawResult>;
  parse(raw: RawResult): T[];
  upsert(items: T[], db: unknown): Promise<{ inserted: number; updated: number }>;
}
