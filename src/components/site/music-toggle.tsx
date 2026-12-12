"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Volume2Icon, VolumeXIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Background music: Pachelbel's Canon in D, performed by the
 * United States Air Force Strolling Strings (public domain).
 *
 * Plays by default. Browsers refuse to start audio before the visitor's first
 * tap, click or key press, so we try immediately and again on the first
 * gesture the browser accepts as "user activation".
 *
 * Never plays on /admin pages, and pauses whenever the page is hidden (tab
 * switched, Safari sent to the background, phone locked) so it doesn't keep
 * playing after the visitor leaves.
 */
const TRACK_SRC = "/audio/canon-in-d.m4a";
const STORAGE_KEY = "wedding-music-muted";

// Events that count as user activation across Chrome, Safari and Firefox.
const ACTIVATION_EVENTS = ["pointerdown", "pointerup", "touchend", "mousedown", "click", "keydown"] as const;

function readMuted() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeMuted(muted: boolean) {
  try {
    sessionStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
  } catch {
    // ignore
  }
}

export function MusicToggle() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const isAdmin = usePathname()?.startsWith("/admin") ?? false;

  // Pause when the page is hidden; play again when it comes back, unless muted.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onHide = () => audio.pause();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") onHide();
      else if (audio.paused && !readMuted() && !isAdmin) audio.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onHide);
    };
  }, [isAdmin]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isAdmin) {
      audio.pause();
      return;
    }
    if (readMuted()) return;

    const tryPlay = () => audio.play().catch(() => undefined);
    const stop = () => ACTIVATION_EVENTS.forEach((e) => window.removeEventListener(e, onGesture, true));
    const onGesture = () => {
      tryPlay().then(() => {
        if (!audio.paused) stop();
      });
    };

    if (document.visibilityState === "visible") tryPlay();
    ACTIVATION_EVENTS.forEach((e) => window.addEventListener(e, onGesture, true));

    return () => stop();
  }, [isAdmin]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      writeMuted(true);
    } else {
      writeMuted(false);
      audio.play().catch(() => undefined);
    }
  };

  if (unavailable) return null;

  return (
    <>
      <audio
        ref={audioRef}
        src={TRACK_SRC}
        autoPlay={!isAdmin}
        loop
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setUnavailable(true)}
      />
      {isAdmin ? null : (
        <Button
          type="button"
          variant={playing ? "ghost" : "outline"}
          size="icon"
          onClick={toggle}
          aria-pressed={playing}
          aria-label={playing ? "Mute music" : "Play music"}
          title={playing ? "Mute music" : "Play music"}
          className={
            playing
              ? "rounded-full text-primary hover:bg-accent"
              : "rounded-full border-primary/40 text-primary hover:bg-accent"
          }
        >
          {playing ? <Volume2Icon className="size-4" /> : <VolumeXIcon className="size-4" />}
        </Button>
      )}
    </>
  );
}
