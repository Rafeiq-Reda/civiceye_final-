"use client";

import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import "leaflet/dist/leaflet.css";

interface Report {
    _id: string;
    type: string;
    priority: string;
    status: string;
    lat: number;
    lng: number;
    createdAt: string;
}

// قواميس إحداثيات مراكز الدقهلية (خط عرض وطول)
// قواميس إحداثيات كل مراكز الدقهلية
const cityCoordinates: Record<string, [number, number]> = {
    "المنصورة": [31.0379, 31.3815],
    "طلخا": [31.0538, 31.3785],
    "ميت غمر": [30.7167, 31.2581],
    "السنبلاوين": [30.8833, 31.4667],
    "بلقاس": [31.2167, 31.3500],
    "دكرنس": [31.0964, 31.5953],
    "أجا": [30.8415, 31.2891],
    "شربين": [31.1950, 31.5210],
    "المنزلة": [31.1500, 31.9333],
    "المطرية": [31.1833, 32.0333],
    "منية النصر": [31.1264, 31.6369],
    "نبروه": [31.1090, 31.3005],
    "جمصة": [31.4367, 31.4883],
    "الكردي": [31.1614, 31.7371],
    "ميت سلسيل": [31.1833, 31.7833],
    "بني عبيد": [30.9833, 31.6333],
    "تمي الأمديد": [30.9000, 31.5500],
    "الجمالية": [31.1897, 31.8492],
    "محلة دمنة": [31.0667, 31.4667],
    "محافظة الدقهلية": [31.115, 31.494] // المركز العام
};

export default function HeatmapComponent({ monthlyReports, adminCity }: { monthlyReports: Report[], adminCity: string }) {
    // تحديد المركز الافتراضي بناءً على مدينة الموظف
    const mapCenter = cityCoordinates[adminCity] || cityCoordinates["محافظة الدقهلية"];

    return (
        <MapContainer
            key={adminCity} // ده مهم عشان الخريطة تترسم من جديد لو المركز اتغير
            center={mapCenter}
            zoom={13}
            style={{ height: "100%", width: "100%", zIndex: 0 }}
        >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

            {monthlyReports.map(report => (
                report.lat && report.lng && (
                    <CircleMarker
                        key={report._id}
                        center={[report.lat, report.lng]}
                        radius={report.priority === "طارئ" || report.type.includes("حريق") ? 15 : report.priority === "عالية" ? 10 : 6}
                        pathOptions={{
                            color: report.priority === "طارئ" || report.type.includes("حريق") ? "#b91c1c" : report.status === "solved" ? "#15803d" : "#b45309",
                            fillColor: report.priority === "طارئ" || report.type.includes("حريق") ? "#ef4444" : report.status === "solved" ? "#22c55e" : "#f59e0b",
                            fillOpacity: 0.7,
                        }}
                    >
                        <Popup>
                            <div className="text-right font-cairo" dir="rtl">
                                <p className="font-bold text-lg mb-1">{report.type}</p>
                                <p className="text-sm mb-1">الأولوية: <span className="font-bold">{report.priority}</span></p>
                                <p className="text-sm mb-1">الحالة: <span className="font-bold">{report.status === "new" ? "جديد" : report.status === "inprogress" ? "تحت التنفيذ" : "محلول"}</span></p>
                                <p className="text-xs text-gray-500">{new Date(report.createdAt).toLocaleDateString('ar-EG')}</p>
                            </div>
                        </Popup>
                    </CircleMarker>
                )
            ))}
        </MapContainer>
    );
}