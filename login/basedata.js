import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js"; 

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

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const MII_API = "https://mii-unsecure.ariankordi.net";

/* Resolve the Mii identity selected at login. NNID archive uses api_id=0;
   Makiiverse PNID archive uses api_id=1. */
window.makiiverseGetActiveMiiIdentity = function(fallbackPNID) {
    /*
       `makiiverse_pnid` is the legacy storage key for the account identifier.
       For an NNID login it contains the primary NNID, not a linked PNID.
       The login method is authoritative; a separately linked NNID must never
       replace the primary identity used to render the account's Mii.
    */
    const loginMethod = String(localStorage.getItem("makiiverse_login_method") || "").toLowerCase();
    const legacySource = String(localStorage.getItem("makiiverse_mii_source") || "").toLowerCase();
    const source = loginMethod === "nnid" || loginMethod === "pnid"
        ? loginMethod
        : (legacySource === "nnid" ? "nnid" : "pnid");

    const accountIdentity = String(
        localStorage.getItem("makiiverse_pnid") || fallbackPNID || ""
    ).trim();

    if (source === "nnid") {
        // Prefer the active account ID. Fall back to the NNID metadata only for
        // older sessions where the generic account key was not populated.
        const nnid = accountIdentity || String(localStorage.getItem("makiiverse_nnid") || "").trim();
        return { id: nnid, apiId: 0, type: "nnid" };
    }

    return { id: accountIdentity, apiId: 1, type: "pnid" };
};

window.makiiverseGetMiiImageURL = function(fallbackPNID, expression, width) {
    const identity = window.makiiverseGetActiveMiiIdentity(fallbackPNID);
    if (!identity.id) return "img/games/Dummy_mii_user.png";
    let url = MII_API + "/miis/image.png?nnid=" + encodeURIComponent(identity.id) +
        "&type=face&width=" + encodeURIComponent(width || 270) + "&api_id=" + identity.apiId;
    if (expression) url += "&expression=" + encodeURIComponent(expression);
    return url;
};

window.makiiverseApplyActiveMii = function(image, fallbackPNID, expression, width) {
    if (!image) return;
    const identity = window.makiiverseGetActiveMiiIdentity(fallbackPNID);
    const requestKey = identity.type + ":" + identity.id + ":" + (expression || "normal");

    // Ignore a late error event from an older account after the user has switched.
    image.dataset.makiiverseMiiRequest = requestKey;
    image.onerror = function() {
        if (this.dataset.makiiverseMiiRequest !== requestKey) return;
        this.onerror = null;
        this.src = "img/games/Dummy_mii_user.png";
    };

    if (!identity.id) {
        image.onerror = null;
        image.src = "img/games/Dummy_mii_user.png";
        return;
    }

    // Do not fall back from NNID archive (api_id=0) to PNID archive (api_id=1):
    // that can silently show a different identity for the same account.
    image.src = window.makiiverseGetMiiImageURL(fallbackPNID, expression, width);
};

// 1. FUNCIÓN DE INICIO DE SESIÓN
window.iniciarSesionFirebase = async function(pnid, password) {
    try {
        const pnidClean = pnid.trim().toLowerCase();
        const emailFicticio = `${pnidClean}@makiiverse.com`;
        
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

// 2. OBTENER EL NOMBRE REAL DEL MII DESDE LA API DE ARIANKORDI
window.cargarNombreRealMii = async function(pnidUsuario) {
    const identity = window.makiiverseGetActiveMiiIdentity(pnidUsuario);
    let nombreMostrable = identity.id || pnidUsuario || "User";

    try {
        if (identity.id) {
            const response = await fetch(
                MII_API + "/mii_data/" + encodeURIComponent(identity.id) + "?api_id=" + identity.apiId,
                { headers: { "Accept": "application/json" }, cache: "no-store" }
            );
            if (response.ok) {
                const data = await response.json();
                nombreMostrable = data?.name || data?.miiName || data?.mii?.name || nombreMostrable;
            }
        }

        // Firestore fallback remains keyed by the Makiiverse account PNID.
        if (nombreMostrable === identity.id || !nombreMostrable) {
            const accountPNID = String(localStorage.getItem("makiiverse_pnid") || pnidUsuario || "").trim();
            if (accountPNID) {
                const docRef = doc(db, "usuarios", accountPNID);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const userData = docSnap.data();
                    nombreMostrable = userData.miiName || userData.name || nombreMostrable;
                }
            }
        }
    } catch (error) {
        console.error("Error al consultar el Mii activo:", error);
    }

    const elNombreReal = document.getElementById("nombre-real-mii");
    if (elNombreReal) elNombreReal.innerText = nombreMostrable;

    const elNombrePost = document.getElementById("nombre-mii-post");
    if (elNombrePost) elNombrePost.innerText = nombreMostrable;

    const elProfileUser = document.getElementById("profile-username");
    if (elProfileUser) elProfileUser.innerText = nombreMostrable;
};

// 3. ACTUALIZAR VISTA DE PERFIL Y SESIÓN
function actualizarVistaUserPage() {
    const pnidGuardado = localStorage.getItem("makiiverse_pnid");

    if (!pnidGuardado) {
        const isSharedProfile = /^#\/user\/[0-9]{9}\/?$/.test(String(window.location.hash || "")) ||
            /\/user\/[0-9]{9}\/?$/.test(String(window.location.pathname || ""));
        if (isSharedProfile) return;
        if (!window.location.pathname.includes("login.html")) {
            window.location.href = "login.html";
        }
        return;
    }

    const loginIdentityType = String(localStorage.getItem("makiiverse_login_method") || "pnid").toLowerCase();
    const subPnidEl = document.getElementById("profile-pnid-sub");
    if (subPnidEl) {
        subPnidEl.textContent = (loginIdentityType === "nnid" ? "NNID: " : "PNID: ") + pnidGuardado;
    }

    const profileMii = document.getElementById("profile-mii-img");
    window.makiiverseApplyActiveMii(profileMii, pnidGuardado, "normal", 270);

    const identity = window.makiiverseGetActiveMiiIdentity(pnidGuardado);
    const subNnidEl = document.getElementById("profile-nnid-sub");
    if (subNnidEl) {
        const linkedNNID = String(localStorage.getItem("makiiverse_nnid") || "").trim();
        subNnidEl.textContent = loginIdentityType === "nnid"
            ? "Primary identity · NNID ownership not verified"
            : (linkedNNID ? "NNID: " + linkedNNID + (identity.type === "nnid" ? " · active Mii" : " · linked") : "NNID: not linked");
    }

    window.cargarNombreRealMii(pnidGuardado);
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