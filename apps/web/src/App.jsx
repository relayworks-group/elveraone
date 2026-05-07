import { BrowserRouter, Routes, Route } from 'react-router-dom';
export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={
          <div style={{ padding: '2rem', fontFamily: 'system-ui' }}>
            <h1>Elvera</h1>
            <p>App is running.</p>
          </div>
        } />
        {/* <Route path="/login" element={<Login />} /> */}
        {/* <Route path="/register" element={<Register />} /> */}
      </Routes>
    </BrowserRouter>
  );
}
