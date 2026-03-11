"use client";

import { useState, useEffect, useRef } from "react";

interface CitizenReport {
    _id: string;
    type: string;
    description: string;
    location: string;
    lat: number;
    lng: number;
    imageUrl: string | null;
    status: "new" | "inprogress" | "solved" | "rejected" | "pending_citizen" | "reopened";
    createdAt: string;
    priority: string;
    department: string;
}

// 🆕 واجهة الإشعارات الجديدة
interface AlertMsg {
    _id: string; title: string; message: string; type: "warning" | "info"; createdAt: string; senderName: string;
}

export default function Dashboard() {
    const [userName, setUserName] = useState<string>("المستخدم");
    const [userNationalId, setUserNationalId] = useState<string>("");
    const [userPhone, setUserPhone] = useState<string>("");
    const [userEmail, setUserEmail] = useState<string>("");
    const [newReportsCount, setNewReportsCount] = useState<number>(0);
    const [strikes, setStrikes] = useState<number>(0);
    const [isBlocked, setIsBlocked] = useState<boolean>(false);
    const [isRecording, setIsRecording] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<BlobPart[]>([]);
    const [showDuplicateModal, setShowDuplicateModal] = useState(false);
    const [activeAudioField, setActiveAudioField] = useState<"infra" | "emergency" | "complaint" | null>(null);

    // 🔥 الـ State الجديدة الخاصة باختيار المركز
    const [selectedCity, setSelectedCity] = useState<string>("");

    // ==========================================
    // 🛡️ States: لجنة التحكيم الشعبية (مراجعة المواطن)
    // ==========================================
    const [selectedVerificationReport, setSelectedVerificationReport] = useState<any>(null);
    const [isResolved, setIsResolved] = useState<boolean | null>(null); // true = أكد الحل، false = كذبهم
    const [citizenFeedback, setCitizenFeedback] = useState("");
    const [reopenedImage, setReopenedImage] = useState<File | null>(null);
    const [isVerifying, setIsVerifying] = useState(false);

    // 🆕 States الإنذارات الجديدة للمواطن
    const [adminAlerts, setAdminAlerts] = useState<AlertMsg[]>([]);
    const [showInitialAlertPopup, setShowInitialAlertPopup] = useState(false);
    const [showAllAlertsModal, setShowAllAlertsModal] = useState(false);

    useEffect(() => {
        const fetchUserData = async () => {
            const token = localStorage.getItem('token');
            if (!token) return;

            try {
                const res = await fetch('http://localhost:5000/api/auth/me', {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                    },
                });

                if (!res.ok) {
                    throw new Error('فشل في جلب بيانات المستخدم');
                }

                const data = await res.json();
                setUserName(data.fullName || "المستخدم");
                setUserNationalId(data.nationalId || "");
                setUserPhone(data.phone || "");
                setUserEmail(data.email || "");
                setStrikes(data.strikes || 0);
                setIsBlocked(data.isBlocked || false);
            } catch (err) {
                console.error("خطأ في جلب بيانات المستخدم:", err);
            }
        };

        fetchUserData();
    }, []);

    const [showChoiceModal, setShowChoiceModal] = useState(false);
    const [showInfrastructureModal, setShowInfrastructureModal] = useState(false);
    const [showEmergencyModal, setShowEmergencyModal] = useState(false);
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [darkMode, setDarkMode] = useState(false);
    const [filter, setFilter] = useState("all");
    const [otpStep, setOtpStep] = useState<"idle" | "password">("idle");
    const [otpCode, setOtpCode] = useState("");
    const [generatedOtp, setGeneratedOtp] = useState("");
    const [currentPasswordInput, setCurrentPasswordInput] = useState("");
    const [newPasswordInput, setNewPasswordInput] = useState("");
    const [confirmPasswordInput, setConfirmPasswordInput] = useState("");
    const [citizenReports, setCitizenReports] = useState<CitizenReport[]>([]);
    const [citizenLoading, setCitizenLoading] = useState(true);

    const [infraImage, setInfraImage] = useState<File | null>(null);
    const [infraDescription, setInfraDescription] = useState("");
    const [infraLat, setInfraLat] = useState("");
    const [infraLng, setInfraLng] = useState("");
    const [infraLoading, setInfraLoading] = useState(false);
    const [infraLocation, setInfraLocation] = useState("");

    const [emergencyImage, setEmergencyImage] = useState<File | null>(null);
    const [emergencyDescription, setEmergencyDescription] = useState("");
    const [emergencyLat, setEmergencyLat] = useState("");
    const [emergencyLng, setEmergencyLng] = useState("");
    const [emergencyLoading, setEmergencyLoading] = useState(false);
    const [emergencyLocation, setEmergencyLocation] = useState("");

    // 🏛️ States الخاصة بالشكاوى الإدارية والمخالفات
    const [showComplaintModal, setShowComplaintModal] = useState(false);
    const [complaintCategory, setComplaintCategory] = useState("");
    const [complaintViolator, setComplaintViolator] = useState("");
    const [complaintDescription, setComplaintDescription] = useState("");
    const [complaintLat, setComplaintLat] = useState("");
    const [complaintLng, setComplaintLng] = useState("");
    const [complaintLocation, setComplaintLocation] = useState("");
    const [complaintImage, setComplaintImage] = useState<File | null>(null);
    const [complaintLoading, setComplaintLoading] = useState(false);

    useEffect(() => {
        if (darkMode) document.documentElement.classList.add("dark");
        else document.documentElement.classList.remove("dark");
    }, [darkMode]);

    const fetchCitizenReports = async () => {
        try {
            setCitizenLoading(true);
            const token = localStorage.getItem('token');
            if (!token) {
                window.location.href = 'http://localhost:3000/login';
                return;
            }

            const res = await fetch('http://localhost:5000/api/reports/citizen/me', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.message || `فشل في جلب البلاغات`);
            }

            const data = await res.json();
            setCitizenReports(data);
            const newCount = data.filter((r: CitizenReport) => r.status === "new").length;
            setNewReportsCount(newCount);

            // 🆕 جلب الإشعارات السيادية من السوبر أدمن
            try {
                const alertRes = await fetch('http://localhost:5000/api/alerts');
                if (alertRes.ok) {
                    const alertsData = await alertRes.json();
                    if (Array.isArray(alertsData)) {
                        setAdminAlerts(alertsData);
                        // التحقق من وجود إشعار جديد لم يره المواطن
                        if (alertsData.length > 0) {
                            const latestAlert = alertsData[0];
                            const lastSeenAlertId = localStorage.getItem('lastSeenAlertId');
                            if (lastSeenAlertId !== latestAlert._id) {
                                setShowInitialAlertPopup(true);
                            }
                        }
                    }
                }
            } catch (alertErr) {
                console.error("خطأ في جلب الإشعارات", alertErr);
            }

        } catch (error) {
            console.error("Error fetching citizen reports:", error);
            setCitizenReports([]);
        } finally {
            setCitizenLoading(false);
        }
    };

    useEffect(() => {
        fetchCitizenReports();
        const interval = setInterval(fetchCitizenReports, 10000);
        return () => clearInterval(interval);
    }, []);

    // 🆕 دالة إغلاق الإشعار وتأكيد القراءة
    const dismissInitialAlert = () => {
        if(adminAlerts.length > 0){
            localStorage.setItem('lastSeenAlertId', adminAlerts[0]._id);
        }
        setShowInitialAlertPopup(false);
    };

    const notifications = citizenReports
        .slice(0, 5)
        .map(r => {
            if (r.status === "solved") return `بلاغك رقم ${r._id.slice(-6)} تم حله بنجاح!`;
            if (r.status === "inprogress") return `بلاغك رقم ${r._id.slice(-6)} تحت التنفيذ الآن`;
            if (r.status === "new") return `بلاغك رقم ${r._id.slice(-6)} جديد وفي انتظار المتابعة`;
            return `بلاغك رقم ${r._id.slice(-6)} (${r.type})`;
        });

    const filteredReports = citizenReports.filter(r => filter === "all" || r.status === filter);

    const generateOtp = () => {
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        setGeneratedOtp(otp);
        alert(`تم إرسال كود تغيير كلمة المرور\nالكود: ${otp}`);
    };

    const handleUpdateProfile = async (field: 'phone' | 'email') => {
        const currentPassword = prompt("لأسباب أمنية، يرجى إدخال كلمة المرور الحالية لتأكيد هويتك:");
        if (!currentPassword) return;

        const newValue = prompt(`أدخل ${field === 'phone' ? 'رقم الموبايل' : 'البريد الإلكتروني'} الجديد:`, field === 'phone' ? userPhone : userEmail);
        if (!newValue || newValue === (field === 'phone' ? userPhone : userEmail)) return;

        const bodyData = field === 'phone' ?
            { currentPassword, newPhone: newValue } : { currentPassword, newEmail: newValue };

        try {
            const token = localStorage.getItem('token');
            const res = await fetch('http://localhost:5000/api/auth/profile', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(bodyData)
            });

            const data = await res.json();

            if (res.ok) {
                alert("تم التحديث بنجاح في قاعدة البيانات! 🎉");
                if (field === 'phone') setUserPhone(data.user.phone);
                if (field === 'email') setUserEmail(data.user.email);
            } else {
                alert(data.message || "حدث خطأ أثناء التحديث");
            }
        } catch (error) {
            alert("خطأ في الاتصال بالسيرفر");
        }
    };

    const handlePasswordChange = async () => {
        if (otpCode !== generatedOtp) {
            alert("كود التحقق غير صحيح!");
            return;
        }
        if (newPasswordInput !== confirmPasswordInput) {
            alert("كلمتي المرور غير متطابقتين!");
            return;
        }
        if (!currentPasswordInput || !newPasswordInput) {
            alert("يرجى إدخال جميع الحقول!");
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const res = await fetch('http://localhost:5000/api/auth/profile', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    currentPassword: currentPasswordInput,
                    newPassword: newPasswordInput
                })
            });

            const data = await res.json();

            if (res.ok) {
                alert("تم تغيير كلمة المرور بنجاح! 🚀");
                setOtpStep("idle");
                setOtpCode("");
                setCurrentPasswordInput("");
                setNewPasswordInput("");
                setConfirmPasswordInput("");
            } else {
                alert(data.message || "حدث خطأ");
            }
        } catch (error) {
            alert("خطأ في الاتصال بالسيرفر");
        }
    };

    // دالة إرسال قرار المواطن النهائي
    const handleVerifySubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isResolved === false && !reopenedImage) {
            alert("⚠️ يرجى التقاط صورة تثبت أن المشكلة لا تزال موجودة كدليل قاطع!");
            return;
        }

        setIsVerifying(true);
        const formData = new FormData();
        formData.append("isResolved", String(isResolved));
        if (isResolved === false) {
            formData.append("feedback", citizenFeedback);
            if (reopenedImage) formData.append("image", reopenedImage);
        }

        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`http://localhost:5000/api/reports/${selectedVerificationReport._id}/citizen-verify`, {
                method: "POST",
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formData
            });

            if (res.ok) {
                alert(isResolved ? "🎉 شكراً لك! تم اعتماد الحل وإغلاق البلاغ نهائياً." : "🚨 تم كشف التلاعب! عاد البلاغ للإدارة كـ (مرتجع شديد الخطورة).");
                setSelectedVerificationReport(null);
                setIsResolved(null);
                setCitizenFeedback("");
                setReopenedImage(null);
                fetchCitizenReports();
            } else {
                alert("حدث خطأ أثناء إرسال التقييم");
            }
        } catch (error) {
            alert("خطأ في الاتصال بالسيرفر");
        } finally {
            setIsVerifying(false);
        }
    };

    // =========================================================
    // 🎙️ دوال تحويل الصوت لنص (بورت 8003)
    // =========================================================
    const exportWAV = (audioBuffer: AudioBuffer) => {
        const numOfChan = audioBuffer.numberOfChannels;
        const length = audioBuffer.length * numOfChan * 2 + 44;
        const buffer = new ArrayBuffer(length);
        const view = new DataView(buffer);
        const channels = [];
        let offset = 0;
        let pos = 0;
        const setUint16 = (data: number) => { view.setUint16(pos, data, true); pos += 2; };
        const setUint32 = (data: number) => { view.setUint32(pos, data, true); pos += 4; };

        setUint32(0x46464952); setUint32(length - 8); setUint32(0x45564157);
        setUint32(0x20746d66);
        setUint32(16); setUint16(1); setUint16(numOfChan);
        setUint32(audioBuffer.sampleRate); setUint32(audioBuffer.sampleRate * 2 * numOfChan);
        setUint16(numOfChan * 2); setUint16(16); setUint32(0x61746164); setUint32(length - pos - 4);
        for (let i = 0; i < audioBuffer.numberOfChannels; i++) { channels.push(audioBuffer.getChannelData(i));
        }

        while (pos < length) {
            for (let i = 0; i < numOfChan; i++) {
                let sample = Math.max(-1, Math.min(1, channels[i][offset]));
                sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0;
                view.setInt16(pos, sample, true);
                pos += 2;
            }
            offset++;
        }
        return new Blob([buffer], { type: "audio/wav" });
    };

    const toggleRecording = async (field: "infra" | "emergency" | "complaint") => {
        if (isRecording) {
            mediaRecorderRef.current?.stop();
            setIsRecording(false);
            setIsTranscribing(true);
        } else {
            try {
                setActiveAudioField(field);
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                const mediaRecorder = new MediaRecorder(stream);
                mediaRecorderRef.current = mediaRecorder;
                audioChunksRef.current = [];
                mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
                mediaRecorder.onstop = async () => {
                    const audioBlob = new Blob(audioChunksRef.current);
                    const audioContext = new window.AudioContext();
                    const arrayBuffer = await audioBlob.arrayBuffer();
                    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
                    const wavBlob = exportWAV(audioBuffer);
                    const formData = new FormData();
                    formData.append("audio", wavBlob, "record.wav");

                    try {
                        const res = await fetch("http://127.0.0.1:8003/api/ai/speech-to-text", { method: "POST", body: formData });
                        const data = await res.json();
                        if (res.ok && data.status === "success") {
                            if (field === "infra") setInfraDescription(prev => prev ? prev + " " + data.citizen_text : data.citizen_text);
                            else if (field === "emergency") setEmergencyDescription(prev => prev ? prev + " " + data.citizen_text : data.citizen_text);
                            else setComplaintDescription(prev => prev ? prev + " " + data.citizen_text : data.citizen_text);
                        } else { alert("حدث خطأ في معالجة الصوت: " + data.message);
                        }
                    } catch (error) { alert("تأكد من تشغيل سيرفر الذكاء الاصطناعي على بورت 8003.");
                    }
                    finally { setIsTranscribing(false);
                        setActiveAudioField(null); }
                };
                mediaRecorder.start();
                setIsRecording(true);
            } catch (error) { alert("يرجى السماح للمتصفح باستخدام المايكروفون."); }
        }
    };

    return (
        <div className={`min-h-screen flex ${darkMode ? "bg-gray-900 text-white" : "bg-gray-50"}`} dir="rtl">
            {/* Sidebar */}
            <div className={`w-64 ${darkMode ? "bg-gray-800" : "bg-gradient-to-b from-[#001f3f] to-[#003366]"} text-white shadow-2xl`}>
                <div className="p-6">
                    <div className="flex items-center gap-3 mb-10">
                        <div className="bg-white rounded-full p-2">
                            <svg width="40" height="40" viewBox="0 0 120 120">
                                <circle cx="60" cy="60" r="45" fill="#001f3f" />
                                <circle cx="60" cy="60" r="28" fill="white" />
                                <circle cx="60" cy="60" r="16" fill="#001f3f" />
                                <circle cx="60" cy="54" r="9" fill="white" />
                                <path d="M52 42 Q60 36 68 42 L70 50 L67 68 L53 68 L50 50 Z" fill="#e63946" />
                            </svg>
                        </div>
                        <h1 className="text-2xl font-bold">CivicEye</h1>
                    </div>
                    <nav className="space-y-4">
                        <button
                            onClick={() => {
                                if (isBlocked) {
                                    alert("حسابك محظور! لا يمكنك رفع بلاغات جديدة.");
                                } else {
                                    setShowChoiceModal(true);
                                }
                            }}
                            className={`w-full font-bold py-4 rounded-xl transition ${isBlocked ? "bg-red-800 text-white cursor-not-allowed opacity-70" : "bg-cyan-500 hover:bg-cyan-400 text-[#001f3f]"}`}
                        >
                            {isBlocked ? "حسابك محظور 🚫" : "رفع بلاغ جديد"}
                        </button>
                        <button className="w-full bg-white/10 py-3 px-4 rounded-lg">بلاغاتي</button>
                        <button onClick={() => setShowProfileModal(true)} className="w-full bg-white/10 py-3 px-4 rounded-lg">حسابي</button>
                        
                        {/* 🆕 زرار الإشعارات والإنذارات الجديد */}
                        <button onClick={() => setShowAllAlertsModal(true)} className="w-full bg-red-600/80 hover:bg-red-600 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2 transition shadow-lg">
                            <span>📢</span> الإشعارات والإنذارات
                        </button>

                        <a href="/" className="block py-3 px-4 rounded-lg bg-white/10 text-center">تسجيل خروج</a>
                    </nav>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1">
                <header className={`shadow-lg px-8 py-5 flex justify-between items-center ${darkMode ? "bg-gray-800" : "bg-white"}`}>
                    <div className="flex items-center gap-6">
                        <div className="w-16 h-16 bg-gray-300 rounded-full border-4 border-cyan-500"></div>
                        <h2 className={`text-3xl font-bold ${darkMode ? "text-white" : "text-[#001f3f]"}`}>
                            مرحباً، {userName}
                        </h2>
                    </div>
                    <div className="flex items-center gap-6">
                        <button onClick={() => setShowNotifications(prev => !prev)} className="relative">
                            <span className="text-3xl">🔔</span>
                            <span className="absolute -top-2 -right-2 bg-red-600 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center">
                                {newReportsCount}
                            </span>
                        </button>
                        {showNotifications && (
                            <div className={`absolute top-20 right-8 w-80 ${darkMode ? "bg-gray-800" : "bg-white"} shadow-2xl rounded-2xl p-4 z-50`}>
                                {notifications.map((n, i) => (
                                    <div key={i} className="py-3 border-b border-gray-300 last:border-0">{n}</div>
                                ))}
                            </div>
                        )}
                        <button onClick={() => setDarkMode(!darkMode)} className="text-3xl">
                            {darkMode ? "☀️" : "🌙"}
                        </button>
                    </div>
                </header>

                <div className="p-8">
                    {strikes > 0 && !isBlocked && (
                        <div className="mb-8 bg-orange-100 border-r-8 border-orange-500 text-orange-800 p-6 rounded-2xl flex items-center shadow-md animate-pulse">
                            <span className="text-5xl ml-6">⚠️</span>
                            <div>
                                <h4 className="font-black text-2xl mb-2">تحذير هام: حسابك لديه ({strikes}/3) إنذارات!</h4>
                                <p className="text-lg">تم تسجيل بلاغات كاذبة من حسابك. في حالة الوصول لـ 3 إنذارات سيتم حظر الحساب نهائياً وتعرضك للمساءلة القانونية.</p>
                            </div>
                        </div>
                    )}

                    {isBlocked && (
                        <div className="mb-8 bg-red-100 border-r-8 border-red-600 text-red-800 p-6 rounded-2xl flex items-center shadow-2xl">
                            <span className="text-5xl ml-6">🚨</span>
                            <div>
                                <h4 className="font-black text-2xl mb-2">تم حظر حسابك نهائياً!</h4>
                                <p className="text-lg">لقد تخطيت الحد الأقصى للبلاغات الكاذبة. لا يمكنك رفع أي بلاغات جديدة، يرجى التوجه لمقر مجلس المدينة لإثبات هويتك.</p>
                            </div>
                        </div>
                    )}

                    <div className="flex gap-4 mb-8 flex-wrap">
                        {["all", "new", "inprogress", "solved", "rejected"].map(f => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`px-6 py-3 rounded-xl font-bold transition ${filter === f ? "bg-[#001f3f] text-white" : "bg-gray-700 hover:bg-gray-600 text-gray-200"}`}
                            >
                                {f === "all" ? "الكل" : f === "new" ? "جديدة" : f === "inprogress" ? "تحت التنفيذ" : f === "solved" ? "تم الحل" : "مرفوضة"}
                            </button>
                        ))}
                    </div>

                    <h3 className={`text-2xl font-bold ${darkMode ? "text-white" : "text-[#001f3f]"} mb-6`}>بلاغاتي</h3>
                    {citizenLoading ? (
                        <div className="col-span-full text-center py-32">
                            <p className="text-5xl font-black text-[#001f3f] mb-8">جاري تحميل بلاغاتي...</p>
                            <div className="inline-block animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-[#001f3f]"></div>
                        </div>
                    ) : filteredReports.length === 0 ? (
                        <div className="col-span-full text-center py-32">
                            <p className="text-5xl font-black text-[#001f3f]">لا توجد بلاغات في الوقت الحالي</p>
                            <p className="text-2xl text-gray-600 mt-8">ابدأ برفع بلاغ جديد</p>
                        </div>
                    ) : (
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                            {filteredReports.map((report) => (
                                <div key={report._id} className={`rounded-2xl shadow-xl overflow-hidden hover:shadow-2xl transition ${darkMode ? "bg-gray-800" : "bg-white"}`}>
                                    {report.imageUrl ? (
                                        <div className="h-48 bg-cover bg-center" style={{ backgroundImage: `url(${report.imageUrl})` }}></div>
                                    ) : (
                                        <div className="h-48 bg-gray-200 border-2 border-dashed rounded-t-2xl"></div>
                                    )}
                                    <div className="p-6">
                                        <div className="flex justify-between items-start mb-4">
                                            <h4 className="font-bold text-lg">{report.type}</h4>
                                            <span className={`px-4 py-2 rounded-full text-white font-bold ${report.status === "new" ? "bg-red-500" :
                                                    report.status === "inprogress" ? "bg-yellow-500" :
                                                        report.status === "solved" ? "bg-green-600" :
                                                            "bg-gray-500"
                                                }`}>
                                                {report.status === "new" ? "جديد" :
                                                        report.status === "inprogress" ? "تحت المراجعة" :
                                                            report.status === "solved" ? "تم الحل" :
                                                                "مرفوض"}
                                            </span>
                                        </div>
                                        <p className={`text-gray-600 ${darkMode ? "text-gray-400" : ""}`}>
                                                رقم البلاغ: #{report._id.slice(-6)} • {new Date(report.createdAt).toLocaleDateString('ar-EG')}
                                        </p>

                                        {/* زرار مراجعة المواطن */}
                                        {report.status === "pending_citizen" && (
                                            <button
                                                onClick={() => setSelectedVerificationReport(report)}
                                                className="mt-4 w-full bg-yellow-500 hover:bg-yellow-600 text-[#001f3f] font-black py-3 rounded-xl transition flex justify-center items-center gap-2 animate-bounce shadow-lg"
                                            >
                                                <span className="text-2xl">⚖️</span> راجع الإثبات وأكّد الحل
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* 🆕 البوب أب الإجباري للإنذار الجديد */}
                {showInitialAlertPopup && adminAlerts.length > 0 && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
                        <div className={`w-full max-w-xl rounded-3xl p-8 text-center shadow-2xl transform transition-all scale-100 ${adminAlerts[0].type === 'warning' ? 'bg-gradient-to-b from-red-50 to-white border-t-8 border-red-600' : 'bg-gradient-to-b from-blue-50 to-white border-t-8 border-blue-600'}`}>
                            <div className={`w-24 h-24 rounded-full mx-auto flex items-center justify-center mb-6 shadow-inner ${adminAlerts[0].type === 'warning' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'}`}>
                                <span className="text-6xl">{adminAlerts[0].type === 'warning' ? '⚠️' : '📢'}</span>
                            </div>
                            <h2 className={`text-3xl font-black mb-4 ${adminAlerts[0].type === 'warning' ? 'text-red-700' : 'text-blue-700'}`}>
                                إعلان هام من المحافظة
                            </h2>
                            <h3 className="text-xl font-bold text-gray-800 mb-4 bg-white p-3 rounded-lg border">{adminAlerts[0].title}</h3>
                            <p className="text-lg text-gray-600 leading-relaxed mb-8 font-semibold">
                                {adminAlerts[0].message}
                            </p>
                            <p className="text-sm text-gray-400 mb-8 font-bold">بواسطة: {adminAlerts[0].senderName}</p>
                            <button 
                                onClick={dismissInitialAlert}
                                className={`w-full py-4 rounded-xl font-black text-xl text-white shadow-lg transition transform hover:scale-105 ${adminAlerts[0].type === 'warning' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
                            >
                                تأكيد القراءة والإغلاق
                            </button>
                        </div>
                    </div>
                )}

                {/* 🆕 مودال سجل الإشعارات (للمواطن) */}
                {showAllAlertsModal && (
                    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[9999]" onClick={() => setShowAllAlertsModal(false)}>
                        <div className={`rounded-3xl p-8 max-w-2xl w-full mx-4 max-h-[85vh] flex flex-col ${darkMode ? "bg-gray-900" : "bg-white"}`} onClick={e => e.stopPropagation()}>
                            <div className="flex justify-between items-center mb-6 border-b pb-4">
                                <h3 className={`text-3xl font-black flex items-center gap-3 ${darkMode ? "text-white" : "text-[#001f3f]"}`}>
                                    <span>📢</span> سجل التعميمات والإنذارات
                                </h3>
                                <button onClick={() => setShowAllAlertsModal(false)} className="text-3xl text-gray-500 hover:text-red-500 font-bold">✕</button>
                            </div>
                            
                            <div className="overflow-y-auto flex-1 space-y-4 pr-2">
                                {adminAlerts.length === 0 ? (
                                    <div className="text-center py-20">
                                        <span className="text-6xl opacity-50 block mb-4">📭</span>
                                        <p className="text-xl font-bold text-gray-500">لا توجد إشعارات سابقة من المحافظة</p>
                                    </div>
                                ) : (
                                    adminAlerts.map(alert => (
                                        <div key={alert._id} className={`p-5 rounded-2xl border-r-8 shadow-md transition hover:shadow-lg ${alert.type === 'warning' ? 'border-red-600 bg-red-50' : 'border-blue-600 bg-blue-50'} ${darkMode && alert.type==='warning' ? '!bg-red-900/20 border-red-800' : ''} ${darkMode && alert.type==='info' ? '!bg-blue-900/20 border-blue-800' : ''}`}>
                                            <div className="flex justify-between items-start mb-2">
                                                <h4 className={`text-xl font-black ${alert.type === 'warning' ? 'text-red-700' : 'text-blue-700'} ${darkMode ? '!text-white' : ''}`}>
                                                    {alert.type === 'warning' ? '⚠️ ' : 'ℹ️ '}{alert.title}
                                                </h4>
                                            </div>
                                            <p className={`font-bold mb-3 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>{alert.message}</p>
                                            <div className={`flex justify-between items-center text-xs font-bold text-gray-500 p-2 rounded-lg ${darkMode ? 'bg-black/30' : 'bg-white/60'}`}>
                                                <span>المرسل: {alert.senderName}</span>
                                                <span dir="ltr">{new Date(alert.createdAt).toLocaleString('ar-EG')}</span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* مودال الاختيار */}
                {showChoiceModal && (
                    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowChoiceModal(false)}>
                        <div className={`bg-white dark:bg-gray-800 rounded-3xl p-12 max-w-4xl w-full mx-4`} onClick={(e) => e.stopPropagation()}>
                            <h3 className="text-4xl font-bold text-[#001f3f] dark:text-white mb-12 text-center">اختر نوع البلاغ</h3>
                            <div className="grid md:grid-cols-1 lg:grid-cols-3 gap-8">
                                <button
                                    onClick={() => {
                                        setShowChoiceModal(false);
                                        setShowInfrastructureModal(true);
                                    }}
                                    className="bg-gradient-to-br from-yellow-400 to-yellow-600 text-[#001f3f] py-20 rounded-3xl font-black text-3xl shadow-2xl hover:shadow-3xl transform hover:scale-105 transition"
                                >
                                    مشكلة بنية تحتية
                                </button>
                                <button
                                    onClick={() => {
                                        setShowChoiceModal(false);
                                        setShowEmergencyModal(true);
                                    }}
                                    className="bg-gradient-to-br from-red-600 to-red-800 text-white py-20 rounded-3xl font-black text-3xl shadow-2xl hover:shadow-3xl transform hover:scale-105 transition"
                                >
                                    بلاغ طوارئ
                                </button>
                                <button
                                    onClick={() => {
                                        setShowChoiceModal(false);
                                        setShowComplaintModal(true);
                                    }}
                                    className="bg-gradient-to-br from-purple-600 to-purple-800 text-white py-20 rounded-3xl font-black text-3xl shadow-2xl hover:shadow-3xl transform hover:scale-105 transition"
                                >
                                    شكوى إدارية / مخالفة
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* مودال البنية التحتية */}
                {showInfrastructureModal && (
                    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowInfrastructureModal(false)}>
                        <div className={`rounded-3xl p-10 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto ${darkMode ? "bg-gray-800" : "bg-white"}`} onClick={(e) => e.stopPropagation()}>
                            <h3 className={`text-3xl font-bold ${darkMode ? "text-white" : "text-[#001f3f]"} mb-8`}>رفع بلاغ جديد</h3>
                            <div className="space-y-6">

                                {/* 🔥 إضافة قائمة المراكز هنا */}
                                <div>
                                    <label className={`block text-lg font-bold mb-3 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>المركز / المدينة (إجباري للتوجيه الصحيح)</label>
                                    <select
                                        value={selectedCity}
                                        onChange={(e) => setSelectedCity(e.target.value)}
                                        className={`w-full p-4 border-2 rounded-2xl text-lg focus:border-cyan-500 outline-none ${darkMode ? "bg-gray-700 text-white border-gray-600" : "bg-white border-gray-300 text-black"}`}
                                        required
                                    >
                                        <option value="" disabled className="text-gray-500">📍 اختر المركز</option>
                                        <option value="المنصورة">المنصورة</option>
                                        <option value="طلخا">طلخا</option>
                                        <option value="ميت غمر">ميت غمر</option>
                                        <option value="السنبلاوين">السنبلاوين</option>
                                        <option value="بلقاس">بلقاس</option>
                                        <option value="دكرنس">دكرنس</option>
                                        <option value="أجا">أجا</option>
                                        <option value="شربين">شربين</option>
                                        <option value="المنزلة">المنزلة</option>
                                        <option value="المطرية">المطرية</option>
                                        <option value="منية النصر">منية النصر</option>
                                        <option value="نبروه">نبروه</option>
                                        <option value="جمصة">جمصة</option>
                                        <option value="الكردي">الكردي</option>
                                        <option value="ميت سلسيل">ميت سلسيل</option>
                                        <option value="بني عبيد">بني عبيد</option>
                                        <option value="تمي الأمديد">تمي الأمديد</option>
                                        <option value="الجمالية">الجمالية</option>
                                        <option value="محلة دمنة">محلة دمنة</option>
                                    </select>
                                </div>

                                <div>
                                    <label className={`block text-lg font-bold mb-3 ${darkMode ? "text-gray-300" : "text-[#001f3f]"}`}>المرفقات المصورة (إجباري)</label>
                                    <div className={`border-2 border-dashed rounded-2xl p-6 transition ${darkMode ? "bg-gray-800 border-gray-600" : "bg-gray-50 border-gray-300"}`}>
                                        <p className="text-center text-gray-500 font-bold mb-6">يرجى إرفاق صورة واضحة تفيد بوجود المشكلة</p>
                                        <div className="flex gap-4 justify-center">
                                            {/* زر المعرض */}
                                            <input type="file" accept="image/*" onChange={(e) => setInfraImage(e.target.files?.[0] || null)} className="hidden" id="infra-gallery-input" />
                                            <label htmlFor="infra-gallery-input" className={`flex-1 cursor-pointer border border-[#001f3f] text-[#001f3f] py-4 px-4 rounded-xl font-bold flex flex-col items-center gap-3 transition hover:bg-gray-200 ${darkMode ? "text-gray-300 border-gray-500 hover:bg-gray-700" : ""}`}>
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                                                </svg>
                                                إرفاق ملف
                                            </label>

                                            {/* زر الكاميرا */}
                                            <input type="file" accept="image/*" capture="environment" onChange={(e) => setInfraImage(e.target.files?.[0] || null)} className="hidden" id="infra-camera-input" />
                                            <label htmlFor="infra-camera-input" className="flex-1 cursor-pointer bg-[#001f3f] text-white py-4 px-4 rounded-xl font-bold hover:bg-[#003366] shadow-md flex flex-col items-center gap-3 transition">
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
                                                </svg>
                                                التقاط صورة
                                            </label>
                                        </div>
                                        {infraImage && <div className="mt-4 p-3 bg-green-50 border border-green-200 text-green-800 rounded-lg text-sm font-bold flex items-center justify-center gap-2">✓ تم تحميل المرفق: {infraImage.name}</div>}
                                    </div>
                                </div>

                                <div>
                                    <label className={`block text-lg font-bold mb-3 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>وصف المشكلة (إجباري)</label>
                                    <div className="relative mb-6">
                                        <textarea
                                            value={infraDescription}
                                            onChange={(e) => setInfraDescription(e.target.value)}
                                            required
                                            placeholder="اكتب وصف المشكلة، أو استخدم المايكروفون..."
                                            className={`w-full p-4 border-2 rounded-2xl focus:border-cyan-500 pr-16 ${darkMode ? "bg-gray-700" : ""}`}
                                            rows={4}
                                            disabled={isTranscribing && activeAudioField === "infra"}
                                        ></textarea>
                                        <button
                                            type="button"
                                            onClick={() => toggleRecording("infra")}
                                            disabled={isTranscribing && activeAudioField === "infra"}
                                            className={`absolute left-2 bottom-2 p-3 rounded-full shadow-md transition-all duration-300 flex items-center justify-center
                                            ${(isTranscribing && activeAudioField === "infra") ? 'bg-gray-400 cursor-not-allowed' :
                                                    (isRecording && activeAudioField === "infra") ? 'bg-red-600 animate-pulse scale-110' : 'bg-cyan-600 hover:bg-cyan-700'}`}
                                        >
                                            {(isTranscribing && activeAudioField === "infra") ? (
                                                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                            ) : (<span className="text-white text-xl">🎤</span>)}
                                        </button>
                                        {(isRecording && activeAudioField === "infra") && <p className="text-red-600 font-bold mt-2 text-sm animate-pulse">🔴 جاري الاستماع...</p>}
                                        {(isTranscribing && activeAudioField === "infra") && <p className="text-blue-600 font-bold mt-2 text-sm">⏳ يتم تحويل الصوت لنص...</p>}
                                    </div>
                                </div>
                                <div>
                                    <label className={`block text-lg font-bold mb-3 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>العنوان التفصيلي</label>
                                    <input
                                        type="text"
                                        value={infraLocation}
                                        onChange={(e) => setInfraLocation(e.target.value)}
                                        placeholder="مثال: حي الزهور – شارع الجيش بجوار المسجد الكبير"
                                        required
                                        className={`w-full p-4 rounded-2xl border-4 border-cyan-500 text-lg ${darkMode ? "bg-gray-700" : ""}`}
                                    />
                                </div>
                                <div className="mt-4 text-center">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (navigator.geolocation) {
                                                navigator.geolocation.getCurrentPosition(
                                                    (position) => {
                                                        setInfraLat(position.coords.latitude.toString());
                                                        setInfraLng(position.coords.longitude.toString());
                                                        alert("تم الحصول على موقعك الحالي بنجاح!");
                                                    },
                                                    (error) => {
                                                        alert("فشل في الحصول على الموقع: " + error.message);
                                                    }
                                                );
                                            } else {
                                                alert("المتصفح لا يدعم خاصية الموقع");
                                            }
                                        }}
                                        className="bg-cyan-500 hover:bg-cyan-400 text-[#001f3f] font-bold py-4 px-8 rounded-2xl text-lg w-full"
                                    >
                                        استخدام موقعي الحالي
                                    </button>
                                </div>
                                <button
                                    onClick={async () => {
                                        const token = localStorage.getItem('token');
                                        if (!token) {
                                            alert('يرجى تسجيل الدخول أولاً');
                                            return;
                                        }

                                        // 🔥 تحديث شرط الإرسال عشان يتأكد من اختيار المركز
                                        if (!selectedCity || !infraImage || !infraDescription || !infraLat || !infraLng) {
                                            alert("يرجى اختيار المركز، وملء جميع الحقول وتحديد الموقع والصورة");
                                            return;
                                        }
                                        setInfraLoading(true);
                                        const formData = new FormData();
                                        formData.append("type", "مشكلة بنية تحتية");
                                        formData.append("location", infraLocation);
                                        formData.append("lat", infraLat);
                                        formData.append("lng", infraLng);
                                        formData.append("description", infraDescription);
                                        formData.append("image", infraImage);
                                        formData.append("city", selectedCity); // 🔥 السطر السحري لربط المركز بالداتابيز

                                        try {
                                            const res = await fetch("http://localhost:5000/api/reports", {
                                                method: "POST",
                                                headers: {
                                                    'Authorization': `Bearer ${token}`,
                                                },
                                                body: formData,
                                            });
                                            const data = await res.json();
                                            // 👁️ التقاط إيرور التكرار 409
                                            if (res.status === 409) {
                                                setShowInfrastructureModal(false);
                                                setShowDuplicateModal(true);
                                                setInfraLoading(false);
                                                return;
                                            }
                                            if (res.ok) {
                                                alert("تم رفع البلاغ بنجاح! سيتم التواصل معك قريبًا");
                                                fetchCitizenReports();
                                                setShowInfrastructureModal(false);
                                                setInfraImage(null);
                                                setInfraDescription("");
                                                setInfraLat("");
                                                setInfraLng("");
                                                setSelectedCity(""); // تفريغ الخيار بعد النجاح
                                            } else {
                                                alert(data.message || "فشل في رفع البلاغ");
                                            }
                                        } catch (error) {
                                            alert("خطأ في الاتصال بالسيرفر");
                                        } finally {
                                            setInfraLoading(false);
                                        }
                                    }}
                                    disabled={infraLoading}
                                    className="w-full mt-4 bg-gradient-to-r from-[#001f3f] to-[#003366] text-white py-5 rounded-2xl font-bold text-xl hover:shadow-2xl transform hover:scale-105 transition disabled:opacity-70"
                                >
                                    {infraLoading ? "جاري الإرسال..." : "إرسال البلاغ الآن"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* مودال الطوارئ */}
                {showEmergencyModal && (
                    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowEmergencyModal(false)}>
                        <div className="bg-gradient-to-br from-red-600 to-red-800 text-white rounded-3xl p-10 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                            <h3 className="text-3xl font-black mb-8 text-center">بلاغ طوارئ – سيتم التعامل فورًا</h3>
                            <div className="space-y-6">

                                {/* 🔥 إضافة قائمة المراكز هنا */}
                                <div>
                                    <label className="block text-xl font-bold mb-3">المركز / المدينة (إجباري)</label>
                                    <select
                                        value={selectedCity}
                                        onChange={(e) => setSelectedCity(e.target.value)}
                                        className="w-full p-4 rounded-2xl border-4 border-white bg-white/20 text-white text-lg [&>option]:text-black outline-none"
                                        required
                                    >
                                        <option value="" disabled className="text-gray-500">📍 اختر المركز</option>
                                        <option value="المنصورة">المنصورة</option>
                                        <option value="طلخا">طلخا</option>
                                        <option value="ميت غمر">ميت غمر</option>
                                        <option value="السنبلاوين">السنبلاوين</option>
                                        <option value="بلقاس">بلقاس</option>
                                        <option value="دكرنس">دكرنس</option>
                                        <option value="أجا">أجا</option>
                                        <option value="شربين">شربين</option>
                                        <option value="المنزلة">المنزلة</option>
                                        <option value="المطرية">المطرية</option>
                                        <option value="منية النصر">منية النصر</option>
                                        <option value="نبروه">نبروه</option>
                                        <option value="جمصة">جمصة</option>
                                        <option value="الكردي">الكردي</option>
                                        <option value="ميت سلسيل">ميت سلسيل</option>
                                        <option value="بني عبيد">بني عبيد</option>
                                        <option value="تمي الأمديد">تمي الأمديد</option>
                                        <option value="الجمالية">الجمالية</option>
                                        <option value="محلة دمنة">محلة دمنة</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xl font-bold mb-3">التوثيق المرئي للطوارئ (إجباري)</label>
                                    <div className="border border-red-400 bg-red-900/20 rounded-2xl p-6 text-center">
                                        <p className="text-red-200 font-bold mb-6">يرجى توثيق الحدث لسرعة استجابة فرق الإنقاذ</p>
                                        <div className="flex gap-4 justify-center">
                                            {/* زر المعرض */}
                                            <input type="file" accept="image/*" onChange={(e) => setEmergencyImage(e.target.files?.[0] || null)} className="hidden" id="emergency-gallery-input" />
                                            <label htmlFor="emergency-gallery-input" className="flex-1 cursor-pointer bg-transparent border border-red-200 text-red-100 py-4 px-4 rounded-xl font-bold hover:bg-red-800/50 transition flex flex-col items-center gap-3">
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                                                </svg>
                                                إرفاق من الجهاز
                                            </label>

                                            {/* زر الكاميرا */}
                                            <input type="file" accept="image/*" capture="environment" onChange={(e) => setEmergencyImage(e.target.files?.[0] || null)} className="hidden" id="emergency-camera-input" />
                                            <label htmlFor="emergency-camera-input" className="flex-1 cursor-pointer bg-white text-red-700 py-4 px-4 rounded-xl font-bold hover:bg-gray-100 shadow-xl transition flex flex-col items-center gap-3">
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
                                                </svg>
                                                تصوير مباشر
                                            </label>
                                        </div>
                                        {emergencyImage && <div className="mt-4 p-2 bg-white/20 text-white rounded-lg text-sm font-bold flex items-center justify-center gap-2">✓ تم الإرفاق: {emergencyImage.name}</div>}
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xl font-bold mb-3">وصف مختصر للطوارئ (إجباري)</label>
                                    <div className="relative mb-6">
                                        <textarea
                                            value={emergencyDescription}
                                            onChange={(e) => setEmergencyDescription(e.target.value)}
                                            required
                                            placeholder="تحدث أو اكتب الوصف..."
                                            className="w-full p-4 border-2 border-white bg-white/20 rounded-2xl text-white placeholder-gray-300 pr-14"
                                            rows={3}
                                            disabled={isTranscribing && activeAudioField === "emergency"}
                                        ></textarea>
                                        <button
                                            type="button"
                                            onClick={() => toggleRecording("emergency")}
                                            disabled={isTranscribing && activeAudioField === "emergency"}
                                            className={`absolute left-2 bottom-2 p-3 rounded-full shadow-md transition-all duration-300 flex items-center justify-center
                                            ${(isTranscribing && activeAudioField === "emergency") ? 'bg-gray-400 cursor-not-allowed' :
                                                    (isRecording && activeAudioField === "emergency") ? 'bg-white animate-pulse scale-110' : 'bg-black/40 hover:bg-black/60'}`}
                                        >
                                            {(isTranscribing && activeAudioField === "emergency") ? (
                                                <div className="w-5 h-5 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
                                            ) : (<span className={isRecording && activeAudioField === "emergency" ? "text-red-600 text-xl" : "text-white text-xl"}>🎤</span>)}
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xl font-bold mb-3">العنوان التفصيلي</label>
                                    <input
                                        type="text"
                                        value={emergencyLocation}
                                        onChange={(e) => setEmergencyLocation(e.target.value)}
                                        placeholder="اكتب العنوان التفصيلي..."
                                        required
                                        className="w-full p-4 rounded-2xl border-4 border-white bg-white/20 text-white placeholder-gray-300 text-lg"
                                    />
                                </div>
                                <div className="mt-4 text-center">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (navigator.geolocation) {
                                                navigator.geolocation.getCurrentPosition(
                                                    (position) => {
                                                        setEmergencyLat(position.coords.latitude.toString());
                                                        setEmergencyLng(position.coords.longitude.toString());
                                                        alert("تم الحصول على موقعك الحالي بنجاح!");
                                                    },
                                                    (error) => {
                                                        alert("فشل في الحصول على الموقع: " + error.message);
                                                    }
                                                );
                                            } else {
                                                alert("المتصفح لا يدعم خاصية الموقع");
                                            }
                                        }}
                                        className="bg-white text-red-600 py-4 px-8 w-full rounded-2xl font-black text-xl shadow-2xl transform hover:scale-105 transition"
                                    >
                                        استخدام موقعي الحالي
                                    </button>
                                </div>
                                <button
                                    onClick={async () => {
                                        const token = localStorage.getItem('token');
                                        if (!token) {
                                            alert('يرجى تسجيل الدخول أولاً');
                                            return;
                                        }

                                        // 🔥 تحديث شرط الإرسال
                                        if (!selectedCity || !emergencyImage || !emergencyDescription || !emergencyLat || !emergencyLng) {
                                            alert("يرجى اختيار المركز وملء جميع الحقول واختيار صورة وموقع");
                                            return;
                                        }
                                        setEmergencyLoading(true);
                                        const formData = new FormData();
                                        formData.append("type", "بلاغ طوارئ");
                                        formData.append("location", emergencyLocation);
                                        formData.append("lat", emergencyLat);
                                        formData.append("lng", emergencyLng);
                                        formData.append("description", emergencyDescription);
                                        formData.append("image", emergencyImage);
                                        formData.append("city", selectedCity); // 🔥 إضافة المركز للطوارئ كمان

                                        try {
                                            const res = await fetch("http://localhost:5000/api/reports", {
                                                method: "POST",
                                                headers: {
                                                    'Authorization': `Bearer ${token}`,
                                                },
                                                body: formData,
                                            });
                                            const data = await res.json();
                                            // 👁️ التقاط إيرور التكرار 409
                                            if (res.status === 409) {
                                                setShowEmergencyModal(false);
                                                setShowDuplicateModal(true);
                                                setEmergencyLoading(false);
                                                return;
                                            }
                                            if (res.ok) {
                                                alert("تم إرسال بلاغ الطوارئ بنجاح! سيتم التعامل فورًا");
                                                fetchCitizenReports();
                                                setShowEmergencyModal(false);
                                                setEmergencyImage(null);
                                                setEmergencyDescription("");
                                                setEmergencyLat("");
                                                setEmergencyLng("");
                                                setSelectedCity("");
                                            } else {
                                                alert(data.message || "فشل في رفع البلاغ");
                                            }
                                        } catch (error) {
                                            alert("خطأ في الاتصال بالسيرفر");
                                        } finally {
                                            setEmergencyLoading(false);
                                        }
                                    }}
                                    disabled={emergencyLoading}
                                    className="w-full mt-4 bg-white text-red-600 py-5 rounded-3xl font-black text-2xl shadow-2xl transform hover:scale-105 transition disabled:opacity-70"
                                >
                                    {emergencyLoading ? "جاري الإرسال..." : "إرسال البلاغ الطارئ الآن"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* مودال الشكاوى الإدارية والمخالفات */}
                {showComplaintModal && (
                    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowComplaintModal(false)}>
                        <div className={`rounded-3xl p-10 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto ${darkMode ? "bg-gray-800" : "bg-white"}`} onClick={(e) => e.stopPropagation()}>
                            <h3 className={`text-3xl font-bold text-purple-700 mb-8 border-b-4 border-purple-200 pb-4`}>تقديم شكوى إدارية أو مخالفة</h3>
                            <div className="space-y-6">

                                {/* المركز (إجباري) */}
                                <div>
                                    <label className={`block text-lg font-bold mb-3 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>المركز / المدينة (إجباري للتوجيه)</label>
                                    <select value={selectedCity} onChange={(e) => setSelectedCity(e.target.value)} required className={`w-full p-4 border-2 rounded-2xl text-lg focus:border-purple-500 outline-none ${darkMode ? "bg-gray-700 text-white border-gray-600" : "bg-white border-gray-300 text-black"}`}>
                                        <option value="" disabled>📍 اختر المركز التابع له الشكوى</option>
                                        {['المنصورة', 'طلخا', 'ميت غمر', 'السنبلاوين', 'بلقاس', 'دكرنس', 'أجا', 'شربين', 'المنزلة', 'المطرية', 'منية النصر', 'نبروه', 'جمصة', 'الكردي', 'ميت سلسيل', 'بني عبيد', 'تمي الأمديد', 'الجمالية', 'محلة دمنة'].map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>

                                {/* نوع المخالفة */}
                                <div>
                                    <label className={`block text-lg font-bold mb-3 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>تصنيف المخالفة (إجباري)</label>
                                    <select value={complaintCategory} onChange={(e) => setComplaintCategory(e.target.value)} required className={`w-full p-4 border-2 rounded-2xl text-lg focus:border-purple-500 outline-none ${darkMode ? "bg-gray-700 text-white border-gray-600" : "bg-white border-gray-300 text-black"}`}>
                                        <option value="" disabled>📑 اختر نوع المخالفة</option>
                                        <option value="إشغالات طريق ومرافق">إشغالات طريق ومرافق (كشك، قهوة، رصيف)</option>
                                        <option value="مخالفات مواصلات ومواقف">مخالفات مواصلات ومواقف (زيادة أجرة، تقسيم خط)</option>
                                        <option value="تموين وأسواق">تموين وأسواق (غلاء أسعار، سلع فاسدة، مخابز)</option>
                                        <option value="بيئة وتلوث">بيئة وتلوث (حرق قمامة، إزعاج، تعدي على أراضي)</option>
                                    </select>
                                </div>

                                {/* بيانات المخالف */}
                                <div>
                                    <label className={`block text-lg font-bold mb-3 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>بيانات المخالف (إجباري)</label>
                                    <input type="text" value={complaintViolator} onChange={(e) => setComplaintViolator(e.target.value)} placeholder="مثال: سيارة رقم (د ق ج 123) / سوبر ماركت (البركة)" required className={`w-full p-4 rounded-2xl border-2 focus:border-purple-500 text-lg ${darkMode ? "bg-gray-700" : ""}`} />
                                </div>

                                {/* وصف المشكلة (بالمايك) */}
                                <div>
                                    <label className={`block text-lg font-bold mb-3 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>تفاصيل الشكوى (إجباري)</label>
                                    <div className="relative mb-2">
                                        <textarea value={complaintDescription} onChange={(e) => setComplaintDescription(e.target.value)} required placeholder="اشرح ما حدث بالتفصيل، أو استخدم المايكروفون..." className={`w-full p-4 border-2 rounded-2xl focus:border-purple-500 pr-16 ${darkMode ? "bg-gray-700" : ""}`} rows={4} disabled={isTranscribing && activeAudioField === "complaint"}></textarea>
                                        <button type="button" onClick={() => toggleRecording("complaint")} disabled={isTranscribing && activeAudioField === "complaint"} className={`absolute left-2 bottom-2 p-3 rounded-full shadow-md transition-all duration-300 flex items-center justify-center ${(isTranscribing && activeAudioField === "complaint") ? 'bg-gray-400 cursor-not-allowed' : (isRecording && activeAudioField === "complaint") ? 'bg-red-600 animate-pulse scale-110' : 'bg-purple-600 hover:bg-purple-700'}`}>
                                            {(isTranscribing && activeAudioField === "complaint") ? (<div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>) : (<span className="text-white text-xl">🎤</span>)}
                                        </button>
                                    </div>
                                    {(isRecording && activeAudioField === "complaint") && <p className="text-red-600 font-bold text-sm animate-pulse">🔴 جاري الاستماع...</p>}
                                    {(isTranscribing && activeAudioField === "complaint") && <p className="text-purple-600 font-bold text-sm">⏳ يتم تحويل الصوت لنص...</p>}
                                </div>

                                {/* العنوان التفصيلي */}
                                <div>
                                    <label className={`block text-lg font-bold mb-3 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>مكان المخالفة بدقة (إجباري)</label>
                                    <input type="text" value={complaintLocation} onChange={(e) => setComplaintLocation(e.target.value)} placeholder="مثال: شارع المحطة، أمام صيدلية النور" required className={`w-full p-4 rounded-2xl border-2 focus:border-purple-500 text-lg ${darkMode ? "bg-gray-700" : ""}`} />
                                </div>

                                {/* موقع الـ GPS */}
                                <div className="mt-4 text-center">
                                    <button type="button" onClick={() => {
                                        if (navigator.geolocation) { navigator.geolocation.getCurrentPosition((position) => { setComplaintLat(position.coords.latitude.toString()); setComplaintLng(position.coords.longitude.toString()); alert("تم تسجيل إحداثيات الموقع!"); }, () => alert("فشل في الحصول على الموقع")); }
                                    }} className="bg-purple-100 text-purple-800 font-bold py-3 px-8 rounded-2xl text-md w-full hover:bg-purple-200 transition border border-purple-300">📍 إرفاق موقعي الحالي (GPS)</button>
                                </div>

                                {/* الصورة (اختياري) */}
                                <div>
                                    <label className={`block text-lg font-bold mb-3 ${darkMode ? "text-gray-300" : "text-[#001f3f]"}`}>إثبات مصور (اختياري)</label>
                                    <div className={`border-2 border-dashed border-purple-300 rounded-2xl p-6 transition ${darkMode ? "bg-gray-800" : "bg-purple-50"}`}>
                                        <div className="flex gap-4 justify-center">
                                            <input type="file" accept="image/*" onChange={(e) => setComplaintImage(e.target.files?.[0] || null)} className="hidden" id="complaint-gallery-input" />
                                            <label htmlFor="complaint-gallery-input" className={`flex-1 cursor-pointer border border-purple-600 text-purple-700 py-3 rounded-xl font-bold flex justify-center items-center gap-2 hover:bg-purple-100 transition`}>📁 إرفاق صورة</label>
                                            <input type="file" accept="image/*" capture="environment" onChange={(e) => setComplaintImage(e.target.files?.[0] || null)} className="hidden" id="complaint-camera-input" />
                                            <label htmlFor="complaint-camera-input" className="flex-1 cursor-pointer bg-purple-600 text-white py-3 rounded-xl font-bold flex justify-center items-center gap-2 hover:bg-purple-700 shadow-md transition">📸 تصوير</label>
                                        </div>
                                        {complaintImage && <p className="mt-4 text-purple-800 font-bold text-sm text-center">✓ تم الإرفاق: {complaintImage.name}</p>}
                                    </div>
                                </div>

                                {/* زر الإرسال */}
                                <button
                                    onClick={async () => {
                                        const token = localStorage.getItem('token');
                                        if (!token) return alert('يرجى تسجيل الدخول أولاً');
                                        if (!selectedCity || !complaintCategory || !complaintViolator || !complaintDescription || !complaintLocation) return alert("يرجى ملء جميع الحقول الإجبارية");

                                        setComplaintLoading(true);
                                        const formData = new FormData();

                                        // 🧠 دمجنا التصنيف والمخالف في الوصف عشان منعدلش الداتابيز
                                        const finalDescription = `[${complaintCategory}] - بيانات المخالف: (${complaintViolator}) - التفاصيل: ${complaintDescription}`;

                                        formData.append("type", "شكوى إدارية");
                                        formData.append("department", "city"); // الشكوى بتروح لمجلس المدينة فقط
                                        formData.append("city", selectedCity);
                                        formData.append("location", complaintLocation);
                                        formData.append("description", finalDescription);
                                        if (complaintLat) formData.append("lat", complaintLat);
                                        if (complaintLng) formData.append("lng", complaintLng);
                                        if (complaintImage) formData.append("image", complaintImage); // اختياري

                                        try {
                                            const res = await fetch("http://localhost:5000/api/reports", {
                                                method: "POST", headers: { 'Authorization': `Bearer ${token}` }, body: formData,
                                            });

                                            if (res.ok) {
                                                alert("تم إرسال الشكوى للجهات المختصة وجاري المتابعة!");
                                                fetchCitizenReports();
                                                setShowComplaintModal(false); setComplaintImage(null); setComplaintDescription(""); setComplaintViolator(""); setComplaintCategory(""); setComplaintLocation(""); setComplaintLat(""); setComplaintLng(""); setSelectedCity("");
                                            } else { alert("فشل في إرسال الشكوى"); }
                                        } catch (error) { alert("خطأ في الاتصال"); } finally { setComplaintLoading(false); }
                                    }}
                                    disabled={complaintLoading}
                                    className="w-full mt-4 bg-purple-700 text-white py-5 rounded-2xl font-black text-xl hover:bg-purple-800 shadow-xl transform hover:scale-105 transition disabled:opacity-70"
                                >
                                    {complaintLoading ? "جاري تسجيل المخالفة..." : "إرسال الشكوى للجهة المختصة"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* رسالة نجاح */}
                {showSuccess && (
                    <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
                        <div className="bg-green-600 text-white px-10 py-6 rounded-2xl shadow-2xl text-3xl font-bold animate-bounce">
                            تم إرسال البلاغ بنجاح! 🎉
                        </div>
                    </div>
                )}

                {/* مودال حسابي */}
                {showProfileModal && (
                    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => { setShowProfileModal(false); setOtpStep("idle"); }}>
                        <div className={`rounded-3xl p-10 max-w-3xl w-full mx-4 ${darkMode ? "bg-gray-800" : "bg-white"}`} onClick={(e) => e.stopPropagation()}>
                            <h3 className={`text-3xl font-bold ${darkMode ? "text-white" : "text-[#001f3f]"} mb-8 text-center`}>حسابي</h3>
                            {otpStep === "idle" ? (
                                <div className="space-y-8">
                                    <div className="flex justify-center">
                                        <div className="relative">
                                            <div className="w-32 h-32 bg-gray-300 rounded-full border-8 border-cyan-500"></div>
                                            <button onClick={() => alert("سيتم تفعيل تغيير الصورة قريباً")} className="absolute bottom-0 right-0 bg-cyan-500 text-white p-3 rounded-full shadow-lg hover:bg-cyan-400">تغيير</button>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-6">
                                        <div>
                                            <label className={`block text-lg font-bold ${darkMode ? "text-gray-300" : "text-gray-700"}`}>الاسم الرباعي</label>
                                            <input type="text" value={userName} readOnly className={`w-full p-4 ${darkMode ? "bg-gray-700" : "bg-gray-100"} rounded-xl text-lg`} />
                                            <p className="text-sm text-gray-500 mt-1">لا يمكن تعديل الاسم لأسباب أمنية</p>
                                        </div>
                                        <div>
                                            <label className={`block text-lg font-bold ${darkMode ? "text-gray-300" : "text-gray-700"}`}>الرقم القومي</label>
                                            <input type="text" value={userNationalId} readOnly className={`w-full p-4 ${darkMode ? "bg-gray-700" : "bg-gray-100"} rounded-xl text-lg`} />
                                            <p className="text-sm text-red-600 mt-1">لا يمكن تعديل الرقم القومي نهائيًا</p>
                                        </div>
                                        <div>
                                            <label className={`block text-lg font-bold ${darkMode ? "text-gray-300" : "text-gray-700"}`}>رقم الموبايل</label>
                                            <div className="flex gap-3">
                                                <input type="text" value={userPhone} readOnly className={`flex-1 p-4 border-2 rounded-xl ${darkMode ? "bg-gray-700" : ""}`} />
                                                <button onClick={() => handleUpdateProfile('phone')} className="bg-cyan-500 text-white px-6 py-4 rounded-xl font-bold hover:bg-cyan-400">تغيير</button>
                                            </div>
                                        </div>
                                        <div>
                                            <label className={`block text-lg font-bold ${darkMode ? "text-gray-300" : "text-gray-700"}`}>البريد الإلكتروني</label>
                                            <div className="flex gap-3">
                                                <input type="email" value={userEmail} readOnly className={`flex-1 p-4 border-2 rounded-xl ${darkMode ? "bg-gray-700" : ""}`} />
                                                <button onClick={() => handleUpdateProfile('email')} className="bg-cyan-500 text-white px-6 py-4 rounded-xl font-bold hover:bg-cyan-400">تغيير</button>
                                            </div>
                                        </div>
                                        <div className="col-span-2">
                                            <button onClick={() => setOtpStep("password")} className="w-full bg-gradient-to-r from-[#001f3f] to-[#003366] text-white py-5 rounded-2xl font-bold text-xl hover:shadow-2xl transition">
                                                تغيير كلمة المرور
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-6 text-center">
                                    <h4 className={`text-2xl font-bold ${darkMode ? "text-white" : "text-[#001f3f]"}`}>تغيير كلمة المرور</h4>
                                    <button onClick={generateOtp} className="bg-cyan-500 text-white py-4 px-10 rounded-xl font-bold text-xl">إرسال كود التحقق للجوال</button>
                                    {generatedOtp && (
                                        <>
                                            <input type="text" placeholder="أدخل الكود (6 أرقام)" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} className={"w-64 p-5 text-center text-3xl tracking-widest border-4 rounded-2xl " + (darkMode ? "bg-gray-700" : "")} maxLength={6} />
                                            <input type="password" placeholder="كلمة المرور الحالية" value={currentPasswordInput} onChange={(e) => setCurrentPasswordInput(e.target.value)} className={"w-64 p-5 border-2 rounded-2xl mt-4 " + (darkMode ? "bg-gray-700" : "")} />
                                            <input type="password" placeholder="كلمة المرور الجديدة" value={newPasswordInput} onChange={(e) => setNewPasswordInput(e.target.value)} className={"w-64 p-5 border-2 rounded-2xl mt-4 " + (darkMode ? "bg-gray-700" : "")} />
                                            <input type="password" placeholder="تأكيد كلمة المرور" value={confirmPasswordInput} onChange={(e) => setConfirmPasswordInput(e.target.value)} className={"w-64 p-5 border-2 rounded-2xl mt-4 " + (darkMode ? "bg-gray-700" : "")} />
                                            <button onClick={handlePasswordChange} className="bg-green-600 text-white py-5 px-20 rounded-2xl font-bold text-xl mt-6">تأكيد التغيير</button>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ========================================== */}
                {/* ⚖️ مودال محكمة المواطن (تأكيد أو رفض الحل) */}
                {/* ========================================== */}
                {selectedVerificationReport && (
                    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
                        <div className={`w-full max-w-lg rounded-3xl p-6 relative max-h-[90vh] overflow-y-auto ${darkMode ? "bg-gray-900 text-white" : "bg-white text-[#001f3f]"}`}>
                            <button onClick={() => { setSelectedVerificationReport(null); setIsResolved(null); }} className="absolute top-4 left-4 text-gray-500 hover:text-red-500 text-2xl font-bold">✕</button>

                            <h2 className="text-3xl font-black mb-6 text-center border-b pb-4 flex items-center justify-center gap-2">
                                <span className="text-4xl">🔎</span> المراجعة الميدانية
                            </h2>

                            {/* إثبات الفني */}
                            <div className="mb-6 bg-gray-50 dark:bg-gray-800 p-4 rounded-2xl border border-gray-200 dark:border-gray-700">
                                <p className="font-bold mb-2 text-cyan-600">📸 صورة الحل المرفوعة من فريق العمل:</p>
                                <img src={selectedVerificationReport.techImageUrl} alt="إثبات الفني" className="w-full h-48 object-cover rounded-xl shadow-md mb-4" />
                            </div>

                            {/* قرار المواطن */}
                            <div className="mb-6">
                                <p className="text-xl font-black mb-4 text-center">هل تم حل المشكلة بالفعل على أرض الواقع؟</p>
                                <div className="flex gap-4">
                                    <button onClick={() => setIsResolved(true)} className={`flex-1 py-4 rounded-xl font-black text-lg transition border-2 flex flex-col items-center gap-2 ${isResolved === true ? "bg-green-600 border-green-600 text-white shadow-lg transform scale-105" : "bg-gray-100 border-gray-300 text-gray-500 hover:bg-green-50"}`}>
                                        <span className="text-4xl">✅</span> نعم، أؤكد الحل
                                    </button>
                                    <button onClick={() => setIsResolved(false)} className={`flex-1 py-4 rounded-xl font-black text-lg transition border-2 flex flex-col items-center gap-2 ${isResolved === false ? "bg-red-600 border-red-600 text-white shadow-lg transform scale-105" : "bg-gray-100 border-gray-300 text-gray-500 hover:bg-red-50"}`}>
                                        <span className="text-4xl">❌</span> كذب، لم تُحل
                                    </button>
                                </div>
                            </div>

                            {/* إذا اختار المواطن كذب ورفض */}
                            {isResolved === false && (
                                <div className="animate-in fade-in slide-in-from-top-4 duration-500 space-y-4 mb-6">
                                    <div>
                                        <label className="block font-bold mb-2 text-red-600">يرجى توضيح سبب الرفض (إجباري):</label>
                                        <textarea value={citizenFeedback} onChange={e => setCitizenFeedback(e.target.value)} required placeholder="اكتب ما تراه على أرض الواقع..." className="w-full p-4 border-2 border-red-300 rounded-xl bg-red-50 dark:bg-red-900/20 focus:border-red-600 outline-none"></textarea>
                                    </div>

                                    <div>
                                        <label className="block font-bold mb-2 text-red-600">وثّق استمرار المشكلة بالكاميرا (إجباري):</label>
                                        <div className="flex gap-4">
                                            <input type="file" accept="image/*" capture="environment" onChange={(e) => setReopenedImage(e.target.files?.[0] || null)} className="hidden" id="reopened-camera" />
                                            <label htmlFor="reopened-camera" className="flex-1 cursor-pointer bg-red-600 text-white py-3 rounded-xl font-bold flex flex-col items-center gap-2 shadow-md hover:bg-red-700">
                                                <span className="text-2xl">📸</span> التقاط دليل
                                            </label>
                                        </div>
                                        {reopenedImage && <p className="mt-2 text-green-600 font-bold text-sm text-center">✅ تم إرفاق الدليل القاطع</p>}
                                    </div>
                                </div>
                            )}

                            {/* زر الإرسال النهائي */}
                            {isResolved !== null && (
                                <button onClick={handleVerifySubmit} disabled={isVerifying} className={`w-full text-white font-black text-xl py-4 rounded-xl transition ${isResolved ? "bg-green-600 hover:bg-green-700" : "bg-red-700 hover:bg-red-800"}`}>
                                    {isVerifying ? "جاري الإرسال للمحافظة..." : isResolved ? "إغلاق البلاغ نهائياً" : "إرسال البلاغ كمرتجع شديد الخطورة"}
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* 👁️ شاشة البلاغ المكرر */}
                {showDuplicateModal && (
                    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[100] p-4 animate-in fade-in">
                        <div className="bg-white p-8 md:p-12 rounded-3xl max-w-xl w-full shadow-2xl border-t-8 border-yellow-500 text-center">
                            <div className="w-24 h-24 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                                <span className="text-6xl">⚠️</span>
                            </div>
                            <h3 className="text-4xl font-black text-[#001f3f] mb-4">بلاغ مكرر!</h3>
                            <p className="text-xl text-gray-700 font-bold leading-relaxed mb-8">
                                عفواً، تم رصد بلاغ مطابق لهذه المشكلة مسبقاً في نفس النطاق الجغرافي، وجاري العمل على حلها من قبل الجهات المختصة.
                            </p>
                            <div className="bg-yellow-50 p-4 rounded-xl border border-yellow-200 mb-8">
                                <p className="text-lg text-yellow-800 font-bold">نشكر حرصك، تعاونك يمنع تشتيت جهود فرق الطوارئ! 👷‍♂️</p>
                            </div>
                            <button
                                onClick={() => {
                                    setShowDuplicateModal(false);
                                    window.location.reload();
                                }}
                                className="w-full bg-[#001f3f] text-white py-5 rounded-xl font-black text-2xl hover:bg-cyan-700 shadow-lg transition"
                            >
                                العودة للرئيسية
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}