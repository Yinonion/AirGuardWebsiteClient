import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Login = () => {
    const [idNumber, setIdNumber] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');

        try {
            const response = await fetch('http://localhost:8080/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idNumber, password })
            });

            if (response.ok) {
                const data = await response.json();

                // שמירת הנתונים בזיכרון של הדפדפן
                localStorage.setItem('token', data.token);
                localStorage.setItem('role', data.role);
                localStorage.setItem('fullName', data.fullName);

                // ניתוב אוטומטי למסך הרדאר הראשי
                navigate('/radar');
            } else {
                setError('תעודת זהות או סיסמה שגויים');
            }
        } catch (err) {
            setError('שגיאה בחיבור לשרת מגדל הפיקוח');
        }
    };

    return (
        <div style={{
            display: 'flex', justifyContent: 'center', alignItems: 'center',
            height: '100vh', backgroundColor: '#0a0f0d', color: '#00ff41',
            fontFamily: 'monospace'
        }}>
            <form onSubmit={handleLogin} style={{
                padding: '40px', borderRadius: '8px', border: '1px solid #00ff41',
                boxShadow: '0 0 15px rgba(0, 255, 65, 0.2)', width: '320px', backgroundColor: '#111'
            }}>
                <h2 style={{ textAlign: 'center', marginBottom: '30px', textShadow: '0 0 5px #00ff41' }}>
                    AIR GUARD - LOGIN
                </h2>

                {error && <div style={{ color: '#ff4444', marginBottom: '15px', fontSize: '14px', textAlign: 'center' }}>{error}</div>}

                <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', marginBottom: '5px' }}>תעודת זהות:</label>
                    <input type="text" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} required
                           style={{
                               width: '100%', padding: '8px', backgroundColor: '#000', border: '1px solid #00ff41',
                               color: '#00ff41', outline: 'none', borderRadius: '4px', boxSizing: 'border-box'
                           }}
                    />
                </div>

                <div style={{ marginBottom: '30px' }}>
                    <label style={{ display: 'block', marginBottom: '5px' }}>סיסמה:</label>
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                           style={{
                               width: '100%', padding: '8px', backgroundColor: '#000', border: '1px solid #00ff41',
                               color: '#00ff41', outline: 'none', borderRadius: '4px', boxSizing: 'border-box'
                           }}
                    />
                </div>

                <button type="submit" style={{
                    width: '100%', padding: '10px', backgroundColor: '#00ff41', color: '#000',
                    border: 'none', fontWeight: 'bold', cursor: 'pointer', borderRadius: '4px',
                    boxShadow: '0 0 10px rgba(0, 255, 65, 0.4)'
                }}>
                    התחבר למערכת
                </button>
            </form>
        </div>
    );
};

export default Login;