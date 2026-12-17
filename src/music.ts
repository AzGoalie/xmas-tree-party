export const defaultMusic = { enabled: false, muted: false, volume: 0.18 };
export type MusicPreferences = typeof defaultMusic;
const key = "tree-party:music";

export function readMusic(): MusicPreferences | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      typeof saved?.enabled === "boolean" &&
      typeof saved.muted === "boolean" &&
      Number.isFinite(saved.volume) &&
      saved.volume > 0 &&
      saved.volume <= 1
    )
      return saved;
  } catch {
    // Storage may be unavailable or contain an old preference format.
  }
  return null;
}

export function saveMusic(settings: MusicPreferences) {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // Playback still works for this visit without storage.
  }
}

export function shouldResume(settings: MusicPreferences | null) {
  return !!settings?.enabled && !settings.muted;
}
