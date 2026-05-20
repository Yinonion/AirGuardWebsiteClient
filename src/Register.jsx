import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Register = () => {
    const [idNumber, setIdNumber] = useState('');
    const [fullName, setFullName] = useState('');
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState('');
    const [isError, setIsError] = useState(false);

    const navigate = useNavigate();

    const handleRegister = async (e) => {
        e.preventDefault();
        setMessage('');

        // מושכים את הטוקן של האדמין מהזיכרון
        const token = localStorage.getItem('token');

        try {
            // נשלח את הבקשה לנתיב שנגדיר ב-Java בהמשך
            const response = await fetch('http://localhost:8080/api/users/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    idNumber,
                    fullName,
                    password,
                    role: 'Controller' // כרגע ברירת המחדל היא בקר
                })
            });

            if (response.ok) {
                setMessage('✅ הבקר נרשם במערכת בהצלחה!');
                setIsError(false);
                // איפוס הטופס
                setIdNumber(''); setFullName(''); setPassword('');
            } else {
                setMessage('❌ שגיאה: ייתכן שתעודת הזהות כבר קיימת במערכת או שאין לך הרשאה.');
                setIsError(true);
            }
        } catch (err) {
            setMessage('❌ שגיאת תקשורת עם שרת מגדל הפיקוח.');
            setIsError(true);
        }
    };

    return (
        <div style={{
            display: 'flex', justifyContent: 'center', alignItems: 'center',
            height: '100vh', backgroundColor: '#0a0f0d', color: '#00ff41',
            fontFamily: 'monospace', position: 'relative'
        }}>
            {/* כפתור חזרה לרדאר */}
            <button
                onClick={() => navigate('/radar')}
                style={{
                    position: 'absolute', top: '20px', left: '20px',
                    background: 'transparent', color: '#00ff41', border: '1px solid #00ff41',
                    padding: '8px 15px', borderRadius: '4px', cursor: 'pointer'
                }}
            >
                ◀ חזרה לרדאר
            </button>

            <form onSubmit={handleRegister} style={{
                padding: '40px', borderRadius: '8px', border: '1px solid #00ff41',
                boxShadow: '0 0 15px rgba(0, 255, 65, 0.2)', width: '350px', backgroundColor: '#111'
            }}>
                <h2 style={{ textAlign: 'center', marginBottom: '10px', textShadow: '0 0 5px #00ff41' }}>
                    ADMIN PANEL
                </h2>
                <h4 style={{ textAlign: 'center', color: '#888', marginTop: 0, marginBottom: '30px' }}>
                    Register New Controller
                </h4>

                {message && (
                    <div style={{
                        color: isError ? '#ff4444' : '#00ff41',
                        marginBottom: '15px', fontSize: '14px', textAlign: 'center', fontWeight: 'bold'
                    }}>
                        {message}
                    </div>
                )}

                <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', marginBottom: '5px' }}>תעודת זהות:</label>
                    <input type="text" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} required
                           style={{ width: '100%', padding: '8px', backgroundColor: '#000', border: '1px solid #00ff41', color: '#00ff41', outline: 'none', borderRadius: '4px', boxSizing: 'border-box' }}
                    />
                </div>

                <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', marginBottom: '5px' }}>שם מלא:</label>
                    <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required
                           style={{ width: '100%', padding: '8px', backgroundColor: '#000', border: '1px solid #00ff41', color: '#00ff41', outline: 'none', borderRadius: '4px', boxSizing: 'border-box' }}
                    />
                </div>

                <div style={{ marginBottom: '30px' }}>
                    <label style={{ display: 'block', marginBottom: '5px' }}>סיסמת התחברות:</label>
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                           style={{ width: '100%', padding: '8px', backgroundColor: '#000', border: '1px solid #00ff41', color: '#00ff41', outline: 'none', borderRadius: '4px', boxSizing: 'border-box' }}
                    />
                </div>

                <button type="submit" style={{
                    width: '100%', padding: '10px', backgroundColor: '#00ff41', color: '#000',
                    border: 'none', fontWeight: 'bold', cursor: 'pointer', borderRadius: '4px',
                    boxShadow: '0 0 10px rgba(0, 255, 65, 0.4)'
                }}>
                    רשום פקח למערכת
                </button>
            </form>
        </div>
    );
};

export default Register;