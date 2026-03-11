"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLogin() {
    const [id, setId] = useState("");
    const [pass, setPass] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const login = async () => {
        if (!id || !pass) {
            setError("يرجى إدخال الرقم القومي أو البريد الإلكتروني وكلمة المرور");
            return;
        }

        setError("");
        setLoading(true);

        // 🧠 اللقطة الذكية: لو فيها @ نبعتها كـ email، لو مفيهاش نبعتها كـ nationalId
        const payload = id.includes('@')
            ? { email: id, password: pass }
            : { nationalId: id, password: pass };

        try {
            const res = await fetch("http://localhost:5000/api/auth/admin-login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('token', data.token);
                localStorage.setItem('adminDept', data.department || '');
                localStorage.setItem('adminCity', data.city || '');
                localStorage.setItem('adminRole', data.role || '');
                localStorage.setItem('adminName', data.fullName || '');

                if (data.role === 'technician') {
                    window.location.href = '/technician';
                } else if (data.role === 'superadmin') {
                    window.location.href = '/superadmin/dashboard';
                } else {
                    window.location.href = '/admin/dashboard';
                }
            } else {
                setError(data.message || "بيانات الدخول غير صحيحة");
            }
        } catch (err) {
            setError("خطأ في الاتصال بالسيرفر");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 to-black flex items-center justify-center px-6">
            <div className="bg-white rounded-3xl shadow-2xl p-12 max-w-2xl w-full">
                <div className="text-center mb-10">
                    <h1 className="text-5xl font-black text-[#001f3f] mb-4">لوحة تحكم الجهات الحكومية</h1>
                    <p className="text-xl text-gray-600">CivicEye – نظام بلاغات المواطنين الذكي</p>
                </div>

                {error && <div className="bg-red-100 border border-red-500 text-red-700 p-4 rounded-xl mb-6 text-center font-bold">{error}</div>}

                <div className="space-y-8">
                    <input
                        type="text"
                        placeholder="رقم قومي الموظف"
                        value={id}
                        onChange={(e) => setId(e.target.value)}
                        className="w-full p-5 border-2 rounded-xl text-lg focus:border-[#001f3f] text-right"
                    />
                    <input
                        type="password"
                        placeholder="كلمة المرور"
                        value={pass}
                        onChange={(e) => setPass(e.target.value)}
                        className="w-full p-5 border-2 rounded-xl text-lg focus:border-[#001f3f] text-right"
                    />

                    <button
                        onClick={login}
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-[#001f3f] to-[#003366] text-white py-6 rounded-2xl font-bold text-2xl hover:shadow-2xl transform hover:scale-105 transition disabled:opacity-70"
                    >
                        {loading ? "جاري التحقق..." : "تسجيل الدخول كأدمن"}
                    </button>
                </div>
            </div>
        </div>
    );
}