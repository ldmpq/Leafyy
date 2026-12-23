import { GraduationCap, Flame } from 'lucide-react';

interface ProfileUserCardProps {
  user: { currentHskLevel?: number; targetHskLevel?: number; avatar?: string } | null;
  userName: string;
  mastery?: number;
  streak?: number;
}

export default function ProfileUserCard({
  user, userName, mastery, streak
}: ProfileUserCardProps) {

  const currentHskDisplay = user?.currentHskLevel !== undefined && user?.currentHskLevel !== null ? (user.currentHskLevel === 0 ? 'Beginner' : `HSK ${user.currentHskLevel}`) : '--';
  const targetHskDisplay = user?.targetHskLevel ? `HSK ${user.targetHskLevel}` : '--';

  return (
    <div className="bg-surface rounded-[2rem] p-8 shadow-sm border border-line flex flex-col items-center">
      <div className="relative mb-4">
        {user?.avatar ? (
          <img src={user.avatar} alt="Avatar" className="w-24 h-24 rounded-full object-cover border-4 border-brand/20 shadow-sm" />
        ) : (
          <span aria-hidden="true" className="grid place-items-center w-24 h-24 rounded-full bg-brand/10 text-brand text-3xl">{userName.charAt(0)}</span>
        )}
      </div>
      <h2 className="text-2xl font-bold text-main mb-1">{userName}</h2>

      <div className="flex w-full gap-4 mb-8">
        <div className="flex-1 bg-app rounded-2xl p-4 flex flex-col items-center justify-center border border-line">
          <span className="text-[10px] font-bold text-sub uppercase tracking-widest mb-1">Hiện tại</span>
          <span className="text-lg font-bold text-brand">{currentHskDisplay}</span>
        </div>
        <div className="flex-1 bg-app rounded-2xl p-4 flex flex-col items-center justify-center border border-line">
          <span className="text-[10px] font-bold text-sub uppercase tracking-widest mb-1">Mục tiêu</span>
          <span className="text-lg font-bold text-main">{targetHskDisplay}</span>
        </div>
      </div>

      <div className="flex w-full gap-8 border-t border-line pt-8">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <GraduationCap className="w-4 h-4 text-sub" />
            <span className="text-xs font-bold text-sub">Từ đã thành thạo</span>
          </div>
          <div className="flex items-end gap-1 mb-2">
            <span className="text-3xl font-bold text-main leading-none">{mastery ?? '—'}</span>
          </div>
        </div>

        <div className="flex-1 border-l border-line pl-8">
          <div className="flex items-center gap-2 mb-2">
            <Flame className="w-4 h-4 text-orange-400" />
            <span className="text-xs font-bold text-sub">Chuỗi ngày</span>
          </div>
          <div className="flex items-end gap-1 mb-1">
            <span className="text-3xl font-bold text-main leading-none">{streak ?? '—'}</span>
            <span className="text-sm font-bold text-sub mb-0.5">d</span>
          </div>
          <span className="text-[10px] text-sub font-bold tracking-wide">Keep it up!</span>
        </div>
      </div>
    </div>
  );
}
