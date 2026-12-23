interface CurrentCourseWidgetProps {
  mastered: { count: number };
  onExplore: () => void;
}

export default function CurrentCourseWidget({ mastered, onExplore }: CurrentCourseWidgetProps) {
  return (
    <section className="lg:col-span-8 rounded-3xl bg-surface border border-line p-8">
      <h2 className="font-bold text-lg text-main">Tiến độ học tập</h2>
      <p className="text-sub my-6">{mastered.count} từ đã thành thạo</p>
      <button onClick={onExplore} className="font-bold text-brand">Xem chi tiết</button>
    </section>
  );
}
