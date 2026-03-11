import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex flex-col">
      <header className="bg-gradient-to-r from-[#001f3f] to-[#003366] shadow-2xl">
        <div className="max-w-7xl mx-auto px-6 py-5 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="bg-white rounded-full p-3 shadow-lg">
              <svg width="60" height="60" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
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
            <h1 className="text-4xl font-extrabold text-white tracking-wider">CivicEye</h1>
          </div>

          <nav className="flex gap-6">
            <Link href="/login" className="text-white text-lg font-medium hover:text-cyan-300 transition">
              تسجيل الدخول
            </Link>
            <Link href="/register" className="bg-cyan-400 text-[#001f3f] px-8 py-3 rounded-full font-bold text-lg shadow-lg hover:bg-cyan-300 hover:scale-105 transition transform">
              إنشاء حساب
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 py-20 text-center">
        <h2 className="text-6xl font-black text-[#001f3f] mb-6 leading-tight">
          منصة بلاغات المواطنين<br/>الذكية في مصر
        </h2>
        <p className="text-2xl text-gray-700 mb-12 max-w-3xl">
          صوّر أي مشكلة في الشارع.. الذكاء الاصطناعي هيحددها.. ويوصلها للجهة المسئولة فورًا
        </p>

        <div className="grid md:grid-cols-3 gap-10 max-w-5xl mt-16">
          {[
            { num: "1", title: "صوّر المشكلة", desc: "حفرة، قمامة، عامود مطفي، حريق..." },
            { num: "2", title: "الذكاء الاصطناعي يحلل", desc: "يكتشف نوع المشكلة تلقائيًا" },
            { num: "3", title: "تابع الحل لحظة بلحظة", desc: "من البلاغ للتأكيد النهائي" }
          ].map((item) => (
            <div key={item.num} className="bg-white p-10 rounded-2xl shadow-2xl hover:shadow-3xl transition transform hover:-translate-y-3">
              <div className="text-6xl font-black text-cyan-500 mb-4">{item.num}</div>
              <h3 className="text-2xl font-bold text-[#001f3f] mb-3">{item.title}</h3>
              <p className="text-gray-600 text-lg">{item.desc}</p>
            </div>
          ))}
        </div>
      </main>

          <footer className="bg-[#001f3f] text-white py-8 px-6 text-lg relative">
              <div className="max-w-7xl mx-auto flex justify-center items-center">
                  <p>CivicEye © 2026 - منصة وطنية لخدمة المواطن المصري</p>
              </div>
              {/* الباب السري لصفحة الموظفين (Easter Egg) */}
              <Link
                  href="/admin/login"
                  className="absolute bottom-8 left-24 opacity-40 hover:opacity-100 transition-opacity duration-300"
                  title="دخول الإدارة"
              >
                  <svg className="w-6 h-6 text-gray-400 hover:text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
              </Link>
          </footer>
    </div>
  );
}