import React, { useEffect, useRef, useState } from "react";
import { Music, Pause, SkipForward, Volume2, VolumeX } from "lucide-react";

const prefix = (name: string) => `${import.meta.env.BASE_URL}/music/${name}`;

const PLAYLIST = [
  {
    title: "Jingle Bells",
    artist: "Kevin MacLeod",
    src: prefix("Jingle%20Bells%20Calm.mp3"),
  },
  {
    title: "Deck the Halls",
    artist: "Kevin MacLeod",
    src: prefix("Deck%20the%20Halls%20A.mp3"),
  },
  {
    title: "We Wish You a Merry Christmas",
    artist: "Kevin MacLeod",
    src: prefix("We%20Wish%20You.mp3"),
  },
  {
    title: "Sugar Plum Fairy",
    artist: "Kevin MacLeod",
    src: prefix("Dance%20of%20the%20Sugar%20Plum%20Fairy.mp3"),
  },
];

const MusicPlayer: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.2);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const hasInteractedRef = useRef(false);

  const currentTrack = PLAYLIST[currentTrackIndex];

  // Handle track changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.src = currentTrack.src;
      // If we are already playing or if this is an auto-advance, load and play
      if (isPlaying) {
        audioRef.current.load();
        audioRef.current.play().catch((e) => console.error("Play error:", e));
      } else {
        // Just load if we are paused
        audioRef.current.load();
      }
    }
  }, [currentTrack.src, currentTrackIndex, isPlaying]);

  // Initial volume setup & Auto-play on interaction
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }

    const attemptAutoPlay = () => {
      if (hasInteractedRef.current) return;
      hasInteractedRef.current = true;

      if (audioRef.current && audioRef.current.paused) {
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => setIsPlaying(true))
            .catch((e) => console.log("Auto-play blocked or interrupted:", e));
        }
      }

      // Clean up listeners once interaction has occurred
      document.removeEventListener("click", attemptAutoPlay);
      document.removeEventListener("keydown", attemptAutoPlay);
      document.removeEventListener("touchstart", attemptAutoPlay);
    };

    document.addEventListener("click", attemptAutoPlay);
    document.addEventListener("keydown", attemptAutoPlay);
    document.addEventListener("touchstart", attemptAutoPlay);

    return () => {
      document.removeEventListener("click", attemptAutoPlay);
      document.removeEventListener("keydown", attemptAutoPlay);
      document.removeEventListener("touchstart", attemptAutoPlay);
    };
  }, [volume]);

  const togglePlay = () => {
    if (!audioRef.current) return;

    // Mark as interacted so autoplay logic doesn't interfere later
    hasInteractedRef.current = true;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch((error) => {
          console.error("Audio play failed:", error);
          setIsPlaying(false);
        });
    }
  };

  const playNext = () => {
    setCurrentTrackIndex((prev) => (prev + 1) % PLAYLIST.length);
    setIsPlaying(true);
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    const nextMuted = !isMuted;
    audioRef.current.muted = nextMuted;
    setIsMuted(nextMuted);

    // If unmuting and volume is zero, set to default
    if (!nextMuted && volume === 0) {
      setVolume(0.2);
      audioRef.current.volume = 0.2;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);

    if (audioRef.current) {
      audioRef.current.volume = newVol;
      // Unmute if dragging slider
      if (newVol > 0 && isMuted) {
        audioRef.current.muted = false;
        setIsMuted(false);
      }
    }
  };

  return (
    <div className="fixed bottom-6 left-6 z-50 flex items-center gap-2 pointer-events-auto">
      <audio
        ref={audioRef}
        onEnded={playNext}
        preload="auto"
        crossOrigin="anonymous"
      />

      <div
        className={`flex items-center gap-2 p-2 rounded-full transition-all duration-300 ${isPlaying ? "bg-white/90 shadow-xl border border-red-100 pr-3" : ""}`}
      >
        <button
          onClick={togglePlay}
          className={`w-12 h-12 flex items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 ${
            isPlaying
              ? "bg-red-600 text-white hover:bg-red-700"
              : "bg-white text-red-600 hover:bg-red-50"
          }`}
          title={isPlaying ? "Pause Music" : "Play Christmas Music"}
        >
          {isPlaying ? (
            <Pause size={20} fill="currentColor" />
          ) : (
            <Music size={20} />
          )}
        </button>

        {isPlaying && (
          <div className="flex items-center gap-3 ml-1">
            <div className="flex flex-col w-32">
              <span
                className="text-[10px] font-bold text-red-800 uppercase tracking-wider truncate"
                title={currentTrack.title}
              >
                {currentTrack.title}
              </span>
              <span
                className="text-[9px] text-red-600 truncate"
                title={currentTrack.artist}
              >
                {currentTrack.artist}
              </span>

              <div className="flex items-center gap-2 mt-1">
                <button
                  onClick={toggleMute}
                  className="text-slate-400 hover:text-slate-700 transition"
                  title={isMuted ? "Unmute" : "Mute"}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX size={14} />
                  ) : (
                    <Volume2 size={14} />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="w-full h-1 bg-red-200 rounded-lg appearance-none cursor-pointer accent-red-600"
                  title="Volume"
                />
              </div>
            </div>

            <button
              onClick={playNext}
              className="p-1.5 text-red-400 hover:text-red-700 hover:bg-red-50 rounded-full transition"
              title="Next Song"
            >
              <SkipForward size={16} fill="currentColor" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MusicPlayer;
