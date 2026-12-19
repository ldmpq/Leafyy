import { useState, useEffect, useCallback, useRef } from 'react';
import axiosClient from '../../../shared/lib/axiosClient';
import type { Vocabulary } from '../../../shared/types/vocabulary.types';

export const useReviewSession = (deckId: string | undefined) => {
  const [sessionDeckId, setSessionDeckId] = useState(deckId);
  const [loadedSession, setSession] = useState<{ sessionId: number; cards: Vocabulary[] } | null>(null);
  const changingDeck = sessionDeckId !== deckId;
  const session = changingDeck ? null : loadedSession;
  const generation = useRef<symbol | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  
  const logsRef = useRef<any[]>([]);

  // 1. HÀM KHỞI TẠO TÍCH HỢP FALLBACK
  const startStudy = useCallback(async () => {
    const request = Symbol();
    generation.current = request;
    setSessionDeckId(deckId);
    setSession(null);
    setIsLoading(Boolean(deckId));
    setIsFinished(false);
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsPaused(false);
    setError(null);
    if (!deckId) return;

    try {
      const response = await axiosClient.get(`/srs/decks/${deckId}/study`);
      if (request !== generation.current) return;

      const study = response.data?.data;
      if (!response.data?.success || !Array.isArray(study?.cards)) {
        setError('Dữ liệu phiên học không hợp lệ.');
        return;
      }

      if (study.cards.length > 0) {
        setSession(study);
        logsRef.current = [];
      } else {

        const fallbackResponse = await axiosClient.get(`/library/decks/${deckId}`);
        if (request !== generation.current) return;
        const deck = fallbackResponse.data?.data;
        const fallbackWords = Array.isArray(deck) ? deck : deck?.words;
        if (!Array.isArray(fallbackWords)) {
          setError('Dữ liệu bộ thẻ không hợp lệ.');
          return;
        }
        
        if (fallbackWords.length > 0) {
          setSession({
            sessionId: -1,
            cards: fallbackWords
          });
          logsRef.current = [];
        } else {
          setIsFinished(true); // Bộ thẻ thực sự trống
        }
      }
    } catch (err: any) {
      if (request !== generation.current) return;
      setError(err.response?.data?.message || 'Có lỗi xảy ra khi kết nối API.');
    } finally {
      if (request === generation.current) setIsLoading(false);
    }
  }, [deckId]);

  useEffect(() => {
    startStudy();
    return () => { generation.current = null; };
  }, [startStudy]);

  // 2. XỬ LÝ ĐÁNH GIÁ THẺ
  const handleRate = useCallback(async (quality: number) => {
    if (!session || isFinished || isPaused) return;
    
    const currentCard = session.cards[currentIndex];
    if (!currentCard) return;
    const ratedGeneration = generation.current;
    const sessionLogs = logsRef.current;
    const isCorrect = quality >= 3;

    try {
      if (session.sessionId !== -1) {
        axiosClient.post('/srs/review', { vocabularyId: currentCard.id, quality });
      }
    } catch (error) {}

    sessionLogs.push({
      vocabularyId: currentCard.id, 
      isCorrect, 
      responseQuality: quality, 
      responseTimeMs: 0 
    });
    
    setIsFlipped(false);

    setTimeout(async () => {
      if (currentIndex < session.cards.length - 1) {
        if (ratedGeneration === generation.current) setCurrentIndex(prev => prev + 1);
      } else {
        // Persist the rated session even if the user has since switched decks.
        if (ratedGeneration === generation.current) setIsFinished(true);
        try {
          if (session.sessionId !== -1) {
            const correctWords = sessionLogs.filter(l => l.isCorrect).length;
            await axiosClient.post(`/srs/sessions/${session.sessionId}/end`, {
              totalWords: session.cards.length,
              correctWords,
              logs: sessionLogs
            });
          }
        } catch (err) {
          console.error('Lỗi khi kết thúc phiên:', err);
        }
      }
    }, 200); 
  }, [session, currentIndex, isFinished, isPaused]);

  // 3. LẮNG NGHE PHÍM TẮT
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isFinished || !deckId || error) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        setIsPaused(prev => !prev);
        return;
      }
      if (isPaused) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped(prev => !prev);
      }
      if (isFlipped) {
        if (e.key === '1') handleRate(1);
        if (e.key === '2') handleRate(3);
        if (e.key === '3') handleRate(4);
        if (e.key === '4') handleRate(5);
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFlipped, isFinished, handleRate, deckId, error, isPaused]);

  const restartSessionLocal = useCallback(() => {
    if (session && session.cards && session.cards.length > 0) {
      generation.current = Symbol();
      setIsFinished(false);
      setCurrentIndex(0);
      setIsFlipped(false);
      setIsPaused(false);
      setError(null);
      logsRef.current = []; 
    } else {
      startStudy();
    }
  }, [session, startStudy]);

  return { 
    session, currentIndex, isFlipped, setIsFlipped, 
    isFinished: !changingDeck && isFinished,
    isLoading: changingDeck || isLoading,
    error: changingDeck ? null : error, handleRate,
    restartSession: restartSessionLocal, 
    isPaused, setIsPaused 
  };
};
