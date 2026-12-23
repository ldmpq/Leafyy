export const playbackSpeeds = [0.5, 0.75, 1, 1.25, 1.5];

interface AudioPreferences {
  autoplay: boolean;
  speed: number;
}

function storageKey(userId: string | number) {
  return `leafyy:audio:${userId}`;
}

export function readAudioPreferences(userId?: string | number): AudioPreferences {
  const defaults = { autoplay: false, speed: 1 };
  if (userId == null) return defaults;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(userId)) ?? 'null');
    return {
      autoplay: saved?.autoplay === true,
      speed: playbackSpeeds.includes(saved?.speed) ? saved.speed : defaults.speed,
    };
  } catch {
    return defaults;
  }
}

export function saveAudioPreferences(userId: string | number, { autoplay, speed }: AudioPreferences) {
  if (typeof autoplay !== 'boolean' || !playbackSpeeds.includes(speed)) return false;
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify({ autoplay, speed }));
    return true;
  } catch {
    return false;
  }
}
