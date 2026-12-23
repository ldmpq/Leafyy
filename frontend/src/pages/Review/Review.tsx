import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { useReviewSession } from './hooks/useReviewSession';
import { useTextToSpeech } from '../../shared/hooks/useTextToSpeech';
import { useReviewTimer } from './hooks/useReviewTimer';

import PauseOverlay from './components/PauseOverlay';
import ReviewHeader from './components/ReviewHeader';
import Flashcard3D from './components/Flashcard3D';
import RatingControls from './components/RatingControls';
import StudyComplete from './components/StudyComplete'; 
import ReviewDeckSelector from './components/ReviewDeckSelector'; 

export default function Review() {
  const { deckId } = useParams();
  const [attempt, setAttempt] = useState(0);
  if (!deckId) return <ReviewDeckSelector />;

  return <ReviewAttempt key={`${deckId}:${attempt}`} deckId={deckId} onRestart={() => setAttempt(n => n + 1)} />;
}

function ReviewAttempt({ deckId, onRestart }: { deckId: string; onRestart: () => void }) {
  const navigate = useNavigate();
  const {
    session, currentIndex, isFlipped, setIsFlipped, isFinished, reviewStats,
    isLoading, error, handleRate, isPaused, setIsPaused, isSaving,
  } = useReviewSession(deckId);
  const { playAudio } = useTextToSpeech(isFlipped ? session?.cards?.[currentIndex]?.simplified : undefined);
  const elapsedTime = useReviewTimer(isLoading, error, isFinished, isPaused);

  if (isLoading) return <div className="text-center py-20 text-sub font-medium animate-pulse">Đang khởi tạo phiên học...</div>;
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-32 animate-fade-in px-4 text-center">
        <AlertTriangle className="w-16 h-16 text-red-500 mb-6" />
        <h2 className="text-3xl font-bold text-main mb-4">Oops! Đã xảy ra lỗi</h2>
        <p role="alert" className="text-sub mb-8 max-w-md">{error}</p>
        <button onClick={() => navigate(`/deck/${deckId}`)} className="bg-line/50 hover:bg-line text-main px-8 py-3.5 rounded-xl font-bold transition-colors">
          Quay lại Bộ thẻ
        </button>
      </div>
    );
  }

  if (isFinished && (!session || session.cards?.length === 0)) {
    return (
      <div className="flex flex-col items-center py-32 px-4 text-center">
        <h2 className="text-3xl font-bold text-main mb-4">Bộ thẻ này đang trống</h2>
        <button onClick={() => navigate('/review')} className="bg-line/50 hover:bg-line text-main px-8 py-3.5 rounded-xl font-bold transition-colors">
          Chọn bộ thẻ khác
        </button>
      </div>
    );
  }

  if (isFinished && session?.cards?.length) {
    return (
      <StudyComplete 
        totalWords={session.cards.length}
        correctWords={reviewStats.correct}
        dueNext={reviewStats.dueNext}
        elapsedTime={elapsedTime}
        onRestart={onRestart}
      />
    );
  }

  const card = session?.cards?.[currentIndex];
  if (!session || !card) return <div>Lỗi hiển thị thẻ</div>;

  const totalCards = session.cards.length;
  const currentCardNumber = currentIndex + 1;
  const displayMeaning = card.meanings?.[0]?.meaning || card.meaning || 'Đang cập nhật nghĩa...';

  return (
    <div className="relative w-full min-h-[85vh] bg-app text-main flex flex-col items-center py-10 px-4 font-sans animate-fade-in overflow-hidden transition-colors">
      
      <PauseOverlay isPaused={isPaused} setIsPaused={setIsPaused} />

      <div className="w-full max-w-3xl">
        <ReviewHeader 
          currentCardNumber={currentCardNumber} totalCards={totalCards} 
          elapsedTime={elapsedTime} setIsPaused={setIsPaused} 
        />

        <Flashcard3D 
          card={card} isFlipped={isFlipped} setIsFlipped={setIsFlipped} 
          playAudio={playAudio} displayMeaning={displayMeaning} 
        />

        <fieldset disabled={isSaving} aria-busy={isSaving}>
          <RatingControls isFlipped={isFlipped} onRateCard={handleRate} card={card} />
        </fieldset>
        {isSaving && <p role="status" className="text-center text-sub">Đang lưu kết quả...</p>}
      </div>
    </div>
  );
}
