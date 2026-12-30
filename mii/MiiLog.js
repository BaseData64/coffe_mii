import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// Configuración de tu proyecto de Firebase
const firebaseConfig = {
    apiKey: "AIzaSyBC1CU5NvbyYvgb6W2nbxAWXtdPV63qhnA",
    authDomain: "maki-s-bio.firebaseapp.com",
    databaseURL: "https://maki-s-bio-default-rtdb.firebaseio.com",
    projectId: "maki-s-bio",
    storageBucket: "maki-s-bio.firebasestorage.app",
    messagingSenderId: "267692056127",
    appId: "1:267692056127:web:472b5f1ca8c82db4a3228a",
    measurementId: "G-VQNKS44LPK"
};

// Inicialización única de Firebase y Auth
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// 1. FUNCIÓN DE INICIO DE SESIÓN EXPUESTA A WINDOW
window.iniciarSesionFirebase = async function(pnid, password) {
    try {
        const emailFicticio = `${pnid.toLowerCase().replace(/[^a-z0-9]/g, '')}@makiiverse.com`;
        const userCredential = await signInWithEmailAndPassword(auth, emailFicticio, password);
        
        return {
            exito: true,
            user: userCredential.user
        };
    } catch (error) {
        console.error("Error de Firebase:", error.code);
        return {
            exito: false,
            codigo: error.code
        };
    }
};


function actualizarVistaUserPage() {
    const pnidGuardado = localStorage.getItem('makiiverse_pnid');

    if (!pnidGuardado) {
        const isSharedProfile = /^#\/user\/[0-9]{9}\/?$/.test(String(window.location.hash || "")) ||
            /\/user\/[0-9]{9}\/?$/.test(String(window.location.pathname || ""));
        if (isSharedProfile) return;
        window.location.href = 'login.html';
        return;
    }

    const loginMethod = String(localStorage.getItem('makiiverse_login_method') ||
        localStorage.getItem('makiiverse_mii_source') || 'pnid').toLowerCase();
    const apiId = loginMethod === 'nnid' ? '0' : '1';
    const miiUrl = typeof window.makiiverseGetMiiImageURL === 'function'
        ? window.makiiverseGetMiiImageURL(pnidGuardado, 'normal', 270)
        : `https://mii-unsecure.ariankordi.net/miis/image.png?nnid=${encodeURIComponent(pnidGuardado)}&type=face&width=270&api_id=${apiId}`;

    const usernameEl = document.getElementById('profile-username');
    const subPnidEl = document.getElementById('profile-pnid-sub');
    
    if (subPnidEl) subPnidEl.textContent = pnidGuardado;

    const miiImgProfile = document.getElementById('profile-mii-img');
    if (miiImgProfile) {
        if (typeof window.makiiverseApplyActiveMii === 'function') {
            window.makiiverseApplyActiveMii(miiImgProfile, pnidGuardado, 'normal', 270);
        } else {
            miiImgProfile.src = miiUrl;
            miiImgProfile.onerror = function() { this.onerror = null; this.src = 'img/games/Dummy_mii_user.png'; };
        }
    }

    if (typeof window.cargarNombreRealMii === 'function') {
        window.cargarNombreRealMii(pnidGuardado);
    } else if (usernameEl && !usernameEl.textContent.trim()) {
        usernameEl.textContent = pnidGuardado;
    }
}

window.addEventListener('DOMContentLoaded', () => {
    actualizarVistaUserPage();
});

window.cerrarSesion = function() {
    localStorage.removeItem('makiiverse_pnid');
    localStorage.removeItem('makiiverse_nnid');
    localStorage.removeItem('makiiverse_mii_source');
    localStorage.removeItem('makiiverse_login_method');
    window.location.href = 'login.html';
};

