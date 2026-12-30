/* ============================================================
   MAKI'S BIO V23 — extracted from index.html
   Original inline script #14
   Mode: ES MODULE
   ============================================================ */

import {
    initializeApp,
    getApp,
    getApps
}
from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged,
    signOut
}
from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

import {
    getDatabase,
    ref,
    get,
    update,
    set,
    runTransaction
}
from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";


const makiPublicFirebaseConfig = {
    apiKey: "AIzaSyBC1CU5NvbyYvgb6W2nbxAWXtdPV63qhnA",
    authDomain: "maki-s-bio.firebaseapp.com",
    databaseURL: "https://maki-s-bio-default-rtdb.firebaseio.com",
    projectId: "maki-s-bio",
    storageBucket: "maki-s-bio.firebasestorage.app",
    messagingSenderId: "267692056127",
    appId: "1:267692056127:web:472b5f1ca8c82db4a3228a"
};


const makiPublicApp =
    getApps().length > 0
        ? getApp()
        : initializeApp(makiPublicFirebaseConfig);


const makiPublicAuth =
    getAuth(makiPublicApp);


const makiPublicDB =
    getDatabase(makiPublicApp);


let makiCurrentUser = null;
let makiCurrentPublicId = null;
let makiViewingPublicId = null;
let makiViewingProfileData = null;
let makiViewingProfileIsOwn = false;
let makiRouterReady = false;


/* ============================================================
   ROUTER
   ============================================================ */

function getAppBasePath() {
    const pathname = window.location.pathname || "/";

    const publicMatch =
        pathname.match(/^(.*)\/user\/([0-9]{9})\/?$/);

    if (publicMatch) {
        return publicMatch[1] || "";
    }

    if (pathname.endsWith("/index.html")) {
        return pathname.slice(0, -"/index.html".length);
    }

    if (pathname.endsWith("/")) {
        return pathname.slice(0, -1);
    }

    const lastSlash = pathname.lastIndexOf("/");

    if (lastSlash >= 0) {
        return pathname.slice(0, lastSlash);
    }

    return "";
}


function isLocalDevHost() {
    const host = String(window.location.hostname || "").toLowerCase();

    return (
        host === "127.0.0.1" ||
        host === "localhost" ||
        host === "0.0.0.0"
    );
}

function isGitHubPagesHost() {
    const host = String(window.location.hostname || "").toLowerCase();
    return host === "github.io" || host.endsWith(".github.io");
}


function getBaseUrlPath() {
    const base = getAppBasePath();
    return base ? base + "/" : "/";
}


function getLocalIndexPath() {
    const base = getAppBasePath();
    return (base || "") + "/index.html";
}


function getPublicProfilePath(publicId) {
    const base = getAppBasePath();

    /*
       Live Server / localhost no hace SPA rewrites.
       Por eso en local usamos hash-routing para que REFRESH funcione:

           /index.html#/user/741307210/

       En Firebase Hosting / producción mantenemos la URL bonita:

           /user/741307210/
    */
    if (isLocalDevHost() || isGitHubPagesHost()) {
        return (
            (base || "") +
            "/index.html#/user/" +
            publicId +
            "/"
        );
    }

    return (
        (base || "") +
        "/user/" +
        publicId +
        "/"
    );
}


function getPublicProfileAbsoluteUrl(publicId) {
    const configuredShareBase = String(
        window.MAKIIVERSE_PROFILE_SHARE_BASE || ""
    ).trim().replace(/\/+$/, "");

    // Social previews require server-rendered Open Graph metadata. When the
    // Cloudflare Worker URL is configured, share that URL; the Worker then
    // redirects normal visitors to the existing Makiiverse profile route.
    if (
        configuredShareBase &&
        /^https:\/\/[A-Za-z0-9.-]+(?::[0-9]+)?(?:\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*)?$/.test(configuredShareBase)
    ) {
        return configuredShareBase + "/u/" + String(publicId);
    }

    // Local development and unconfigured deployments retain the original URL.
    return window.location.origin + getPublicProfilePath(publicId);
}

function updateProfileShareLink(publicId) {
    const link = document.getElementById("profile-public-url");
    if (!link) return;

    if (!publicId || !/^[0-9]{9}$/.test(String(publicId))) {
        link.removeAttribute("href");
        link.textContent = "Profile link unavailable";
        return;
    }

    const url = getPublicProfileAbsoluteUrl(String(publicId));
    link.href = url;
    link.textContent = url;
    link.title = url;
    link.setAttribute("aria-label", "Open this public Makiiverse profile in a new tab");
}


function getPublicIdFromPath() {
    const hashMatch =
        String(window.location.hash || "")
        .match(/^#\/user\/([0-9]{9})\/?$/);

    if (hashMatch) {
        return hashMatch[1];
    }

    const pathMatch =
        String(window.location.pathname || "")
        .match(/\/user\/([0-9]{9})\/?$/);

    return pathMatch
        ? pathMatch[1]
        : null;
}


function routeToBase(replace = false) {
    const hasPublicPath =
        /\/user\/[0-9]{9}\/?$/.test(
            window.location.pathname
        );

    const hasPublicHash =
        /^#\/user\/[0-9]{9}\/?$/.test(
            window.location.hash || ""
        );

    if (!hasPublicPath && !hasPublicHash) {
        return;
    }

    const method =
        replace
            ? "replaceState"
            : "pushState";

    const destination =
        isLocalDevHost()
            ? getLocalIndexPath()
            : getBaseUrlPath();

    window.history[method](
        { makiView: "home" },
        "",
        destination
    );
}


/* ============================================================
   PUBLIC ID
   ============================================================ */

function randomPublicId() {
    let value;

    if (
        window.crypto &&
        typeof window.crypto.getRandomValues === "function"
    ) {
        const buffer = new Uint32Array(1);
        window.crypto.getRandomValues(buffer);

        value =
            100000000 +
            (buffer[0] % 900000000);
    } else {
        value =
            Math.floor(
                100000000 +
                Math.random() * 900000000
            );
    }

    return String(value);
}


function normalizePublicIdentityKey(value) {
    return String(value || "").trim().toLowerCase().replace(/[-_.]/g, "");
}

function resolveAccountIdentityType(user, userData) {
    const savedType = String(userData && userData.identityType || "").toLowerCase();
    if (savedType === "nnid" || savedType === "pnid") return savedType;

    // Older account records may lack identityType. Firebase Auth email namespace
    // was separated when NNID login was introduced, so it is a reliable fallback.
    const email = String(user && user.email || "").toLowerCase();
    return email.endsWith("@nnid.makiiverse.com") ? "nnid" : "pnid";
}

function resolvePublicProfileIdentityType(profileData, primaryId) {
    const savedType = String(profileData && profileData.identityType || "").toLowerCase();
    if (savedType === "nnid" || savedType === "pnid") return savedType;

    // Backward compatibility for older public profiles that stored the primary
    // NNID in both `pnid` (legacy field) and `nnid`, but not identityType.
    const publicNNID = String(profileData && profileData.nnid || "").trim();
    return publicNNID &&
        normalizePublicIdentityKey(publicNNID) === normalizePublicIdentityKey(primaryId)
        ? "nnid"
        : "pnid";
}

function buildPublicIdentityPatch(identityType, primaryId, userData) {
    const patch = { identityType: identityType };
    const savedNNID = String(userData && userData.nnid || "").trim();
    const publicNNID = identityType === "nnid" ? (savedNNID || primaryId) : savedNNID;

    if (publicNNID) {
        patch.nnid = publicNNID;
        patch.nnidLower = publicNNID.toLowerCase();
        patch.nnidNormalized = normalizePublicIdentityKey(publicNNID);
        const linkedMiiName = String(userData && userData.nnidMiiName || "").trim();
        if (linkedMiiName) patch.nnidMiiName = linkedMiiName;
    }

    return patch;
}


async function ensurePublicProfile(user, pnidFallback) {
    if (!user) {
        return null;
    }

    const userRef = ref(
        makiPublicDB,
        "users/" + user.uid
    );

    let userData = {};

    try {
        const userSnapshot = await get(userRef);

        if (userSnapshot.exists()) {
            userData = userSnapshot.val() || {};
        }
    } catch (error) {
        console.error("No se pudo leer el perfil privado:", error);
        window.__makiPublicProfileError = error;
        return null;
    }

    const pnid = String(
        userData.pnid ||
        pnidFallback ||
        localStorage.getItem("makiiverse_pnid") ||
        (user.email ? user.email.split("@")[0] : "User")
    ).trim();

    const accountIdentityType = resolveAccountIdentityType(user, userData);
    const publicIdentityPatch = buildPublicIdentityPatch(
        accountIdentityType,
        pnid,
        userData
    );

    /*
       Si ya existe un publicId, JAMÁS lo cambiamos.
       Solo reconstruimos public_users/{id} si faltara.
    */
    if (
        userData.publicId &&
        /^[0-9]{9}$/.test(String(userData.publicId))
    ) {
        const publicId = String(userData.publicId);
        const publicRef = ref(
            makiPublicDB,
            "public_users/" + publicId
        );

        try {
            const publicSnapshot = await get(publicRef);

            if (!publicSnapshot.exists()) {
                await set(publicRef, Object.assign({
                    publicId: publicId,
                    pnid: pnid,
                    pnidLower: pnid.toLowerCase(),
                    displayName: pnid,
                    createdAt: userData.createdAt || Date.now()
                }, publicIdentityPatch));
            } else {
                const existingPublicData = publicSnapshot.val() || {};
                const identityNeedsSync =
                    existingPublicData.identityType !== accountIdentityType ||
                    (publicIdentityPatch.nnid && existingPublicData.nnid !== publicIdentityPatch.nnid) ||
                    (publicIdentityPatch.nnidNormalized && existingPublicData.nnidNormalized !== publicIdentityPatch.nnidNormalized) ||
                    (publicIdentityPatch.nnidMiiName && existingPublicData.nnidMiiName !== publicIdentityPatch.nnidMiiName);

                if (identityNeedsSync) {
                    await update(publicRef, publicIdentityPatch);
                }
            }

            localStorage.setItem(
                "makiiverse_public_id",
                publicId
            );

            window.__makiPublicProfileError = null;
            return publicId;

        } catch (error) {
            console.error("No se pudo reconstruir el perfil público:", error);
            window.__makiPublicProfileError = error;
            return null;
        }
    }

    /*
       Cuenta sin publicId.
       1) buscamos un número libre
       2) guardamos ese número en users/{uid}
       3) ya como dueño, creamos public_users/{publicId}
    */
    for (let intento = 0; intento < 25; intento++) {
        const candidate = randomPublicId();
        const publicRef = ref(
            makiPublicDB,
            "public_users/" + candidate
        );

        try {
            const existing = await get(publicRef);

            if (existing.exists()) {
                continue;
            }

            /*
               Primero reclamamos el ID desde nuestro perfil privado.
               Las reglas V8 hacen publicId inmutable una vez creado.
            */
            await update(userRef, {
                uid: user.uid,
                pnid: pnid,
                pnidLower: pnid.toLowerCase(),
                publicId: candidate
            });

            /*
               Ahora public_users permite la escritura porque
               users/{auth.uid}/publicId ya coincide con candidate.
            */
            await set(publicRef, Object.assign({
                publicId: candidate,
                pnid: pnid,
                pnidLower: pnid.toLowerCase(),
                displayName: pnid,
                createdAt: Date.now()
            }, publicIdentityPatch));

            localStorage.setItem(
                "makiiverse_public_id",
                candidate
            );

            window.__makiPublicProfileError = null;
            return candidate;

        } catch (error) {
            console.error(
                "No se pudo reclamar Profile ID:",
                error
            );

            window.__makiPublicProfileError = error;

            /*
               Si la primera escritura ya alcanzó a guardar publicId
               pero falló la segunda, recuperamos ese ID y dejamos que
               el siguiente intento/recarga reconstruya public_users.
            */
            try {
                const reread = await get(userRef);

                if (
                    reread.exists() &&
                    reread.val().publicId &&
                    /^[0-9]{9}$/.test(String(reread.val().publicId))
                ) {
                    const savedId = String(reread.val().publicId);
                    const savedPublicRef = ref(
                        makiPublicDB,
                        "public_users/" + savedId
                    );

                    await set(savedPublicRef, Object.assign({
                        publicId: savedId,
                        pnid: pnid,
                        pnidLower: pnid.toLowerCase(),
                        displayName: pnid,
                        createdAt: Date.now()
                    }, publicIdentityPatch));

                    localStorage.setItem(
                        "makiiverse_public_id",
                        savedId
                    );

                    window.__makiPublicProfileError = null;
                    return savedId;
                }
            } catch (recoveryError) {
                console.warn(
                    "No se pudo recuperar el Profile ID:",
                    recoveryError
                );
            }

            if (
                error &&
                (
                    error.code === "PERMISSION_DENIED" ||
                    error.code === "permission_denied"
                )
            ) {
                break;
            }
        }
    }

    return null;
}

/* ============================================================
   PROFILE HELPERS
   ============================================================ */

function escapeHTML(value) {
    return String(value ?? "")
        .replace(
            /[&<>"']/g,
            function(char) {
                return {
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#39;"
                }[char];
            }
        );
}


/* CF_Miiverse Profile Memo accepts a user's own screenshot post, not an arbitrary cover upload. */
function getPublicPostImage(post) {
    if (!post || typeof post !== "object") return "";
    const candidates = [post.imagenAdjunta, post.contenido];
    for (const candidate of candidates) {
        const value = String(candidate || "").trim();
        if (/^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(value)) return value;
        if (/^https:\/\/[^\s"'<>]+$/i.test(value)) return value;
    }
    return "";
}


function showEmptyProfileMemo(isOwn) {
    const memo = document.getElementById("maki-profile-memo");
    if (!memo) return;
    memo.classList.add("no-profile-memo");
    memo.classList.remove("has-profile-memo", "has-custom-profile-banner");
    memo.innerHTML = isOwn
        ? '<button type="button" class="maki-profile-memo-empty-upload" data-profile-banner-open><strong>Click to add your profile banner</strong><small>Choose a PNG, JPG or WEBP image · Max. 5 MB</small></button><span id="maki-profile-banner-status" class="maki-profile-banner-status" role="status" aria-live="polite"></span>'
        : '<span class="maki-profile-memo-placeholder" aria-hidden="true"></span>';
}


async function renderProfileMemo(postId, pnid, isOwn, customBannerUrl) {
    const memo = document.getElementById("maki-profile-memo");
    if (!memo) return;

    const requestedPostId = String(postId || "");
    const requestedProfileId = makiViewingPublicId;
    const bannerUrl = String(customBannerUrl || "").trim();

    // Makiiverse custom banners take visual priority; Favorite Post remains as fallback.
    if (/^https:\/\/[^\s"'<>]+$/i.test(bannerUrl)) {
        memo.classList.remove("no-profile-memo");
        memo.classList.add("has-profile-memo", "has-custom-profile-banner");
        memo.innerHTML = (isOwn
            ? '<button type="button" class="maki-profile-memo-custom-upload" data-profile-banner-open aria-label="Change profile banner"><img class="maki-profile-memo-image maki-profile-custom-banner-image" src="' + escapeHTML(bannerUrl) + '" alt="Custom profile banner" loading="lazy" referrerpolicy="no-referrer"><span class="maki-profile-banner-hover-hint">Change banner</span></button><div class="maki-profile-banner-owner-actions"><button type="button" class="maki-profile-banner-remove-inline" data-profile-banner-remove>Remove banner</button></div><span id="maki-profile-banner-status" class="maki-profile-banner-status" role="status" aria-live="polite"></span>'
            : '<img class="maki-profile-memo-image maki-profile-custom-banner-image" src="' + escapeHTML(bannerUrl) + '" alt="Custom profile banner" loading="lazy" referrerpolicy="no-referrer">');
        return;
    }
    memo.classList.remove("has-custom-profile-banner");

    if (!/^[A-Za-z0-9_-]{1,128}$/.test(requestedPostId)) {
        showEmptyProfileMemo(isOwn);
        return;
    }

    try {
        const snapshot = await get(ref(makiPublicDB, "posts/" + requestedPostId));
        if (makiViewingPublicId !== requestedProfileId) return;
        if (!snapshot.exists()) {
            showEmptyProfileMemo(isOwn);
            return;
        }

        const post = snapshot.val() || {};
        const sameAuthor = String(post.autor || "").toLowerCase() === String(pnid || "").toLowerCase();
        const image = getPublicPostImage(post);
        if (!sameAuthor || !image) {
            showEmptyProfileMemo(isOwn);
            return;
        }

        memo.classList.remove("no-profile-memo");
        memo.classList.add("has-profile-memo");
        memo.innerHTML = isOwn
            ? '<button type="button" class="maki-profile-memo-custom-upload maki-profile-memo-favorite-upload" data-profile-banner-open aria-label="Click to add a custom profile banner"><img class="maki-profile-memo-image" src="' + escapeHTML(image) + '" alt="Favorite Post preview" loading="lazy"><span class="maki-profile-banner-hover-hint">Click to add your custom banner</span></button><button type="button" class="maki-profile-banner-view-favorite" data-profile-banner-view-post="' + escapeHTML(postId) + '">View Favorite Post</button><span id="maki-profile-banner-status" class="maki-profile-banner-status" role="status" aria-live="polite"></span>'
            : '<button type="button" class="maki-profile-memo-link" onclick="window.focusMakiPublicPost && window.focusMakiPublicPost(\'' + escapeHTML(postId) + '\')" aria-label="View favorite post"><img class="maki-profile-memo-image" src="' + escapeHTML(image) + '" alt="Favorite post" loading="lazy"></button>';
    } catch (error) {
        console.warn("Could not load the CF_Miiverse-style Profile Memo:", error);
        showEmptyProfileMemo(isOwn);
    }
}


async function getMiiName(pnid, apiId) {
    try {
        const response =
            await fetch(
                "https://mii-unsecure.ariankordi.net/mii_data/" +
                encodeURIComponent(pnid) +
                "?api_id=" + (apiId === 0 ? "0" : "1")
            );

        if (!response.ok) {
            return pnid;
        }

        const data =
            await response.json();

        return (
            data?.name ||
            data?.miiName ||
            data?.mii?.name ||
            pnid
        );
    } catch (error) {
        return pnid;
    }
}


let linkedNNIDRenderToken = 0;

async function renderLinkedNNIDIdentity(profileData, primaryIdentityType, primaryId, isOwn, publicId) {
    const panel = document.getElementById("maki-linked-nnid-panel");
    const image = document.getElementById("maki-linked-nnid-mii");
    const nameNode = document.getElementById("maki-linked-nnid-name");
    const idNode = document.getElementById("maki-linked-nnid-id");
    if (!panel || !image || !nameNode || !idNode) return;

    const linkedNNID = String(profileData && profileData.nnid || "").trim();
    const isPrimaryNNID = String(primaryIdentityType || "").toLowerCase() === "nnid";
    const sameAsPrimary = normalizePublicIdentityKey(linkedNNID) === normalizePublicIdentityKey(primaryId);

    // A primary NNID login already uses this Mii in the main profile header.
    // The secondary tile is only for PNID accounts with a separately linked NNID.
    if (!linkedNNID || isPrimaryNNID || sameAsPrimary) {
        panel.hidden = true;
        image.onerror = null;
        return;
    }

    const token = ++linkedNNIDRenderToken;
    const cachedName = String(profileData.nnidMiiName || "").trim();
    const archiveBase = "https://mii-unsecure.ariankordi.net";

    panel.hidden = false;
    panel.setAttribute("data-linked-nnid", linkedNNID);
    idNode.textContent = "NNID: " + linkedNNID;
    nameNode.textContent = cachedName || "Loading Mii name…";

    image.onerror = function() {
        if (token !== linkedNNIDRenderToken) return;
        this.onerror = null;
        this.src = "img/games/Dummy_mii_user.png";
        this.alt = "Mii unavailable in the NNID archive";
    };
    image.alt = linkedNNID + " linked NNID Mii";
    image.src = archiveBase + "/miis/image.png?nnid=" + encodeURIComponent(linkedNNID) +
        "&type=face&width=270&api_id=0";

    // The NNID archive is the source for the secondary identity, not the PNID archive.
    const resolvedName = await getMiiName(linkedNNID, 0);
    if (token !== linkedNNIDRenderToken || panel.getAttribute("data-linked-nnid") !== linkedNNID) return;

    const displayName = resolvedName && resolvedName !== linkedNNID
        ? resolvedName
        : (cachedName || linkedNNID);
    nameNode.textContent = displayName;

    // Cache the resolved Mii name so it remains available while the profile is loading
    // and can be mirrored to public_users for visitors who are not signed in.
    if (isOwn && displayName !== linkedNNID && displayName !== cachedName && makiCurrentUser && makiCurrentUser.uid) {
        profileData.nnidMiiName = displayName;
        const updates = {};
        updates["users/" + makiCurrentUser.uid + "/nnidMiiName"] = displayName;
        if (/^[0-9]{9}$/.test(String(publicId || ""))) {
            updates["public_users/" + publicId + "/nnidMiiName"] = displayName;
        }
        try {
            await update(ref(makiPublicDB), updates);
        } catch (error) {
            console.warn("Could not cache the linked NNID Mii name:", error);
        }
    }
}


function setProfileLoading(publicId) {
    const username =
        document.getElementById(
            "profile-username"
        );

    const pnid =
        document.getElementById(
            "profile-pnid-sub"
        );

    const id =
        document.getElementById(
            "profile-public-id"
        );

    const url =
        document.getElementById(
            "profile-public-url"
        );

    const wall =
        document.getElementById(
            "muro-posts-usuario"
        );

    if (username) {
        username.textContent = "Loading...";
    }

    if (pnid) {
        pnid.textContent = "PNID";
    }

    if (id) {
        id.textContent = publicId || "---";
    }

    makiViewingProfilePostIds = [];

    const yeahCounter =
        document.getElementById(
            "info-yeahs"
        );

    if (yeahCounter) {
        yeahCounter.textContent = "0";
    }

    if (url && publicId) {
        updateProfileShareLink(publicId);
    }

    if (wall) {
        wall.innerHTML =
            '<div class="maki-public-empty">Loading profile...</div>';
    }

    makiViewingProfileData = null;
    makiViewingProfileIsOwn = false;
    showEmptyProfileMemo(false);
}


function setProfileOwnership(isOwn) {
    const settings =
        document.getElementById(
            "profile-settings-button"
        );

    const logout =
        document.getElementById(
            "profile-logout-button"
        );

    const title =
        document.getElementById(
            "profile-page-title"
        );

    if (settings) {
        settings.style.display =
            isOwn
                ? "flex"
                : "none";
    }

    if (logout) {
        logout.style.display =
            isOwn
                ? "inline-block"
                : "none";
    }

    if (title) {
        title.textContent =
            isOwn
                ? "Your Profile"
                : "User Page";
    }

    const memo = document.getElementById("maki-profile-memo");
    if (memo) {
        memo.setAttribute("data-profile-owner", isOwn ? "true" : "false");
        memo.setAttribute("data-profile-public-id", String(makiViewingPublicId || ""));
    }
}



let makiViewingProfilePostIds = [];


/*
 * Cuenta los Yeahs RECIBIDOS por el usuario cuyo perfil está abierto.
 *
 * Ejemplo:
 *   post A -> 4 Yeahs
 *   post B -> 2 Yeahs
 *   post C -> 7 Yeahs
 *
 *   perfil -> Yeahs: 13
 *
 * Soporta tanto los Yeahs V11 (true) como los V12+ (objeto con
 * pnid/publicId/miiName/givenAt).
 */
function countReceivedYeahsFromMap(yeahMap) {
    let total = 0;

    makiViewingProfilePostIds.forEach(
        function(postId) {
            const postYeahs =
                yeahMap &&
                yeahMap[postId]
                    ? yeahMap[postId]
                    : {};

            if (
                postYeahs &&
                typeof postYeahs === "object"
            ) {
                total += Object.values(
                    postYeahs
                ).filter(Boolean).length;
            }
        }
    );

    return total;
}


function paintProfileYeahCount(total) {
    const counter =
        document.getElementById(
            "info-yeahs"
        );

    if (!counter) {
        return;
    }

    const oldValue =
        Number(counter.textContent || 0);

    counter.textContent =
        String(total);

    if (oldValue !== total) {
        counter.style.transform =
            "scale(1.10)";

        counter.style.boxShadow =
            "0 0 9px rgba(0,174,255,.35)";

        setTimeout(
            function() {
                counter.style.transform =
                    "scale(1)";

                counter.style.boxShadow =
                    "none";
            },
            220
        );
    }
}


async function refreshProfileYeahCount() {
    const counter =
        document.getElementById(
            "info-yeahs"
        );

    if (!counter) {
        return;
    }

    if (
        !makiViewingProfilePostIds.length
    ) {
        paintProfileYeahCount(0);
        return;
    }

    try {
        const snapshot =
            await get(
                ref(
                    makiPublicDB,
                    "post_yeahs"
                )
            );

        const map =
            snapshot.exists()
                ? snapshot.val() || {}
                : {};

        paintProfileYeahCount(
            countReceivedYeahsFromMap(
                map
            )
        );

    } catch (error) {
        console.warn(
            "No se pudo calcular el contador real de Yeahs del perfil:",
            error
        );

        /*
         * No inventamos un número si Firebase falla.
         * Se conserva el último valor conocido.
         */
    }
}


/*
 * El módulo de General Chat escucha post_yeahs en tiempo real.
 * Le exponemos este pequeño puente para que el contador del perfil
 * cambie inmediatamente sin tener que refrescar la página.
 */
window.actualizarYeahsPerfilDesdeMapa =
    function(yeahMap) {
        paintProfileYeahCount(
            countReceivedYeahsFromMap(
                yeahMap || {}
            )
        );
    };


async function renderPublicPosts(pnid, isOwn, favoritePostId, profileIdentityType) {
    const wall =
        document.getElementById(
            "muro-posts-usuario"
        );

    const counter =
        document.getElementById(
            "contador-posts-usuario"
        );

    if (!wall) {
        return;
    }

    wall.innerHTML =
        '<div class="maki-public-empty">Loading posts...</div>';

    let results = [];

    try {
        const snapshot =
            await get(
                ref(
                    makiPublicDB,
                    "posts"
                )
            );

        if (snapshot.exists()) {
            snapshot.forEach(
                function(child) {
                    const post =
                        child.val() || {};

                    if (
                        String(post.autor || "")
                        .toLowerCase() ===
                        String(pnid || "")
                        .toLowerCase()
                    ) {
                        results.push({
                            id: child.key,
                            ...post
                        });
                    }
                }
            );
        }
    } catch (error) {
        console.warn(
            "No se pudieron cargar posts públicos:",
            error
        );
    }

    results.reverse();

    /*
     * Estos son exactamente los posts que pertenecen al perfil
     * actualmente abierto. El contador de Yeahs suma únicamente
     * las reacciones recibidas por estos posts.
     */
    makiViewingProfilePostIds =
        results.map(
            function(post) {
                return post.id;
            }
        );

    await refreshProfileYeahCount();

    if (counter) {
        counter.textContent =
            String(results.length);
    }

    if (results.length === 0) {
        wall.innerHTML =
            '<div class="maki-public-empty">This user has no public posts yet.</div>';

        return;
    }

    const postMiiIdentity = isOwn && typeof window.makiiverseGetActiveMiiIdentity === "function"
        ? window.makiiverseGetActiveMiiIdentity(pnid)
        : { id: pnid, apiId: profileIdentityType === "nnid" ? 0 : 1 };
    const miiBase =
        "https://mii-unsecure.ariankordi.net/miis/image.png" +
        "?nnid=" + encodeURIComponent(postMiiIdentity.id || pnid) +
        "&type=face&width=270&api_id=" + (postMiiIdentity.apiId === 0 ? "0" : "1");

    wall.innerHTML =
        results.map(
            function(post) {
                const expression =
                    post.expresion ||
                    "normal";

                const miiUrl =
                    miiBase +
                    "&expression=" +
                    encodeURIComponent(expression);

                const postImage = getPublicPostImage(post);
                const isImagePost = Boolean(postImage);
                const contentValue = String(post.contenido || "").trim();
                const contentIsImage = /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(contentValue) || (/^https:\/\/[^\s"'<>]+$/i.test(contentValue) && postImage === contentValue);
                const textHTML = String(post.contenido || "").trim() && !contentIsImage
                    ? '<p class="maki-public-post-text">' + escapeHTML(post.contenido) + '</p>'
                    : "";
                const attachmentHTML = postImage
                    ? '<img class="maki-public-post-image" src="' + escapeHTML(postImage) + '" alt="Post image" loading="lazy">'
                    : "";
                const memoButton = isOwn && isImagePost
                    ? '<button type="button" class="maki-profile-set-memo' + (String(favoritePostId || "") === String(post.id) ? ' is-current' : '') + '" data-profile-memo-post="' + escapeHTML(post.id) + '">' + (String(favoritePostId || "") === String(post.id) ? 'Current Profile Memo' : 'Set as Profile Memo') + '</button>'
                    : "";

                return `
                    <article id="maki-public-post-${escapeHTML(post.id)}" class="maki-public-post">
                        <div class="maki-public-post-mii">
                            <img
                                data-pnid="${escapeHTML(pnid)}"
                                src="${escapeHTML(miiUrl)}"
                                alt=""
                                onerror="this.src='img/games/Dummy_mii_user.png';"
                            >
                        </div>

                        <div class="maki-public-post-content">
                            <div class="maki-public-post-meta">
                                ${escapeHTML(post.fecha || "")}
                            </div>

                            ${textHTML}
                            ${attachmentHTML}
                            <div class="maki-public-post-actions">
                                <button type="button" class="maki-profile-yeah" data-chat-yeah-post="${escapeHTML(post.id)}" onclick="toggleYeahReal('${escapeHTML(post.id)}')">
                                    <span class="maki-yeah-icon">E</span><span>Yeah!</span>
                                </button>
                                <span class="maki-profile-yeah-count" data-chat-yeah-count="${escapeHTML(post.id)}">0</span>
                                ${memoButton}
                            </div>
                        </div>
                    </article>
                `;
            }
        ).join("");
}


async function renderProfile(publicId, profileData) {
    const pnid =
        String(
            profileData.pnid ||
            "User"
        );

    const username =
        document.getElementById(
            "profile-username"
        );

    const pnidElement =
        document.getElementById(
            "profile-pnid-sub"
        );

    const nnidElement =
        document.getElementById(
            "profile-nnid-sub"
        );
    const linkedNNID =
        String(profileData.nnid || "").trim();

    const publicIdElement =
        document.getElementById(
            "profile-public-id"
        );

    const urlElement =
        document.getElementById(
            "profile-public-url"
        );

    const bio =
        document.getElementById(
            "profile-bio"
        );

    const mii =
        document.getElementById(
            "profile-mii-img"
        );

    const isOwn = Boolean(
        makiCurrentUser &&
        makiCurrentPublicId === publicId
    );
    const profileIdentityType = isOwn
        ? String(localStorage.getItem("makiiverse_login_method") ||
            resolvePublicProfileIdentityType(profileData, pnid)).toLowerCase()
        : resolvePublicProfileIdentityType(profileData, pnid);
    const activeMiiIdentity = isOwn && typeof window.makiiverseGetActiveMiiIdentity === "function"
        ? window.makiiverseGetActiveMiiIdentity(pnid)
        : { id: pnid, apiId: profileIdentityType === "nnid" ? 0 : 1, type: profileIdentityType };

    const displayName =
        await getMiiName(activeMiiIdentity.id || pnid, activeMiiIdentity.apiId);

    if (username) {
        username.textContent =
            displayName;
    }

    if (pnidElement) {
        pnidElement.textContent =
            (profileIdentityType === "nnid" ? "NNID: " : "PNID: ") + pnid;
    }

    if (nnidElement) {
        nnidElement.textContent = profileIdentityType === "nnid"
            ? "Primary identity · NNID ownership not verified"
            : (linkedNNID ? "NNID: " + linkedNNID + " · unverified" : "NNID: not linked");
    }

    if (publicIdElement) {
        publicIdElement.textContent =
            publicId;
    }

    if (urlElement) {
        updateProfileShareLink(publicId);
    }

    if (bio) {
        bio.textContent =
            profileData.bio ||
            "";
    }

    if (mii) {
        mii.setAttribute("data-pnid", pnid);
        if (isOwn && typeof window.makiiverseApplyActiveMii === "function") {
            window.makiiverseApplyActiveMii(mii, pnid, "normal", 270);
        } else {
            mii.src =
                "https://mii-unsecure.ariankordi.net/miis/image.png" +
                "?nnid=" +
                encodeURIComponent(pnid) +
                "&type=face&width=270&api_id=" + (profileIdentityType === "nnid" ? "0" : "1");
            mii.onerror = function() {
                this.onerror = null;
                this.src = "img/games/Dummy_mii_user.png";
            };
        }
    }

    await renderLinkedNNIDIdentity(profileData, profileIdentityType, pnid, isOwn, publicId);

    setProfileOwnership(isOwn);

    makiViewingProfileData = Object.assign({}, profileData);
    makiViewingProfileIsOwn = isOwn;
    await renderProfileMemo(profileData.favoritePostId || "", pnid, isOwn, profileData.customBannerUrl || "");
    await renderPublicPosts(pnid, isOwn, profileData.favoritePostId || "", profileIdentityType);
}


/* ============================================================
   OPEN PROFILE
   ============================================================ */

async function openPublicProfile(
    publicId,
    pushUrl = true
) {
    if (
        !publicId ||
        !/^[0-9]{9}$/.test(publicId)
    ) {
        return;
    }

    makiViewingPublicId =
        publicId;

    if (
        typeof window.conmutarPortal === "function"
    ) {
        window.conmutarPortal(
            5,
            "global-menu-mymenu"
        );
    }

    setProfileLoading(publicId);

    try {
        const snapshot =
            await get(
                ref(
                    makiPublicDB,
                    "public_users/" + publicId
                )
            );

        if (!snapshot.exists()) {
            const username =
                document.getElementById(
                    "profile-username"
                );

            const pnid =
                document.getElementById(
                    "profile-pnid-sub"
                );

            const wall =
                document.getElementById(
                    "muro-posts-usuario"
                );

            if (username) {
                username.textContent =
                    "User not found";
            }

            if (pnid) {
                pnid.textContent =
                    "This profile does not exist.";
            }

            if (wall) {
                wall.innerHTML =
                    '<div class="maki-public-empty">No account exists with this Profile ID.</div>';
            }

            setProfileOwnership(false);

            return;
        }

        if (pushUrl) {
            window.history.pushState(
                {
                    makiView: "user",
                    publicId: publicId
                },
                "",
                getPublicProfilePath(
                    publicId
                )
            );
        }

        await renderProfile(
            publicId,
            snapshot.val() || {}
        );

    } catch (error) {
        console.error(
            "Error abriendo perfil público:",
            error
        );
    }
}


/* ============================================================
   GLOBAL API
   ============================================================ */

window.abrirMiPerfilPublico =
    async function() {
        if (!makiCurrentUser) {
            window.location.href =
                "login.html";

            return;
        }

        const publicId =
            makiCurrentPublicId ||
            await ensurePublicProfile(
                makiCurrentUser,
                localStorage.getItem(
                    "makiiverse_pnid"
                )
            );

        if (!publicId) {
            const profileError = window.__makiPublicProfileError;
            const code = profileError && profileError.code
                ? String(profileError.code)
                : "UNKNOWN";

            alert(
                "No se pudo crear el Profile ID.\n\n" +
                "Código: " + code + "\n\n" +
                "Si dice PERMISSION_DENIED, publica database.rules.json V8 en Firebase Realtime Database > Rules."
            );

            return;
        }

        makiCurrentPublicId =
            publicId;

        await openPublicProfile(
            publicId,
            true
        );
    };


window.abrirPerfilPublico =
    async function(publicId) {
        await openPublicProfile(
            String(publicId || ""),
            true
        );
    };


window.actualizarMakiProfileMemo = async function(postId) {
    if (!makiViewingPublicId || !makiViewingProfileData) return;
    const nextPostId = String(postId || "");
    makiViewingProfileData.favoritePostId = nextPostId;
    await renderProfileMemo(nextPostId, makiViewingProfileData.pnid || "", makiViewingProfileIsOwn, makiViewingProfileData.customBannerUrl || "");
    document.querySelectorAll("[data-profile-memo-post]").forEach(function(button) {
        const isCurrent = String(button.getAttribute("data-profile-memo-post") || "") === nextPostId;
        button.classList.toggle("is-current", isCurrent);
        button.textContent = isCurrent ? "Current Profile Memo" : "Set as Profile Memo";
    });
};


window.actualizarMakiCustomProfileBanner = async function(bannerUrl, bannerPath) {
    if (!makiViewingPublicId || !makiViewingProfileData) return;
    makiViewingProfileData.customBannerUrl = String(bannerUrl || "");
    if (typeof bannerPath === "string") {
        makiViewingProfileData.customBannerPath = bannerPath;
    }
    await renderProfileMemo(
        makiViewingProfileData.favoritePostId || "",
        makiViewingProfileData.pnid || "",
        makiViewingProfileIsOwn,
        makiViewingProfileData.customBannerUrl
    );
};

window.focusMakiPublicPost = function(postId) {
    const target = document.getElementById("maki-public-post-" + String(postId || ""));
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.classList.add("maki-public-post-focused");
    window.setTimeout(function() { target.classList.remove("maki-public-post-focused"); }, 1400);
};


window.copiarUrlPerfilPublico =
    async function(button) {
        const publicId =
            makiViewingPublicId ||
            makiCurrentPublicId;

        if (!publicId || !/^[0-9]{9}$/.test(String(publicId))) {
            return;
        }

        const value = getPublicProfileAbsoluteUrl(publicId);
        const original = button ? button.textContent : "";

        // Use the native share sheet on supported phones/tablets.
        if (navigator.share) {
            try {
                await navigator.share({
                    title: "Makiiverse profile",
                    text: "Check out this Makiiverse profile:",
                    url: value
                });
                if (button) {
                    button.textContent = "SHARED!";
                    window.setTimeout(function() { button.textContent = original; }, 1200);
                }
                return;
            } catch (error) {
                // A user-cancelled share is not an error and should not trigger copying.
                if (error && error.name === "AbortError") return;
            }
        }

        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(value);
            } else {
                const textarea = document.createElement("textarea");
                textarea.value = value;
                textarea.style.position = "fixed";
                textarea.style.opacity = "0";
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand("copy");
                textarea.remove();
            }

            if (button) {
                button.textContent = "COPIED!";
                window.setTimeout(function() { button.textContent = original; }, 1200);
            }
        } catch (error) {
            window.prompt("Copy profile URL:", value);
        }
    };



window.MakiPublicProfiles = {
    syncRouteAfterPortal:
        function(irA, replaceRoute) {
            if (
                Number(irA) !== 5
            ) {
                makiViewingPublicId =
                    null;

                routeToBase(
                    Boolean(replaceRoute)
                );
            }
        },

    open:
        openPublicProfile
};


/* ============================================================
   REAL LOGOUT
   ============================================================ */

window.cerrarSesion =
    async function() {
        try {
            await signOut(
                makiPublicAuth
            );
        } catch (error) {
            console.warn(
                "No se pudo cerrar Firebase Auth:",
                error
            );
        }

        localStorage.removeItem(
            "makiiverse_pnid"
        );

        localStorage.removeItem(
            "makiiverse_public_id"
        );
        localStorage.removeItem("makiiverse_nnid");
        localStorage.removeItem("makiiverse_mii_source");
        localStorage.removeItem("makiiverse_login_method");

        window.location.href =
            "login.html";
    };


/* ============================================================
   AUTH + INITIAL ROUTE
   ============================================================ */

onAuthStateChanged(
    makiPublicAuth,
    async function(user) {
        makiCurrentUser =
            user || null;

        if (!user) {
            localStorage.removeItem("makiiverse_public_id");

            // Public profile pages are intentionally viewable without an account.
            // Public_users and posts are read-only for guests under the current rules.
            const sharedPublicId = getPublicIdFromPath();
            if (sharedPublicId) {
                makiCurrentPublicId = null;
                makiRouterReady = true;
                await openPublicProfile(sharedPublicId, false);
                return;
            }

            window.location.href = "login.html";
            return;
        }

        makiCurrentPublicId =
            await ensurePublicProfile(
                user,
                localStorage.getItem(
                    "makiiverse_pnid"
                )
            );

        const publicIdFromPath =
            getPublicIdFromPath();

        makiRouterReady =
            true;

        if (publicIdFromPath) {
            await openPublicProfile(
                publicIdFromPath,
                false
            );
        }
    }
);


window.addEventListener(
    "popstate",
    async function() {
        if (!makiRouterReady) {
            return;
        }

        const publicId =
            getPublicIdFromPath();

        if (publicId) {
            await openPublicProfile(
                publicId,
                false
            );

            return;
        }

        makiViewingPublicId =
            null;

        if (
            typeof window.conmutarPortal === "function"
        ) {
            window.conmutarPortal(
                0,
                "global-menu-community",
                true
            );
        }
    }
);
