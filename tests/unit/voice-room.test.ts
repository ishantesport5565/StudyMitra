import { describe, expect, it } from "vitest";
import {
  buildIceServers,
  FREE_STUN_SERVERS,
  hasTurnServerConfigured,
  shouldInitiateOffer,
} from "../../src/lib/voice/ice-config";

describe("Squad Voice Room ICE & Signaling Helpers", () => {
  it("uses free STUN servers by default when no TURN env is set", () => {
    const servers = buildIceServers({ urls: "" });
    expect(servers).toEqual(FREE_STUN_SERVERS);
    expect(hasTurnServerConfigured({ urls: "" })).toBe(false);
  });

  it("appends optional TURN server with credentials when configured", () => {
    const servers = buildIceServers({
      urls: "turn:relay.example.com:80, turns:relay.example.com:443?transport=tcp",
      username: "student-user",
      credential: "secret-pass",
    });

    expect(servers).toHaveLength(FREE_STUN_SERVERS.length + 1);
    const turn = servers[servers.length - 1];
    expect(turn.urls).toEqual([
      "turn:relay.example.com:80",
      "turns:relay.example.com:443?transport=tcp",
    ]);
    expect(turn.username).toBe("student-user");
    expect(turn.credential).toBe("secret-pass");
    expect(hasTurnServerConfigured({ urls: "turn:relay.example.com:80" })).toBe(true);
  });

  it("deterministically elects only one offerer between any two user IDs", () => {
    expect(shouldInitiateOffer("user-a", "user-b")).toBe(true);
    expect(shouldInitiateOffer("user-b", "user-a")).toBe(false);
    expect(shouldInitiateOffer("same-id", "same-id")).toBe(false);
  });
});
