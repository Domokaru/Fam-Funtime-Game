import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  computeAudioFadeVolume,
  LOBBY_MUSIC_FADE_IN_MS,
  LOBBY_MUSIC_FADE_OUT_MS,
  LOBBY_MUSIC_MUTE_FADE_MS,
  LOBBY_MUSIC_TARGET_VOLUME,
} from '../shared/finaleAndAudio';

interface UseLobbyMusicOptions {
  active: boolean;
  muted: boolean;
  targetVolume?: number;
  fadeInMs?: number;
  fadeOutMs?: number;
}

interface UseLobbyMusicResult {
  audioRef: RefObject<HTMLAudioElement | null>;
  autoplayBlocked: boolean;
  retryPlayback: () => void;
}

/**
 * Manages looping background ambient music on the Presenter screen before the
 * game begins: smoothly fades in on Lobby entry, loops seamlessly, fades out
 * gracefully when gameplay starts, and respects the Presenter mute control
 * plus browser autoplay gesture restrictions.
 */
export function useLobbyMusic({
  active,
  muted,
  targetVolume = LOBBY_MUSIC_TARGET_VOLUME,
  fadeInMs = LOBBY_MUSIC_FADE_IN_MS,
  fadeOutMs = LOBBY_MUSIC_FADE_OUT_MS,
}: UseLobbyMusicOptions): UseLobbyMusicResult {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef<boolean>(active);
  const mutedRef = useRef<boolean>(muted);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  activeRef.current = active;
  mutedRef.current = muted;

  const cancelFade = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const animateVolume = useCallback(
    (
      audio: HTMLAudioElement,
      toVolume: number,
      durationMs: number,
      onComplete?: () => void
    ) => {
      cancelFade();
      const startVolume = audio.volume;
      if (durationMs <= 0 || Math.abs(toVolume - startVolume) < 0.001) {
        audio.volume = Math.max(0, Math.min(1, toVolume));
        onComplete?.();
        return;
      }

      const startTime = performance.now();
      const step = (now: number) => {
        const elapsed = now - startTime;
        const nextVol = computeAudioFadeVolume(startVolume, toVolume, elapsed, durationMs);
        audio.volume = nextVol;

        if (elapsed < durationMs) {
          rafRef.current = window.requestAnimationFrame(step);
        } else {
          audio.volume = Math.max(0, Math.min(1, toVolume));
          rafRef.current = null;
          onComplete?.();
        }
      };

      rafRef.current = window.requestAnimationFrame(step);
    },
    [cancelFade]
  );

  const attemptFadeIn = useCallback(
    (customFadeInMs?: number) => {
      const audio = audioRef.current;
      if (!audio || !activeRef.current || mutedRef.current) return;

      cancelFade();
      audio.loop = true;

      if (audio.paused) {
        audio.volume = 0;
      }

      const playPromise = audio.play();
      const beginRamp = () => {
        if (!activeRef.current || mutedRef.current) {
          audio.pause();
          audio.volume = 0;
          return;
        }
        setAutoplayBlocked(false);
        animateVolume(audio, targetVolume, customFadeInMs ?? fadeInMs);
      };

      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(beginRamp)
          .catch((err: unknown) => {
            const name = err instanceof Error ? err.name : '';
            // Ignore AbortError caused by rapid phase/mute changes
            if (name === 'AbortError') return;
            if (activeRef.current && !mutedRef.current) {
              setAutoplayBlocked(true);
            }
          });
      } else {
        beginRamp();
      }
    },
    [animateVolume, cancelFade, fadeInMs, targetVolume]
  );

  // React to Lobby active state and Presenter mute state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (active && !muted) {
      attemptFadeIn();
      return;
    }

    setAutoplayBlocked(false);

    if (!active) {
      // Game has started: smoothly fade out, then pause & rewind for the next lobby
      if (!audio.paused && audio.volume > 0.001) {
        animateVolume(audio, 0, fadeOutMs, () => {
          audio.pause();
          audio.currentTime = 0;
        });
      } else {
        cancelFade();
        audio.pause();
        audio.volume = 0;
        audio.currentTime = 0;
      }
      return;
    }

    // Still in Lobby, but Presenter muted audio: quick soft fade down & pause in place
    if (!audio.paused && audio.volume > 0.001) {
      animateVolume(audio, 0, LOBBY_MUSIC_MUTE_FADE_MS, () => {
        audio.pause();
      });
    } else {
      cancelFade();
      audio.pause();
      audio.volume = 0;
    }
  }, [active, muted, animateVolume, attemptFadeIn, cancelFade, fadeOutMs]);

  // If browser autoplay policy blocked initial playback, start smoothly on first gesture
  useEffect(() => {
    if (!autoplayBlocked || !active || muted) return;

    const unlockAndPlay = () => {
      attemptFadeIn();
    };

    window.addEventListener('pointerdown', unlockAndPlay, { passive: true });
    window.addEventListener('keydown', unlockAndPlay, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAndPlay);
      window.removeEventListener('keydown', unlockAndPlay);
    };
  }, [autoplayBlocked, active, muted, attemptFadeIn]);

  // Stop & clean up audio immediately on Presenter unmount
  useEffect(() => {
    return () => {
      cancelFade();
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.volume = 0;
        audio.currentTime = 0;
      }
    };
  }, [cancelFade]);

  const retryPlayback = useCallback(() => {
    attemptFadeIn();
  }, [attemptFadeIn]);

  return {
    audioRef,
    autoplayBlocked,
    retryPlayback,
  };
}
