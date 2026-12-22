import { createBrowserSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

export interface VoicePeerPresence {
  userId: string;
  nickname: string;
  muted: boolean;
  speaking: boolean;
  joinedAt: string;
}

export type VoiceSignalPayload =
  | { type: "offer"; sdp: RTCSessionDescriptionInit }
  | { type: "answer"; sdp: RTCSessionDescriptionInit }
  | { type: "ice-candidate"; candidate: RTCIceCandidateInit }
  | { type: "bye" };

export interface VoiceSignalEnvelope {
  from: string;
  to: string;
  payload: VoiceSignalPayload;
}

export interface VoiceSignalingHandlers {
  /** Called synchronously right before tracking presence so refs are ready before the first sync event. */
  onSessionReady?: (session: VoiceSignalingSession) => void;
  onPresenceSync: (peers: VoicePeerPresence[]) => void;
  onSignal: (envelope: VoiceSignalEnvelope) => void;
  onError?: (message: string) => void;
}

export interface VoiceSignalingSession {
  mode: "supabase-realtime" | "local-broadcast";
  updatePresence: (presence: VoicePeerPresence) => Promise<void>;
  sendSignal: (envelope: VoiceSignalEnvelope) => Promise<void>;
  disconnect: () => Promise<void>;
}

/**
 * Connects to a Study Squad's voice signaling channel.
 * - Live mode: Supabase Realtime Presence + Broadcast (free tier compatible).
 * - Sandbox/Demo mode: Browser BroadcastChannel fallback for local multi-tab testing.
 */
export async function connectVoiceSignaling(
  squadId: string,
  initialPresence: VoicePeerPresence,
  handlers: VoiceSignalingHandlers
): Promise<VoiceSignalingSession> {
  if (isSupabaseConfigured()) {
    const supa = createBrowserSupabaseClient();
    const channel = supa.channel(`squad-voice:${squadId}`, {
      config: {
        presence: { key: initialPresence.userId },
        broadcast: { self: false },
      },
    });

    const session: VoiceSignalingSession = {
      mode: "supabase-realtime",
      async updatePresence(next) {
        await channel.track(next);
      },
      async sendSignal(envelope) {
        await channel.send({
          type: "broadcast",
          event: "webrtc-signal",
          payload: envelope,
        });
      },
      async disconnect() {
        await channel.untrack().catch(() => {});
        await supa.removeChannel(channel).catch(() => {});
      },
    };

    const extractPeers = () => {
      const state = channel.presenceState<VoicePeerPresence>();
      const list: VoicePeerPresence[] = [];
      for (const entries of Object.values(state)) {
        const latest = entries[entries.length - 1];
        if (latest?.userId) list.push(latest);
      }
      return list.sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
    };

    channel
      .on("presence", { event: "sync" }, () => {
        handlers.onPresenceSync(extractPeers());
      })
      .on("broadcast", { event: "webrtc-signal" }, (msg) => {
        const envelope = msg.payload as VoiceSignalEnvelope | undefined;
        if (envelope && envelope.to === initialPresence.userId) {
          handlers.onSignal(envelope);
        }
      });

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Voice channel connection timed out. Check your internet connection."));
        }
      }, 10_000);

      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED" && !settled) {
          settled = true;
          clearTimeout(timer);
          // Register session BEFORE tracking presence so initial offers can send immediately
          handlers.onSessionReady?.(session);
          await channel.track(initialPresence);
          resolve();
        } else if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && !settled) {
          settled = true;
          clearTimeout(timer);
          const msg = "Could not join Supabase voice channel.";
          handlers.onError?.(msg);
          reject(new Error(msg));
        }
      });
    });

    return session;
  }

  // Local / Demo sandbox fallback via BroadcastChannel (zero external keys required)
  const peersMap = new Map<string, VoicePeerPresence>();
  peersMap.set(initialPresence.userId, initialPresence);

  const bc =
    typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel(`studymitra-voice:${squadId}`)
      : null;

  const session: VoiceSignalingSession = {
    mode: "local-broadcast",
    async updatePresence(next) {
      peersMap.set(next.userId, next);
      notifyPeers();
      bc?.postMessage({ kind: "presence", peer: next });
    },
    async sendSignal(envelope) {
      bc?.postMessage({ kind: "signal", envelope });
    },
    async disconnect() {
      bc?.postMessage({ kind: "leave", userId: initialPresence.userId });
      bc?.close();
      peersMap.clear();
    },
  };

  const notifyPeers = () => {
    handlers.onPresenceSync(
      Array.from(peersMap.values()).sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
    );
  };

  handlers.onSessionReady?.(session);

  if (bc) {
    bc.onmessage = (event) => {
      const data = event.data as
        | { kind: "presence"; peer: VoicePeerPresence }
        | { kind: "leave"; userId: string }
        | { kind: "signal"; envelope: VoiceSignalEnvelope }
        | undefined;
      if (!data) return;

      if (data.kind === "presence") {
        const isNew = !peersMap.has(data.peer.userId);
        peersMap.set(data.peer.userId, data.peer);
        notifyPeers();
        if (isNew && data.peer.userId !== initialPresence.userId) {
          const mine = peersMap.get(initialPresence.userId);
          if (mine) bc.postMessage({ kind: "presence", peer: mine });
        }
      } else if (data.kind === "leave") {
        peersMap.delete(data.userId);
        notifyPeers();
      } else if (data.kind === "signal" && data.envelope.to === initialPresence.userId) {
        handlers.onSignal(data.envelope);
      }
    };
    bc.postMessage({ kind: "presence", peer: initialPresence });
  }

  notifyPeers();
  return session;
}
