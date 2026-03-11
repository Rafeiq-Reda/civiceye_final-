"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import "leaflet.heat";

interface Report {
    _id: string;
    lat: number;
    lng: number;
    priority: string;
    status: string;
}

// وظيفة دي إنها تحول النقط لبقع حرارية
function HeatLayer({ data }: { data: Report[] }) {
    const map = useMap();
    useEffect(() => {
        if (!map) return;
        
        // تجهيز الداتا: لو البلاغ طارئ بياخد وزن (1.0) فبينور أحمر قوي، لو عادي (0.5) أصفر
        const points = data
            .filter(r => r.lat && r.lng && r.status !== "rejected" && r.status !== "solved") // بنعرض المشاكل الحالية بس
            .map(p => [
                p.lat, 
                p.lng, 
                p.priority === 'طارئ' ? 1.0 : p.priority === 'عالية' ? 0.8 : 0.5
            ] as [number, number, number]);

        const heat = (L as any).heatLayer(points, {
            radius: 35, // حجم البقعة
            blur: 25,   // درجة التوهج
            maxZoom: 15,
            gradient: { 0.4: 'blue', 0.6: 'cyan', 0.7: 'lime', 0.8: 'yellow', 1.0: 'red' }
        }).addTo(map);

        return () => {
            map.removeLayer(heat); // تنظيف لما نخرج من الصفحة
        };
    }, [map, data]);
    return null;
}

export default function SuperAdminHeatmap({ reports }: { reports: Report[] }) {
    return (
        <MapContainer key="heat-map" center={[31.115, 31.494]} zoom={11} style={{ height: "100%", width: "100%", zIndex: 0 }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <HeatLayer data={reports} />
        </MapContainer>
    );
}