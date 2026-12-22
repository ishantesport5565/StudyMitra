"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buildIceServers, hasTurnServerConfigured, shouldInitiateOffer } from "@/lib/voice/ice-config";
import {
  connectVoiceSignaling,
  type VoicePeerPresence,
  type VoiceSignalEnvelope,
  type VoiceSignalingSession,
} from "@/lib/voice/signaling";

export type VoiceConnectionState = "idle" | "connecting" | "connected" | "error";
export type PeerAudioState = "connecting" | "connected" | "failed";

export interface RemoteAudioStream {
  userId: string;
  stream: MediaStream;
}

export interface SquadVoiceRoomController {
  activeSquadId: string | null;
  errorSquadId: string | null;
  status: VoiceConnectionState;
  error: string | null;
  natWarning: string | null;
  transportMode: "supabase-realtime" | "local-broadcast" | null;
  turnConfigured: boolean;
  muted: boolean;
  deafened: boolean;
  speaking: boolean;
  micLevel: number;
  autoplayBlocked: boolean;
  peers: VoicePeerPresence[];
  peerAudioStates: Record<string, PeerAudioState>;
  remoteStreams: RemoteAudioStream[];
  joinRoom: (squadId: string) => Promise<void>;
  leaveRoom: () => Promise<void>;
  toggleMute: () => void;
  toggleDeafen: () => void;
  markAutoplayBlocked: (blocked: boolean) => void;
  unlockAudioPlayback: () => void;
}

function formatMicError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Microphone permission blocked. Allow mic access in browser settings and retry.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No microphone found on this device. Connect a mic or headset and retry.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Your microphone is busy in another app. Close the other call and retry.";
  }
  return msg || "Could not start voice room.";
}

export function useSquadVoiceRoom(currentUser: {
  id: string;
  nickname: string;
}): SquadVoiceRoomController {
  const [activeSquadId, setActiveSquadId] = useState<string | null>(null);
  const [errorSquadId, setErrorSquadId] = useState<string | null>(null);
  const [status, setStatus] = useState<VoiceConnectionState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [natWarning, setNatWarning] = useState<string | null>(null);
  const [transportMode, setTransportMode] = useState<"supabase-realtime" | "local-broadcast" | null>(
    null
  );
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [peers, setPeers] = useState<VoicePeerPresence[]>([]);
  const [peerAudioStates, setPeerAudioStates] = useState<Record<string, PeerAudioState>>({});
  const [remoteStreams, setRemoteStreams] = useState<RemoteAudioStream[]>([]);

  const signalingRef = useRef<VoiceSignalingSession | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerConnsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const peerCheckTimersRef = useRef<Map<string, number>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const presenceBaseRef = useRef<VoicePeerPresence | null>(null);
  const mutedRef = useRef(false);
  const speakingRef = useRef(false);
  const activeSquadRef = useRef<string | null>(null);
  const vadCleanupRef = useRef<(() => void) | null>(null);

  const turnConfigured = hasTurnServerConfigured();

  const setPeerState = useCallback((remoteUserId: string, next: PeerAudioState | null) => {
    setPeerAudioStates((prev) => {
      if (next === null) {
        if (!(remoteUserId in prev)) return prev;
        const copy = { ...prev };
        delete copy[remoteUserId];
        return copy;
      }
      if (prev[remoteUserId] === next) return prev;
      return { ...prev, [remoteUserId]: next };
    });
  }, []);

  const syncRemoteStreamsState = useCallback(() => {
    setRemoteStreams(
      Array.from(remoteStreamsRef.current.entries()).map(([userId, stream]) => ({
        userId,
        stream,
      }))
    );
  }, []);

  const closePeerConnection = useCallback(
    (remoteUserId: string) => {
      const checkTimer = peerCheckTimersRef.current.get(remoteUserId);
      if (checkTimer) {
        window.clearTimeout(checkTimer);
        peerCheckTimersRef.current.delete(remoteUserId);
      }

      const pc = peerConnsRef.current.get(remoteUserId);
      if (pc) {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.oniceconnectionstatechange = null;
        pc.close();
        peerConnsRef.current.delete(remoteUserId);
      }
      pendingIceRef.current.delete(remoteUserId);
      setPeerState(remoteUserId, null);
      if (remoteStreamsRef.current.has(remoteUserId)) {
        remoteStreamsRef.current.delete(remoteUserId);
        syncRemoteStreamsState();
      }
    },
    [setPeerState, syncRemoteStreamsState]
  );

  const cleanupEverything = useCallback(async () => {
    vadCleanupRef.current?.();
    vadCleanupRef.current = null;

    const signalSession = signalingRef.current;
    signalingRef.current = null;

    if (signalSession && presenceBaseRef.current) {
      for (const remoteId of peerConnsRef.current.keys()) {
        await signalSession
          .sendSignal({
            from: currentUser.id,
            to: remoteId,
            payload: { type: "bye" },
          })
          .catch(() => {});
      }
      await signalSession.disconnect().catch(() => {});
    }

    for (const remoteId of Array.from(peerConnsRef.current.keys())) {
      closePeerConnection(remoteId);
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    presenceBaseRef.current = null;
    activeSquadRef.current = null;
    mutedRef.current = false;
    speakingRef.current = false;

    setActiveSquadId(null);
    setTransportMode(null);
    setPeers([]);
    setPeerAudioStates({});
    setRemoteStreams([]);
    setMuted(false);
    setDeafened(false);
    setSpeaking(false);
    setMicLevel(0);
    setAutoplayBlocked(false);
    setNatWarning(null);
  }, [closePeerConnection, currentUser.id]);

  const flushPendingIce = useCallback(async (remoteUserId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(remoteUserId);
    if (!queued || queued.length === 0) return;
    pendingIceRef.current.delete(remoteUserId);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale ICE candidates
      }
    }
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (remoteUserId: string): RTCPeerConnection => {
      const existing = peerConnsRef.current.get(remoteUserId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: buildIceServers() });
      peerConnsRef.current.set(remoteUserId, pc);
      setPeerState(remoteUserId, "connecting");

      // Warn if WebRTC ICE stays stuck in checking (typical on strict 4G/5G CGNAT without TURN)
      const checkTimer = window.setTimeout(() => {
        if (
          pc.iceConnectionState !== "connected" &&
          pc.iceConnectionState !== "completed"
        ) {
          setPeerState(remoteUserId, "failed");
          if (!turnConfigured) {
            setNatWarning(
              "Direct peer-to-peer audio could not connect (mobile 4G/5G CGNAT or firewall). Add a free TURN relay (Metered.ca / Cloudflare) in Vercel env or switch both devices to Wi-Fi."
            );
          } else {
            setNatWarning(
              "Audio connection timed out. Ask your friend to re-join Voice Room or check microphone permissions."
            );
          }
        }
      }, 12_000);
      peerCheckTimersRef.current.set(remoteUserId, checkTimer);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && signalingRef.current) {
          void signalingRef.current.sendSignal({
            from: currentUser.id,
            to: remoteUserId,
            payload: { type: "ice-candidate", candidate: event.candidate.toJSON() },
          });
        }
      };

      pc.ontrack = (event) => {
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        remoteStreamsRef.current.set(remoteUserId, stream);
        syncRemoteStreamsState();
      };

      pc.oniceconnectionstatechange = () => {
        const st = pc.iceConnectionState;
        if (st === "connected" || st === "completed") {
          const t = peerCheckTimersRef.current.get(remoteUserId);
          if (t) {
            window.clearTimeout(t);
            peerCheckTimersRef.current.delete(remoteUserId);
          }
          setPeerState(remoteUserId, "connected");
          setNatWarning(null);
        } else if (st === "failed" || st === "disconnected") {
          setPeerState(remoteUserId, "failed");
          if (!turnConfigured) {
            setNatWarning(
              "Direct peer-to-peer audio was blocked by a mobile/campus firewall. Configure a free TURN relay or switch to Wi-Fi."
            );
          }
        }
      };

      return pc;
    },
    [currentUser.id, setPeerState, syncRemoteStreamsState, turnConfigured]
  );

  const handleSignal = useCallback(
    async (envelope: VoiceSignalEnvelope) => {
      const { from: remoteUserId, payload } = envelope;
      if (payload.type === "bye") {
        closePeerConnection(remoteUserId);
        return;
      }

      if (payload.type === "offer") {
        const pc = getOrCreatePeerConnection(remoteUserId);
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushPendingIce(remoteUserId, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (pc.localDescription) {
          await signalingRef.current?.sendSignal({
            from: currentUser.id,
            to: remoteUserId,
            payload: { type: "answer", sdp: pc.localDescription.toJSON() },
          });
        }
        return;
      }

      if (payload.type === "answer") {
        const pc = peerConnsRef.current.get(remoteUserId);
        if (!pc) return;
        if (pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          await flushPendingIce(remoteUserId, pc);
        }
        return;
      }

      if (payload.type === "ice-candidate") {
        const pc = getOrCreatePeerConnection(remoteUserId);
        if (pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
          } catch {
            // Ignore malformed or late candidate
          }
        } else {
          const list = pendingIceRef.current.get(remoteUserId) ?? [];
          list.push(payload.candidate);
          pendingIceRef.current.set(remoteUserId, list);
        }
      }
    },
    [closePeerConnection, currentUser.id, flushPendingIce, getOrCreatePeerConnection]
  );

  const handlePresenceSync = useCallback(
    async (nextPeers: VoicePeerPresence[]) => {
      setPeers(nextPeers);
      const activeIds = new Set(nextPeers.map((p) => p.userId));

      for (const existingRemoteId of Array.from(peerConnsRef.current.keys())) {
        if (!activeIds.has(existingRemoteId)) {
          closePeerConnection(existingRemoteId);
        }
      }

      for (const peer of nextPeers) {
        if (peer.userId === currentUser.id) continue;
        if (!peerConnsRef.current.has(peer.userId) && shouldInitiateOffer(currentUser.id, peer.userId)) {
          const pc = getOrCreatePeerConnection(peer.userId);
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            if (pc.localDescription && signalingRef.current) {
              await signalingRef.current.sendSignal({
                from: currentUser.id,
                to: peer.userId,
                payload: { type: "offer", sdp: pc.localDescription.toJSON() },
              });
            }
          } catch {
            closePeerConnection(peer.userId);
          }
        }
      }
    },
    [closePeerConnection, currentUser.id, getOrCreatePeerConnection]
  );

  const startSpeakingDetector = useCallback((stream: MediaStream) => {
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);

      const timer = window.setInterval(() => {
        if (mutedRef.current) {
          setMicLevel(0);
          if (speakingRef.current) {
            speakingRef.current = false;
            setSpeaking(false);
            if (presenceBaseRef.current && signalingRef.current) {
              presenceBaseRef.current = { ...presenceBaseRef.current, speaking: false };
              void signalingRef.current.updatePresence(presenceBaseRef.current);
            }
          }
          return;
        }
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const avg = sum / buf.length;
        setMicLevel(Math.min(100, Math.round(avg * 2.2)));
        const isNowSpeaking = avg > 12;
        if (isNowSpeaking !== speakingRef.current) {
          speakingRef.current = isNowSpeaking;
          setSpeaking(isNowSpeaking);
          if (presenceBaseRef.current && signalingRef.current) {
            presenceBaseRef.current = { ...presenceBaseRef.current, speaking: isNowSpeaking };
            void signalingRef.current.updatePresence(presenceBaseRef.current);
          }
        }
      }, 250);

      vadCleanupRef.current = () => {
        window.clearInterval(timer);
        source.disconnect();
        analyser.disconnect();
        void ctx.close().catch(() => {});
      };
    } catch {
      // AudioContext optional; voice call still works without level meter
    }
  }, []);

  const joinRoom = useCallback(
    async (squadId: string) => {
      if (activeSquadRef.current === squadId && status === "connected") return;

      await cleanupEverything();
      setError(null);
      setErrorSquadId(null);
      setNatWarning(null);
      setStatus("connecting");
      setActiveSquadId(squadId);
      activeSquadRef.current = squadId;

      try {
        if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
          throw new Error("Voice calling is not supported in this browser or requires HTTPS.");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });

        if (activeSquadRef.current !== squadId) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        localStreamRef.current = stream;
        const initialPresence: VoicePeerPresence = {
          userId: currentUser.id,
          nickname: currentUser.nickname,
          muted: false,
          speaking: false,
          joinedAt: new Date().toISOString(),
        };
        presenceBaseRef.current = initialPresence;

        const session = await connectVoiceSignaling(squadId, initialPresence, {
          onSessionReady: (readySession) => {
            signalingRef.current = readySession;
          },
          onPresenceSync: (list) => {
            void handlePresenceSync(list);
          },
          onSignal: (env) => {
            void handleSignal(env);
          },
          onError: (msg) => {
            setError(msg);
          },
        });

        if (activeSquadRef.current !== squadId) {
          await session.disconnect().catch(() => {});
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        signalingRef.current = session;
        setTransportMode(session.mode);
        setStatus("connected");
        startSpeakingDetector(stream);
      } catch (err) {
        await cleanupEverything();
        setStatus("error");
        setErrorSquadId(squadId);
        setError(formatMicError(err));
      }
    },
    [
      cleanupEverything,
      currentUser.id,
      currentUser.nickname,
      handlePresenceSync,
      handleSignal,
      startSpeakingDetector,
      status,
    ]
  );

  const leaveRoom = useCallback(async () => {
    await cleanupEverything();
    setStatus("idle");
    setError(null);
    setErrorSquadId(null);
  }, [cleanupEverything]);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !next;
      });
    }
    if (next) {
      speakingRef.current = false;
      setSpeaking(false);
      setMicLevel(0);
    }
    if (presenceBaseRef.current && signalingRef.current) {
      presenceBaseRef.current = {
        ...presenceBaseRef.current,
        muted: next,
        speaking: next ? false : speakingRef.current,
      };
      void signalingRef.current.updatePresence(presenceBaseRef.current);
    }
  }, []);

  const toggleDeafen = useCallback(() => {
    setDeafened((prev) => !prev);
  }, []);

  const unlockAudioPlayback = useCallback(() => {
    if (typeof document === "undefined") return;
    const audios = document.querySelectorAll<HTMLAudioElement>("audio[data-squad-voice-audio='true']");
    audios.forEach((a) => {
      void a.play().catch(() => {});
    });
    setAutoplayBlocked(false);
  }, []);

  useEffect(() => {
    return () => {
      void cleanupEverything();
    };
  }, [cleanupEverything]);

  return {
    activeSquadId,
    errorSquadId,
    status,
    error,
    natWarning,
    transportMode,
    turnConfigured,
    muted,
    deafened,
    speaking,
    micLevel,
    autoplayBlocked,
    peers,
    peerAudioStates,
    remoteStreams,
    joinRoom,
    leaveRoom,
    toggleMute,
    toggleDeafen,
    markAutoplayBlocked: setAutoplayBlocked,
    unlockAudioPlayback,
  };
}
