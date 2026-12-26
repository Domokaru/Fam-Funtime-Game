import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Lock, Sparkles, Users } from 'lucide-react';
import {
  APP_TITLE,
  formatGuestDisplayName,
  ROOM_CODE,
  type PlayerRecord,
  type RoomState,
} from '../../shared/gameTypes';

import { CREST_ASSET_PATH, resolvePublicAssetUrl } from '../../shared/finaleAndAudio';

const CREST_SRC = resolvePublicAssetUrl(CREST_ASSET_PATH, import.meta.env.BASE_URL);

const GUEST_BUBBLE_PALETTES = [
  'bg-[#E63946]/28 border-[#E63946]/55 text-[#FFF8F0]',
  'bg-[#F4C430]/20 border-[#F4C430]/55 text-[#FFE082]',
  'bg-[#1B7F5C]/30 border-[#2A9D8F]/55 text-[#FFF8F0]',
  'bg-[#8E244D]/35 border-[#D46A92]/55 text-[#FFF8F0]',
  'bg-[#B45309]/28 border-[#F59E0B]/55 text-[#FFE082]',
] as const;

interface HostLobbyPhaseProps {
  room: RoomState | null;
  players: PlayerRecord[];
}

function getBubbleTierClasses(count: number): string {
  if (count <= 6) return 'px-4 py-2 text-base font-semibold';
  if (count <= 12) return 'px-3.5 py-1.5 text-sm font-semibold';
  if (count <= 20) return 'px-3 py-1 text-sm font-medium';
  if (count <= 32) return 'px-2.5 py-1 text-xs font-medium';
  return 'px-2 py-0.5 text-[11px] font-medium';
}

export const HostLobbyPhase: React.FC<HostLobbyPhaseProps> = ({ room, players }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [crestFailed, setCrestFailed] = useState(false);

  const joinUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL || '/'}`.replace(/\/+$/, '') ||
        window.location.origin
      : '';

  useEffect(() => {
    if (!joinUrl) return;
    let active = true;
    void QRCode.toDataURL(joinUrl, {
      width: 280,
      margin: 2,
      color: {
        dark: '#2A060E',
        light: '#FFF8F0',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [joinUrl]);

  const triviaCount = room?.triviaRoundCount ?? 10;
  const drawingCount = room?.drawingRoundCount ?? 5;
  const bubbleTier = getBubbleTierClasses(players.length);

  return (
    <div className="animate-phase-enter mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
      {/* Left 7 cols: Brand + QR Code + Room Code */}
      <section className="frost-panel gold-accent-glow flex flex-col justify-between rounded-3xl p-6 sm:p-8 lg:col-span-7">
        <div className="flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-[#F4C430]/55 bg-[#360914] flex items-center justify-center shadow-lg">
            {!crestFailed ? (
              <img
                src={CREST_SRC}
                alt="Family Holiday Funtimes Crest"
                referrerPolicy="no-referrer"
                onError={() => setCrestFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <Sparkles className="h-8 w-8 text-[#F4C430]" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-[#FFE082]">Live Holiday Party</p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#FFF8F0] sm:text-4xl">
              {APP_TITLE}
            </h1>
          </div>
        </div>

        <div className="my-6 flex flex-col items-center gap-6 rounded-2xl border border-[#F4C430]/22 bg-[#1F050B]/65 p-6 sm:flex-row sm:justify-between">
          <div className="flex flex-col items-center">
            <div className="rounded-2xl bg-[#FFF8F0] p-3 shadow-xl ring-2 ring-[#F4C430]/35">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`Scan QR code to join ${APP_TITLE}`}
                  className="h-44 w-44 sm:h-48 sm:w-48 block"
                />
              ) : (
                <div className="flex h-44 w-44 items-center justify-center text-xs text-[#4D0F1D] sm:h-48 sm:w-48">
                  Generating QR...
                </div>
              )}
            </div>
            <p className="mt-2.5 text-xs text-[#E8D5CE]">Scan with your phone camera</p>
          </div>

          <div className="flex flex-1 flex-col items-center text-center sm:items-start sm:text-left">
            <span className="text-sm font-medium text-[#E8D5CE]">Join Code</span>
            <div
              data-testid="presenter-room-code"
              className="font-mono-tabular mt-1 text-6xl font-bold tracking-[0.14em] text-[#F4C430] sm:text-7xl drop-shadow-[0_4px_26px_rgba(244,196,48,0.4)]"
            >
              {ROOM_CODE}
            </div>
            <p className="mt-3 max-w-xs text-sm text-[#E8D5CE] break-all">{joinUrl}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F4C430]/15 pt-4 text-sm text-[#E8D5CE]">
          <div className="flex items-center gap-2 font-medium">
            <span className="font-mono-tabular text-[#F4C430]">{triviaCount}</span>
            <span>Trivia Questions</span>
            <span aria-hidden="true" className="text-[#C9A9A0]/60">
              ·
            </span>
            <span className="font-mono-tabular text-[#FFE082]">{drawingCount}</span>
            <span>Drawing Rounds</span>
          </div>
          <span className="text-xs text-[#C9A9A0]">Waiting for Game Master to start</span>
        </div>
      </section>

      {/* Right 5 cols: Holiday Guest List */}
      <section className="frost-panel flex flex-col rounded-3xl p-6 lg:col-span-5 max-h-[420px] lg:max-h-none">
        <div className="flex items-center justify-between gap-3 border-b border-[#F4C430]/15 pb-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-[#F4C430]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#FFF8F0]">Holiday Guest List</h2>
          </div>
          <div className="flex items-center gap-2">
            {room?.isLocked && (
              <span
                title="Room locked by Game Master"
                className="inline-flex items-center gap-1 rounded-lg bg-[#E63946]/25 px-2 py-1 text-xs font-semibold text-[#FFE082]"
              >
                <Lock className="h-3.5 w-3.5" />
                Locked
              </span>
            )}
            <span className="font-mono-tabular rounded-full bg-[#360914] border border-[#F4C430]/35 px-3 py-1 text-sm font-bold text-[#F4C430]">
              {players.length}
            </span>
          </div>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto pr-1 max-h-[320px] lg:max-h-[420px]">
          {players.length === 0 ? (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#F4C430]/25 bg-[#1F050B]/50 p-6 text-center">
              <Sparkles className="mb-3 h-8 w-8 text-[#F4C430]/80" aria-hidden="true" />
              <p className="text-base font-semibold text-[#FFF8F0]">No guests in the lobby yet</p>
              <p className="mt-1 text-sm text-[#C9A9A0]">
                Scan the QR code or enter <span className="font-mono-tabular text-[#F4C430]">{ROOM_CODE}</span> on your phone to join.
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5 content-start">
              {players.map((player, index) => {
                const palette = GUEST_BUBBLE_PALETTES[index % GUEST_BUBBLE_PALETTES.length];
                const displayName = formatGuestDisplayName(player, players);
                return (
                  <span
                    key={player.uid}
                    className={`inline-flex items-center rounded-full border transition-opacity ${palette} ${bubbleTier} ${
                      player.connected ? 'opacity-100' : 'opacity-45'
                    }`}
                  >
                    {displayName}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
