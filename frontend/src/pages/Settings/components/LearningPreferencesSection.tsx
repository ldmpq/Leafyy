import { useState } from 'react';
import { Volume2, ChevronDown } from 'lucide-react';
import { useAuthStore } from '../../../shared/store/authStore';
import { playbackSpeeds, readAudioPreferences, saveAudioPreferences } from '../../../shared/store/audioPreferences';

export default function LearningPreferencesSection() {
  const user = useAuthStore(state => state.user);
  const minutes = user && 'dailyGoal' in user ? user.dailyGoal : undefined;
  return (
    <div className="bg-surface rounded-[24px] p-8 shadow-[0_4px_20px_rgb(0,0,0,0.02)] border border-line space-y-6">
      <h2 className="text-lg font-bold text-main mb-2">Thiết lập học tập</h2>
      <div>
        <h3 className="text-sm font-bold text-main">Mục tiêu hàng ngày của tài khoản</h3>
        <p className="text-xs text-sub">{typeof minutes === 'number' && Number.isSafeInteger(minutes) && minutes > 0
          ? `${minutes} phút mỗi ngày` : 'Chưa có dữ liệu mục tiêu.'}</p>
      </div>
      <div>
        <h3 className="text-sm font-bold text-main">Tốc độ ôn tập</h3>
        <p className="text-xs text-sub">Chưa hỗ trợ tùy chỉnh khoảng cách giữa các lần ôn.</p>
      </div>
      {user?.id != null
        ? <AudioSettings key={user.id} userId={user.id} />
        : <p className="text-sub">Cần thông tin tài khoản để lưu cài đặt âm thanh.</p>}
    </div>
  );
}

function AudioSettings({ userId }: { userId: string | number }) {
  const [audio, setAudio] = useState(() => readAudioPreferences(userId));
  const [failed, setFailed] = useState(false);
  function update(next: typeof audio) {
    const saved = saveAudioPreferences(userId, next);
    if (saved) setAudio(next);
    setFailed(!saved);
  }

  return (
    <div className="space-y-4 pt-1">
      <h3 className="text-sm font-bold text-main flex items-center gap-2"><Volume2 className="w-4 h-4 text-brand" />Cài đặt âm thanh</h3>
      <p className="text-xs text-sub">Chỉ lưu cho tài khoản này trên trình duyệt hiện tại. Cần trình duyệt hỗ trợ đọc tiếng Trung.</p>
      <label className="flex items-center justify-between text-sm text-main">
        Tự động phát âm khi lật thẻ từ
        <input type="checkbox" checked={audio.autoplay} onChange={e => update({ ...audio, autoplay: e.target.checked })} className="accent-brand" />
      </label>
      <label className="flex items-center justify-between text-sm text-main">
        Tốc độ phát lại
        <span className="relative">
          <select value={audio.speed} onChange={e => update({ ...audio, speed: Number(e.target.value) })} className="appearance-none bg-app border border-line text-main text-sm font-medium rounded-xl px-4 py-2 pr-10">
            {playbackSpeeds.map(speed => <option key={speed} value={speed}>{speed}x</option>)}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sub pointer-events-none" />
        </span>
      </label>
      {failed && <p role="alert">Không thể lưu cài đặt âm thanh trên trình duyệt này.</p>}
    </div>
  );
}
