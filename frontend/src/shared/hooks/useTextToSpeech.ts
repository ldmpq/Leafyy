import { useCallback, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { readAudioPreferences } from '../store/audioPreferences';

export const useTextToSpeech = (revealedWord?: string) => {
  const userId = useAuthStore(state => state.user?.id);
  const { autoplay, speed } = readAudioPreferences(userId);

  const playAudio = useCallback((e: React.MouseEvent | null, text: string) => {
    e?.stopPropagation();
    if (!text || !window.speechSynthesis) return;
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'zh-CN';
      utterance.rate = 0.65 * speed;
      window.speechSynthesis.speak(utterance);
    } catch {
      console.error('Không thể phát âm thanh.');
    }
  }, [speed]);

  useEffect(() => {
    if (autoplay && revealedWord) playAudio(null, revealedWord);
  }, [autoplay, revealedWord, playAudio]);

  return { playAudio };
};
