/**
 * WebRTC ICE server configuration for Study Squad voice rooms.
 * Uses free public STUN servers by default (zero server cost), with optional
 * TURN relay credentials via environment variables for strict cellular NATs.
 */

export const FREE_STUN_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export interface TurnEnvInput {
  urls?: string;
  username?: string;
  credential?: string;
}

/** Build the ICE server list from optional TURN environment settings. */
export function buildIceServers(env?: TurnEnvInput): RTCIceServer[] {
  const servers: RTCIceServer[] = [...FREE_STUN_SERVERS];
  const rawUrls = (env?.urls ?? process.env.NEXT_PUBLIC_TURN_URLS ?? "").trim();
  if (!rawUrls) return servers;

  const urlList = rawUrls
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);

  if (urlList.length === 0) return servers;

  const turnEntry: RTCIceServer = { urls: urlList };
  const username = (env?.username ?? process.env.NEXT_PUBLIC_TURN_USERNAME ?? "").trim();
  const credential = (env?.credential ?? process.env.NEXT_PUBLIC_TURN_CREDENTIAL ?? "").trim();
  if (username) turnEntry.username = username;
  if (credential) turnEntry.credential = credential;

  servers.push(turnEntry);
  return servers;
}

/** Returns true when an optional TURN relay server is configured. */
export function hasTurnServerConfigured(env?: TurnEnvInput): boolean {
  const rawUrls = (env?.urls ?? process.env.NEXT_PUBLIC_TURN_URLS ?? "").trim();
  return rawUrls.split(",").some((u) => u.trim().length > 0);
}

/**
 * Deterministic WebRTC offerer tie-breaker.
 * Only the lexicographically smaller user ID creates the initial offer so
 * simultaneous joins never cause offer/answer glare.
 */
export function shouldInitiateOffer(localUserId: string, remoteUserId: string): boolean {
  return localUserId < remoteUserId;
}
