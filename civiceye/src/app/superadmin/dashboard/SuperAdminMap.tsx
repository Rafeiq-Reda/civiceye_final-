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
    department?: string;
}

export default function SuperAdminMap({ reports }: { reports: Report[] }) {
    // مركز الخريطة على محافظة الدقهلية (المنصورة / شربين)
    return (
        <MapContainer key="overview-map" center={[31.115, 31.494]} zoom={11} style={{ height: "100%", width: "100%", zIndex: 0 }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {reports.map(report => (
                report.lat && report.lng && (
                    <CircleMarker
                        key={report._id}
                        center={[report.lat, report.lng]}
                        radius={report.priority === "طارئ" || report.type.includes("حريق") ? 15 : 8}
                        pathOptions={{
                            color: report.priority === "طارئ" || report.type.includes("حريق") ? "#ef4444" : report.status === "solved" ? "#22c55e" : "#f59e0b",
                            fillColor: report.priority === "طارئ" || report.type.includes("حريق") ? "#ef4444" : report.status === "solved" ? "#22c55e" : "#f59e0b",
                            fillOpacity: 0.7,
                        }}
                    >
                        <Popup>
                            <div className="text-right font-cairo" dir="rtl">
                                <p className="font-bold text-lg mb-1">{report.type}</p>
                                <p className="text-sm mb-1">الجهة: <span className="font-bold text-[#003366]">{report.department === 'fire' || report.department === 'إطفاء' ? 'المطافئ' : report.department === 'city' ? 'مجلس المدينة' : report.department || 'جاري التوجيه'}</span></p>
                                <p className="text-sm mb-1">الحالة: <span className="font-bold">{report.status === "new" ? "جديد" : report.status === "inprogress" ? "تحت التنفيذ" : report.status === "solved" ? "تم الحل" : "مرفوض"}</span></p>
                            </div>
                        </Popup>
                    </CircleMarker>
                )
            ))}
        </MapContainer>
    );
}