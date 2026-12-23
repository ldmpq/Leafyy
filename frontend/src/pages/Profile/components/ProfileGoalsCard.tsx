export default function ProfileGoalsCard({ current, target }: { current: number; target: number }) {
  return (
    <div className="bg-surface rounded-[2rem] p-8 shadow-sm border border-line">
      <h3 className="text-lg font-bold text-main mb-4">Mục tiêu ôn hôm nay (UTC)</h3>
      <p className="text-brand font-bold">{current} / {target} từ</p>
      <progress className="w-full" aria-label="Mục tiêu ôn" value={Math.min(current, target)} max={target} />
    </div>
  );
}
