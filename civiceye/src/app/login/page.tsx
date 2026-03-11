"use client";
import Link from "next/link";
import { useState } from "react";

export default function LoginPage() {
    const [nationalId, setNationalId] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const res = await fetch('http://localhost:5000/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nationalId, password }),
            });

            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('token', data.token);
                alert('تم تسجيل الدخول بنجاح! جاري التحويل للوحة التحكم');
                window.location.href = '/dashboard'; // غيّر ده لمسار داشبورد المواطن عندك (مثل /citizen أو /home)
            } else {
                setError(data.message || 'الرقم القومي أو كلمة المرور غير صحيح');
            }
        } catch (err) {
            setError('خطأ في الاتصال بالسيرفر، تأكد إن الباك شغال');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white flex items-center justify-center px-6">
            <div className="w-full max-w-md">
                {/* اللوجو */}
                <div className="flex justify-center mb-10">
                    <div className="bg-white rounded-full p-4 shadow-xl">
                        <svg width="80" height="80" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
                            <circle cx="60" cy="60" r="58" fill="none" stroke="#001f3f" strokeWidth="5" />
                            <circle cx="60" cy="60" r="45" fill="#001f3f" />
                            <circle cx="60" cy="60" r="28" fill="white" />
                            <circle cx="60" cy="60" r="16" fill="#001f3f" />
                            <circle cx="60" cy="54" r="9" fill="white" />
                            <path d="M52 42 Q60 36 68 42 L70 50 L67 68 L53 68 L50 50 Z" fill="#e63946" opacity="0.9" />
                            <path d="M56 48 L64 48 L64 55 L56 55 Z" fill="#f1faee" />
                            <path d="M58 50 L62 50 L62 53 L58 53 Z" fill="#e63946" />
                        </svg>
                    </div>
                </div>

                <div className="bg-white rounded-3xl shadow-2xl p-10">
                    <h2 className="text-3xl font-bold text-center text-[#001f3f] mb-8">
                        تسجيل الدخول
                    </h2>

                    {error && (
                        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-xl mb-6 text-center font-bold">
                            {error}
                        </div>
                    )}

                    <form className="space-y-6" onSubmit={handleLogin}>
                        <div>
                            <label className="block text-lg font-medium text-gray-700 mb-2">
                                الرقم القومي
                            </label>
                            <input
                                type="text"
                                value={nationalId}
                                onChange={(e) => setNationalId(e.target.value)}
                                placeholder="أدخل الرقم القومي (14 رقم)"
                                className="w-full px-5 py-4 border-2 border-gray-300 rounded-xl focus:border-cyan-500 focus:outline-none text-lg"
                                maxLength={14}
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-lg font-medium text-gray-700 mb-2">
                                كلمة المرور
                            </label>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full px-5 py-4 border-2 border-gray-300 rounded-xl focus:border-cyan-500 focus:outline-none text-lg"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-gradient-to-r from-[#001f3f] to-[#003366] text-white py-5 rounded-xl font-bold text-xl hover:shadow-xl transform hover:scale-105 transition disabled:opacity-70"
                        >
                            {loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
                        </button>
                    </form>

                    <p className="text-center mt-8 text-gray-600">
                        ليس لديك حساب؟{" "}
                        <Link href="/register" className="text-cyan-600 font-bold hover:underline">
                            إنشاء حساب جديد
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}