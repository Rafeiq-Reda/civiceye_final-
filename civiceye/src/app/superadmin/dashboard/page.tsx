"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { jsPDF } from "jspdf";
import { toPng } from "html-to-image";

const DynamicMap = dynamic(() => import("./SuperAdminMap"), { ssr: false });
const DynamicHeatmap = dynamic(() => import("./HeatmapLayer"), { ssr: false });

interface Report {
    _id: string; type: string; createdAt: string; status: "new" | "inprogress" | "solved" | "rejected"; priority: string; department?: string; lat: number; lng: number; city: string;
}

interface AdminUser {
    _id: string; fullName: string; nationalId: string; phone: string; department: string; city: string; createdAt: string;
}

// 📢 واجهة الإشعارات
interface AlertMsg {
    _id: string; title: string; message: string; type: "warning" | "info"; createdAt: string; senderName: string;
}

const allCities = ['المنصورة', 'طلخا', 'ميت غمر', 'السنبلاوين', 'بلقاس', 'دكرنس', 'أجا', 'شربين', 'المنزلة', 'المطرية', 'منية النصر', 'نبروه', 'جمصة', 'الكردي', 'ميت سلسيل', 'بني عبيد', 'تمي الأمديد', 'الجمالية', 'محلة دمنة'];

export default function SuperAdminDashboard() {
    const router = useRouter();
    const [adminName, setAdminName] = useState("جاري التحميل...");
    const [loading, setLoading] = useState(true);
    const [reports, setReports] = useState<Report[]>([]);
    const [globalCity, setGlobalCity] = useState("all"); 

    const [activeTab, setActiveTab] = useState<"overview" | "heatmap" | "oversight" | "mayors" | "employees" | "alerts">("overview");

    const [adminsList, setAdminsList] = useState<AdminUser[]>([]);
    const [newAdmin, setNewAdmin] = useState({ fullName: "", nationalId: "", phone: "", email: "", password: "", department: "", city: "" });
    const [isAdding, setIsAdding] = useState(false);

    const [isExporting, setIsExporting] = useState(false);

    // 📢 States الإنذارات
    const [alertsHistory, setAlertsHistory] = useState<AlertMsg[]>([]);
    const [alertType, setAlertType] = useState<"warning" | "info">("warning");
    const [alertTitle, setAlertTitle] = useState("");
    const [alertMessage, setAlertMessage] = useState("");
    const [isSendingAlert, setIsSendingAlert] = useState(false);
    const [successToast, setSuccessToast] = useState(""); // State للإشعار الأخضر الشيك

    // 🔥 الخيارات السيادية الجاهزة الموسعة
    const predefinedAlerts = [
        { title: "تحذير من البلاغات الكاذبة ⚠️", msg: "تهيب محافظة الدقهلية بالسادة المواطنين عدم إرسال بلاغات كاذبة تجنباً للمساءلة القانونية وحظر الحساب نهائياً." },
        { title: "تحديث وتطوير المنظومة ⚙️", msg: "سيتم إيقاف المنظومة اليوم من الساعة 12 منتصف الليل وحتى 2 صباحاً لأعمال التحديث والصيانة." },
        { title: "تحذير انتحال صفة 🕵️‍♂️", msg: "يرجى العلم أن الفنيين التابعين للمنظومة يحملون هويات رسمية، يرجى عدم التعامل مع أي شخص لا يحمل الهوية." },
        { title: "تحذير من تقلبات جوية ⛈️", msg: "نظراً لسوء الأحوال الجوية المتوقعة، نرجو من السادة المواطنين توخي الحذر والابتعاد عن أعمدة الإنارة واللوحات الإعلانية." },
        { title: "إغلاق وتحويلات مرورية 🚧", msg: "يرجى العلم أنه سيتم إغلاق بعض الطرق الرئيسية مؤقتاً لأعمال الرصف، وتم توفير تحويلات مرورية بديلة." },
        { title: "حملة صحية وقوافل طبية 🚑", msg: "تعلن المحافظة عن إطلاق قوافل طبية مجانية بجميع المراكز والقرى بدءاً من الغد، يرجى المتابعة." },
        { title: "تهنئة رسمية 🎉", msg: "يتقدم السيد المحافظ بخالص التهنئة لجميع أهالي المحافظة بمناسبة الأعياد القومية، كل عام وأنتم بخير." }
    ];

    const fetchData = async () => {
        try {
            const resReports = await fetch("http://localhost:5000/api/reports");
            const reportsData = await resReports.json();
            setReports(reportsData);

            const resAdmins = await fetch("http://localhost:5000/api/auth/admins");
            const adminsData = await resAdmins.json();
            setAdminsList(adminsData);

            const resAlerts = await fetch("http://localhost:5000/api/alerts");
            if (resAlerts.ok) {
                const alertsData = await resAlerts.json();
                setAlertsHistory(alertsData);
            }
        } catch (error) {
            console.error("خطأ", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const role = localStorage.getItem("adminRole");
        if (role !== "superadmin") {
            router.push("/admin/login");
            return;
        }
        setAdminName(localStorage.getItem("adminName") || "السيد المحافظ");
        fetchData();
    }, []);

    const logout = () => {
        localStorage.clear();
        router.push("/admin/login");
    };

    const handleAddAdmin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsAdding(true);
        try {
            const res = await fetch("http://localhost:5000/api/auth/add-admin", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(newAdmin)
            });
            const data = await res.json();
            if (res.ok) {
                alert("تم إضافة الموظف بنجاح للسيستم! 🚀");
                setNewAdmin({ fullName: "", nationalId: "", phone: "", email: "", password: "", department: "", city: "" });
                fetchData();
            } else {
                alert(data.message);
            }
        } catch (err) {
            alert("خطأ في الاتصال");
        } finally {
            setIsAdding(false);
        }
    };

    const handleDeleteAdmin = async (id: string, name: string) => {
        if (!confirm(`هل أنت متأكد من سحب صلاحيات المهندس: ${name}؟`)) return;
        try {
            const res = await fetch(`http://localhost:5000/api/auth/admin/${id}`, { method: "DELETE" });
            if (res.ok) {
                alert("تم سحب الصلاحيات بنجاح!");
                fetchData();
            }
        } catch (err) {
            alert("خطأ في الاتصال");
        }
    };

    // 🚀 دالة إرسال الإنذار المحسنة
    const handleSendAlert = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!alertTitle || !alertMessage) return alert("يرجى كتابة العنوان والنص!");
        setIsSendingAlert(true);
        try {
            const res = await fetch("http://localhost:5000/api/alerts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: alertTitle,
                    message: alertMessage,
                    type: alertType,
                    senderName: adminName
                })
            });
            
            if (res.ok) {
                // إظهار التوست الأخضر لمدة 4 ثواني
                setSuccessToast("✅ تم بث الإشعار بنجاح لجميع المواطنين!");
                setTimeout(() => setSuccessToast(""), 4000);
                
                setAlertTitle(""); 
                setAlertMessage("");
                // تحديث السجل فوراً
                fetchData(); 
            } else {
                alert("حدث خطأ من السيرفر أثناء الإرسال");
            }
        } catch (err) {
            console.error(err);
            alert("خطأ في الاتصال بالسيرفر، تأكد من تشغيل الباك إند!");
        } finally {
            setIsSendingAlert(false);
        }
    };

    // العمليات الحسابية
    const displayedReports = globalCity === "all" ? reports : reports.filter(r => r.city === globalCity);
    const today = new Date();
    const todayReports = displayedReports.filter(r => {
        const d = new Date(r.createdAt);
        return d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
    }).length;
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayReports = displayedReports.filter(r => {
        const d = new Date(r.createdAt);
        return d.getDate() === yesterday.getDate() && d.getMonth() === yesterday.getMonth() && d.getFullYear() === yesterday.getFullYear();
    }).length;
    const growthRate = yesterdayReports === 0 ? 100 : Math.round(((todayReports - yesterdayReports) / yesterdayReports) * 100);
    const validReports = displayedReports.filter(r => r.status !== "rejected");
    const solvedReports = validReports.filter(r => r.status === "solved").length;
    const completionRate = validReports.length === 0 ? 0 : Math.round((solvedReports / validReports.length) * 100);
    const delayedReports = validReports.filter(r => {
        if (r.status === "solved") return false;
        const diffTime = Math.abs(today.getTime() - new Date(r.createdAt).getTime());
        return Math.ceil(diffTime / (1000 * 60 * 60)) > 48;
    }).length;
    const activeEmergencies = validReports.filter(r =>
        (r.priority === "طارئ" || r.type.includes("حريق")) && (r.status === "new" || r.status === "inprogress")
    ).length;

    const deptConfig = [
        { id: 'fire', name: 'المطافئ والدفاع المدني', color: 'bg-red-600', textColor: 'text-red-600' },
        { id: 'city', name: 'مجلس المدينة (طرق ومرافق)', color: 'bg-[#001f3f]', textColor: 'text-[#001f3f]' },
        { id: 'electric', name: 'شركة الكهرباء', color: 'bg-yellow-500', textColor: 'text-yellow-600' },
        { id: 'drainage', name: 'الصرف الصحي ومياه الشرب', color: 'bg-cyan-600', textColor: 'text-cyan-600' },
        { id: 'cleaning', name: 'إدارة النظافة والتجميل', color: 'bg-green-600', textColor: 'text-green-600' }
    ];

    const departmentStats = deptConfig.map(dept => {
        const deptReports = validReports.filter(r => r.department === dept.id || r.department === (dept.id === 'fire' ? 'إطفاء' : ''));
        const total = deptReports.length;
        const solved = deptReports.filter(r => r.status === 'solved').length;
        const rate = total === 0 ? 0 : Math.round((solved / total) * 100);
        const delayed = deptReports.filter(r => {
            if (r.status === "solved") return false;
            const diffTime = Math.abs(today.getTime() - new Date(r.createdAt).getTime());
            return Math.ceil(diffTime / (1000 * 60 * 60)) > 48;
        }).length;

        let evaluation = "ممتاز";
        let evalColor = "bg-green-100 text-green-800 border-green-500";
        if (delayed > 5 || (rate < 50 && total > 0)) {
            evaluation = "تقصير شديد";
            evalColor = "bg-red-100 text-red-800 border-red-500";
        } else if (delayed > 0 || (rate < 75 && total > 0)) {
            evaluation = "يحتاج متابعة";
            evalColor = "bg-yellow-100 text-yellow-800 border-yellow-500";
        } else if (total === 0) {
            evaluation = "لا توجد بلاغات";
            evalColor = "bg-gray-100 text-gray-600 border-gray-400";
        }
        return { ...dept, total, solved, rate, delayed, evaluation, evalColor };
    });
    departmentStats.sort((a, b) => b.delayed - a.delayed || a.rate - b.rate);

    const cityStats = allCities.map(cityName => {
        const cReports = reports.filter(r => r.city === cityName && r.status !== "rejected");
        const total = cReports.length;
        const solved = cReports.filter(r => r.status === 'solved').length;
        const rate = total === 0 ? 0 : Math.round((solved / total) * 100);
        const delayed = cReports.filter(r => {
            if (r.status === "solved") return false;
            const diffTime = Math.abs(today.getTime() - new Date(r.createdAt).getTime());
            return Math.ceil(diffTime / (1000 * 60 * 60)) > 48;
        }).length;

        let evaluation = "أداء ممتاز";
        let evalColor = "bg-green-100 text-green-800 border-green-500";
        if (delayed > 5 || (rate < 50 && total > 0)) {
            evaluation = "إنذار شديد اللهجة";
            evalColor = "bg-red-100 text-red-800 border-red-500";
        } else if (delayed > 0 || (rate < 75 && total > 0)) {
            evaluation = "يحتاج متابعة";
            evalColor = "bg-yellow-100 text-yellow-800 border-yellow-500";
        } else if (total === 0) {
            evaluation = "لا توجد بلاغات";
            evalColor = "bg-gray-100 text-gray-600 border-gray-400";
        }
        return { name: cityName, total, solved, rate, delayed, evaluation, evalColor };
    });
    cityStats.sort((a, b) => b.delayed - a.delayed || a.rate - b.rate);

    const deptNames: any = { "fire": "المطافئ", "city": "مجلس المدينة", "electric": "الكهرباء", "drainage": "الصرف الصحي", "cleaning": "النظافة" };

    const exportSuperAdminPDF = async () => {
        setIsExporting(true);
        try {
            await new Promise(resolve => setTimeout(resolve, 800)); 
            const element = document.getElementById("super-admin-pdf-template");
            if (!element) throw new Error("لم يتم العثور على التقرير");
            await toPng(element, { quality: 0.1, pixelRatio: 0.5 });
            const dataUrl = await toPng(element, { quality: 1, backgroundColor: '#ffffff', pixelRatio: 2 });
            const pdf = new jsPDF({ orientation: 'p', unit: 'px', format: [element.offsetWidth, element.offsetHeight] });
            pdf.addImage(dataUrl, "PNG", 0, 0, element.offsetWidth, element.offsetHeight);
            pdf.save(`التقرير_الرقابي_الشامل_محافظة_الدقهلية.pdf`);
        } catch (error) {
            console.error("Error generating PDF:", error);
            alert("حدث خطأ أثناء تصدير التقرير، يرجى المحاولة.");
        } finally {
            setIsExporting(false);
        }
    };


    if (loading) return <div className="min-h-screen bg-[#001f3f] flex items-center justify-center"><div className="animate-spin rounded-full h-32 w-32 border-t-4 border-white"></div></div>;

    return (
        <>
            <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet" crossOrigin="anonymous" />
            
            {/* 🌟 إشعار النجاح (Toast) بينزل من فوق */}
            {successToast && (
                <div className="fixed top-10 left-1/2 transform -translate-x-1/2 bg-green-600 text-white px-10 py-5 rounded-2xl shadow-2xl z-[999999] font-black text-2xl animate-in slide-in-from-top-10 fade-in duration-300 flex items-center gap-3">
                    {successToast}
                </div>
            )}

            {isExporting && (
                <div className="fixed inset-0 bg-white z-[99999] flex flex-col items-center justify-center font-cairo">
                    <div className="animate-spin rounded-full h-32 w-32 border-t-8 border-b-8 border-[#001f3f] mb-8"></div>
                    <h2 className="text-5xl font-black text-[#001f3f] animate-pulse">جاري تجهيز التقرير السيادي وتوثيقه...</h2>
                    <p className="text-2xl font-bold text-gray-500 mt-4">يرجى الانتظار، يتم الآن تجميع البيانات والأختام 📄</p>
                </div>
            )}

            <div className="min-h-screen bg-gray-50 font-cairo" dir="rtl" style={{ fontFamily: "'Cairo', sans-serif" }}>
                <header className="bg-gradient-to-r from-[#001f3f] to-[#003366] text-white shadow-2xl py-5 px-10 flex justify-between items-center sticky top-0 z-50">
                    <div className="flex items-center gap-6">
                        <div className="bg-white rounded-full p-2 shadow-lg">
                            <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/e/e6/Coat_of_arms_of_Egypt_%28Official%29.svg/1200px-Coat_of_arms_of_Egypt_%28Official%29.svg.png" alt="شعار" className="w-12 h-12 object-contain" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-black">مركز السيطرة والتحكم - محافظة الدقهلية</h1>
                            <p className="text-lg opacity-90 text-yellow-400">مرحباً، {adminName}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-6">
                        <select value={globalCity} onChange={(e) => setGlobalCity(e.target.value)} className="bg-white text-[#001f3f] font-bold text-xl px-6 py-2 rounded-xl shadow-lg border-2 border-cyan-500 cursor-pointer outline-none">
                            <option value="all">عرض كل مراكز المحافظة 🌍</option>
                            {allCities.map(c => <option key={c} value={c}>مركز {c}</option>)}
                        </select>
                        <button onClick={exportSuperAdminPDF} disabled={isExporting} className="bg-yellow-500 hover:bg-yellow-600 text-[#001f3f] px-6 py-2 rounded-xl font-bold transition flex items-center gap-2 shadow-lg disabled:opacity-50">
                            📄 طباعة تقرير مجمع
                        </button>
                        <button onClick={logout} className="bg-red-700 hover:bg-red-800 text-white px-6 py-2 rounded-xl font-bold transition shadow-lg">
                            تسجيل خروج
                        </button>
                    </div>
                </header>

                <div className="flex">
                    <aside className="w-72 bg-white shadow-xl min-h-[calc(100vh-100px)] border-l border-gray-200">
                        <nav className="p-6 space-y-4">
                            <button onClick={() => setActiveTab("overview")} className={`w-full text-right py-4 px-6 rounded-xl font-bold flex items-center gap-3 transition ${activeTab === "overview" ? "bg-[#001f3f] text-white shadow-md" : "text-gray-600 hover:bg-gray-100"}`}>
                                <span className="text-2xl">📊</span> النظرة العامة
                            </button>
                            <button onClick={() => setActiveTab("heatmap")} className={`w-full text-right py-4 px-6 rounded-xl font-bold flex items-center gap-3 transition ${activeTab === "heatmap" ? "bg-[#001f3f] text-white shadow-md" : "text-gray-600 hover:bg-gray-100"}`}>
                                <span className="text-2xl">🗺️</span> الخريطة الحرارية
                            </button>
                            <button onClick={() => setActiveTab("oversight")} className={`w-full text-right py-4 px-6 rounded-xl font-bold flex items-center gap-3 transition ${activeTab === "oversight" ? "bg-[#001f3f] text-white shadow-md" : "text-gray-600 hover:bg-gray-100"}`}>
                                <span className="text-2xl">🏛️</span> رقابة الجهات
                            </button>
                            <button onClick={() => setActiveTab("mayors")} className={`w-full text-right py-4 px-6 rounded-xl font-bold flex items-center gap-3 transition ${activeTab === "mayors" ? "bg-[#001f3f] text-white shadow-md" : "text-gray-600 hover:bg-gray-100"}`}>
                                <span className="text-2xl">🏢</span> تقييم رؤساء المدن
                            </button>
                            <button onClick={() => setActiveTab("employees")} className={`w-full text-right py-4 px-6 rounded-xl font-bold flex items-center gap-3 transition ${activeTab === "employees" ? "bg-[#001f3f] text-white shadow-md" : "text-gray-600 hover:bg-gray-100"}`}>
                                <span className="text-2xl">👨‍💼</span> إدارة الموظفين
                            </button>
                            <button onClick={() => setActiveTab("alerts")} className={`w-full text-right py-4 px-6 rounded-xl font-bold flex items-center gap-3 transition ${activeTab === "alerts" ? "bg-red-700 text-white shadow-md animate-pulse" : "text-red-700 bg-red-50 hover:bg-red-100 border border-red-200"}`}>
                                <span className="text-2xl">📢</span> إرسال إنذار عام
                            </button>
                        </nav>
                    </aside>

                    <main className="flex-1 p-10 relative">
                        
                        {activeTab === "overview" && (
                            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
                                    <div className="bg-white p-8 rounded-2xl shadow-lg border-b-8 border-[#001f3f]">
                                        <p className="text-gray-500 text-xl font-bold mb-2">إجمالي بلاغات اليوم</p>
                                        <p className="text-5xl font-black text-[#001f3f]">{todayReports}</p>
                                        <p className={`font-bold mt-4 ${growthRate >= 0 ? 'text-green-600' : 'text-red-600'}`} dir="ltr">{growthRate >= 0 ? `↑ +${growthRate}%` : `↓ ${growthRate}%`} عن الأمس</p>
                                    </div>
                                    <div className="bg-white p-8 rounded-2xl shadow-lg border-b-8 border-green-600">
                                        <p className="text-gray-500 text-xl font-bold mb-2">معدل الإنجاز العام</p>
                                        <p className="text-5xl font-black text-green-600">{completionRate}%</p>
                                        <p className="text-gray-400 font-bold mt-4">{solvedReports} بلاغ محلول</p>
                                    </div>
                                    <div className="bg-white p-8 rounded-2xl shadow-lg border-b-8 border-yellow-500">
                                        <p className="text-gray-500 text-xl font-bold mb-2">بلاغات متأخرة (تجاوزت 48 ساعة)</p>
                                        <p className={`text-5xl font-black ${delayedReports > 0 ? 'text-yellow-600' : 'text-green-500'}`}>{delayedReports}</p>
                                        <p className={`${delayedReports > 0 ? 'text-red-500' : 'text-green-500'} font-bold mt-4`}>{delayedReports > 0 ? "يتطلب تدخل للمحاسبة" : "جميع الجهات ملتزمة بالوقت"}</p>
                                    </div>
                                    <div className="bg-gradient-to-br from-red-600 to-red-900 p-8 rounded-2xl shadow-lg text-white">
                                        <p className="text-red-200 text-xl font-bold mb-2">طوارئ حرجة الآن</p>
                                        <p className="text-5xl font-black">{activeEmergencies}</p>
                                        <p className={`font-bold mt-4 ${activeEmergencies > 0 ? 'animate-pulse' : ''}`}>{activeEmergencies > 0 ? "طوارئ قيد التعامل" : "لا توجد طوارئ حالياً"}</p>
                                    </div>
                                </div>
                                <div className="mb-10">
                                    <h2 className="text-3xl font-black text-[#001f3f] mb-6 flex items-center gap-3"><span className="text-4xl">📍</span> الخريطة التفاعلية للمحافظة</h2>
                                    <div className="bg-white p-2 rounded-3xl shadow-2xl border-4 border-[#003366] h-[500px] overflow-hidden relative z-0">
                                        <DynamicMap reports={displayedReports} />
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === "heatmap" && (
                            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="text-4xl font-black text-red-700 flex items-center gap-3"><span className="text-5xl">🔥</span> بؤر الأزمات والمناطق الساخنة</h2>
                                    <div className="bg-white px-6 py-3 rounded-xl shadow font-bold flex gap-4 text-sm">
                                        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded-full bg-blue-500"></div>كثافة منخفضة</div>
                                        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded-full bg-yellow-400"></div>متوسطة</div>
                                        <div className="flex items-center gap-2"><div className="w-4 h-4 rounded-full bg-red-600 animate-pulse"></div>عالية (بؤر أزمات)</div>
                                    </div>
                                </div>
                                <div className="bg-white p-2 rounded-3xl shadow-2xl border-4 border-red-700 h-[650px] overflow-hidden relative z-0">
                                    <DynamicHeatmap reports={displayedReports} />
                                </div>
                            </div>
                        )}

                        {activeTab === "oversight" && (
                            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                                <h2 className="text-4xl font-black text-[#001f3f] mb-8 flex items-center gap-3">
                                    <span className="text-5xl">🏛️</span> لوحة الرقابة ومحاسبة الجهات التنفيذية
                                </h2>

                                <div className="grid gap-6">
                                    {departmentStats.map(dept => (
                                        <div key={dept.id} className="bg-white p-8 rounded-2xl shadow-lg border-r-8 border-gray-200 hover:shadow-2xl transition" style={{ borderRightColor: dept.delayed > 0 ? '#ef4444' : '#22c55e' }}>
                                            <div className="flex justify-between items-start mb-6">
                                                <div>
                                                    <h3 className={`text-3xl font-black ${dept.textColor} mb-2`}>{dept.name}</h3>
                                                    <p className="text-gray-500 font-bold text-lg">إجمالي البلاغات المسندة: {dept.total}</p>
                                                </div>
                                                <div className={`px-6 py-2 rounded-full font-bold text-lg border-2 ${dept.evalColor}`}>
                                                    تقييم النظام: {dept.evaluation}
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-3 gap-8 text-center mb-6">
                                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                                                    <p className="text-gray-500 font-bold mb-1">تم إنجازه</p>
                                                    <p className="text-3xl font-black text-green-600">{dept.solved}</p>
                                                </div>
                                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                                                    <p className="text-gray-500 font-bold mb-1">قيد العمل (جاري)</p>
                                                    <p className="text-3xl font-black text-blue-600">{dept.total - dept.solved}</p>
                                                </div>
                                                <div className="bg-red-50 p-4 rounded-xl border border-red-200">
                                                    <p className="text-red-500 font-bold mb-1">متأخر (تجاوز 48 ساعة)</p>
                                                    <p className="text-3xl font-black text-red-600 animate-pulse">{dept.delayed}</p>
                                                </div>
                                            </div>

                                            <div>
                                                <div className="flex justify-between font-bold mb-2">
                                                    <span>معدل الاستجابة والحل</span>
                                                    <span className={dept.textColor}>{dept.rate}%</span>
                                                </div>
                                                <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                                                    <div className={`${dept.color} h-4 rounded-full transition-all duration-1000`} style={{ width: `${dept.rate}%` }}></div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {activeTab === "mayors" && (
                            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                                <div className="flex justify-between items-center mb-8">
                                    <h2 className="text-4xl font-black text-[#001f3f] flex items-center gap-3">
                                        <span className="text-5xl">🏢</span> لوحة تقييم أداء رؤساء المراكز
                                    </h2>
                                    <p className="bg-[#001f3f] text-white px-6 py-2 rounded-xl font-bold">يتم الترتيب من الأسوأ للأفضل تلقائياً</p>
                                </div>

                                <div className="grid gap-6">
                                    {cityStats.map((city, index) => (
                                        <div key={city.name} className="bg-white p-8 rounded-2xl shadow-lg border-r-8 hover:shadow-2xl transition" style={{ borderRightColor: city.delayed > 0 ? '#ef4444' : '#22c55e' }}>
                                            <div className="flex justify-between items-start mb-6">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center text-3xl font-black text-gray-500 shadow-inner">
                                                        {index + 1}
                                                    </div>
                                                    <div>
                                                        <h3 className="text-3xl font-black text-[#001f3f] mb-2">رئاسة مركز ومدينة {city.name}</h3>
                                                        <p className="text-gray-500 font-bold text-lg">إجمالي بلاغات المركز: {city.total}</p>
                                                    </div>
                                                </div>
                                                <div className={`px-6 py-2 rounded-full font-bold text-lg border-2 ${city.evalColor}`}>
                                                    القرار الآلي: {city.evaluation}
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-3 gap-8 text-center mb-6">
                                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                                                    <p className="text-gray-500 font-bold mb-1">تم حله (إنجاز)</p>
                                                    <p className="text-3xl font-black text-green-600">{city.solved}</p>
                                                </div>
                                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                                                    <p className="text-gray-500 font-bold mb-1">قيد العمل بالمركز</p>
                                                    <p className="text-3xl font-black text-blue-600">{city.total - city.solved}</p>
                                                </div>
                                                <div className="bg-red-50 p-4 rounded-xl border border-red-200">
                                                    <p className="text-red-500 font-bold mb-1">تجاوز الـ 48 ساعة</p>
                                                    <p className="text-3xl font-black text-red-600 animate-pulse">{city.delayed}</p>
                                                </div>
                                            </div>

                                            <div>
                                                <div className="flex justify-between font-bold mb-2">
                                                    <span>مؤشر الكفاءة العام للمركز</span>
                                                    <span className={city.rate >= 75 ? "text-green-600" : city.rate >= 50 ? "text-yellow-600" : "text-red-600"}>{city.rate}%</span>
                                                </div>
                                                <div className="w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                                                    <div className={`h-4 rounded-full transition-all duration-1000 ${city.rate >= 75 ? 'bg-green-600' : city.rate >= 50 ? 'bg-yellow-500' : 'bg-red-600'}`} style={{ width: `${city.rate}%` }}></div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {activeTab === "employees" && (
                            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                                <h2 className="text-4xl font-black text-[#001f3f] mb-8 flex items-center gap-3">
                                    <span className="text-5xl">👨‍💼</span> إدارة المنظومة وصلاحيات الجهات
                                </h2>

                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                    <div className="lg:col-span-1 bg-white p-8 rounded-3xl shadow-2xl border-t-8 border-cyan-600 h-fit">
                                        <h3 className="text-2xl font-black mb-6 border-b pb-4">إضافة موظف جهة جديد</h3>
                                        <form onSubmit={handleAddAdmin} className="space-y-4">
                                            <input type="text" required placeholder="الاسم الرباعي للموظف" className="w-full p-4 border-2 rounded-xl bg-gray-50" value={newAdmin.fullName} onChange={e => setNewAdmin({ ...newAdmin, fullName: e.target.value })} />
                                            <input type="text" required placeholder="الرقم القومي (تسجيل الدخول)" className="w-full p-4 border-2 rounded-xl bg-gray-50" minLength={14} maxLength={14} value={newAdmin.nationalId} onChange={e => setNewAdmin({ ...newAdmin, nationalId: e.target.value })} />
                                            <input type="text" required placeholder="رقم الموبايل" className="w-full p-4 border-2 rounded-xl bg-gray-50" value={newAdmin.phone} onChange={e => setNewAdmin({ ...newAdmin, phone: e.target.value })} />
                                            <input type="email" required placeholder="البريد الإلكتروني الحكومي" className="w-full p-4 border-2 rounded-xl bg-gray-50" value={newAdmin.email} onChange={e => setNewAdmin({ ...newAdmin, email: e.target.value })} />
                                            <input type="password" required placeholder="كلمة المرور المؤقتة" className="w-full p-4 border-2 rounded-xl bg-gray-50" value={newAdmin.password} onChange={e => setNewAdmin({ ...newAdmin, password: e.target.value })} />

                                            <select required className="w-full p-4 border-2 rounded-xl bg-white font-bold" value={newAdmin.city} onChange={e => setNewAdmin({ ...newAdmin, city: e.target.value })}>
                                                <option value="" disabled>📍 اختر المركز الإداري</option>
                                                {allCities.map(c => <option key={c} value={c}>{c}</option>)}
                                            </select>

                                            <select required className="w-full p-4 border-2 rounded-xl bg-white font-bold" value={newAdmin.department} onChange={e => setNewAdmin({ ...newAdmin, department: e.target.value })}>
                                                <option value="" disabled>🏛️ اختر الجهة التنفيذية</option>
                                                <option value="fire">المطافئ والدفاع المدني</option>
                                                <option value="city">مجلس المدينة والطرق</option>
                                                <option value="electric">شركة الكهرباء</option>
                                                <option value="drainage">الصرف الصحي والمياه</option>
                                                <option value="cleaning">إدارة النظافة والتجميل</option>
                                            </select>

                                            <button type="submit" disabled={isAdding} className="w-full bg-[#001f3f] text-white font-bold text-xl py-4 rounded-xl hover:bg-cyan-700 transition disabled:opacity-50 mt-4">
                                                {isAdding ? "جاري الإضافة..." : "إضافة الموظف للنظام"}
                                            </button>
                                        </form>
                                    </div>

                                    <div className="lg:col-span-2 bg-white p-8 rounded-3xl shadow-2xl">
                                        <h3 className="text-2xl font-black mb-6 border-b pb-4 flex justify-between">
                                            <span>قاعدة بيانات الموظفين ({adminsList.length})</span>
                                            <span className="text-sm bg-green-100 text-green-800 px-4 py-2 rounded-full">نظام العمل لا مركزي</span>
                                        </h3>

                                        <div className="overflow-x-auto">
                                            <table className="w-full text-right">
                                                <thead className="bg-gray-100 text-gray-600">
                                                    <tr>
                                                        <th className="p-4 rounded-tr-xl">اسم الموظف</th>
                                                        <th className="p-4">المركز</th>
                                                        <th className="p-4">الجهة</th>
                                                        <th className="p-4">الرقم القومي</th>
                                                        <th className="p-4 rounded-tl-xl text-center">إجراءات</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {adminsList.map(admin => (
                                                        <tr key={admin._id} className="border-b hover:bg-gray-50 transition">
                                                            <td className="p-4 font-bold text-[#001f3f]">{admin.fullName}</td>
                                                            <td className="p-4 font-bold text-cyan-700">{admin.city}</td>
                                                            <td className="p-4">{deptNames[admin.department] || admin.department}</td>
                                                            <td className="p-4 text-gray-500">{admin.nationalId}</td>
                                                            <td className="p-4 text-center">
                                                                <button onClick={() => handleDeleteAdmin(admin._id, admin.fullName)} className="bg-red-100 text-red-600 px-4 py-2 rounded-lg font-bold hover:bg-red-600 hover:text-white transition">
                                                                    سحب صلاحيات
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                    {adminsList.length === 0 && (
                                                        <tr>
                                                            <td colSpan={5} className="p-10 text-center text-gray-500 text-xl">لا يوجد مدراء جهات مسجلين حالياً</td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 🌟 شاشة إرسال الإنذارات الجديدة المحسنة */}
                        {activeTab === "alerts" && (
                            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                                <h2 className="text-4xl font-black text-[#001f3f] mb-8 flex items-center gap-3">
                                    <span className="text-5xl">📢</span> نظام الإشعارات والإنذارات السيادية
                                </h2>

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                    {/* فورم الإرسال */}
                                    <div className="bg-white p-8 rounded-3xl shadow-2xl border-t-8 border-red-700 h-fit">
                                        <h3 className="text-2xl font-black mb-6 border-b pb-4 text-red-700">إصدار إعلان جديد للمواطنين</h3>
                                        <form onSubmit={handleSendAlert} className="space-y-5">
                                            <div>
                                                <label className="block font-bold mb-2 text-gray-700 text-lg">حدد نوع الإعلان:</label>
                                                <div className="flex gap-4">
                                                    <button type="button" onClick={() => setAlertType("warning")} className={`flex-1 py-4 rounded-xl font-bold border-2 transition text-lg ${alertType === "warning" ? "bg-red-600 text-white border-red-600 shadow-md transform scale-105" : "bg-white text-gray-500 hover:bg-red-50 border-gray-300"}`}>⚠️ إنذار هام</button>
                                                    <button type="button" onClick={() => setAlertType("info")} className={`flex-1 py-4 rounded-xl font-bold border-2 transition text-lg ${alertType === "info" ? "bg-blue-600 text-white border-blue-600 shadow-md transform scale-105" : "bg-white text-gray-500 hover:bg-blue-50 border-gray-300"}`}>ℹ️ إخطار عام</button>
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block font-bold mb-2 text-gray-700 text-lg">اختر من النماذج الجاهزة أو اكتب نصاً مخصصاً:</label>
                                                <select className="w-full p-4 border-2 border-gray-300 rounded-xl bg-gray-50 mb-3 text-lg font-bold outline-none focus:border-[#001f3f]" onChange={(e) => {
                                                    if(e.target.value) {
                                                        const selected = predefinedAlerts[Number(e.target.value)];
                                                        setAlertTitle(selected.title);
                                                        setAlertMessage(selected.msg);
                                                    }
                                                }}>
                                                    <option value="">-- اضغط لاختيار رسالة سيادية جاهزة --</option>
                                                    {predefinedAlerts.map((alt, idx) => (
                                                        <option key={idx} value={idx}>{alt.title}</option>
                                                    ))}
                                                </select>
                                                
                                                <input type="text" required placeholder="عنوان الرسالة (مثال: تنبيه هام)" className="w-full p-4 border-2 rounded-xl bg-white font-bold focus:border-[#001f3f] outline-none text-lg mb-3" value={alertTitle} onChange={e => setAlertTitle(e.target.value)} />
                                                
                                                <textarea required rows={4} placeholder="اكتب نص الإعلان بالتفصيل هنا..." className="w-full p-4 border-2 rounded-xl bg-white text-lg focus:border-[#001f3f] outline-none font-semibold leading-relaxed" value={alertMessage} onChange={e => setAlertMessage(e.target.value)}></textarea>
                                            </div>

                                            <button type="submit" disabled={isSendingAlert} className="w-full bg-gradient-to-r from-red-600 to-red-800 text-white font-black text-2xl py-5 rounded-2xl hover:shadow-2xl transform hover:scale-105 transition disabled:opacity-50">
                                                {isSendingAlert ? "جاري البث..." : "🚀 بث الإشعار لجميع المواطنين الآن"}
                                            </button>
                                        </form>
                                    </div>

                                    {/* سجل الإنذارات السابقة */}
                                    <div className="bg-white p-8 rounded-3xl shadow-2xl border-t-8 border-[#001f3f]">
                                        <h3 className="text-2xl font-black mb-6 border-b pb-4">سجل الإشعارات السابقة ({alertsHistory.length})</h3>
                                        <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                                            {alertsHistory.length === 0 ? (
                                                <div className="text-center py-20 opacity-60">
                                                    <span className="text-7xl block mb-4">📭</span>
                                                    <p className="font-bold text-2xl">لم يتم إرسال أي إشعارات بعد</p>
                                                </div>
                                            ) : (
                                                alertsHistory.map((alert) => (
                                                    <div key={alert._id} className={`p-6 rounded-2xl border-r-8 shadow-sm hover:shadow-md transition ${alert.type === "warning" ? "border-red-500 bg-red-50" : "border-blue-500 bg-blue-50"}`}>
                                                        <div className="flex justify-between items-start mb-3">
                                                            <h4 className={`font-black text-xl ${alert.type === "warning" ? "text-red-800" : "text-blue-800"}`}>
                                                                {alert.type === "warning" ? "⚠️ " : "ℹ️ "}{alert.title}
                                                            </h4>
                                                            <span className="text-sm text-gray-600 font-bold bg-white px-3 py-1 rounded-lg border shadow-sm" dir="ltr">{new Date(alert.createdAt).toLocaleString('ar-EG')}</span>
                                                        </div>
                                                        <p className="text-gray-700 font-semibold mb-4 leading-relaxed text-lg">{alert.message}</p>
                                                        <p className="text-sm text-gray-500 font-bold bg-white/50 p-2 rounded inline-block">بواسطة: {alert.senderName}</p>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </main>
                </div>
            </div>

            {/* قالب الـ PDF المخفي */}
            <div id="super-admin-pdf-template" className={`bg-white text-[#001f3f] p-12 ${isExporting ? 'absolute top-0 left-0 w-[1200px] z-[50]' : 'hidden'}`} dir="rtl" style={{ fontFamily: "'Cairo', sans-serif" }}>
                <div className="flex justify-between items-start border-b-8 border-[#001f3f] pb-6 mb-10">
                    <div className="text-right">
                        <h1 className="text-3xl font-black mb-2 text-[#001f3f]">جمهورية مصر العربية</h1>
                        <h2 className="text-2xl font-bold mb-1 text-gray-700">محافظة الدقهلية</h2>
                        <h3 className="text-xl font-bold text-red-700">الشبكة الوطنية للطوارئ والسلامة العامة</h3>
                    </div>
                    <div className="text-left">
                        <p className="text-xl font-bold mb-2 bg-gray-100 p-3 rounded-lg border border-gray-300">تقرير رقابي شامل (أداء الجهات والمراكز)</p>
                        <p className="text-lg font-bold">تاريخ الاستخراج: <span className="font-black">{new Date().toLocaleDateString('ar-EG')}</span></p>
                    </div>
                </div>

                <div className="mb-12">
                    <h2 className="text-3xl font-black bg-[#001f3f] text-white py-3 px-6 rounded-lg inline-block mb-6 shadow-md">1. الملخص الإحصائي العام للمحافظة</h2>
                    <div className="grid grid-cols-4 gap-6 text-center">
                        <div className="border-[3px] border-[#001f3f] p-6 rounded-2xl bg-gray-50">
                            <p className="text-gray-600 font-bold text-xl mb-2">إجمالي البلاغات</p><p className="text-5xl font-black">{validReports.length}</p>
                        </div>
                        <div className="border-[3px] border-green-600 p-6 rounded-2xl bg-green-50">
                            <p className="text-green-700 font-bold text-xl mb-2">تم الإنجاز (محلول)</p><p className="text-5xl font-black text-green-700">{solvedReports}</p>
                        </div>
                        <div className="border-[3px] border-yellow-500 p-6 rounded-2xl bg-yellow-50">
                            <p className="text-yellow-700 font-bold text-xl mb-2">تأخير تجاوز 48 ساعة</p><p className="text-5xl font-black text-yellow-600">{delayedReports}</p>
                        </div>
                        <div className="border-[3px] border-red-600 p-6 rounded-2xl bg-red-50">
                            <p className="text-red-700 font-bold text-xl mb-2">طوارئ نشطة الآن</p><p className="text-5xl font-black text-red-600">{activeEmergencies}</p>
                        </div>
                    </div>
                </div>

                <div className="mb-12">
                    <h2 className="text-3xl font-black bg-[#001f3f] text-white py-3 px-6 rounded-lg inline-block mb-6 shadow-md">2. أداء الجهات التنفيذية والشركات</h2>
                    <table className="w-full text-right border-collapse border-2 border-gray-300 text-lg">
                        <thead className="bg-gray-200 text-[#001f3f] border-b-4 border-gray-400">
                            <tr>
                                <th className="p-4 border border-gray-300">الجهة التنفيذية</th><th className="p-4 border border-gray-300 text-center">الإجمالي</th><th className="p-4 border border-gray-300 text-center">إنجاز</th><th className="p-4 border border-gray-300 text-center">متأخر</th><th className="p-4 border border-gray-300 text-center">معدل الاستجابة</th><th className="p-4 border border-gray-300">التقييم الآلي للمنظومة</th>
                            </tr>
                        </thead>
                        <tbody>
                            {departmentStats.map((dept, index) => (
                                <tr key={dept.id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                    <td className={`p-4 font-black border border-gray-300 ${dept.textColor}`}>{dept.name}</td><td className="p-4 text-center font-bold border border-gray-300">{dept.total}</td><td className="p-4 text-center font-bold border border-gray-300 text-green-600">{dept.solved}</td><td className="p-4 text-center font-bold border border-gray-300 text-red-600">{dept.delayed}</td><td className="p-4 text-center font-black border border-gray-300" dir="ltr">{dept.rate}%</td><td className="p-4 font-bold border border-gray-300">{dept.evaluation}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="mb-16">
                    <h2 className="text-3xl font-black bg-[#001f3f] text-white py-3 px-6 rounded-lg inline-block mb-6 shadow-md">3. تقييم أداء رؤساء المراكز والمدن</h2>
                    <table className="w-full text-right border-collapse border-2 border-gray-300 text-lg">
                        <thead className="bg-gray-200 text-[#001f3f] border-b-4 border-gray-400">
                            <tr>
                                <th className="p-4 border border-gray-300 w-16 text-center">م</th><th className="p-4 border border-gray-300">رئاسة المركز / المدينة</th><th className="p-4 border border-gray-300 text-center">الإجمالي</th><th className="p-4 border border-gray-300 text-center">إنجاز</th><th className="p-4 border border-gray-300 text-center">متأخر</th><th className="p-4 border border-gray-300 text-center">الكفاءة</th><th className="p-4 border border-gray-300">التوصية السيادية</th>
                            </tr>
                        </thead>
                        <tbody>
                            {cityStats.slice(0, 10).map((city, index) => (
                                <tr key={city.name} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                    <td className="p-4 text-center font-bold border border-gray-300">{index + 1}</td><td className="p-4 font-black border border-gray-300 text-[#001f3f]">{city.name}</td><td className="p-4 text-center font-bold border border-gray-300">{city.total}</td><td className="p-4 text-center font-bold border border-gray-300 text-green-600">{city.solved}</td><td className="p-4 text-center font-bold border border-gray-300 text-red-600">{city.delayed}</td><td className="p-4 text-center font-black border border-gray-300" dir="ltr">{city.rate}%</td><td className="p-4 font-bold border border-gray-300">{city.evaluation}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="pt-8 border-t-4 border-[#001f3f] grid grid-cols-2 gap-8 text-center items-center">
                    <div>
                        <p className="text-2xl font-black mb-16 text-[#001f3f]">توقيع السيد المحافظ</p>
                        <p className="text-gray-400 text-2xl">........................</p>
                    </div>
                    <div className="relative flex justify-center">
                        <div className="w-40 h-40 border-[4px] border-[#001f3f] rounded-full opacity-90"></div>
                    </div>
                </div>
            </div>
        </>
    );
}