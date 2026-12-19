export interface Env {
  DB: D1Database;
  MEDIA: KVNamespace;
  ADMIN_KEY: string;        // David's dashboard key (secret)
  ENCRYPTION_KEY: string;   // base64, 32 bytes (secret) — encrypts tokens + app secret at rest
  GRAPH_VERSION: string;
  GRAPH_BASE: string;
  IG_OAUTH_BASE: string;
  IG_API_BASE: string;
}
