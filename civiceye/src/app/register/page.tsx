"use client";
import Link from "next/link";
import { useState } from "react";

export default function RegisterPage() {
  
    const [fullName, setFullName] = useState('');
    const [nationalId, setNationalId] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [idCardFront, setIdCardFront] = useState<File | null>(null);
    const [idCardBack, setIdCardBack] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const handleRegister = async (e) => {
        e.preventDefault();

        if (password !== confirmPassword) {
            setError('كلمة المرور وتأكيدها غير متطابقين');
            return;
        }

        if (!idCardFront || !idCardBack) {
            setError('يرجى رفع صورة البطاقة (الوجه والظهر)');
            return;
        }

        setLoading(true);
        setError('');

        const formData = new FormData();
        formData.append('fullName', fullName);
        formData.append('nationalId', nationalId);
        formData.append('phone', phone);
        formData.append('email', email);
        formData.append('password', password);
        formData.append('idCardFront', idCardFront);
        formData.append('idCardBack', idCardBack);

        try {
            const res = await fetch('http://localhost:5000/api/auth/register', {
                method: 'POST',
                body: formData,
            });

            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('token', data.token);
                alert('تم إنشاء الحساب بنجاح! جاري التحويل للوحة التحكم');
                window.location.href = '/dashboard'; // غيّر لمسار داشبورد المواطن
            } else {
                alert(data.message || 'حدث خطأ أثناء التسجيل');
            }
        } catch (err) {
            setError('خطأ في الاتصال بالسيرفر');
        } finally {
            setLoading(false);
        }
    };
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white flex items-center justify-center px-6 py-10">
      <div className="w-full max-w-2xl">
        {/* اللوجو */}
        <div className="flex justify-center mb-8">
          <div className="bg-white rounded-full p-4 shadow-2xl">
            <svg width="90" height="90" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
              <circle cx="60" cy="60" r="58" fill="none" stroke="#001f3f" strokeWidth="5"/>
              <circle cx="60" cy="60" r="45" fill="#001f3f"/>
              <circle cx="60" cy="60" r="28" fill="white"/>
              <circle cx="60" cy="60" r="16" fill="#001f3f"/>
              <circle cx="60" cy="54" r="9" fill="white"/>
              <path d="M52 42 Q60 36 68 42 L70 50 L67 68 L53 68 L50 50 Z" fill="#e63946" opacity="0.9"/>
              <path d="M56 48 L64 48 L64 55 L56 55 Z" fill="#f1faee"/>
              <path d="M58 50 L62 50 L62 53 L58 53 Z" fill="#e63946"/>
            </svg>
          </div>
        </div>

        <div className="bg-white rounded-3xl shadow-2xl p-10">
          <h2 className="text-3xl font-bold text-center text-[#001f3f] mb-8">
            إنشاء حساب مواطن جديد
          </h2>

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-6 py-4 rounded-xl mb-6 text-center font-bold">
              {error}
            </div>
          )}

                  <form className="space-y-8">
                      <div>
                          <label className="block text-lg font-bold mb-3 text-[#001f3f]">الاسم الرباعي</label>
                          <input
                              type="text"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder="اكتب اسمك الرباعي"
                              required
                              className="w-full p-4 rounded-2xl border-4 border-[#001f3f] text-lg focus:border-[#003366]"
                          />
                      </div>

                      <div>
                          <label className="block text-lg font-bold mb-3 text-[#001f3f]">(14 رقم) الرقم القومي</label>
                          <input
                              type="text"
                              value={nationalId}
                              onChange={(e) => setNationalId(e.target.value)}
                              placeholder="أدخل الرقم القومي"
                              maxLength={14}
                              required
                              className="w-full p-4 rounded-2xl border-4 border-[#001f3f] text-lg focus:border-[#003366]"
                          />
                      </div>

                      <div>
                          <label className="block text-lg font-bold mb-3 text-[#001f3f]">(010)XXXXXXXXX رقم الموبايل</label>
                          <input
                              type="tel"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="أدخل رقم الموبايل"
                              required
                              className="w-full p-4 rounded-2xl border-4 border-[#001f3f] text-lg focus:border-[#003366]"
                          />
                      </div>

                      <div>
                          <label className="block text-lg font-bold mb-3 text-[#001f3f]">البريد الإلكتروني</label>
                          <input
                              type="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="أدخل البريد الإلكتروني"
                              required
                              className="w-full p-4 rounded-2xl border-4 border-[#001f3f] text-lg focus:border-[#003366]"
                          />
                      </div>

                      <div>
                          <label className="block text-lg font-bold mb-3 text-[#001f3f]">كلمة المرور (6 أحرف على الأقل)</label>
                          <input
                              type="password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="أدخل كلمة المرور"
                              required
                              className="w-full p-4 rounded-2xl border-4 border-[#001f3f] text-lg focus:border-[#003366]"
                          />
                      </div>

                      <div>
                          <label className="block text-lg font-bold mb-3 text-[#001f3f]">تأكيد كلمة المرور</label>
                          <input
                              type="password"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder="أعد كتابة كلمة المرور"
                              required
                              className="w-full p-4 rounded-2xl border-4 border-[#001f3f] text-lg focus:border-[#003366]"
                          />
                      </div>

                      {/* صورة البطاقة وجه */}
                      <div>
                          <label className="block text-lg font-bold mb-3 text-[#001f3f]">صورة البطاقة (الوجه) - إجباري</label>
                          <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => setIdCardFront(e.target.files?.[0] || null)}
                              required
                              className="w-full p-4 rounded-2xl border-4 border-[#001f3f] text-lg file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[#001f3f] file:text-white hover:file:bg-[#003366]"
                          />
                          {idCardFront && <p className="mt-2 text-green-600">تم اختيار: {idCardFront.name}</p>}
                      </div>

                      {/* صورة البطاقة ظهر */}
                      <div>
                          <label className="block text-lg font-bold mb-3 text-[#001f3f]">صورة البطاقة (الظهر) - إجباري</label>
                          <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => setIdCardBack(e.target.files?.[0] || null)}
                              required
                              className="w-full p-4 rounded-2xl border-4 border-[#001f3f] text-lg file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[#001f3f] file:text-white hover:file:bg-[#003366]"
                          />
                          {idCardBack && <p className="mt-2 text-green-600">تم اختيار: {idCardBack.name}</p>}
                      </div>

                      {/* زرار إنشاء الحساب */}
                      <button
                          onClick={handleRegister}
                          disabled={loading}
                          className="w-full bg-gradient-to-r from-[#001f3f] to-[#003366] text-white py-5 rounded-xl font-bold text-xl hover:shadow-2xl transform hover:scale-105 transition disabled:opacity-70 mt-8"
                      >
                          {loading ? 'جاري إنشاء الحساب...' : 'إنشاء الحساب'}
                      </button>
                  </form>

                  <p className="text-center mt-8 text-gray-600">
                      لديك حساب بالفعل؟{" "}
                      <Link href="/login" className="text-cyan-600 font-bold hover:underline">
                          تسجيل الدخول
                      </Link>
                  </p>
            

          
        </div>
      </div>
    </div>
  );
}