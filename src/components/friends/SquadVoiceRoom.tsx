"use client";

import React, { useEffect, useRef } from "react";
import {
  AlertTriangle,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Radio,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { SquadVoiceRoomController } from "@/hooks/useSquadVoiceRoom";

function RemoteAudioElement({
  stream,
  muted,
  onAutoplayBlocked,
}: {
  stream: MediaStream;
  muted: boolean;
  onAutoplayBlocked: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.srcObject = stream;
    el.muted = muted;
    el.play().catch((err: unknown) => {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError") {
        onAutoplayBlocked();
      }
    });
  }, [stream, muted, onAutoplayBlocked]);

  return <audio ref={audioRef} data-squad-voice-audio="true" autoPlay playsInline className="hidden" />;
}

export function SquadVoiceRoom({
  squadId,
  squadCode,
  currentUserId,
  voice,
}: {
  squadId: string;
  squadCode: string;
  currentUserId: string;
  voice: SquadVoiceRoomController;
}) {
  const isThisSquad = voice.activeSquadId === squadId;
  const isConnecting = isThisSquad && voice.status === "connecting";
  const isConnected = isThisSquad && voice.status === "connected";
  const hasError = voice.status === "error" && voice.errorSquadId === squadId;

  const remotePeers = voice.peers.filter((p) => p.userId !== currentUserId);
  const connectedRemoteCount = remotePeers.filter(
    (p) => voice.peerAudioStates[p.userId] === "connected"
  ).length;
  const checkingRemoteCount = remotePeers.filter(
    (p) => !voice.peerAudioStates[p.userId] || voice.peerAudioStates[p.userId] === "connecting"
  ).length;

  return (
    <div
      data-testid={`squad-voice-${squadCode}`}
      className="space-y-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 dark:border-indigo-900/70 dark:bg-indigo-950/20"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex h-2 w-2 rounded-full ${
              isConnected && connectedRemoteCount > 0
                ? "animate-pulse bg-emerald-500"
                : isConnected
                  ? "bg-amber-400"
                  : "bg-slate-400"
            }`}
          />
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            Squad Voice Room
          </span>
          <Badge variant="outline" className="text-[10px]">
            {voice.turnConfigured ? "TURN Relay" : "Free P2P"}
          </Badge>
        </div>

        {!isConnected ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isConnecting}
            onClick={() => void voice.joinRoom(squadId)}
            data-testid={`join-voice-btn-${squadCode}`}
            className="h-7 border-indigo-300 bg-white px-2.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-300"
          >
            {isConnecting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Joining...
              </>
            ) : (
              <>
                <PhoneCall className="h-3.5 w-3.5" /> Join Voice
              </>
            )}
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={voice.muted ? "destructive" : "outline"}
              onClick={voice.toggleMute}
              data-testid={`voice-mute-btn-${squadCode}`}
              className="h-7 px-2.5 text-xs"
            >
              {voice.muted ? (
                <>
                  <MicOff className="h-3.5 w-3.5" /> Muted
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" /> Mic On
                </>
              )}
            </Button>

            <Button
              type="button"
              size="sm"
              variant={voice.deafened ? "secondary" : "outline"}
              onClick={voice.toggleDeafen}
              data-testid={`voice-deafen-btn-${squadCode}`}
              title={voice.deafened ? "Unmute incoming voices" : "Mute incoming voices"}
              className="h-7 px-2 text-xs"
            >
              {voice.deafened ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-500" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </Button>

            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => void voice.leaveRoom()}
              data-testid={`leave-voice-btn-${squadCode}`}
              className="h-7 px-2.5 text-xs"
            >
              <PhoneOff className="h-3.5 w-3.5" /> Leave
            </Button>
          </div>
        )}
      </div>

      {isConnected && (
        <div className="space-y-2" data-testid={`voice-participants-${squadCode}`}>
          {/* Local mic level meter so the user confirms their microphone is capturing audio */}
          <div className="flex items-center gap-2 text-[10px] text-slate-500">
            <span>Mic input:</span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full transition-all duration-150 ${
                  voice.muted ? "bg-rose-400" : "bg-emerald-500"
                }`}
                style={{ width: `${voice.muted ? 0 : Math.max(4, voice.micLevel)}%` }}
              />
            </div>
            <span>{voice.muted ? "Muted" : voice.speaking ? "Speaking" : "Ready"}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {voice.peers.map((peer) => {
              const isMe = peer.userId === currentUserId;
              const isSpeaking = peer.speaking && !peer.muted;
              const peerConn = !isMe ? voice.peerAudioStates[peer.userId] : undefined;
              return (
                <span
                  key={peer.userId}
                  data-testid={`voice-peer-${isMe ? "self" : peer.userId}`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                    isSpeaking
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200"
                      : peerConn === "failed"
                        ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                        : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  {peer.muted ? (
                    <MicOff className="h-3 w-3 text-rose-500" />
                  ) : (
                    <Radio
                      className={`h-3 w-3 ${isSpeaking ? "animate-pulse text-emerald-500" : "text-indigo-500"}`}
                    />
                  )}
                  <span>{peer.nickname}</span>
                  {isMe ? (
                    <span className="text-[10px] text-indigo-600 dark:text-indigo-400">(You)</span>
                  ) : (
                    <span className="text-[10px] opacity-75">
                      • {peerConn === "connected" ? "Audio Live" : peerConn === "failed" ? "NAT Blocked" : "Connecting..."}
                    </span>
                  )}
                </span>
              );
            })}
          </div>

          <p className="text-[11px] text-slate-500" data-testid={`voice-status-text-${squadCode}`}>
            {remotePeers.length === 0
              ? "Waiting for squad teammates to tap Join Voice..."
              : connectedRemoteCount > 0
                ? `${connectedRemoteCount + 1} students audio connected via ${
                    voice.transportMode === "supabase-realtime" ? "Supabase WebRTC" : "local P2P"
                  }.`
                : checkingRemoteCount > 0
                  ? "Connecting WebRTC peer audio..."
                  : "Audio link could not penetrate mobile/campus firewall without a TURN relay."}
          </p>

          {voice.autoplayBlocked && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={voice.unlockAudioPlayback}
              data-testid={`unlock-audio-btn-${squadCode}`}
              className="h-7 w-full text-xs font-bold"
            >
              <Volume2 className="h-3.5 w-3.5" /> Tap to Enable Friend Speaker Audio
            </Button>
          )}

          {voice.remoteStreams.map((rs) => (
            <RemoteAudioElement
              key={rs.userId}
              stream={rs.stream}
              muted={voice.deafened}
              onAutoplayBlocked={() => voice.markAutoplayBlocked(true)}
            />
          ))}
        </div>
      )}

      {voice.natWarning && isConnected && (
        <div
          data-testid={`voice-nat-warning-${squadCode}`}
          className="flex items-start gap-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{voice.natWarning}</span>
        </div>
      )}

      {hasError && voice.error && (
        <p
          data-testid={`voice-error-${squadCode}`}
          className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {voice.error}
        </p>
      )}
    </div>
  );
}
