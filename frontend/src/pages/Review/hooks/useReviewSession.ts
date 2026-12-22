import { useState, useEffect, useCallback, useRef } from 'react';
import axiosClient from '../../../shared/lib/axiosClient';
import type { Vocabulary } from '../../../shared/types/vocabulary.types';

type ReviewLog = {
  vocabularyId: number;
  isCorrect: boolean;
  responseQuality: number;
  responseTimeMs: number;
};

function writeError(error: unknown, completing: boolean) {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  const action = completing ? 'kết thúc phiên học' : 'lưu đánh giá';
  const prefix = completing ? 'Đánh giá đã lưu. ' : '';
  if (status && [400, 401, 403, 404, 422].includes(status)) {
    return prefix + `Yêu cầu ${action} bị từ chối. Hãy quay lại bộ thẻ để kiểm tra.`;
  }
  return prefix + `Chưa thể xác nhận kết quả ${action}. Hãy kiểm tra tiến trình trước khi thử lại.`;
}

// ReviewAttempt remounts on every deck change and restart.
export const useReviewSession = (deckId: string) => {
  const [session, setSession] = useState<{ sessionId: number; cards: Vocabulary[] } | null>(null);
  const generation = useRef<symbol | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [reviewStats, setReviewStats] = useState({ correct: 0, dueNext: 0 });
  const logs = useRef<ReviewLog[]>([]);
  const claimedIndex = useRef(-1);

  useEffect(() => {
    const request = Symbol();
    generation.current = request;

    async function startStudy() {
      try {
        const response = await axiosClient.get(`/srs/decks/${deckId}/study`);
        if (request !== generation.current) return;
        const study = response.data?.data;
        if (!response.data?.success || !Array.isArray(study?.cards)) {
          setError('Dữ liệu phiên học không hợp lệ.');
          return;
        }
        if (study.cards.length > 0) {
          if (!Number.isSafeInteger(study.sessionId) || study.sessionId <= 0) {
            setError('Dữ liệu phiên học không hợp lệ.');
            return;
          }
          setSession(study);
          return;
        }

        const fallback = await axiosClient.get(`/library/decks/${deckId}`);
        if (request !== generation.current) return;
        const deck = fallback.data?.data;
        const words = Array.isArray(deck) ? deck : deck?.words;
        if (fallback.data?.success === false || !Array.isArray(words)) {
          setError('Dữ liệu bộ thẻ không hợp lệ.');
        } else if (words.length) {
          setSession({ sessionId: -1, cards: words });
        } else {
          setIsFinished(true);
        }
      } catch {
        if (request === generation.current) setError('Không thể tải phiên học. Hãy kiểm tra kết nối và quyền truy cập bộ thẻ.');
      } finally {
        if (request === generation.current) setIsLoading(false);
      }
    }

    void startStudy();
    return () => { generation.current = null; };
  }, [deckId]);

  const handleRate = useCallback(async (quality: number) => {
    const request = generation.current;
    if (!request || !session || !isFlipped || isPaused || isFinished || error) return;
    const card = session.cards[currentIndex];
    // Claim synchronously, including the final card until completion is acknowledged.
    if (!card || claimedIndex.current >= currentIndex) return;
    claimedIndex.current = currentIndex;
    const remote = session.sessionId !== -1;
    let completing = false;
    setIsSaving(true);
    try {
      if (remote) {
        const result = await axiosClient.post('/srs/review', { vocabularyId: card.id, quality }, { timeout: 15000 });
        if (request !== generation.current) return;
        if (result.data?.success !== true) throw new Error();
      }

      const isCorrect = quality >= 3;
      logs.current.push({ vocabularyId: card.id, isCorrect, responseQuality: quality, responseTimeMs: 0 });
      const intervals = card.nextIntervals;
      const interval = quality === 1 ? intervals?.again : quality === 3 ? intervals?.hard :
        quality === 4 ? intervals?.good : intervals?.easy;
      const correct = reviewStats.correct + Number(isCorrect);
      setReviewStats({ correct, dueNext: reviewStats.dueNext + Number(interval !== undefined && interval <= 1) });
      setIsFlipped(false);

      if (currentIndex + 1 < session.cards.length) {
        setCurrentIndex(currentIndex + 1);
        return;
      }

      if (remote) {
        completing = true;
        const result = await axiosClient.post(`/srs/sessions/${session.sessionId}/end`, {
          totalWords: logs.current.length,
          correctWords: correct,
          logs: logs.current,
        }, { timeout: 15000 });
        if (request !== generation.current) return;
        if (result.data?.success !== true) throw new Error();
      }
      setIsFinished(true);
    } catch (failure) {
      if (request === generation.current) setError(writeError(failure, completing));
    } finally {
      if (request === generation.current) setIsSaving(false);
    }
  }, [session, isFlipped, isPaused, isFinished, error, currentIndex, reviewStats]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!session || isFinished || error || e.repeat) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        setIsPaused(prev => !prev);
        return;
      }
      if (isPaused || isSaving) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped(prev => !prev);
      }
      if (isFlipped) {
        const quality = ({ '1': 1, '2': 3, '3': 4, '4': 5 } as Record<string, number>)[e.key];
        if (quality) void handleRate(quality);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [session, isFlipped, isFinished, handleRate, error, isPaused, isSaving]);

  return {
    session, currentIndex, isFlipped, setIsFlipped, isFinished, isLoading, error,
    handleRate, isPaused, setIsPaused, isSaving, reviewStats,
  };
};
