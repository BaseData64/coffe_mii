/* ============================================================
   MAKIIVERSE — PROFILE MEMO CLICK-TO-UPLOAD
   The grey Profile Memo area is the upload entry point.
   Custom banners remain separate from Favorite Post fallback.
   ============================================================ */

import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getDatabase, ref, get, update } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

const bannerFirebaseConfig = {
    apiKey: "AIzaSyBC1CU5NvbyYvgb6W2nbxAWXtdPV63qhnA",
    authDomain: "maki-s-bio.firebaseapp.com",
    databaseURL: "https://maki-s-bio-default-rtdb.firebaseio.com",
    projectId: "maki-s-bio",
    storageBucket: "maki-s-bio.firebasestorage.app",
    messagingSenderId: "267692056127",
    appId: "1:267692056127:web:472b5f1ca8c82db4a3228a"
};

const bannerApp = getApps().length ? getApp() : initializeApp(bannerFirebaseConfig);
const bannerAuth = getAuth(bannerApp);
const bannerDB = getDatabase(bannerApp);
const bannerStorage = getStorage(bannerApp);

const MAX_BANNER_BYTES = 5 * 1024 * 1024;
const BANNER_TYPES = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp"
};

let bannerBusy = false;

function getMemo() {
    return document.getElementById("maki-profile-memo");
}

function getFileInput() {
    return document.getElementById("maki-profile-banner-file");
}

function setMemoStatus(message, isError) {
    const memo = getMemo();
    if (!memo) return;
    let status = memo.querySelector("#maki-profile-banner-status");
    if (!status) {
        status = document.createElement("span");
        status.id = "maki-profile-banner-status";
        status.className = "maki-profile-banner-status";
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");
        memo.appendChild(status);
    }
    status.textContent = message || "";
    status.classList.toggle("maki-profile-memo-status-error", !!isError);
}

function setMemoBusy(isBusy) {
    bannerBusy = !!isBusy;
    const memo = getMemo();
    if (!memo) return;
    memo.querySelectorAll("[data-profile-banner-open], [data-profile-banner-remove]").forEach(function(button) {
        button.disabled = bannerBusy;
    });
    memo.classList.toggle("profile-banner-uploading", bannerBusy);
}

function validateBannerFile(file) {
    if (!file) return "Choose an image first.";
    if (!Object.prototype.hasOwnProperty.call(BANNER_TYPES, String(file.type || "").toLowerCase())) {
        return "Use a PNG, JPG or WEBP image.";
    }
    if (file.size > MAX_BANNER_BYTES) {
        return "The image is too large. Maximum size is 5 MB.";
    }
    return "";
}

async function resolveOwnProfileContext() {
    const user = bannerAuth.currentUser;
    const memo = getMemo();
    if (!user || !memo) throw new Error("Sign in to change your profile banner.");
    if (memo.getAttribute("data-profile-owner") !== "true") {
        throw new Error("You can only change the banner on your own profile.");
    }

    const memoPublicId = String(memo.getAttribute("data-profile-public-id") || "");
    if (!/^[0-9]{9}$/.test(memoPublicId)) {
        throw new Error("Your public Profile ID is not ready yet.");
    }

    const [accountSnapshot, publicSnapshot] = await Promise.all([
        get(ref(bannerDB, "users/" + user.uid)),
        get(ref(bannerDB, "public_users/" + memoPublicId))
    ]);

    if (!accountSnapshot.exists() || !publicSnapshot.exists()) {
        throw new Error("Could not load your public profile. Refresh and try again.");
    }

    const account = accountSnapshot.val() || {};
    if (String(account.publicId || "") !== memoPublicId) {
        throw new Error("The open profile does not belong to the signed-in account.");
    }

    return {
        user: user,
        publicId: memoPublicId,
        publicProfile: publicSnapshot.val() || {}
    };
}

async function uploadSelectedBanner(file) {
    const validationError = validateBannerFile(file);
    if (validationError) throw new Error(validationError);

    const context = await resolveOwnProfileContext();
    const extension = BANNER_TYPES[file.type.toLowerCase()];
    const filename = "banner-" + Date.now() + "-" + Math.floor(Math.random() * 1000000) + "." + extension;
    const nextPath = "profile-banners/" + context.user.uid + "/" + filename;
    const nextRef = storageRef(bannerStorage, nextPath);
    let uploaded = false;
    let databaseSaved = false;

    setMemoBusy(true);
    setMemoStatus("Uploading your banner…", false);

    try {
        await uploadBytes(nextRef, file, {
            contentType: file.type,
            cacheControl: "public,max-age=3600"
        });
        uploaded = true;
        const downloadUrl = await getDownloadURL(nextRef);

        await update(ref(bannerDB, "public_users/" + context.publicId), {
            customBannerUrl: downloadUrl,
            customBannerPath: nextPath
        });
        databaseSaved = true;

        if (typeof window.actualizarMakiCustomProfileBanner === "function") {
            await window.actualizarMakiCustomProfileBanner(downloadUrl, nextPath);
        }

        const oldPath = String(context.publicProfile.customBannerPath || "");
        if (oldPath && oldPath !== nextPath) {
            try {
                await deleteObject(storageRef(bannerStorage, oldPath));
            } catch (cleanupError) {
                console.warn("The previous profile banner could not be removed from Storage:", cleanupError);
            }
        }

        setMemoStatus("Profile banner updated!", false);
    } catch (error) {
        if (uploaded && !databaseSaved) {
            try { await deleteObject(nextRef); }
            catch (cleanupError) { console.warn("Could not clean up the failed banner upload:", cleanupError); }
        }
        throw error;
    } finally {
        setMemoBusy(false);
        const input = getFileInput();
        if (input) input.value = "";
    }
}

async function removeSelectedBanner() {
    const context = await resolveOwnProfileContext();
    const oldPath = String(context.publicProfile.customBannerPath || "");

    setMemoBusy(true);
    setMemoStatus("Removing your banner…", false);
    try {
        await update(ref(bannerDB, "public_users/" + context.publicId), {
            customBannerUrl: null,
            customBannerPath: null
        });

        if (typeof window.actualizarMakiCustomProfileBanner === "function") {
            await window.actualizarMakiCustomProfileBanner("", "");
        }

        if (oldPath) {
            try {
                await deleteObject(storageRef(bannerStorage, oldPath));
            } catch (cleanupError) {
                console.warn("The removed profile banner could not be deleted from Storage:", cleanupError);
            }
        }

        setMemoStatus("Banner removed. Favorite Post is shown again, if selected.", false);
    } finally {
        setMemoBusy(false);
    }
}

function initializeProfileBannerUpload() {
    const input = getFileInput();
    const memo = getMemo();
    if (!input || !memo) return;

    // The entire grey Profile Memo rectangle is the upload target on the owner's profile.
    // Favorite Post stays visible as a preview/fallback, but no longer hijacks the click.
    memo.addEventListener("click", function(event) {
        const target = event.target && event.target.nodeType === 1
            ? event.target
            : (event.target && event.target.parentElement ? event.target.parentElement : memo);

        const removeButton = target.closest("[data-profile-banner-remove]");
        if (removeButton) {
            event.preventDefault();
            event.stopPropagation();
            if (bannerBusy) return;
            if (!window.confirm("Remove your custom profile banner? Your Favorite Post will appear again, if selected.")) return;
            removeSelectedBanner().catch(function(error) {
                console.error("Could not remove the profile banner:", error);
                setMemoStatus(error.message || "Could not remove the profile banner.", true);
            });
            return;
        }

        const viewFavoriteButton = target.closest("[data-profile-banner-view-post]");
        if (viewFavoriteButton) {
            event.preventDefault();
            event.stopPropagation();
            const postId = viewFavoriteButton.getAttribute("data-profile-banner-view-post");
            if (postId && typeof window.focusMakiPublicPost === "function") {
                window.focusMakiPublicPost(postId);
            }
            return;
        }

        // Do not show edit behavior on another user's profile.
        if (memo.getAttribute("data-profile-owner") !== "true") return;

        event.preventDefault();
        event.stopPropagation();
        if (bannerBusy) return;
        if (!bannerAuth.currentUser) {
            setMemoStatus("Your session is not ready. Refresh the profile and try again.", true);
            return;
        }

        // input.click() is called synchronously from the user's click gesture.
        input.click();
    });

    input.addEventListener("change", function() {
        const file = input.files && input.files[0];
        if (!file) return;
        const validationError = validateBannerFile(file);
        if (validationError) {
            input.value = "";
            setMemoStatus(validationError, true);
            return;
        }
        uploadSelectedBanner(file).catch(function(error) {
            console.error("Could not upload the profile banner:", error);
            setMemoStatus(error.message || "Could not upload this image.", true);
        });
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeProfileBannerUpload, { once: true });
} else {
    initializeProfileBannerUpload();
}
