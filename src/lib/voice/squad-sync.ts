import { createBrowserSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

export interface SquadSyncController {
  broadcastUpdate: (squadId: string) => void;
  disconnect: () => void;
}

/**
 * Subscribes to live Study Squad updates (chat messages/nudges + Pomodoro focus timer)
 * across devices via Supabase Realtime Broadcast (or local BroadcastChannel in demo mode).
 */
export function connectSquadSync(
  squadIds: string[],
  onSquadUpdated: (squadId: string) => void
): SquadSyncController {
  const uniqueIds = Array.from(new Set(squadIds)).filter(Boolean);
  if (uniqueIds.length === 0) {
    return { broadcastUpdate: () => {}, disconnect: () => {} };
  }

  if (isSupabaseConfigured()) {
    const supa = createBrowserSupabaseClient();
    const channels = new Map<string, ReturnType<typeof supa.channel>>();

    for (const id of uniqueIds) {
      const ch = supa
        .channel(`squad-chat:${id}`, {
          config: { broadcast: { self: false } },
        })
        .on("broadcast", { event: "squad-sync" }, () => {
          onSquadUpdated(id);
        });
      ch.subscribe();
      channels.set(id, ch);
    }

    return {
      broadcastUpdate(squadId: string) {
        const ch = channels.get(squadId);
        if (ch) {
          void ch.send({
            type: "broadcast",
            event: "squad-sync",
            payload: { squadId, at: Date.now() },
          });
        }
      },
      disconnect() {
        for (const ch of channels.values()) {
          void supa.removeChannel(ch).catch(() => {});
        }
        channels.clear();
      },
    };
  }

  // Local demo fallback via BroadcastChannel
  const bcMap = new Map<string, BroadcastChannel>();
  if (typeof BroadcastChannel !== "undefined") {
    for (const id of uniqueIds) {
      const bc = new BroadcastChannel(`studymitra-squad-chat:${id}`);
      bc.onmessage = () => onSquadUpdated(id);
      bcMap.set(id, bc);
    }
  }

  return {
    broadcastUpdate(squadId: string) {
      bcMap.get(squadId)?.postMessage({ squadId, at: Date.now() });
    },
    disconnect() {
      for (const bc of bcMap.values()) {
        bc.close();
      }
      bcMap.clear();
    },
  };
}
