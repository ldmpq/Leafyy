import { useState } from 'react';
import { useDashboard } from '../Dashboard/hooks/useDashboard';
import StatCard from './components/StatCard';

export default function Progress() {
  const [flashcards, setFlashcards] = useState(false);
  const { data, error, isLoading, refetch } = useDashboard();
  if (isLoading) return <p role="status">Đang tải dữ liệu học tập...</p>;
  if (!data) return <div role="alert">{error} <button onClick={refetch}>Thử lại</button></div>;

  const { hsk, reviews, sessions, quiz } = data.analytics;
  const learned = hsk.reduce((total, row) => total + row.learned, 0);
  const empty = !learned && !reviews.events && !sessions && !quiz.attempts && !data.streak;
  return (
    <div className="max-w-[1200px] mx-auto space-y-8 pb-36 text-main">
      <h1 className="text-3xl font-bold">Tiến độ học tập</h1>
      <div className="flex gap-4">
        <button aria-pressed={!flashcards} className="aria-pressed:text-brand font-bold" onClick={() => setFlashcards(false)}>Học tập</button>
        <button aria-pressed={flashcards} className="aria-pressed:text-brand font-bold" onClick={() => setFlashcards(true)}>Ôn tập</button>
      </div>
      {empty && <p>Chưa có hoạt động học tập.</p>}
      {flashcards ? <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Từ đã ôn hôm nay (UTC)" value={data.dailyGoal.current} />
          <StatCard label="Từ khác nhau đã ôn" value={reviews.uniqueWords} />
          <StatCard label="Tổng lượt ôn đã ghi" value={reviews.events} />
          <StatCard label="Phiên đã kết thúc" value={sessions} />
        </div>
        <section className="rounded-3xl bg-surface p-6">
          <h2 className="font-bold mb-4">Số từ khác nhau đã ôn mỗi ngày · 90 ngày qua (UTC)</h2>
          {!data.reviewDays.length && <p>Chưa có lần ôn nào trong khoảng này.</p>}
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.reviewDays.slice().reverse().map(day => <li key={day.date}>{day.date} · {day.words} từ</li>)}
          </ul>
        </section>
      </> : <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Từ đã bắt đầu học" value={learned} />
          <StatCard label="Trong đó đã thành thạo" value={data.mastered.count} />
          <StatCard label="Chuỗi ngày đã ghi nhận" value={data.streak} />
          <StatCard label="Mục tiêu mỗi ngày" value={data.dailyGoal.target + ' phút'} />
        </div>
        <section className="rounded-3xl bg-surface p-6 space-y-3">
          <h2 className="font-bold">Tiến độ từ vựng theo HSK hiện tại</h2>
          {!hsk.length && <p>Chưa có từ đã học.</p>}
          {hsk.map(row => <p key={row.level}>HSK {row.level} · {row.learned} từ đã bắt đầu học, trong đó {row.mastered} đã thành thạo</p>)}
        </section>
        <section className="rounded-3xl bg-surface p-6">
          <h2 className="font-bold">Kết quả kiểm tra</h2>
          <p>{quiz.average === null ? 'Chưa có điểm kiểm tra.' : 'Trung bình ' + quiz.average + '% trên ' + quiz.attempts + ' lượt có điểm.'}</p>
        </section>
      </>}
    </div>
  );
}
