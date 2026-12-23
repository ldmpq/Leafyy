import { Link } from 'react-router-dom';
import { useVisibleDecks } from '../hooks/useDashboard';

export default function RecommendedDecks() {
  const { data, isLoading, error, refetch } = useVisibleDecks();
  return (
    <section className="space-y-4 text-main">
      <h2 className="font-bold text-xl">Khám phá bộ thẻ trong thư viện</h2>
      {isLoading && <p role="status">Đang tải bộ thẻ...</p>}
      {error && <p role="alert">{error} <button onClick={refetch}>Thử lại</button></p>}
      {data?.length === 0 && <p>Chưa có bộ thẻ nào.</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {data?.slice(0, 4).map(deck => (
          <Link key={deck.id} to={'/deck/' + deck.id} className="p-6 rounded-2xl bg-surface border border-line hover:border-brand">
            <h3 className="font-bold">{deck.title}</h3>
            <p className="text-sub">{deck.words} từ</p>
          </Link>
        ))}
      </div>
      <Link className="text-brand font-bold" to="/library">Xem thư viện</Link>
    </section>
  );
}
