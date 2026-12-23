import { useNavigate } from 'react-router-dom';

interface ProfileActivitiesProps {
  activities: { date: string; words: number }[];
}

export default function ProfileActivities({ activities }: ProfileActivitiesProps) {
  const navigate = useNavigate();

  return (
    <div className="bg-surface rounded-[2rem] p-8 shadow-sm border border-line flex flex-col">
      <h3 className="text-xl font-bold text-main mb-6">Ôn tập trong 90 ngày (UTC)</h3>
      
      {activities.length > 0 ? (
        <div className="space-y-6 relative before:absolute before:inset-0 before:ml-2 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-line before:to-transparent">
          {activities.map(act => (
              <div key={act.date} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                <div className="flex items-center justify-center w-3 h-3 rounded-full border-2 border-surface bg-brand shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2"></div>
                <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-4 rounded-xl border border-line bg-app shadow-sm">
                  <time className="text-[10px] font-bold text-sub uppercase tracking-wide block mb-1">{act.date}</time>
                  <div className="text-sm font-bold text-main">{act.words} từ khác nhau</div>
                </div>
              </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center mt-6">
          <p className="text-sm text-sub font-medium">Chưa có lượt ôn trong 90 ngày qua.</p>
          <button onClick={() => navigate('/library')} className="mt-4 px-5 py-2.5 bg-brand/10 text-brand rounded-xl text-sm font-bold transition-colors hover:bg-brand/20">Bắt đầu học ngay</button>
        </div>
      )}
    </div>
  );
}
