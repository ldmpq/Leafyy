import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function ForgotPassword() {
  return (
    <div className="min-h-screen flex flex-col bg-app font-sans transition-colors duration-300">
      {/* Header tối giản */}
      <header className="w-full p-6 flex justify-between items-center absolute top-0">
        <Link to="/" className="text-2xl font-bold text-brand tracking-tight">
          Leafyy
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-surface p-8 md:p-10 rounded-[2rem] shadow-[0_4px_20px_rgb(0,0,0,0.02)] border border-line animate-fade-in">

          <div className="text-center">
            <h1 className="text-2xl md:text-3xl font-bold text-main mb-2">Quên mật khẩu?</h1>
            <p className="text-sub text-sm">
              Leafyy chưa hỗ trợ đặt lại mật khẩu qua email.
            </p>
          </div>

          <div className="mt-8 text-center">
            <Link to="/login" className="inline-flex items-center gap-2 text-sm font-bold text-sub hover:text-brand transition-colors">
              <ArrowLeft className="w-4 h-4" />
              Quay lại trang Đăng nhập
            </Link>
          </div>

        </div>
      </main>
    </div>
  );
}
