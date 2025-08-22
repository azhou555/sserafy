// TTL constants in seconds
export const TTL = {
  SEARCH: 1800,        // 30 minutes
  DETAIL: 21600,       // 6 hours
  PREFS: 1200,         // 20 minutes
  ENTITLEMENT: 900,    // 15 minutes
  UPLOAD_SIGNED: 900,  // 15 minutes
  SESSION_RT: 2592000, // 30 days
  PRESENCE: 30,        // 30 seconds
  RATE_LIMIT: 3600,    // 1 hour
} as const

// Key prefixes for namespacing
export const KEY_PREFIX = {
  TAB_DETAIL: 'tab:detail',
  TAB_SEARCH: 'tab:search',
  USER_PREFS: 'user:prefs',
  ENTITLEMENT: 'entitlement',
  UPLOAD_SIGNED: 'upload:signed',
  RATE: 'rate',
  SESSION_RT: 'session:rt',
  PRESENCE_ROOM: 'presence:room',
  PRESENCE_HEARTBEAT: 'presence:heartbeat',
} as const