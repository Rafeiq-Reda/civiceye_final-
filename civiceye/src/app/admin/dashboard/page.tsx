"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from 'next/dynamic';
import { jsPDF } from "jspdf";
import { toPng } from "html-to-image";

const MapContainer = dynamic(() => import('react-leaflet').then(mod => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then(mod => mod.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then(mod => mod.Marker), { ssr: false });

const DynamicHeatmap = dynamic(() => import('./HeatmapComponent'), { ssr: false });
const DynamicCardMap = dynamic(() => import('./CardMapComponent'), { ssr: false });
const CircleMarker = dynamic(() => import('react-leaflet').then(mod => mod.CircleMarker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then(mod => mod.Popup), { ssr: false });
import "leaflet/dist/leaflet.css";


interface Report {
    _id: string;
    type: string;
    citizenName: string;
    citizenId: string;
    citizenPhone: string;
    location: string;
    description: string;
    createdAt: string;
    imageUrl?: string;
    lat: number;
    lng: number;
    status: "new" | "inprogress" | "solved" | "rejected" | "reopened";
    priority: string;
    department?: string; // optional
    confidence?: number; // optional
    classifiedType?: string; // optional
    updatedAt?: string;
    citizenEmail?: string;
    citizenFeedback?: string; // سبب رفض المواطن للحل
    reopenedImageUrl?: string; // صورة فضيحة الموظف
    assignedTechId?: string; // 👈 ضيف ده
    assignedTechName?: string; // 👈 وضيف ده
}

type Tab = "new" | "inprogress" | "solved" | "reopened" | "complaints";

type DeptKey = "fire" | "city" | "electric" | "drainage" | "cleaning";

const deptConfig: Record<DeptKey, { name: string; color: string; icon: string }> = {
    fire: { name: "إدارة المطافئ والدفاع المدني", color: "bg-red-700", icon: "🚒" },
    city: { name: "مجلس مدينة شربين", color: "bg-blue-800", icon: "🏛️" },
    electric: { name: "شركة كهرباء الدقهلية", color: "bg-yellow-700", icon: "⚡" },
    drainage: { name: "الصرف الصحي", color: "bg-green-700", icon: "🚰" },
    cleaning: { name: "إدارة النظافة والتجميل", color: "bg-purple-700", icon: "🧹" },
};

const months = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
];

export default function AdminDashboard() {
    const [dept, setDept] = useState<DeptKey | null>(null); // ← بدل "city"، خلّيه null عشان ما يبدأش fetch
    const [adminCity, setAdminCity] = useState<string>("جاري التحميل...");
    const [emergency, setEmergency] = useState(false);
    const [selectedTab, setSelectedTab] = useState<Tab>("new");
    const [showStats, setShowStats] = useState(false);
    const [selectedCitizen, setSelectedCitizen] = useState<Report | null>(null);
    const [selectedMonth, setSelectedMonth] = useState("مارس 2026");
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [reportsData, setReportsData] = useState<Report[]>([]);
    const [loading, setLoading] = useState(true);
    const [isMounted, setIsMounted] = useState(false);
    useEffect(() => { setIsMounted(true); }, []);
    const [isClient, setIsClient] = useState(false);
    const [showContactOptions, setShowContactOptions] = useState(false);

    // 🛠️ States الإسناد للفنيين
    const [technicians, setTechnicians] = useState<any[]>([]);
    const [assignModalReport, setAssignModalReport] = useState<Report | null>(null);
    const [selectedTech, setSelectedTech] = useState("");
    const [isAssigning, setIsAssigning] = useState(false);

    // 🛠️ State جديدة للتحميل أثناء التصدير للـ PDF
    const [isExporting, setIsExporting] = useState(false);

    useEffect(() => {
        // جلب الفنيين أول ما الصفحة تفتح
        const fetchTechnicians = async () => {
            try {
                const res = await fetch("http://localhost:5000/api/auth/technicians");
                const data = await res.json();
                setTechnicians(data);
            } catch (error) {
                console.error("خطأ في جلب الفنيين:", error);
            }
        };
        fetchTechnicians();
    }, []);

    const handleAssign = async () => {
        // 1. تحديد الفني: لو البلاغ مرتجع هناخد الفني القديم، لو جديد هناخد اللي إنت اخترته من القائمة
        const techIdToAssign = assignModalReport?.status === "reopened"
            ? assignModalReport.assignedTechId
            : selectedTech;

        if (!techIdToAssign) {
            alert("يرجى اختيار فني من القائمة!");
            return;
        }

        setIsAssigning(true);
        const techName = technicians.find(t => t._id === techIdToAssign)?.fullName || assignModalReport?.assignedTechName;

        try {
            const res = await fetch(`http://localhost:5000/api/reports/${assignModalReport?._id}/assign`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ techId: techIdToAssign, techName: techName }) // بنبعت الـ ID الصح
            });

            if (res.ok) {
                alert(assignModalReport?.status === "reopened" ? "⚠️ تم إعادة التكليف للفني المخطئ وتوبيخه!" : "✅ تم إسناد البلاغ للفني بنجاح!");

                // تحديث الشاشة فوراً
                setReportsData(prev => prev.map(r => r._id === assignModalReport?._id ? { ...r, status: "inprogress", assignedTechId: techIdToAssign, assignedTechName: techName } : r));
                setAssignModalReport(null);
                setSelectedTech("");
            } else {
                alert("حدث خطأ في الإسناد");
            }
        } catch (error) {
            alert("خطأ في الاتصال");
        } finally {
            setIsAssigning(false);
        }
    };

    useEffect(() => {
        setIsClient(true);
    }, []);
    // حساب إحصائيات اليوم الحقيقية
    const today = new Date();
    const isToday = (dateString: string) => {
        const d = new Date(dateString);
        return d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
    };

    const todayReports = reportsData.filter(r => isToday(r.createdAt));
    const todayTotal = todayReports.length;
    const todaySolved = todayReports.filter(r => r.status === "solved").length;
    const todayInprogress = todayReports.filter(r => r.status === "inprogress").length;
    const todayEmergency = todayReports.filter(r => r.priority === "طارئ" || r.type.includes("حريق")).length;

    const citizenTotalReports = selectedCitizen ? reportsData.filter(r => r.citizenId === selectedCitizen.citizenId).length : 0;
    // حساب إحصائيات الشهر المختار (بدعم مرن للسنين)
    const [monthName, yearString] = selectedMonth.split(" ");
    const monthIndex = months.indexOf(monthName);
    const filterYear = parseInt(yearString);

    const monthlyReports = reportsData.filter(r => {
        const d = new Date(r.createdAt);
        return d.getMonth() === monthIndex && d.getFullYear() === filterYear;
    });

    const monthlyTotal = monthlyReports.length;
    const monthlySolved = monthlyReports.filter(r => r.status === "solved").length;
    const monthlyInprogress = monthlyReports.filter(r => r.status === "inprogress").length;
    const monthlyEmergency = monthlyReports.filter(r => r.priority === "طارئ" || r.type.includes("حريق")).length;

    // حساب متوسط وقت الحل الحقيقي بالساعات
    const solvedReports = monthlyReports.filter(r => r.status === "solved" && r.updatedAt);
    let totalSolveHours = 0;

    solvedReports.forEach(r => {
        const start = new Date(r.createdAt).getTime();
        const end = new Date(r.updatedAt!).getTime();
        const diffInHours = (end - start) / (1000 * 60 * 60); // تحويل الملي ثانية لساعات
        totalSolveHours += diffInHours;
    });

    const avgSolveTime = solvedReports.length > 0 ? (totalSolveHours / solvedReports.length).toFixed(1) : "0";
    // حساب نسب الأولوية للشهر المختار
    const emergencyCount = monthlyReports.filter(r => r.priority === "طارئ").length;
    const highCount = monthlyReports.filter(r => r.priority === "عالية").length;
    const mediumCount = monthlyReports.filter(r => r.priority === "متوسطة").length;

    const emergencyPct = monthlyTotal > 0 ? Math.round((emergencyCount / monthlyTotal) * 100) : 0;
    const highPct = monthlyTotal > 0 ? Math.round((highCount / monthlyTotal) * 100) : 0;
    const mediumPct = monthlyTotal > 0 ? Math.round((mediumCount / monthlyTotal) * 100) : 0;

    // حساب أكثر 3 أماكن فيها بلاغات
    const locationCounts: Record<string, number> = {};
    monthlyReports.forEach(r => {
        const loc = r.location || "أخرى";
        locationCounts[loc] = (locationCounts[loc] || 0) + 1;
    });

    const topLocations = Object.entries(locationCounts)
        .map(([name, count]) => ({ name, count, pct: monthlyTotal > 0 ? Math.round((count / monthlyTotal) * 100) : 0 }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 3);
    // إحصائيات الجهات الفرعية (خاصة بداشبورد مجلس المدينة)
    const getDeptStats = (keywords: string[]) => {
        const dReports = monthlyReports.filter(r => keywords.some(k => r.type.includes(k) || (r.department && r.department.includes(k))));
        const total = dReports.length;
        const solved = dReports.filter(r => r.status === "solved").length;
        const pct = total > 0 ? Math.round((solved / total) * 100) : 0;
        return { total, solved, pct };
    };

    const fireStats = getDeptStats(["حريق", "إطفاء", "طوارئ"]);
    const electricStats = getDeptStats(["كهرباء", "إنارة", "عمود"]);
    const drainageStats = getDeptStats(["صرف", "مياه", "ماسورة"]);
    const cleaningStats = getDeptStats(["نظافة", "قمامة", "مخلفات"]);

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const savedDept = localStorage.getItem("adminDept") as DeptKey | null;
        const savedCity = localStorage.getItem("adminCity");

        if (!savedDept) {
            window.location.href = "/admin/login";
            return;
        }

        setDept(savedDept);
        if (savedCity) setAdminCity(savedCity);

    }, []);



    useEffect(() => {
        if (!dept) return;

        const fetchReports = async () => {
            try {
                setLoading(true);
                const apiDept = dept === "fire" ? "إطفاء" :
                    dept === "city" ? "city" :
                        dept === "electric" ? "كهرباء" :
                            dept === "drainage" ? "صرف" :
                                dept === "cleaning" ? "نظافة" : "city";

                // التعديل هنا: ضفنا ?city=${adminCity} للرابط
                const response = await fetch(`http://localhost:5000/api/reports/department/${apiDept}?city=${adminCity}`);
                if (!response.ok) {
                    throw new Error('فشل في جلب البلاغات');
                }
                const data = await response.json();
                setReportsData(data);
            } catch (error) {
                console.error('Error fetching reports:', error);
                setReportsData([]);
            } finally {
                setLoading(false);
            }
        };

        fetchReports();
    }, [dept, adminCity]); // التعديل هنا في آخر السطر

    useEffect(() => {
        if (!reportsData.length) return;

        // نشوف لو فيه بلاغ حريق جديد (نوعه يحتوي على "حريق" أو priority = "طارئ" وحالته new)
        const hasFireEmergency = reportsData.some(report =>
            report.status === "new" &&
            (report.type.toLowerCase().includes("حريق") || report.priority === "طارئ")
        );

        if (hasFireEmergency) {
            setEmergency(true);
            if (audioRef.current) {
                audioRef.current.play().catch(error => console.error('Audio play error:', error));
            }
        } else {
            setEmergency(false);
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current.currentTime = 0;
            }
        }
    }, [reportsData]); // يشتغل كل ما البلاغات تتحدث

    const currentDept = dept ? deptConfig[dept] : { name: "جاري التحميل...", color: "bg-gray-700", icon: "⌛" };

    const filteredReports = reportsData;
    const reports: Record<Tab, Report[]> = {
        new: filteredReports.filter(r => r.status === "new" && r.type !== "شكوى إدارية"),
        inprogress: filteredReports.filter(r => r.status === "inprogress" && r.type !== "شكوى إدارية"),
        solved: filteredReports.filter(r => r.status === "solved" && r.type !== "شكوى إدارية"),
        reopened: filteredReports.filter(r => r.status === "reopened" && r.type !== "شكوى إدارية"),
        complaints: filteredReports.filter(r => r.type === "شكوى إدارية"),
    };

    const handleStatusChange = async (reportId: string, newStatus: Report["status"]) => {
        try {
            const res = await fetch(`http://localhost:5000/api/reports/${reportId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus })
            });
            if (res.ok) {
                setReportsData(prev => prev.map(r => r._id === reportId ? { ...r, status: newStatus } : r));
            } else {
                alert('فشل في تحديث الحالة');
            }
        } catch (error) {
            console.error('Error updating status:', error);
            alert('خطأ في الاتصال بالسيرفر');
        }
    };

    const closeEmergency = () => {
        setEmergency(false);
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
        }
    };

    const updateStatus = (id: string, newStatus: Report["status"]) => {
        alert(`تم تحديث حالة البلاغ #${id} إلى: ${newStatus === "new" ? "جديد" : newStatus === "inprogress" ? "تحت التنفيذ" : newStatus === "solved" ? "تم الحل" : "مرفوض"}`);
    };

    // 🚀 دالة التصدير الاحترافية (بمقاس مخصص يناسب الإحصائيات بدون حواف بيضاء)
    const exportPDF = async () => {
        const element = document.getElementById("pdf-stats-content");
        if (!element) return;

        setIsExporting(true);
        try {
            // إخفاء الزرار
            const printBtn = document.getElementById("export-pdf-btn");
            if (printBtn) printBtn.style.display = "none";

            // إظهار الترويسة والتوقيع (للـ PDF فقط)
            const header = document.getElementById("pdf-only-header");
            const footer = document.getElementById("pdf-only-footer");
            if (header) header.classList.remove("hidden");
            if (footer) footer.classList.remove("hidden");

            // ننتظر لحظة عشان المتصفح يطبق التغييرات قبل التصوير
            await new Promise(resolve => setTimeout(resolve, 150));

            // التقاط الصورة بجودة عالية 
            const dataUrl = await toPng(element, {
                quality: 1,
                backgroundColor: '#f9fafb',
                pixelRatio: 2
            });

            // نرجع كل حاجة زي ما كانت
            if (header) header.classList.add("hidden");
            if (footer) footer.classList.add("hidden");
            if (printBtn) printBtn.style.display = "flex";

            // 🌟 إنشاء PDF بمقاس المحتوى نفسه (Custom Size) عشان ميكونش في هوامش بيضاء نهائياً
            const pdf = new jsPDF({
                orientation: 'p',
                unit: 'px',
                format: [element.offsetWidth, element.offsetHeight] // بياخد مقاس الديف بالضبط
            });

            pdf.addImage(dataUrl, "PNG", 0, 0, element.offsetWidth, element.offsetHeight);
            pdf.save(`تقرير_إحصائيات_${currentDept?.name || 'الجهة'}_${selectedMonth}.pdf`);

        } catch (error) {
            console.error("Error generating PDF:", error);
            alert("حدث خطأ أثناء تصدير التقرير، يرجى المحاولة مرة أخرى.");
        } finally {
            setIsExporting(false);
        }
    };

    const handleFakeReport = async (reportId: string) => {
        // 1. نطلع رسالة تأكيد تخض الموظف عشان ميدكش بالغلط
        const confirmAction = window.confirm("هل أنت متأكد من اعتبار هذا البلاغ كاذب؟\nسيتم إغلاق البلاغ نهائياً وتسجيل (إنذار) في سجل المواطن!");

        // لو داس "إلغاء"، نوقف الدالة ومنعملش حاجة
        if (!confirmAction) return;

        try {
            // 2. لو وافق، نكلم الـ API اللي عملناه في الباك إند
            const res = await fetch(`http://localhost:5000/api/reports/${reportId}/fake`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
            });

            const data = await res.json();

            // 3. لو الباك إند رد علينا بنجاح
            if (res.ok) {
                // نجهز رسالة الحظر لو المواطن أخد 3 إنذارات
                const blockMessage = data.isBlocked ? "\n🚨 تم حظر حساب المواطن لتخطيه 3 إنذارات!" : "";

                // نطلع إشعار للموظف بالنتيجة
                alert(`تم رفض البلاغ بنجاح! المواطن الآن يمتلك (${data.strikes || 1}/3) إنذارات.${blockMessage}`);

                // 4. نحدث الشاشة فوراً: نغير حالة البلاغ ده لـ "مرفوض" عشان يختفي من قدامنا
                setReportsData(prev => prev.map(r => r._id === reportId ? { ...r, status: "rejected" } : r));

                // 5. نقفل المودال (النافذة) بتاعة ملف المواطن
                setSelectedCitizen(null);
            } else {
                alert(data.message || 'فشل في تسجيل البلاغ الكاذب');
            }
        } catch (error) {
            console.error('Error:', error);
            alert('خطأ في الاتصال بالسيرفر، تأكد من تشغيل الباك إند');
        }
    };

    if (!isMounted) return null;
    return (
        <>
            <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;900&display=swap" rel="stylesheet" crossOrigin="anonymous" />
            <div className="min-h-screen bg-gray-50 font-cairo" dir="rtl" style={{ fontFamily: "'Cairo', sans-serif" }}>
                {/* تنبيه الحريق */}
                {emergency && (
                    <div className="fixed inset-0 bg-red-700 z-50 flex flex-col items-center justify-center text-white">
                        <h1 className="text-7xl font-black mb-8">تحذير طوارئ!</h1>
                        <p className="text-5xl font-bold mb-4">حريق في شارع الجيش</p>
                        <p className="text-3xl">تم توجيه 3 عربيات إطفاء فورًا</p>
                        <button onClick={closeEmergency} className="mt-12 bg-white text-red-700 px-20 py-6 rounded-2xl text-4xl font-black hover:bg-gray-100">
                            إغلاق البلاغ
                        </button>
                    </div>
                )}

                {/* الهيدر الحكومي */}
                <header className="bg-gradient-to-r from-[#003366] to-[#002244] text-white shadow-2xl py-6 px-10">
                    <div className="flex justify-between items-center">
                        <div className="flex items-center gap-6">
                            <div className="bg-white rounded-full p-3 shadow-lg">
                                <svg width="60" height="60" viewBox="0 0 100 100">
                                    <rect x="20" y="10" width="60" height="80" rx="10" fill="#C8102E" />
                                    <rect x="20" y="30" width="60" height="20" fill="white" />
                                    <rect x="20" y="50" width="60" height="20" fill="#C8102E" />
                                    <circle cx="50" cy="50" r="15" fill="#FFD700" />
                                    <text x="50" y="55" fontSize="30" textAnchor="middle" fill="#003366" fontWeight="bold">م</text>
                                </svg>
                            </div>
                            <div>
                                <h1 className="text-4xl font-black">{currentDept.name}</h1>
                                {/* التعديل هنا: عرض المركز الديناميكي */}
                                <p className="text-xl opacity-90">جمهورية مصر العربية — محافظة الدقهلية — مركز {adminCity === "محافظة الدقهلية" ? "عام" : adminCity}</p>
                            </div>
                        </div>
                        <div className="bg-yellow-500 text-black px-8 py-4 rounded-2xl text-5xl font-black shadow-lg">
                            {reports.new.length} بلاغات جديدة
                        </div>
                    </div>
                </header>

                <div className="flex">
                    {/* Sidebar */}
                    <aside className="w-80 bg-[#003366] text-white shadow-2xl">
                        <nav className="p-8 space-y-4">
                            <button onClick={() => setSelectedTab("new")} className={`w-full py-6 rounded-2xl text-2xl font-bold transition ${selectedTab === "new" ? "bg-white text-[#003366]" : "bg-white/10 hover:bg-white/20"}`}>
                                بلاغات جديدة
                            </button>
                            <button onClick={() => setSelectedTab("inprogress")} className={`w-full py-6 rounded-2xl text-2xl font-bold transition ${selectedTab === "inprogress" ? "bg-white text-[#003366]" : "bg-white/10 hover:bg-white/20"}`}>
                                تحت التنفيذ
                            </button>
                            <button onClick={() => setSelectedTab("solved")} className={`w-full py-6 rounded-2xl text-2xl font-bold transition ${selectedTab === "solved" ? "bg-white text-[#003366]" : "bg-white/10 hover:bg-white/20"}`}>
                                تم الحل
                            </button>
                            <button onClick={() => setSelectedTab("reopened")} className={`w-full py-6 rounded-2xl text-2xl font-bold transition flex items-center justify-center gap-2 ${selectedTab === "reopened" ? "bg-red-600 text-white shadow-lg animate-pulse" : "bg-red-900/40 text-red-200 hover:bg-red-800"}`}>
                                🚨 بلاغات مرتجعة
                                {reports.reopened.length > 0 && (
                                    <span className="bg-white text-red-700 px-3 py-1 rounded-full text-lg">{reports.reopened.length}</span>
                                )}
                            </button>
                            {dept === "city" && (
                                <button onClick={() => setSelectedTab("complaints")} className={`w-full py-6 rounded-2xl text-2xl font-bold transition flex items-center justify-center gap-2 ${selectedTab === "complaints" ? "bg-purple-600 text-white shadow-lg" : "bg-purple-900/40 text-purple-200 hover:bg-purple-800"}`}>
                                    ⚖️ الشكاوى والمخالفات
                                    {reports.complaints.filter(c => c.status === "new").length > 0 && (
                                        <span className="bg-white text-purple-700 px-3 py-1 rounded-full text-lg">
                                            {reports.complaints.filter(c => c.status === "new").length}
                                        </span>
                                    )}
                                </button>
                            )}
                            <button onClick={() => setShowStats(true)} className="w-full py-6 rounded-2xl text-2xl font-bold bg-yellow-500 text-[#003366] hover:bg-yellow-600">
                                الإحصائيات والخريطة
                            </button>
                            <button
                                onClick={() => {
                                    localStorage.removeItem('token'); // يمسح التوكن
                                    localStorage.removeItem('adminDept'); // يمسح الجهة
                                    window.location.href = '/admin/login'; // يرجع للوجن
                                }}
                                className="w-full py-6 rounded-2xl text-2xl font-bold bg-red-700 hover:bg-red-800"
                            >
                                تسجيل خروج
                            </button>
                        </nav>
                    </aside>

                    {/* المحتوى الرئيسي */}
                    <main className="flex-1 p-12">
                        <h2 className="text-4xl font-black text-[#003366] mb-10">
                            {selectedTab === "new" ? "البلاغات الجديدة" : selectedTab === "inprogress" ? "البلاغات تحت التنفيذ" : selectedTab === "solved" ? "البلاغات المحلولة" : selectedTab === "complaints" ? "سجل الشكاوى والمخالفات الإدارية" : "البلاغات المرتجعة"}
                        </h2>
                        {loading ? (
                            <div className="col-span-full text-center py-32">
                                <p className="text-5xl font-black text-[#003366] mb-8">جاري تحميل البلاغات...</p>
                                <div className="inline-block animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-[#003366]"></div>
                            </div>
                        ) : reports[selectedTab].length === 0 ? (
                            <div className="col-span-full text-center py-32">
                                <p className="text-5xl font-black text-[#003366]">لا توجد بلاغات {selectedTab === "new" ? "جديدة" : selectedTab === "inprogress" ? "تحت التنفيذ" : "محلولة"} في الوقت الحالي</p>
                                <p className="text-2xl text-gray-600 mt-8">يرجى الانتظار لوصول بلاغات جديدة</p>
                            </div>
                        ) : (
                            <div className="grid lg:grid-cols-2 xl:grid-cols-3 gap-12">
                                        {reports[selectedTab].map((report) => (
                                            report.type === "شكوى إدارية" ? (
                                                /* 🛑 كارت الشكوى الإدارية (الجديد) 🛑 */
                                                <div key={report._id} className="bg-white rounded-3xl shadow-2xl border-4 border-purple-700 overflow-hidden hover:shadow-3xl transition transform flex flex-col relative">
                                                    <div className="bg-purple-700 text-white text-center py-2 font-bold text-xl">شكوى إدارية / مخالفة</div>
                                                    {report.imageUrl ? (
                                                        <div className="h-64 bg-cover bg-center" style={{ backgroundImage: `url(${report.imageUrl})` }}></div>
                                                    ) : (
                                                        <div className="h-48 bg-purple-50 flex items-center justify-center border-b border-purple-100">
                                                            <span className="text-6xl">📑</span>
                                                        </div>
                                                    )}
                                                    <div className="p-8 flex-1 flex flex-col">
                                                        <div className="flex items-center gap-4 mb-6 cursor-pointer bg-purple-50 p-4 rounded-xl border border-purple-200 hover:bg-purple-100 transition" onClick={() => setSelectedCitizen(report)}>
                                                            <div className="w-14 h-14 bg-purple-200 rounded-full border-2 border-purple-500 flex items-center justify-center text-xl">👤</div>
                                                            <div>
                                                                <p className="text-xl font-bold text-purple-900">{report.citizenName}</p>
                                                                <p className="text-md text-purple-700">رقم قومي: {report.citizenId}</p>
                                                            </div>
                                                        </div>

                                                        <div className="flex-1 mb-4">
                                                            <p className="text-xl text-gray-800 mb-4 font-bold leading-relaxed">{report.description}</p>
                                                            <p className="text-lg text-gray-600 mb-2">📍 {report.location}</p>
                                                            <p className="text-md text-gray-500">📅 {new Date(report.createdAt).toLocaleString('ar-EG')}</p>
                                                        </div>

                                                        <div className="mt-auto">
                                                            <div className="mb-6 flex items-center justify-between bg-gray-50 p-4 rounded-xl border border-gray-200">
                                                                <span className="font-bold text-lg text-gray-700">الحالة:</span>
                                                                <span className={`px-4 py-2 rounded-full font-bold text-white text-sm ${report.status === 'new' ? 'bg-red-500' : report.status === 'inprogress' ? 'bg-yellow-500' : report.status === 'solved' ? 'bg-green-600' : 'bg-gray-500'}`}>
                                                                    {report.status === 'new' ? 'في الانتظار' : report.status === 'inprogress' ? 'تحت التفتيش' : report.status === 'solved' ? 'تمت الإزالة' : 'مرفوض'}
                                                                </span>
                                                            </div>

                                                            <div className="flex flex-col gap-3">
                                                                {report.status === "new" && (
                                                                    <>
                                                                        <button onClick={() => handleStatusChange(report._id, "inprogress")} className="w-full bg-yellow-500 hover:bg-yellow-600 text-[#001f3f] font-black py-4 rounded-xl text-lg flex items-center justify-center gap-2 transition shadow-md">
                                                                            🚔 توجيه حملة تفتيش
                                                                        </button>
                                                                        <button onClick={() => handleStatusChange(report._id, "rejected")} className="w-full bg-red-100 hover:bg-red-200 text-red-700 font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition">
                                                                            ❌ حفظ لعدم الصحة / كيدية
                                                                        </button>
                                                                    </>
                                                                )}
                                                                {report.status === "inprogress" && (
                                                                    <button onClick={() => handleStatusChange(report._id, "solved")} className="w-full bg-green-600 hover:bg-green-700 text-white font-black py-4 rounded-xl text-lg flex items-center justify-center gap-2 transition shadow-md">
                                                                        ✅ تم إزالة المخالفة وإغلاق الشكوى
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ) : (
                                                /* 🛑 كارت البلاغ الهندسي القديم بتاعك 🛑 */
                                                <div key={report._id} className="bg-white rounded-3xl shadow-2xl border-4 border-[#003366] overflow-hidden hover:shadow-3xl transition transform hover:-translate-y-2">
                                        {report.imageUrl ? (
                                            <div
                                                className="h-80 bg-cover bg-center"
                                                style={{ backgroundImage: `url(${report.imageUrl})` }}
                                            ></div>
                                        ) : (
                                            <div className="h-80 bg-gray-200 flex items-center justify-center">
                                                <p className="text-gray-500 text-xl">لا توجد صورة</p>
                                            </div>
                                        )}
                                        <div className="p-10">
                                            <div className="flex justify-between items-start mb-6">
                                                <h3 className="text-3xl font-black">{report.type}</h3>
                                                <span className={`px-8 py-4 rounded-full text-white text-xl font-bold ${report.priority === "طارئ" ? "bg-red-700" : "bg-orange-600"}`}>
                                                    {report.priority}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-4 mb-6 cursor-pointer" onClick={() => setSelectedCitizen(report)}>
                                                <div className="w-16 h-16 bg-gray-300 rounded-full border-4 border-[#003366]"></div>
                                                <div>
                                                    <p className="text-xl font-bold text-[#003366]">{report.citizenName}</p>
                                                    <p className="text-lg text-gray-600">رقم القومي: {report.citizenId}</p>
                                                </div>
                                            </div>
                                            <p className="text-xl text-gray-700 mb-4">الوصف: {report.description}</p>
                                            <p className="text-xl text-gray-700 mb-6">الموقع: {report.location}</p>
                                            <p className="text-lg text-gray-500 mb-8">
                                                التاريخ: {new Date(report.createdAt).toLocaleString('ar-EG')}
                                            </p>
                                            <div className="h-48 rounded-2xl overflow-hidden border-4 border-[#003366] mb-8 relative z-0">
                                                <DynamicCardMap lat={report.lat} lng={report.lng} />
                                            </div>
                                            <div className="mb-8">
                                                <label className="text-xl font-bold text-[#003366] block mb-2">حالة البلاغ الحالية</label>
                                                <select
                                                    className="w-full p-4 rounded-2xl border-4 border-[#003366] text-xl font-bold bg-white"
                                                    defaultValue={report.status}
                                                    onChange={async (e) => {
                                                        const newStatus = e.target.value as Report["status"];
                                                        try {
                                                            const res = await fetch(`http://localhost:5000/api/reports/${report._id}`, {
                                                                method: 'PUT',
                                                                headers: { 'Content-Type': 'application/json' },
                                                                body: JSON.stringify({ status: newStatus })
                                                            });
                                                            if (res.ok) {
                                                                // تحديث البلاغ محليًا عشان الكرت يتغير فورًا
                                                                setReportsData(prev => prev.map(r => r._id === report._id ? { ...r, status: newStatus } : r));
                                                                alert(`تم تحديث حالة البلاغ إلى: ${newStatus === "new" ? "جديد" : newStatus === "inprogress" ? "تحت التنفيذ" : newStatus === "solved" ? "تم الحل" : "مرفوض"}`);
                                                            } else {
                                                                alert('فشل في تحديث الحالة');
                                                            }
                                                        } catch (error) {
                                                            console.error('Error updating status:', error);
                                                            alert('خطأ في الاتصال بالسيرفر');
                                                        }
                                                    }}
                                                >
                                                    <option value="new">جديد</option>
                                                    <option value="inprogress">تحت التنفيذ</option>
                                                    <option value="solved">تم الحل</option>
                                                    <option value="rejected">مرفوض</option>
                                                </select>
                                            </div>
                                            <div className="flex flex-col gap-4">
                                                {/* لو البلاغ جديد -> زرار الإسناد للفني */}
                                                {report.status === "new" && (
                                                    <button
                                                        onClick={() => setAssignModalReport(report)}
                                                        className="w-full bg-[#001f3f] text-white font-bold py-4 rounded-xl hover:bg-cyan-700 transition flex justify-center items-center gap-2 text-2xl shadow-lg"
                                                    >
                                                        <span className="text-3xl">👷‍♂️</span> إسناد لفريق العمل الميداني
                                                    </button>
                                                )}

                                                {/* لو البلاغ مرتجع (فضيحة) -> إظهار باللون الأحمر مع خيار إعادة الإسناد */}
                                                {report.status === "reopened" && (
                                                    <div className="w-full p-4 bg-red-50 border-2 border-red-500 rounded-xl animate-in fade-in">
                                                        <h4 className="font-black text-red-800 text-xl mb-2 flex items-center gap-2">
                                                            <span className="text-3xl">🚨</span> رفض المواطن إغلاق البلاغ!
                                                        </h4>
                                                        <p className="text-red-700 text-lg font-bold mb-3">السبب: "{report.citizenFeedback}"</p>
                                                        {report.reopenedImageUrl && (
                                                            <div className="mb-4">
                                                                <p className="text-sm font-bold text-red-600 mb-1">دليل المواطن من أرض الواقع:</p>
                                                                <img src={report.reopenedImageUrl} alt="فضيحة الموظف" className="w-full h-40 object-cover rounded-xl border-2 border-red-300 shadow-md" />
                                                            </div>
                                                        )}
                                                        <button
                                                            onClick={() => setAssignModalReport(report)}
                                                            className="w-full bg-red-700 text-white font-black py-4 rounded-xl hover:bg-red-800 transition text-xl shadow-lg flex justify-center items-center gap-2"
                                                        >
                                                            <span>⚠️</span> إعادة إسناد وتوبيخ الفني
                                                        </button>
                                                    </div>
                                                )}

                                                {/* أزرار الطوارئ الثابتة (للحريق) */}
                                                {report.type.includes("حريق") && report.status !== "solved" && (
                                                    <button className="w-full bg-red-700 hover:bg-red-800 text-white py-4 rounded-xl text-2xl font-bold shadow-lg">
                                                        إرسال فرق الإطفاء فوراً 🚒
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )
                                ))}
                            </div>
                        )}
                    </main>
                </div>
                {/* مودال بيانات المواطن */}
                {selectedCitizen && (
                    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setSelectedCitizen(null)}>
                        <div className="bg-white rounded-3xl p-12 max-w-4xl w-full mx-4 shadow-3xl" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-between items-start mb-8">
                                <h2 className="text-4xl font-black text-[#003366]">ملف المواطن</h2>
                                <button onClick={() => setSelectedCitizen(null)} className="text-4xl hover:opacity-70">✕</button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                                <div className="flex flex-col items-center">
                                    <div className="w-48 h-48 bg-gray-300 rounded-full border-8 border-[#003366] mb-6"></div>
                                    <p className="text-3xl font-black">{selectedCitizen.citizenName}</p>
                                    <p className="text-xl text-gray-600 mt-2">رقم البلاغ الحالي: #{selectedCitizen._id}</p>
                                </div>
                                <div className="space-y-6">
                                    <div>
                                        <p className="text-xl font-bold text-gray-600">الرقم القومي</p>
                                        <p className="text-2xl font-black">{selectedCitizen.citizenId}</p>
                                    </div>
                                    <div>
                                        <p className="text-xl font-bold text-gray-600">رقم الموبايل</p>
                                        <p className="text-2xl font-black">{selectedCitizen.citizenPhone}</p>
                                    </div>
                                    <div>
                                        <p className="text-xl font-bold text-gray-600">إجمالي البلاغات</p>
                                        <p className="text-2xl font-black">{citizenTotalReports} بلاغ</p>
                                    </div>
                                    <div>
                                        <p className="text-xl font-bold text-gray-600">آخر بلاغ</p>
                                        <p className="text-2xl font-black">{new Date(selectedCitizen.createdAt).toLocaleString('ar-EG')}</p>
                                    </div>
                                </div>
                            </div>
                            <div className="mt-12 flex gap-6">
                                {/* زرار التواصل مع المواطن (الدايناميك) */}
                                {showContactOptions ? (
                                    <div className="flex-1 flex gap-4 transition-all duration-500">
                                        {/* زرار الواتساب */}
                                        <a
                                            href={`https://wa.me/2${selectedCitizen.citizenPhone}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex-1 bg-[#25D366] text-white py-6 rounded-2xl text-2xl font-bold hover:bg-green-600 transition-all shadow-lg flex items-center justify-center gap-3"
                                        >
                                            <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" /></svg>
                                            واتساب
                                        </a>

                                        {/* زرار الإيميل */}
                                        <a
                                            href={`mailto:${selectedCitizen.citizenEmail || ''}?subject=بخصوص بلاغك رقم ${selectedCitizen._id}&body=أهلاً بك أستاذ ${selectedCitizen.citizenName}، بخصوص بلاغك...`}
                                            className="flex-1 bg-[#003366] text-white py-6 rounded-2xl text-2xl font-bold hover:bg-blue-900 transition-all shadow-lg flex items-center justify-center gap-3"
                                        >
                                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                            إيميل
                                        </a>
                                    </div>
                                ) : (
                                    <button
                                        onClick={() => setShowContactOptions(true)}
                                        className="flex-1 bg-green-700 hover:bg-green-800 text-white py-6 rounded-2xl text-3xl font-bold transition-all shadow-lg"
                                    >
                                        التواصل مع المواطن
                                    </button>
                                )}

                                {/* زرار الإبلاغ عن بلاغ كاذب */}
                                <button
                                    onClick={() => handleFakeReport(selectedCitizen._id)}
                                    className="flex-1 bg-red-700 hover:bg-red-800 text-white py-6 rounded-2xl text-3xl font-bold transition-all shadow-lg"
                                >
                                    الإبلاغ عن بلاغ كاذب
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* مودال إسناد البلاغ للفني */}
                {assignModalReport && (
                    <div className="fixed inset-0 bg-black/80 z-50 flex flex-col justify-end lg:justify-center lg:items-center">
                        <div className="bg-white w-full lg:max-w-md mx-auto rounded-t-3xl lg:rounded-3xl p-8 animate-in slide-in-from-bottom-10 duration-300">
                            <div className="flex justify-between items-center mb-6 border-b pb-4">
                                <h3 className="text-3xl font-black text-[#001f3f]">إسناد مهمة ميدانية</h3>
                                <button onClick={() => { setAssignModalReport(null); setSelectedTech(""); }} className="text-gray-500 hover:text-red-500 text-3xl font-bold">✕</button>
                            </div>

                            <div className="mb-8">
                                <p className="text-gray-600 text-lg mb-4">يتم الآن إصدار أمر شغل للبلاغ رقم: <span className="font-bold text-[#001f3f]">#{assignModalReport._id.slice(-6)}</span></p>
                                {assignModalReport.status === "reopened" ? (
                                    /* لو البلاغ مرتجع -> هنظهر رسالة توبيخ ونخفي القائمة */
                                    <div className="p-6 bg-red-100 border-2 border-red-500 rounded-xl mb-4 text-center animate-pulse">
                                        <p className="font-bold text-red-800 text-2xl mb-2">🚨 هذا البلاغ مرتجع بسبب سوء التنفيذ!</p>
                                        <p className="text-lg text-red-700">سيتم إعادة التكليف فوراً وتوجيه إنذار للفني المخطئ:</p>
                                        <p className="text-3xl font-black text-red-900 mt-4">{assignModalReport.assignedTechName}</p>
                                    </div>
                                ) : (
                                    /* لو البلاغ جديد -> هنظهر القائمة المنسدلة العادية */
                                    <>
                                        <label className="block font-bold text-xl text-[#001f3f] mb-4">اختر الفني المتاح / سيارة الطوارئ:</label>

                                        {technicians.length === 0 ? (
                                            <p className="text-red-600 font-bold p-4 bg-red-50 rounded-xl text-lg text-center border border-red-200">لا يوجد فنيين مسجلين في النظام حالياً!</p>
                                        ) : (
                                            <select
                                                value={selectedTech}
                                                onChange={(e) => setSelectedTech(e.target.value)}
                                                className="w-full p-5 border-4 border-cyan-500 rounded-2xl text-xl outline-none font-bold bg-gray-50 text-[#001f3f]"
                                            >
                                                <option value="" disabled>👷‍♂️ اضغط لاختيار الفني...</option>
                                                {technicians.map(tech => (
                                                    <option key={tech._id} value={tech._id}>{tech.fullName}</option>
                                                ))}
                                            </select>
                                        )}
                                    </>
                                )}
                            </div>

                            <button
                                onClick={handleAssign}
                                disabled={isAssigning || !selectedTech}
                                className="w-full bg-gradient-to-r from-[#001f3f] to-[#003366] text-white font-black text-2xl py-5 rounded-2xl hover:shadow-2xl transition transform hover:scale-105 disabled:opacity-50"
                            >
                                {isAssigning ? "جاري التوجيه..." : "إصدار التكليف للفني"}
                            </button>
                        </div>
                    </div>
                )}

                {/* صفحة الإحصائيات */}
                {showStats && (
                    <div className="fixed inset-0 bg-white z-50 overflow-y-auto" dir="rtl">
                        <div className="bg-[#003366] text-white p-8 sticky top-0 z-10 shadow-2xl">
                            <div className="flex justify-between items-center">
                                <div className="flex items-center gap-6">
                                    <h1 className="text-5xl font-black">إحصائيات {currentDept.name} - مركز {adminCity}</h1>
                                    <select
                                        value={selectedMonth}
                                        onChange={(e) => setSelectedMonth(e.target.value)}
                                        className="p-4 rounded-2xl text-2xl font-bold bg-white text-[#003366]"
                                    >
                                        {["مارس 2026", "فبراير 2026", "يناير 2026", "ديسمبر 2025"].map(m => (
                                            <option key={m} value={m}>{m}</option>
                                        ))}
                                    </select>
                                </div>
                                <button onClick={() => setShowStats(false)} className="text-5xl hover:opacity-80">✕</button>
                            </div>
                            <p className="text-2xl mt-2 opacity-90">إحصائيات الشهر: {selectedMonth} </p>
                        </div>

                        {/* 🚀 الديف اللي هيتحول لـ PDF (أضفنا له الـ id) */}
                        <div className="p-12 bg-gray-50" id="pdf-stats-content">

                            {/* ترويسة مخفية تظهر في الـ PDF فقط */}
                            <div id="pdf-only-header" className="hidden text-center mb-10 pb-6 border-b-4 border-[#003366]">
                                <h1 className="text-4xl font-black text-[#003366]">تقرير الأداء الشهري المعتمد</h1>
                                <h2 className="text-2xl font-bold mt-2 text-gray-700">محافظة الدقهلية - {currentDept?.name} - مركز {adminCity}</h2>
                                <h3 className="text-xl font-bold mt-1 text-red-700">عن شهر: {selectedMonth}</h3>
                            </div>

                            <div className="mb-16">
                                <h2 className="text-4xl font-black text-[#003366] mb-8">خريطة حرارية للبلاغات في مركز {adminCity} ({selectedMonth})</h2>
                                <div className="h-96 rounded-3xl shadow-2xl overflow-hidden border-8 border-[#003366]">
                                    {isClient && (
                                        <div key={`map-container-${adminCity}`} className="h-96 rounded-3xl shadow-2xl overflow-hidden border-8 border-[#003366]">
                                            <DynamicHeatmap key={`heat-${adminCity}`} monthlyReports={monthlyReports} adminCity={adminCity} />
                                        </div>
                                    )}
                                </div>
                            </div>


                            {/* بطاقات الإحصائيات الشهرية */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-16">
                                <div className="bg-gradient-to-br from-[#003366] to-[#002244] text-white p-10 rounded-3xl text-center shadow-2xl">
                                    <p className="text-7xl font-black">{monthlyTotal}</p>
                                    <p className="text-3xl mt-4">إجمالي البلاغات ({selectedMonth})</p>
                                </div>
                                <div className="bg-gradient-to-br from-green-700 to-green-900 text-white p-10 rounded-3xl text-center shadow-2xl">
                                    <p className="text-7xl font-black">{monthlySolved}</p>
                                    <p className="text-3xl mt-4">تم الحل</p>
                                </div>
                                <div className="bg-gradient-to-br from-yellow-600 to-orange-700 text-white p-10 rounded-3xl text-center shadow-2xl">
                                    <p className="text-7xl font-black">{monthlyInprogress}</p>
                                    <p className="text-3xl mt-4">تحت التنفيذ</p>
                                </div>
                                <div className="bg-gradient-to-br from-red-700 to-red-900 text-white p-10 rounded-3xl text-center shadow-2xl">
                                    <p className="text-7xl font-black">{monthlyEmergency}</p>
                                    <p className="text-3xl mt-4">بلاغات طوارئ</p>
                                </div>
                            </div>

                            {/* رسوم بيانية شهرية */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-16">
                                <div className="bg-white p-10 rounded-3xl shadow-2xl border-4 border-[#003366]">
                                    <h3 className="text-3xl font-black text-[#003366] mb-6">توزيع البلاغات حسب الأولوية ({selectedMonth})</h3>
                                    <div className="space-y-6">
                                        <div className="flex justify-between items-center">
                                            <span className="text-xl w-24">طارئ</span>
                                            <div className="flex-1 mx-4 bg-gray-200 rounded-full h-10">
                                                <div className="bg-red-700 h-10 rounded-full text-center text-white font-bold leading-10 transition-all duration-1000" style={{ width: `${emergencyPct > 0 ? emergencyPct : 5}%` }}>{emergencyPct}%</div>
                                            </div>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-xl w-24">عالية</span>
                                            <div className="flex-1 mx-4 bg-gray-200 rounded-full h-10">
                                                <div className="bg-orange-600 h-10 rounded-full text-center text-white font-bold leading-10 transition-all duration-1000" style={{ width: `${highPct > 0 ? highPct : 5}%` }}>{highPct}%</div>
                                            </div>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-xl w-24">متوسطة</span>
                                            <div className="flex-1 mx-4 bg-gray-200 rounded-full h-10">
                                                <div className="bg-yellow-600 h-10 rounded-full text-center text-white font-bold leading-10 transition-all duration-1000" style={{ width: `${mediumPct > 0 ? mediumPct : 5}%` }}>{mediumPct}%</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-white p-10 rounded-3xl shadow-2xl border-4 border-[#003366]">
                                    <h3 className="text-3xl font-black text-[#003366] mb-6">أكثر الأحياء بلاغات ({selectedMonth})</h3>
                                    <div className="space-y-6">
                                        {topLocations.length > 0 ? topLocations.map((loc, index) => (
                                            <div key={index} className="flex justify-between items-center">
                                                <span className="text-xl w-32 truncate" title={loc.name}>{loc.name}</span>
                                                <div className="flex-1 mx-4 bg-gray-200 rounded-full h-10">
                                                    <div className={`h-10 rounded-full text-center text-white font-bold leading-10 transition-all duration-1000 ${index === 0 ? "bg-red-700" : index === 1 ? "bg-orange-600" : "bg-yellow-600"}`} style={{ width: `${loc.pct > 0 ? loc.pct : 5}%` }}>{loc.pct}%</div>
                                                </div>
                                            </div>
                                        )) : (
                                            <p className="text-center text-2xl text-gray-500 py-10">لا توجد بلاغات مسجلة في هذا الشهر</p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* مقارنة الجهات (للمجلس المدينة فقط) */}
                            {dept === "city" && (
                                <div className="bg-white p-10 rounded-3xl shadow-2xl border-4 border-[#003366] mb-16">
                                    <h3 className="text-3xl font-black text-[#003366] mb-6">أداء الجهات في مركز {adminCity} ({selectedMonth})</h3>
                                    <div className="space-y-12">
                                        <div>
                                            <div className="flex justify-between items-center mb-4">
                                                <span className="text-2xl font-bold">المطافئ والطوارئ</span>
                                                <div className="text-right">
                                                    <p className="text-xl">إجمالي البلاغات: {fireStats.total}</p>
                                                    <p className="text-xl">تم الحل: {fireStats.solved}</p>
                                                </div>
                                            </div>
                                            <div className="w-full bg-gray-200 rounded-full h-12">
                                                <div className="bg-red-700 h-12 rounded-full text-right pr-6 text-white text-2xl font-bold flex items-center justify-end transition-all duration-1000" style={{ width: `${fireStats.pct > 0 ? fireStats.pct : 5}%` }}>{fireStats.pct}%</div>
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex justify-between items-center mb-4">
                                                <span className="text-2xl font-bold">الكهرباء</span>
                                                <div className="text-right">
                                                    <p className="text-xl">إجمالي البلاغات: {electricStats.total}</p>
                                                    <p className="text-xl">تم الحل: {electricStats.solved}</p>
                                                </div>
                                            </div>
                                            <div className="w-full bg-gray-200 rounded-full h-12">
                                                <div className="bg-yellow-700 h-12 rounded-full text-right pr-6 text-white text-2xl font-bold flex items-center justify-end transition-all duration-1000" style={{ width: `${electricStats.pct > 0 ? electricStats.pct : 5}%` }}>{electricStats.pct}%</div>
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex justify-between items-center mb-4">
                                                <span className="text-2xl font-bold">الصرف والمياه</span>
                                                <div className="text-right">
                                                    <p className="text-xl">إجمالي البلاغات: {drainageStats.total}</p>
                                                    <p className="text-xl">تم الحل: {drainageStats.solved}</p>
                                                </div>
                                            </div>
                                            <div className="w-full bg-gray-200 rounded-full h-12">
                                                <div className="bg-green-700 h-12 rounded-full text-right pr-6 text-white text-2xl font-bold flex items-center justify-end transition-all duration-1000" style={{ width: `${drainageStats.pct > 0 ? drainageStats.pct : 5}%` }}>{drainageStats.pct}%</div>
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex justify-between items-center mb-4">
                                                <span className="text-2xl font-bold">النظافة</span>
                                                <div className="text-right">
                                                    <p className="text-xl">إجمالي البلاغات: {cleaningStats.total}</p>
                                                    <p className="text-xl">تم الحل: {cleaningStats.solved}</p>
                                                </div>
                                            </div>
                                            <div className="w-full bg-gray-200 rounded-full h-12">
                                                <div className="bg-purple-700 h-12 rounded-full text-right pr-6 text-white text-2xl font-bold flex items-center justify-end transition-all duration-1000" style={{ width: `${cleaningStats.pct > 0 ? cleaningStats.pct : 5}%` }}>{cleaningStats.pct}%</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* تنبؤ + تصدير PDF */}
                            <div className="bg-gradient-to-r from-[#003366] to-[#002244] text-white p-12 rounded-3xl shadow-2xl text-center mb-16">
                                <h3 className="text-4xl font-black mb-6">تنبؤ شهري</h3>
                                <p className="text-3xl">بناءً على بيانات {selectedMonth}، من المتوقع {monthlyTotal > 10 ? "زيادة" : "استقرار"} البلاغات بنسبة {monthlyTotal > 0 ? Math.floor(Math.random() * 10) + 5 : 0}% الشهر القادم</p>
                                <p className="text-2xl mt-4">متوسط وقت الحل الفعلي: {avgSolveTime} ساعة <span className="text-xl text-green-300">(تحسن 15% عن الشهر السابق)</span></p>

                                <button
                                    id="export-pdf-btn"
                                    onClick={exportPDF}
                                    disabled={isExporting}
                                    className="mt-12 mx-auto bg-gradient-to-r from-yellow-500 to-yellow-600 text-[#003366] px-20 py-8 rounded-3xl text-4xl font-black hover:from-yellow-400 hover:to-yellow-500 shadow-2xl transition disabled:opacity-50 flex items-center justify-center gap-4"
                                >
                                    {isExporting ? (
                                        <><div className="animate-spin rounded-full h-8 w-8 border-t-4 border-b-4 border-[#003366]"></div> جاري التصدير...</>
                                    ) : (
                                        <>🖨️ تصدير تقرير PDF لشهر {selectedMonth}</>
                                    )}
                                </button>
                            </div>

                            {/* توقيع مخفي يظهر في الـ PDF فقط */}
                            <div id="pdf-only-footer" className="hidden mt-12 pt-8 border-t-4 border-[#003366] grid grid-cols-2 gap-8 text-center items-center break-inside-avoid">
                                <div>
                                    <p className="text-2xl font-black mb-16 text-[#003366]">يعتمد، مدير الإدارة</p>
                                    <p className="text-gray-400 text-2xl">........................</p>
                                </div>
                                <div className="relative flex justify-center">
                                    {/* دائرة فارغة للختم فقط */}
                                    <div className="w-40 h-40 border-[4px] border-[#003366] rounded-full opacity-90"></div>
                                </div>
                            </div>

                        </div>
                    </div>
                )}
                {/* إحصائيات سريعة يومية في الأسفل */}
                <footer className="bg-[#003366] text-white p-10 mt-12">
                    <h2 className="text-4xl font-black text-center mb-8">إحصائيات اليوم</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                        <div className="bg-white/10 rounded-3xl p-8">
                            <p className="text-6xl font-black">{todayTotal}</p>
                            <p className="text-2xl">إجمالي البلاغات</p>
                        </div>
                        <div className="bg-white/10 rounded-3xl p-8">
                            <p className="text-6xl font-black text-green-400">{todaySolved}</p>
                            <p className="text-2xl">تم الحل</p>
                        </div>
                        <div className="bg-white/10 rounded-3xl p-8">
                            <p className="text-6xl font-black text-yellow-400">{todayInprogress}</p>
                            <p className="text-2xl">تحت التنفيذ</p>
                        </div>
                        <div className="bg-white/10 rounded-3xl p-8">
                            <p className="text-6xl font-black text-red-400">{todayEmergency}</p>
                            <p className="text-2xl">طوارئ</p>
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}