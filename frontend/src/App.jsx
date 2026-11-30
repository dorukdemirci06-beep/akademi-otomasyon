import React, { useState } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import Navbar from "./components/Navbar";
import Dashboard from "./pages/Dashboard";
import Kayit from "./pages/Kayit";
import OnKayit from "./pages/OnKayit";
import Siniflar from "./pages/Siniflar";
import Yoklama from "./pages/Yoklama";
import Finans from "./pages/Finans";
import Login from "./pages/Login";
import Kullanicilar from "./pages/Kullanicilar";
import Ayarlar from "./pages/Ayarlar";
import GecmisSezonlar from "./pages/GecmisSezonlar";
import Kilavuz from "./pages/Kilavuz";

import { getPublicSystemStatus, clearCache } from './services/api';
import Bakimdayiz from './pages/Bakimdayiz';
import { useEffect } from 'react';
import { ThemeProvider } from "./context/ThemeContext";
function App() {

  const [maintenanceInfo, setMaintenanceInfo] = useState(null);
  const [maintenanceChecking, setMaintenanceChecking] = useState(true);
  const [bypassMaintenance, setBypassMaintenance] = useState(false);

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem("user");
      const token = localStorage.getItem("token");
      if (!token) return null;
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && parsed.kullanici_adi ? parsed : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const updateAdaptiveScale = () => {
      const vw = window.innerWidth || document.documentElement.clientWidth || 1440;
      const dpr = window.devicePixelRatio || 1;
      let baseFontSize = 16;

      if (vw >= 1024) {
        if (dpr <= 1.05) {
          // 1x non-Retina masaüstü ekranlar (örn. 2012 iMac 1920x1080 veya 2560x1440)
          baseFontSize = Math.min(30, Math.max(20, 16 * (vw / 1366)));
        } else if (vw > 1560) {
          // Geniş yüksek çözünürlüklü ekranlar
          baseFontSize = Math.min(28, 16 * (vw / 1536));
        } else {
          // Standart ölçekli dizüstü bilgisayarlar (örn. Lenovo %125-%150 DPI -> 1280px-1536px)
          baseFontSize = 16;
        }
      }
      document.documentElement.style.fontSize = `${baseFontSize.toFixed(2)}px`;
    };

    updateAdaptiveScale();
    window.addEventListener('resize', updateAdaptiveScale);
    return () => window.removeEventListener('resize', updateAdaptiveScale);
  }, []);

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const res = await getPublicSystemStatus();
        if (res.data && res.data.is_maintenance_mode) {
          setMaintenanceInfo(res.data);
        } else {
          setMaintenanceInfo(null);
          setBypassMaintenance(false);
        }
      } catch (e) {
        console.error('Maintenance check failed', e);
      } finally {
        setMaintenanceChecking(false);
      }
    };

    const handleMaintenanceEvent = (e) => {
      if (e.detail && e.detail.is_maintenance_mode) {
        setMaintenanceInfo(e.detail);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkStatus();
      }
    };

    checkStatus();
    const intervalId = setInterval(checkStatus, 10000);
    window.addEventListener('focus', checkStatus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('maintenance-mode-active', handleMaintenanceEvent);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', checkStatus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('maintenance-mode-active', handleMaintenanceEvent);
    };
  }, []);

  const handleLogout = () => {
    clearCache();
    localStorage.removeItem("token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");
    setBypassMaintenance(false);
    setCurrentUser(null);
  };

  if (maintenanceChecking) return <div className="min-h-screen bg-slate-900 flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#2eb82e]"></div></div>;

  const isSuperAdmin = (currentUser?.kullanici_adi || "").toLowerCase() === "doruk";

  if (maintenanceInfo && !bypassMaintenance && !isSuperAdmin) {
    return (
      <ThemeProvider>
        <Bakimdayiz maintenanceInfo={maintenanceInfo} onLoginSuccess={(user) => { setCurrentUser(user); setBypassMaintenance(true); }} />
      </ThemeProvider>
    );
  }

  const roleLower = (currentUser?.rol || "").toLowerCase();
  const isAdmin =
    roleLower.includes("yönetici") ||
    roleLower.includes("yonetici") ||
    roleLower.includes("admin") ||
    roleLower.includes("super") ||
    roleLower.includes("süper");
  const isPersonel = roleLower.includes("personel");
  const canAccessSettings = isAdmin || isPersonel;

  return (
    <ThemeProvider>
      {" "}
      <Router>
        {" "}
        {!currentUser ? (
          <Routes>
            {" "}
            <Route
              path="/login"
              element={
                <Login onLoginSuccess={(user) => setCurrentUser(user)} />
              }
            />{" "}
            <Route
              path="*"
              element={
                <Login onLoginSuccess={(user) => setCurrentUser(user)} />
              }
            />{" "}
          </Routes>
        ) : (
          <div className="min-h-screen text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-[#2eb82e] selection:text-white duration-300">
            {" "}
            {/* Navigation Bar Component */}{" "}
            <Navbar currentUser={currentUser} onLogout={handleLogout} />{" "}
            {/* Page Body Routes */}{" "}
            <main className="flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-6">
              {" "}
              <Routes>
                {" "}
                <Route path="/" element={<Dashboard />} />{" "}
                <Route path="/siniflar" element={<Siniflar />} />{" "}
                <Route path="/kayit" element={<Kayit />} />{" "}
                <Route path="/on-kayit" element={<OnKayit />} />{" "}
                <Route path="/yoklama" element={<Yoklama />} />{" "}
                <Route path="/finans" element={<Finans />} />
                <Route path="/kilavuz" element={<Kilavuz />} />
                <Route path="/gecmis-sezonlar" element={<GecmisSezonlar showToast={() => {}} />} />
                <Route
                  path="/kullanicilar"
                  element={
                    isAdmin ? <Kullanicilar /> : <Navigate to="/" replace />
                  }
                />{" "}
                <Route
                  path="/ayarlar"
                  element={
                    canAccessSettings ? (
                      <Ayarlar showToast={() => {}} user={currentUser} />
                    ) : (
                      <Navigate to="/" replace />
                    )
                  }
                />{" "}
                <Route path="/login" element={<Navigate to="/" replace />} />{" "}
                <Route path="*" element={<Navigate to="/" replace />} />{" "}
              </Routes>{" "}
            </main>{" "}
          </div>
        )}{" "}
      </Router>{" "}
    </ThemeProvider>
  );
}
export default App;
