"use client";

import { useState, useEffect } from "react";

// واجهة البلاغ
interface Report {
    _id: string; type: string; location: string; description: string; imageUrl?: string; status: string; priority: string; citizenFeedback?: string;
    citizenPhone?: string; // ضفنا رقم المواطن
    lat?: number;         // خط العرض للـ GPS
    lng?: number;         // خط الطول للـ GPS
}

export default function TechnicianApp() {
    const [tasks, setTasks] = useState<Report[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedTask, setSelectedTask] = useState<Report | null>(null);
    
    // States لرفع الصورة
    const [proofImage, setProofImage] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [consumedMaterials, setConsumedMaterials] = useState("");

    // جلب المهام (لغرض الديمو هنجيب كل المهام اللي تحت التنفيذ أو المرتجعة)
    const fetchTasks = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem('token');

            // لو مفيش توكن، نرجعه لصفحة الدخول
            if (!token) {
                window.location.href = '/admin/login';
                return;
            }

            // بنكلم المسار الجديد اللي بيجيب مهام الفني ده بس، وبنبعت التوكن في الهيدر
            const res = await fetch("http://localhost:5000/api/reports/tech/my-tasks", {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (res.ok) {
                const data: Report[] = await res.json();
                setTasks(data); // الداتا جاية متفلترة وجاهزة من الباك إند
            } else {
                console.error("فشل في جلب المهام");
            }
        } catch (error) {
            console.error("خطأ في جلب المهام", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTasks();
    }, []);

    // دالة إتمام المهمة ورفع صورة الإثبات
    const handleCompleteTask = async () => {
        if (!proofImage || !selectedTask) {
            alert("يجب إرفاق صورة الإثبات أولاً!");
            return;
        }

        setIsSubmitting(true);
        const formData = new FormData();
        formData.append("image", proofImage);
        formData.append("consumedMaterials", consumedMaterials);

        try {
            const res = await fetch(`http://localhost:5000/api/reports/${selectedTask._id}/tech-complete`, {
                method: "POST",
                body: formData, // بنبعت الصورة للباك إند
            });

            if (res.ok) {
                alert("تم رفع الإثبات بنجاح! في انتظار تأكيد المواطن.");
                setSelectedTask(null);
                setProofImage(null);
                fetchTasks(); // تحديث القائمة
            } else {
                alert("حدث خطأ أثناء رفع الدليل");
            }
        } catch (error) {
            alert("خطأ في الاتصال بالسيرفر");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        // تصميم Mobile-First (هيبان زي التطبيق في نص الشاشة لو اتفتح من اللاب توب)
        <div className="min-h-screen bg-gray-100 flex justify-center font-cairo" dir="rtl">
            <div className="w-full max-w-md bg-white min-h-screen shadow-2xl relative">
                
                {/* هيدر التطبيق */}
                <header className="bg-[#001f3f] text-white p-6 rounded-b-3xl shadow-lg sticky top-0 z-10">
                    <div className="flex justify-between items-center mb-2">
                        <h1 className="text-2xl font-black flex items-center gap-2">
                            <span className="text-3xl">👷‍♂️</span> مهامي الميدانية
                        </h1>
                        <div className="bg-yellow-500 text-[#001f3f] w-10 h-10 rounded-full flex items-center justify-center font-bold text-xl">
                            {tasks.length}
                        </div>
                    </div>
                    <p className="text-sm text-gray-300">توثيق الأعمال وإرفاق الأدلة المصورة</p>
                </header>

                <main className="p-6 pb-24">
                    {loading ? (
                        <div className="text-center py-20">
                            <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-[#001f3f] mx-auto mb-4"></div>
                            <p className="font-bold text-gray-500">جاري تحميل المهام...</p>
                        </div>
                    ) : tasks.length === 0 ? (
                        <div className="text-center py-32">
                            <span className="text-7xl mb-4 block">☕</span>
                            <h2 className="text-2xl font-black text-gray-700">لا توجد مهام حالياً</h2>
                            <p className="text-gray-500 mt-2">عمل رائع! لقد أنهيت جميع التكليفات.</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {tasks.map(task => (
                                <div key={task._id} className={`p-5 rounded-2xl border-2 shadow-sm ${task.status === 'reopened' ? 'border-red-500 bg-red-50' : 'border-gray-200 bg-white'}`}>
                                    <div className="flex justify-between items-start mb-4">
                                        <h3 className="font-black text-xl text-[#001f3f]">{task.type}</h3>
                                        {task.status === 'reopened' ? (
                                            <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded-full animate-pulse">مرفوض من المواطن</span>
                                        ) : (
                                            <span className="bg-blue-100 text-blue-800 text-xs font-bold px-3 py-1 rounded-full">مهمة جديدة</span>
                                        )}
                                    </div>
                                    
                                    <p className="text-gray-600 text-sm mb-2"><span className="font-bold">📍 الموقع:</span> {task.location}</p>
                                    <p className="text-gray-600 text-sm mb-4"><span className="font-bold">📝 الوصف:</span> {task.description}</p>

                                    {/* أزرار التواصل والتوجيه السريع */}
                                    <div className="flex gap-2 mb-4">
                                        {task.citizenPhone && (
                                            <a href={`tel:${task.citizenPhone}`} className="flex-1 bg-green-100 text-green-800 py-2 rounded-lg text-sm font-bold text-center hover:bg-green-200 transition flex justify-center items-center gap-2 border border-green-200">
                                                <span>📞</span> اتصال بالمواطن
                                            </a>
                                        )}

                                        {task.lat && task.lng && (
                                            <a href={`https://www.google.com/maps/dir/?api=1&destination=${task.lat},${task.lng}`} target="_blank" rel="noopener noreferrer" className="flex-1 bg-blue-100 text-blue-800 py-2 rounded-lg text-sm font-bold text-center hover:bg-blue-200 transition flex justify-center items-center gap-2 border border-blue-200">
                                                <span>🧭</span> توجيه بالخريطة
                                            </a>
                                        )}
                                    </div>

                                    {task.status === 'reopened' && task.citizenFeedback && (
                                        <div className="mb-4 p-3 bg-white border border-red-200 rounded-lg">
                                            <p className="text-red-700 text-xs font-bold mb-1">سبب رفض المواطن:</p>
                                            <p className="text-gray-800 text-sm">"{task.citizenFeedback}"</p>
                                        </div>
                                    )}

                                    <button 
                                        onClick={() => setSelectedTask(task)}
                                        className="w-full bg-[#001f3f] text-white font-bold py-3 rounded-xl hover:bg-cyan-700 transition flex justify-center items-center gap-2"
                                    >
                                        <span className="text-xl">📸</span> إتمام وتوثيق العمل
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </main>

                {/* مودال رفع الإثبات */}
                {selectedTask && (
                    <div className="fixed inset-0 bg-black/80 z-50 flex flex-col justify-end">
                        <div className="bg-white w-full max-w-md mx-auto rounded-t-3xl p-6 animate-in slide-in-from-bottom-full duration-300">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-2xl font-black text-[#001f3f]">دليل إتمام المهمة</h3>
                                <button onClick={() => {setSelectedTask(null); setProofImage(null);}} className="text-gray-500 hover:text-red-500 text-2xl">✕</button>
                            </div>
                            
                            {selectedTask.imageUrl && (
                                <div className="mb-6">
                                    <p className="text-sm font-bold text-gray-500 mb-2">صورة بلاغ المواطن (للمطابقة):</p>
                                    <img src={selectedTask.imageUrl} alt="صورة المواطن" className="w-full h-32 object-cover rounded-xl border-2 border-gray-200" />
                                </div>
                            )}

                            <div className="border-2 border-dashed border-cyan-500 rounded-xl p-6 text-center mb-6 bg-cyan-50">
                                <p className="font-bold text-[#001f3f] mb-4">التقط صورة للعمل بعد الانتهاء منه</p>
                                <div className="flex gap-4">
                                    {/* زر الكاميرا اللي ظبطناه */}
                                    <input type="file" accept="image/*" capture="environment" onChange={(e) => setProofImage(e.target.files?.[0] || null)} className="hidden" id="proof-camera" />
                                    <label htmlFor="proof-camera" className="flex-1 cursor-pointer bg-[#001f3f] text-white py-4 rounded-xl font-bold flex flex-col items-center gap-2 shadow-md">
                                        <span className="text-3xl">📷</span> الكاميرا
                                    </label>

                                    <input type="file" accept="image/*" onChange={(e) => setProofImage(e.target.files?.[0] || null)} className="hidden" id="proof-gallery" />
                                    <label htmlFor="proof-gallery" className="flex-1 cursor-pointer bg-white border-2 border-[#001f3f] text-[#001f3f] py-4 rounded-xl font-bold flex flex-col items-center gap-2">
                                        <span className="text-3xl">🖼️</span> المعرض
                                    </label>
                                </div>
                                {proofImage && <p className="mt-4 text-green-600 font-bold text-sm">✅ تم اختيار الصورة بنجاح</p>}
                            </div>

                            <div className="mb-6">
                                <label className="block text-[#001f3f] font-bold mb-2">الخامات المستهلكة من العهدة (إجباري):</label>
                                <textarea
                                    className="w-full p-4 border-2 border-gray-300 rounded-xl bg-gray-50 focus:border-cyan-500 outline-none transition"
                                    rows={2}
                                    placeholder="مثال: تم استخدام 2 متر مواسير بلاستيك ومحبس 4 بوصة..."
                                    value={consumedMaterials}
                                    onChange={(e) => setConsumedMaterials(e.target.value)}
                                    required
                                ></textarea>
                            </div>

                            <button 
                                onClick={handleCompleteTask}
                                disabled={isSubmitting || !proofImage}
                                className="w-full bg-green-600 text-white font-black text-xl py-4 rounded-xl disabled:opacity-50 hover:bg-green-700 transition"
                            >
                                {isSubmitting ? "جاري الرفع..." : "إرسال الإثبات للإدارة"}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}