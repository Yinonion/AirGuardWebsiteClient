import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import './App.css';

// הגדרת 5 מסלולי הנחיתה בנתב"ג והסביבה
const AIRPORT_RUNWAYS = [
    // מסלול 1: מולבש על מסלול 08/26 האמיתי (ארוך, מזרח-מערב)
    { id: 'RWY-1', name: 'Runway 1 (Small Only)', color: '#ffaa00', positions: [[32.0035, 34.8585], [32.0045, 34.9055]] },

    // מסלול 2: מולבש על מסלול 12/30 האמיתי (ארוך, אלכסון)
    { id: 'RWY-2', name: 'Runway 2 (Medium Only)', color: '#ffaa00', positions: [[32.0175, 34.8705], [31.9905, 34.9015]] },

    // מסלול 3: מולבש על מסלול 21/03 האמיתי (קצר יותר, אלכסון נגדי)
    { id: 'RWY-3', name: 'Runway 3 (Large Only)', color: '#ffaa00', positions: [[32.0185, 34.8875], [31.9995, 34.8735]] },

    // מסלול 4: דמיוני, מקביל למסלול 1 (קצת דרומית אליו)
    { id: 'RWY-4', name: 'Runway 4 (Small & Medium)', color: '#ffaa00', positions: [[31.9950, 34.8585], [31.9960, 34.9055]] },

    // מסלול 5: דמיוני, מקביל למסלול 2 (קצת מזרחית אליו)
    { id: 'RWY-5', name: 'Runway 5 (Medium & Large)', color: '#ffaa00', positions: [[32.0220, 34.8800], [31.9950, 34.9110]] },
];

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

function App() {
    const [planes, setPlanes] = useState([]);
    const [isPanelOpen, setIsPanelOpen] = useState(false);

    // שמירת רמת הזום הנוכחית של המפה (מתחיל ב-10)
    const [mapZoom, setMapZoom] = useState(10);

    // רשימה של מטוסים שהמשתמש סימן להם "הצג שובל" (מכיל את ה-IDs שלהם)
    const [trackedPlanes, setTrackedPlanes] = useState([]);

    const [newPlane, setNewPlane] = useState({
        id: 'Man-001', x: 32.01, y: 34.88, heading: 270, speed: 800, altitude: 30000, size: 'Medium', weight: 60
    });

    const fetchPlanes = () => {
        fetch('http://localhost:8080/api/planes')
            .then(response => response.json())
            .then(data => setPlanes(data))
            .catch(error => console.error("Error fetching planes:", error));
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
        if (planes.some(plane => plane.id === newPlane.id)) {
            alert(`Error: A plane with Call Sign '${newPlane.id}' is already on the radar!`);
            return;
        }

        const w = Number(newPlane.weight);
        const s = newPlane.size;
        if (s === 'Small' && (w < 1 || w > 20)) return alert("Validation Error: Small planes typically weigh between 1 and 20 tons.");
        if (s === 'Medium' && (w < 20 || w > 150)) return alert("Validation Error: Medium planes typically weigh between 20 and 150 tons.");
        if (s === 'Large' && (w < 150 || w > 600)) return alert("Validation Error: Large planes typically weigh between 150 and 600 tons.");

        const planeToSend = {
            ...newPlane, x: Number(newPlane.x), y: Number(newPlane.y), heading: Number(newPlane.heading),
            velocity: Number(newPlane.speed), altitude: Number(newPlane.altitude), weight: w, size: s
        };

        fetch('http://localhost:8080/api/planes', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(planeToSend),
        }).then(() => { fetchPlanes(); setIsPanelOpen(false); }).catch((error) => console.error('Error:', error));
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

                    {/* הרכיב שמאזין לזום של המפה ומעדכן את המשתנה שלנו */}
                    <MapZoomListener onZoomChange={setMapZoom} />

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
                <div className="control-form">
                    <div className="form-group"><label>Call Sign (ID)</label><input name="id" value={newPlane.id} onChange={handleInputChange} /></div>
                    <div className="form-group"><label>Latitude (X)</label><input type="number" step="0.01" name="x" value={newPlane.x} onChange={handleInputChange} /></div>
                    <div className="form-group"><label>Longitude (Y)</label><input type="number" step="0.01" name="y" value={newPlane.y} onChange={handleInputChange} /></div>
                    <div className="form-group"><label>Heading (0-360)</label><input type="number" name="heading" value={newPlane.heading} onChange={handleInputChange} /></div>
                    <div className="form-group"><label>Speed (km/h)</label><input type="number" step="10" name="speed" value={newPlane.speed} onChange={handleInputChange} /></div>
                    <div className="form-group"><label>Altitude (ft)</label><input type="number" step="1000" name="altitude" value={newPlane.altitude} onChange={handleInputChange} /></div>
                    <div className="form-group">
                        <label>Size</label>
                        <select name="size" value={newPlane.size} onChange={handleInputChange} style={{backgroundColor: '#0d1117', color: '#00ff41', padding: '8px', borderColor: '#30363d'}}>
                            <option value="Small">Small</option>
                            <option value="Medium">Medium</option>
                            <option value="Large">Large</option>
                        </select>
                    </div>
                    <div className="form-group"><label>Weight (Tons)</label><input type="number" name="weight" value={newPlane.weight} onChange={handleInputChange} /></div>
                    <button className="launch-btn" onClick={handleLaunch}>LAUNCH PLANE 🚀</button>
                </div>
            </div>
        </div>
    );
}

export default App;