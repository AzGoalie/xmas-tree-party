import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ChevronDown,
  Music,
  Pause,
  Play,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { defaultMusic, readMusic, saveMusic, shouldResume } from "../music";

const tracks = [
  "Jingle Bells Calm",
  "Deck the Halls A",
  "We Wish You",
  "Dance of the Sugar Plum Fairy",
];

export default function MusicPlayer() {
  const audio = useRef<HTMLAudioElement>(null);
  const player = useRef<HTMLDivElement>(null);
  const fade = useRef(0);
  const [saved] = useState(readMusic);
  const [settings, setSettings] = useState(saved ?? defaultMusic);
  const { volume, muted } = settings;
  const [hint, setHint] = useState(!saved);
  const [track, setTrack] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);

  // Saving the initial silent state also records that the hint was shown.
  useEffect(() => saveMusic(settings), [settings]);
  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => {
      if (!player.current?.querySelector(".music-hint:focus")) setHint(false);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [hint]);

  function play(index: number) {
    const el = audio.current!;
    setHint(false);
    setError(false);
    cancelAnimationFrame(fade.current);
    const src = import.meta.env.BASE_URL + "music/" + tracks[index] + ".mp3";
    if (el.getAttribute("src") !== src || el.error) el.src = src;
    setTrack(index);
    el.volume = 0;
    el.play().catch((e) => {
      if (e.name !== "AbortError") {
        setPlaying(false);
        setError(true);
      }
    });
  }

  function onPlaying() {
    const el = audio.current!;
    if (el.paused) return;
    setSettings((prev) => ({ ...prev, enabled: true }));
    // A volume adjustment during loading takes precedence over the fade.
    if (el.muted || el.volume !== 0) return;
    cancelAnimationFrame(fade.current);
    const start = performance.now();
    function step(now: number) {
      const progress = Math.max(0, Math.min(1, (now - start) / 1000));
      el.volume = volume * progress;
      if (progress < 1) fade.current = requestAnimationFrame(step);
    }
    fade.current = requestAnimationFrame(step);
  }

  const resume = useEffectEvent(() => play(track));
  useEffect(() => {
    if (!shouldResume(saved)) return;
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    function firstInteraction(e: Event) {
      if (
        e instanceof KeyboardEvent &&
        (e.repeat ||
          e.ctrlKey ||
          e.metaKey ||
          e.altKey ||
          ["Tab", "Shift", "Escape", "CapsLock"].includes(e.key))
      )
        return;
      if (
        e instanceof PointerEvent &&
        (e.button !== 0 ||
          (e.type === "pointerdown" && e.pointerType !== "mouse") ||
          (e.type === "pointerup" && e.pointerType === "mouse"))
      )
        return;
      controller.abort();
      // The music buttons handle their own gestures, including opening the menu.
      if (!player.current?.contains(e.target as Node)) resume();
    }
    document.addEventListener("pointerdown", firstInteraction, options);
    document.addEventListener("pointerup", firstInteraction, options);
    document.addEventListener("keydown", firstInteraction, options);
    document.addEventListener("click", firstInteraction, options);
    return () => controller.abort();
  }, [saved]);

  useEffect(() => {
    const el = audio.current;
    return () => {
      cancelAnimationFrame(fade.current);
      el?.pause();
    };
  }, []);

  function toggle() {
    if (audio.current!.paused) {
      if (muted) changeVolume(volume);
      play(track);
    } else {
      audio.current!.pause();
      cancelAnimationFrame(fade.current);
      setSettings((prev) => ({ ...prev, enabled: false }));
    }
  }

  function changeVolume(value: number) {
    cancelAnimationFrame(fade.current);
    // Keep the last audible volume so unmuting can restore it.
    audio.current!.muted = value === 0;
    audio.current!.volume = value;
    setSettings((prev) => ({
      ...prev,
      volume: value || prev.volume,
      muted: value === 0,
    }));
  }

  const next = (track + 1) % tracks.length;
  const label = muted
    ? "Unmute and play Christmas music"
    : playing
      ? "Pause Christmas music"
      : "Play Christmas music";
  return (
    <div className="music" ref={player}>
      <audio
        ref={audio}
        muted={muted}
        onPlay={() => setPlaying(true)}
        onPlaying={onPlaying}
        onPause={() => setPlaying(false)}
        onEnded={() => play(next)}
      />
      <button
        className="music-toggle"
        aria-label={label}
        title={label}
        onClick={() => (playing && muted ? changeVolume(volume) : toggle())}
      >
        {muted ? <VolumeX /> : playing ? <Pause /> : <Music />}
      </button>
      <button
        className="music-options"
        aria-label="Music controls"
        title="Track and volume"
        popoverTarget="player"
        onClick={() => setHint(false)}
      >
        <ChevronDown />
      </button>
      {(hint || error) && (
        <button
          className="music-hint"
          onClick={toggle}
          onBlur={() => setHint(false)}
        >
          <Play /> {error ? "Couldn’t play. Retry?" : "Play Christmas music?"}
        </button>
      )}
      <div id="player" popover="auto">
        <strong>{tracks[track]}</strong>
        <small>Kevin MacLeod</small>
        <div className="row">
          <button aria-label={playing ? "Pause" : "Play"} onClick={toggle}>
            {playing ? <Pause /> : <Play />}
          </button>
          <button
            aria-label="Next track"
            onClick={() => (playing ? play(next) : setTrack(next))}
          >
            <SkipForward />
          </button>
          <button
            aria-label={muted ? "Unmute" : "Mute"}
            onClick={() => changeVolume(muted ? volume : 0)}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          <input
            type="range"
            aria-label="Music volume"
            value={muted ? 0 : volume}
            min="0"
            max="1"
            step=".01"
            onChange={(e) => changeVolume(e.target.valueAsNumber)}
          />
        </div>
      </div>
    </div>
  );
}
