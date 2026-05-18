import React, { useState, useEffect } from 'react';
import {MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents, Tooltip, CircleMarker, useMap} from 'react-leaflet';
import L from 'leaflet';
import './App.css';

// הגדרת 5 מסלולי הנחיתה בנתב"ג והסביבה
const AIRPORT_RUNWAYS = [
    // מסלול 1: צפוני (מטוסים קטנים)
    { id: 'RWY-1', name: 'Runway 1 (Small Only)', color: '#ffaa00', positions: [[32.05, 34.83], [32.05, 34.93]] },

    // מסלול 2: אמצע-צפון (קטנים ובינוניים)
    { id: 'RWY-2', name: 'Runway 2 (Small & Medium)', color: '#ffaa00', positions: [[32.03, 34.83], [32.03, 34.93]] },

    // מסלול 3: אמצע-דרום (בינוניים וגדולים)
    { id: 'RWY-3', name: 'Runway 3 (Medium & Large)', color: '#ffaa00', positions: [[31.99, 34.83], [31.99, 34.93]] },

    // מסלול 4: דרומי (גדולים בלבד)
    { id: 'RWY-4', name: 'Runway 4 (Large Only)', color: '#ffaa00', positions: [[31.97, 34.83], [31.97, 34.93]] }
];

// מאגר דגמי מטוסים מוכרים (Presets)
const PLANE_MODELS = {
    "Custom (Manual)": { size: "Medium", weight: 60 }, // ברירת מחדל
    "Boeing 737-800": { size: "Medium", weight: 65 },
    "Boeing 747-400": { size: "Large", weight: 350 },
    "Boeing 777-300": { size: "Large", weight: 250 },
    "Airbus A320": { size: "Medium", weight: 60 },
    "Airbus A380": { size: "Large", weight: 500 },
    "Cessna 172": { size: "Small", weight: 1 },
    "Gulfstream G650": { size: "Small", weight: 18 }
};

// פונקציה חכמה שמייצרת אייקון ולוקחת בחשבון גם גודל, גם גובה, וגם את רמת הזום של המפה!
const createPlaneIcon = (heading, size, altitude, currentZoom) => {
    let baseSize = 20;
    if (size === 'Small') baseSize = 14;
    else if (size === 'Medium') baseSize = 22;
    else if (size === 'Large') baseSize = 34;

    const altitudeFactor = 1 + (altitude / 10000) * 0.15;

    // חישוב הזום: ככל שמתרחקים (זום קטן מ-10), המטוס קטן. ככל שמתקרבים, הוא גדל.
    const zoomFactor = Math.pow(1.3, currentZoom - 10);

    // מוודאים שהמטוס לא נעלם לגמרי (מינימום 4 פיקסלים) ולא נהיה ענק מדי (מקסימום 150 פיקסלים)
    const finalSize = Math.max(4, Math.min(150, baseSize * altitudeFactor * zoomFactor));

    return new L.divIcon({
        className: 'clear-plane-icon',
        html: `<div style="transform: rotate(${heading}deg); width: ${finalSize}px; height: ${finalSize}px; display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 0 5px #00ff41); transition: all 1s linear;">
             <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#00ff41" width="100%" height="100%">
               <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>
             </svg>
           </div>`,
        iconSize: [finalSize, finalSize],
        iconAnchor: [finalSize / 2, finalSize / 2],
    });
};

// רכיב פנימי שתפקידו רק להאזין לשינויי זום במפה ולדווח לאפליקציה
function MapZoomListener({ onZoomChange }) {
    useMapEvents({
        zoomend: (e) => {
            onZoomChange(e.target.getZoom());
        }
    });
    return null;
}

// קומפוננטה ליצירת כפתור זום מהיר לשדה התעופה
function AirportZoomButton() {
    const map = useMap(); // גישה למנוע המפה

    const handleZoomToAirport = () => {
        // פקודת שינוי מיקום וזום: קופץ לקואורדינטות של נתב"ג בזום קרוב מאוד (רמה 14)
        map.setView([32.01, 34.88], 12, {
            animate: true,
            duration: 1.5 // משך האנימציה בשניות לחוויה חלקה
        });
    };

    return (
        <button
            onClick={handleZoomToAirport}
            style={{
                position: 'absolute',
                bottom: '20px',
                left: '20px', // מיקום בשמאל למטה
                zIndex: 1000, // מוודא שהכפתור יצוף מעל אריחי המפה
                background: 'rgba(0, 15, 0, 0.85)',
                color: '#00ff00',
                border: '1px solid #00ff00',
                padding: '10px 15px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontFamily: 'monospace',
                boxShadow: '0 0 10px rgba(0, 255, 0, 0.3)',
                letterSpacing: '0.5px'
            }}
        >
            🔍 Zoom to Airport
        </button>
    );
}

function App() {
    const [planes, setPlanes] = useState([]);
    const [isPanelOpen, setIsPanelOpen] = useState(false);
    const [isSpawnEnabled, setIsSpawnEnabled] = useState(true);

    // שמירת רמת הזום הנוכחית של המפה (מתחיל ב-10)
    const [mapZoom, setMapZoom] = useState(10);

    // רשימה של מטוסים שהמשתמש סימן להם "הצג שובל" (מכיל את ה-IDs שלהם)
    const [trackedPlanes, setTrackedPlanes] = useState([]);

    const [newPlane, setNewPlane] = useState({
        airline: 'ELAL', flightNumber: '', model: 'Custom (Manual)', x: 32.01, y: 34.88, heading: 270, speed: 800, altitude: 30000, size: 'Medium', weight: 60,
        flightType: 'Arrival'
    });

    const [isAtcPanelOpen, setIsAtcPanelOpen] = useState(true);

    const fetchPlanes = () => {
        fetch('http://localhost:8080/api/planes')
            .then(response => response.json())
            .then(data => setPlanes(data))
            .catch(error => console.error("Error fetching planes:", error));
    };
    const toggleAutoSpawn = async () => {
        try {
            // הוספתי /api/ לפני ה-toggle-spawn
            const response = await fetch('http://localhost:8080/api/toggle-spawn', {
                method: 'POST',
            });

            if (response.ok) {
                const newState = await response.json();
                setIsSpawnEnabled(newState);
            } else {
                console.error("Server returned an error:", response.status);
            }
        } catch (error) {
            console.error("Error toggling auto spawn:", error);
        }
    };

    useEffect(() => {
        fetchPlanes();
        const interval = setInterval(fetchPlanes, 1000);
        return () => clearInterval(interval);
    }, []);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setNewPlane(prevState => ({ ...prevState, [name]: value }));
    };

    const handleModelChange = (e) => {
        const selectedModel = e.target.value;
        const modelData = PLANE_MODELS[selectedModel];

        setNewPlane(prevState => ({
            ...prevState,
            model: selectedModel,
            size: modelData.size,
            weight: modelData.weight
        }));
    };

    // פונקציה שמטפלת בלחיצה על הצ'קבוקס (מוסיפה או מסירה את המטוס מרשימת המעקב)
    const togglePlaneTracking = (id) => {
        setTrackedPlanes(prevTracked => {
            if (prevTracked.includes(id)) {
                return prevTracked.filter(planeId => planeId !== id); // מסיר
            } else {
                return [...prevTracked, id]; // מוסיף
            }
        });
    };

    const handleLaunch = () => {
        // --- 1. אימות חובה למספר הטיסה ---
        if (!newPlane.flightNumber || newPlane.flightNumber <= 0) {
            alert('Please enter a valid flight number!');
            return;
        }

        // --- 2. יצירת ה-ID המלא מתוך החברה והמספר ---
        const fullPlaneId = `${newPlane.airline}-${newPlane.flightNumber}`;

        // --- 3. בדיקה אם המטוס כבר קיים (לפי ה-ID המלא) ---
        if (planes.some(plane => plane.id === fullPlaneId)) {
            alert(`Error: A plane with Call Sign '${fullPlaneId}' is already on the radar!`);
            return;
        }

        const w = Number(newPlane.weight);
        const s = newPlane.size;
        if (s === 'Small' && (w < 1 || w > 20)) return alert("Validation Error: Small planes typically weigh between 1 and 20 tons.");
        if (s === 'Medium' && (w < 20 || w > 150)) return alert("Validation Error: Medium planes typically weigh between 20 and 150 tons.");
        if (s === 'Large' && (w < 150 || w > 600)) return alert("Validation Error: Large planes typically weigh between 150 and 600 tons.");

        // --- חסם אבטחה / אימות גובה ביחס למרחק (Glide Slope) ---
        const tlvX = 32.01;
        const tlvY = 34.88;
        const distanceDegrees = Math.sqrt(Math.pow(Number(newPlane.x) - tlvX, 2) + Math.pow(Number(newPlane.y) - tlvY, 2));
        const maxAllowedAltitude = distanceDegrees * 40000;

        const currentAltitude = Number(newPlane.altitude);
        if (currentAltitude > maxAllowedAltitude && currentAltitude > 0) {
            alert(`ATC Error: Plane is too close to the airport for this altitude!\nDistance: ${distanceDegrees.toFixed(2)} degrees.\nMax allowed altitude here is ~${Math.round(maxAllowedAltitude)} ft.`);
            return;
        }

        // --- 4. בניית האובייקט הסופי שיישלח לשרת ---
        const planeToSend = {
            id: fullPlaneId, // שולחים את ה-ID המחובר שייצרנו
            x: Number(newPlane.x),
            y: Number(newPlane.y),
            heading: Number(newPlane.heading),
            speed: Number(newPlane.speed),
            altitude: Number(newPlane.altitude),
            weight: w,
            size: s,
            flightType: newPlane.flightType,
            model: newPlane.model
        };

        fetch('http://localhost:8080/api/planes', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(planeToSend),
        }).then(() => {
            fetchPlanes();
            setIsPanelOpen(false);
            // לאפס את מספר הטיסה כדי שיהיה ריק למטוס הבא:
            setNewPlane(prev => ({ ...prev, flightNumber: '' }));
        }).catch((error) => console.error('Error:', error));
    };

    const handleDeletePlane = (id) => {
        fetch(`http://localhost:8080/api/planes/${id}`, { method: 'DELETE' })
            .then(() => fetchPlanes())
            .catch((error) => console.error('Error deleting plane:', error));
    };

    return (
        <div className="main-container">
            <button className="toggle-btn" onClick={() => setIsPanelOpen(!isPanelOpen)}>
                {isPanelOpen ? 'CLOSE X' : 'ADD PLANE +'}
            </button>

            <div className="radar-section">
                {/* ================= חלונית מצב מסלולים (ATC Control Panel) ================= */}

                {!isAtcPanelOpen && (
                    <button
                        onClick={() => setIsAtcPanelOpen(true)}
                        style={{
                            position: 'absolute',
                            top: '20px',
                            left: '20px', // צד שמאל
                            zIndex: 1000,
                            background: 'rgba(0, 15, 0, 0.85)',
                            color: '#00ff00',
                            border: '1px solid #00ff00',
                            padding: '10px 15px',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontWeight: 'bold',
                            boxShadow: '0 0 10px rgba(0, 255, 0, 0.2)'
                        }}
                    >
                        🗼 Open ATC Status
                    </button>
                )}

                {isAtcPanelOpen && (
                    <div style={{
                        position: 'absolute',
                        top: '20px',
                        left: '20px', // הועבר לצד שמאל!
                        zIndex: 1000,
                        background: 'rgba(0, 15, 0, 0.85)',
                        border: '1px solid #00ff00',
                        padding: '15px',
                        borderRadius: '8px',
                        color: '#00ff00',
                        fontFamily: 'monospace',
                        width: '300px',
                        boxShadow: '0 0 10px rgba(0, 255, 0, 0.2)'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #00ff00', paddingBottom: '10px', marginBottom: '15px' }}>
                            <h3 style={{ margin: 0 }}>🗼 ATC Runway Status</h3>
                            <button
                                onClick={() => setIsAtcPanelOpen(false)}
                                style={{
                                    background: 'transparent',
                                    color: '#00ff00',
                                    border: '1px solid #00ff00',
                                    borderRadius: '4px',
                                    cursor: 'pointer',
                                    padding: '2px 8px',
                                    fontWeight: 'bold'
                                }}
                                title="Close Panel"
                            >
                                X
                            </button>
                        </div>

                        {AIRPORT_RUNWAYS.map(rwy => {
                            const assignedPlane = planes.find(p => p.assignedRunway === rwy.id);

                            return (
                                <div key={rwy.id} style={{ marginBottom: '12px' }}>
                                    <strong style={{ color: '#ffaa00' }}>{rwy.id}</strong> <span style={{ fontSize: '10px', color: 'gray' }}>({rwy.name})</span>
                                    <div style={{
                                        marginTop: '4px',
                                        padding: '6px',
                                        background: assignedPlane ? 'rgba(255, 170, 0, 0.2)' : 'rgba(0, 255, 0, 0.1)',
                                        borderLeft: `3px solid ${assignedPlane ? '#ffaa00' : '#00ff00'}`
                                    }}>
                                        {assignedPlane ? (
                                            <>
                                                <span style={{ fontWeight: 'bold' }}>✈️ {assignedPlane.id}</span>
                                                <span style={{ float: 'right', fontSize: '12px' }}>{assignedPlane.state}</span>
                                            </>
                                        ) : (
                                            <span style={{ color: '#00ff00' }}>✓ CLEAR</span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                <MapContainer center={[32.01, 34.88]} zoom={10} scrollWheelZoom={true}>
                    <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" attribution='&copy; OSM contributors' />

                    {/* ציור מסלולי הנחיתה של שדה התעופה */}
                    {AIRPORT_RUNWAYS.map(rwy => (
                        <Polyline
                            key={rwy.id}
                            positions={rwy.positions}
                            color={rwy.color}
                            weight={8} // עובי קו גדול כדי שייראה כמו מסלול
                            opacity={0.7}
                        >
                            {/* כשמרחפים עם העכבר מעל המסלול, רואים איזה סוג מטוסים הוא מקבל */}
                            <Tooltip sticky>{rwy.name}</Tooltip>
                        </Polyline>
                    ))}

                    {AIRPORT_RUNWAYS.map((runway, index) => {
                        const edge1 = runway.positions[0];
                        const edge2 = runway.positions[1];

                        // מתמטיקה בסיסית להמשך הקו של המסלול (למציאת ה-ILS במרחק 0.15)
                        const dx1 = edge1[0] - edge2[0];
                        const dy1 = edge1[1] - edge2[1];
                        const len1 = Math.sqrt(dx1*dx1 + dy1*dy1);
                        const ils1 = [edge1[0] + (dx1/len1)*0.15, edge1[1] + (dy1/len1)*0.15];

                        const dx2 = edge2[0] - edge1[0];
                        const dy2 = edge2[1] - edge1[1];
                        const len2 = Math.sqrt(dx2*dx2 + dy2*dy2);
                        const ils2 = [edge2[0] + (dx2/len2)*0.15, edge2[1] + (dy2/len2)*0.15];

                        return (
                            <React.Fragment key={`ils-${index}`}>
                                {/* ציר גישה מקווקו */}
                                <Polyline positions={[edge1, ils1]} color="rgba(255, 170, 0, 0.4)" dashArray="5, 10" weight={2} />
                                <Polyline positions={[edge2, ils2]} color="rgba(255, 170, 0, 0.4)" dashArray="5, 10" weight={2} />

                                {/* נקודת ה-Initial Fix (IF) */}
                                <CircleMarker center={ils1} radius={4} color="orange" fillColor="orange" fillOpacity={0.8}>
                                    <Popup>ILS Initial Fix (15km)</Popup>
                                </CircleMarker>
                                <CircleMarker center={ils2} radius={4} color="orange" fillColor="orange" fillOpacity={0.8}>
                                    <Popup>ILS Initial Fix (15km)</Popup>
                                </CircleMarker>
                            </React.Fragment>
                        );
                    })}

                    {/* הרכיב שמאזין לזום של המפה ומעדכן את המשתנה שלנו */}
                    <MapZoomListener onZoomChange={setMapZoom} />

                    {/* הכפתור החדש שמקפיץ את הזום למסלולים - הוסף את השורה הזו כאן: */}
                    <AirportZoomButton />

                    {planes.map(plane => (
                        <React.Fragment key={plane.id}>

                            {/* הקו יופיע רק אם המטוס נמצא ברשימת המעקב */}
                            {trackedPlanes.includes(plane.id) && plane.pathHistory && plane.pathHistory.length > 1 && (
                                <Polyline positions={plane.pathHistory} color="#00ff41" dashArray="5, 10" weight={2} opacity={0.6} />
                            )}

                            {/* מעבירים לפונקציית האייקון גם את הזום הנוכחי */}
                            <Marker position={[plane.x, plane.y]} icon={createPlaneIcon(plane.heading, plane.size, plane.altitude, mapZoom)}>
                                <Popup>
                                    <div style={{ textAlign: 'center', direction: 'ltr' }}>
                                        <h3 style={{ margin: '0 0 10px 0', color: '#000' }}>{plane.id}</h3>
                                        <p style={{ margin: '5px 0', fontSize: '12px' }}><strong>Heading:</strong> {plane.heading}°</p>
                                        <p style={{ margin: '5px 0', fontSize: '12px' }}><strong>Speed:</strong> {plane.velocity || plane.speed || 0} km/h</p>
                                        <p style={{ margin: '5px 0', fontSize: '12px' }}><strong>Altitude:</strong> {plane.altitude || 0} ft</p>
                                        <p style={{ margin: '5px 0', fontSize: '12px' }}><strong>Type:</strong> {plane.size} ({plane.weight}t)</p>
                                        <p style={{ margin: '5px 0', fontSize: '12px', color: plane.fuel < 20 ? '#ff4444' : '#00ff41' }}>
                                            <strong>Fuel:</strong> {plane.fuel ? plane.fuel.toFixed(1) : 0}%
                                        </p>

                                        {/* השורה החדשה שהוספנו להצגת הסטטוס */}
                                        <p style={{ margin: '5px 0', fontSize: '13px', color: '#ffaa00', fontWeight: 'bold' }}>
                                            <strong>Status:</strong> {plane.state || 'UNKNOWN'}
                                        </p>

                                        {/* תיבת הסימון (Checkbox) להצגת המסלול */}
                                        <div style={{ margin: '15px 0', borderTop: '1px solid #ccc', paddingTop: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                            <input
                                                type="checkbox"
                                                id={`track-${plane.id}`}
                                                checked={trackedPlanes.includes(plane.id)}
                                                onChange={() => togglePlaneTracking(plane.id)}
                                                style={{ margin: 0, cursor: 'pointer' }}
                                            />
                                            <label htmlFor={`track-${plane.id}`} style={{ margin: 0, color: 'black', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}>
                                                Show Flight Path
                                            </label>
                                        </div>

                                        <button className="delete-plane-btn" onClick={() => handleDeletePlane(plane.id)}>
                                            Intercept / Delete
                                        </button>
                                    </div>
                                </Popup>
                            </Marker>
                        </React.Fragment>
                    ))}
                </MapContainer>
            </div>

            {/* --- המשך לוח הבקרה (בלי שינוי) --- */}
            <div className={`control-panel ${isPanelOpen ? 'open' : ''}`}>
                <button className="close-panel-btn" onClick={() => setIsPanelOpen(false)}>X</button>
                <h2 style={{ marginTop: '30px', marginRight: '20px' }}>Control Tower 🛂</h2>

                <div className="control-form" style={{ maxHeight: '90vh', overflowY: 'auto', paddingRight: '11px' }}>

                    {/* === הכפתור החדש לעצירת התנועה === */}
                    <button
                        onClick={toggleAutoSpawn}
                        style={{
                            width: '100%',
                            padding: '12px',
                            marginBottom: '15px',
                            backgroundColor: isSpawnEnabled ? '#dc3545' : '#28a745',
                            color: 'white',
                            border: 'none',
                            borderRadius: '5px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            fontSize: '16px'
                        }}
                    >
                        {isSpawnEnabled ? 'עצור תנועה אקראית' : 'חדש תנועה אקראית'}
                    </button>

                    {/* קו הפרדה קטן לעיצוב */}
                    <hr style={{ borderColor: '#30363d', marginBottom: '20px', width: '100%' }} />
                    {/* =============================== */}

                    <div className="form-group">
                        <label>Call Sign (Airline & No.)</label>
                        <div style={{ display: 'flex', gap: '5px' }}>
                            <select
                                name="airline"
                                value={newPlane.airline}
                                onChange={handleInputChange}
                                style={{ flex: '1', padding: '5px', background: '#222', color: '#00ff00', border: '1px solid #00ff00', borderRadius: '4px' }}
                            >
                                <option value="ELAL">ELAL</option>
                                <option value="ARKIA">ARKIA</option>
                                <option value="ISRAIR">ISRAIR</option>
                                <option value="LUFTHANSA">LUFTHANSA</option>
                                <option value="WIZZ">WIZZ</option>
                                <option value="RYANAIR">RYANAIR</option>
                                <option value="UNITED">UNITED</option>
                            </select>

                            <input
                                type="number"
                                name="flightNumber"
                                value={newPlane.flightNumber}
                                onChange={handleInputChange}
                                placeholder="No. (e.g. 08)"
                                min="1"
                                max="9999"
                                style={{ flex: '1', padding: '5px', background: '#222', color: '#00ff00', border: '1px solid #00ff00', borderRadius: '4px' }}
                            />
                        </div>
                    </div>

                    {/* מפה והלאה זה הקוד שכבר יש לך... */}
                    <div className="form-group"><label>Latitude (X)</label><input type="number" step="0.01" name="x" value={newPlane.x} onChange={handleInputChange} /></div>
                    <div className="form-group"><label>Longitude (Y)</label><input type="number" step="0.01" name="y" value={newPlane.y} onChange={handleInputChange} /></div>
                    {/* בחירת דגם מטוס מתוך ה-Presets */}
                    <div className="form-group">
                        <label>Plane Model (Preset)</label>
                        <select
                            name="model"
                            value={newPlane.model}
                            onChange={handleModelChange}
                            style={{ width: '100%', padding: '8px', background: '#0d1117', color: '#00ff41', borderColor: '#30363d', borderRadius: '4px' }}
                        >
                            {Object.keys(PLANE_MODELS).map(modelName => (
                                <option key={modelName} value={modelName}>{modelName}</option>
                            ))}
                        </select>
                    </div>

                    {/* שדה כיוון טיסה עם מצפן ויזואלי */}
                    <div className="form-group">
                        <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>Heading (0-360)</span>
                            <span title="North=0, East=90, South=180, West=270" style={{ cursor: 'help', fontSize: '14px' }}>
                                🧭 {newPlane.heading}°
                            </span>
                        </label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <input type="number" name="heading" value={newPlane.heading} onChange={handleInputChange} style={{ flex: 1 }} />
                            {/* שושנת רוחות קטנה שמסתובבת בלייב לפי המספר שמכניסים! */}
                            <div style={{
                                width: '30px', height: '30px', border: '1px solid #00ff41', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative'
                            }}>
                                <div style={{
                                    position: 'absolute', width: '2px', height: '14px', background: '#ffaa00', top: '2px',
                                    transform: `rotate(${newPlane.heading}deg)`, transformOrigin: 'bottom center', transition: 'transform 0.3s'
                                }}></div>
                            </div>
                        </div>
                    </div>

                    <div className="form-group"><label>Speed (km/h)</label><input type="number" step="10" name="speed" value={newPlane.speed} onChange={handleInputChange} /></div>
                    <div className="form-group"><label>Altitude (ft)</label><input type="number" step="1000" name="altitude" value={newPlane.altitude} onChange={handleInputChange} /></div>

                    <div style={{ display: 'flex', gap: '10px' }}>
                        <div className="form-group" style={{ flex: 1 }}>
                            <label>Size</label>
                            <select
                                name="size"
                                value={newPlane.size}
                                onChange={handleInputChange}
                                disabled={newPlane.model !== "Custom (Manual)"} // ננעל אם נבחר דגם מוכן
                                style={{ width: '100%', backgroundColor: newPlane.model !== "Custom (Manual)" ? '#222' : '#0d1117', color: newPlane.model !== "Custom (Manual)" ? '#555' : '#00ff41', padding: '8px', borderColor: '#30363d' }}
                            >
                                <option value="Small">Small</option>
                                <option value="Medium">Medium</option>
                                <option value="Large">Large</option>
                            </select>
                        </div>
                        <div className="form-group" style={{ flex: 1 }}>
                            <label>Weight (T)</label>
                            <input
                                type="number"
                                name="weight"
                                value={newPlane.weight}
                                onChange={handleInputChange}
                                disabled={newPlane.model !== "Custom (Manual)"} // ננעל אם נבחר דגם מוכן
                                style={{ backgroundColor: newPlane.model !== "Custom (Manual)" ? '#222' : '#0d1117', color: newPlane.model !== "Custom (Manual)" ? '#555' : '#00ff41' }}
                            />
                        </div>
                    </div>
                    <button className="launch-btn" onClick={handleLaunch}>LAUNCH PLANE 🚀</button>
                </div>
            </div>
        </div>
    );
}

export default App;