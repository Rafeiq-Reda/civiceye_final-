"use client";

import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import "leaflet/dist/leaflet.css";

export default function CardMapComponent({ lat, lng }: { lat: number, lng: number }) {
    return (
        <MapContainer
            center={[lat, lng]}
            zoom={15}
            style={{ height: "100%", width: "100%", zIndex: 0 }}
            scrollWheelZoom={false}
            zoomControl={false}
            attributionControl={false}
        >
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Marker position={[lat, lng]} />
        </MapContainer>
    );
}