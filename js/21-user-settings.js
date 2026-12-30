/* ============================================================
   MAKI'S BIO — USER SETTINGS
   CF_Miiverse-style profile/account settings adapted to cyan UI.
   Profile comment is saved to the user's private record and mirrored
   to the public profile. Other preferences remain private until the
   corresponding public/profile features are implemented.
   ============================================================ */

import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getDatabase, ref, get, update } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

const settingsFirebaseConfig = {
    apiKey: "AIzaSyBC1CU5NvbyYvgb6W2nbxAWXtdPV63qhnA",
    authDomain: "maki-s-bio.firebaseapp.com",
    databaseURL: "https://maki-s-bio-default-rtdb.firebaseio.com",
    projectId: "maki-s-bio",
    storageBucket: "maki-s-bio.firebasestorage.app",
    messagingSenderId: "267692056127",
    appId: "1:267692056127:web:472b5f1ca8c82db4a3228a"
};

const settingsApp = getApps().length ? getApp() : initializeApp(settingsFirebaseConfig);
const settingsAuth = getAuth(settingsApp);
const settingsDB = getDatabase(settingsApp);

let settingsUser = null;
let settingsPublicId = null;
let settingsLoaded = false;
let settingsFavoritePostId = "";
let settingsValues = {
    game_experience: "Beginner",
    country: "Not Set",
    gender: "Not Set",
    relationship_visibility: "Everyone"
};

const settingDefinitions = {
    game_experience: {
        title: "Profile Settings",
        question: "How would you describe your experience with games?",
        options: ["Beginner", "Intermediate", "Expert"]
    },
    country: {
        title: "Profile Settings",
        question: "What is your region?",
        options: ["Not Set", "North America", "Europe", "Japan"]
    },
    gender: {
        title: "Profile Settings",
        question: "What is your gender?",
        options: ["Not Set", "Male", "Female", "Not applicable"]
    },
    relationship_visibility: {
        title: "Profile Settings",
        question: "Who should be able to see your friend list, followers, and followed users?",
        options: ["Everyone", "Wii U Friends Only", "Private"]
    }
};

function settingsElement(id) {
    return document.getElementById(id);
}

function setSettingsFeedback(message, isError) {
    const node = settingsElement("maki-settings-feedback");
    if (!node) return;
    node.textContent = message || "";
    node.classList.toggle("error", !!isError);
    node.classList.toggle("success", !!message && !isError);
}

function normalizeSettings(raw) {
    const source = raw && typeof raw === "object" ? raw : {};
    return {
        game_experience: settingDefinitions.game_experience.options.includes(source.game_experience)
            ? source.game_experience : "Beginner",
        country: settingDefinitions.country.options.includes(source.country)
            ? source.country : "Not Set",
        gender: settingDefinitions.gender.options.includes(source.gender)
            ? source.gender : "Not Set",
        relationship_visibility: settingDefinitions.relationship_visibility.options.includes(source.relationship_visibility)
            ? source.relationship_visibility : "Everyone"
    };
}

async function loadUserSettings() {
    const user = settingsAuth.currentUser || settingsUser;
    if (!user) {
        setSettingsFeedback("You need to sign in to edit your settings.", true);
        return;
    }

    setSettingsFeedback("Loading settings…", false);
    try {
        const snapshot = await get(ref(settingsDB, "users/" + user.uid));
        const account = snapshot.exists() ? (snapshot.val() || {}) : {};
        settingsPublicId = String(account.publicId || localStorage.getItem("makiiverse_public_id") || "");
        settingsValues = normalizeSettings(account.profileSettings);
        settingsFavoritePostId = "";
        if (/^[0-9]{9}$/.test(settingsPublicId)) {
            try {
                const publicProfileSnapshot = await get(ref(settingsDB, "public_users/" + settingsPublicId));
                if (publicProfileSnapshot.exists()) {
                    const publicProfile = publicProfileSnapshot.val() || {};
                    settingsFavoritePostId = String(publicProfile.favoritePostId || "");
                }
            } catch (favoriteReadError) {
                console.warn("Could not read the current profile memo settings:", favoriteReadError);
            }
        }
        updateWutLinkedState(account.linkedAccounts && account.linkedAccounts.wut);

        const comment = settingsElement("maki-profile-comment");
        if (comment) comment.value = String(account.bio || "");

        Object.keys(settingsValues).forEach(function(key) {
            const valueNode = document.querySelector('[data-setting-value="' + key + '"]');
            if (valueNode) valueNode.textContent = settingsValues[key];
        });

        settingsLoaded = true;
        setSettingsFeedback("", false);
    } catch (error) {
        console.error("Could not load user settings:", error);
        setSettingsFeedback("Could not load your settings. Please try again.", true);
    }
}

function openSettingsPage() {
    if (!settingsAuth.currentUser) {
        setSettingsFeedback("Sign in before opening User Settings.", true);
        return;
    }

    const mainView = settingsElement("maki-settings-main-view");
    const wutScreen = settingsElement("maki-wut-link-screen");
    if (mainView) mainView.hidden = false;
    if (wutScreen) wutScreen.hidden = true;

    if (typeof window.conmutarPortal === "function") {
        window.conmutarPortal(10, null);
    }

    showSettingsTab("profile");
    loadUserSettings();
}

function showSettingsTab(tabName) {
    const profilePanel = settingsElement("maki-settings-profile");
    const accountPanel = settingsElement("maki-settings-account");
    const title = settingsElement("maki-settings-page-title");
    if (!profilePanel || !accountPanel || !title) return;

    const isProfile = tabName !== "account";
    profilePanel.hidden = !isProfile;
    accountPanel.hidden = isProfile;
    title.textContent = isProfile ? "Profile Settings" : "Account Settings";

    document.querySelectorAll(".maki-settings-tab").forEach(function(button) {
        button.classList.toggle("selected", button.getAttribute("data-settings-tab") === (isProfile ? "profile" : "account"));
    });
    setSettingsFeedback("", false);
}

function openSettingsModal(key) {
    const definition = settingDefinitions[key];
    const modal = settingsElement("maki-settings-modal");
    const title = settingsElement("maki-settings-modal-title");
    const question = settingsElement("maki-settings-modal-question");
    const options = settingsElement("maki-settings-modal-options");
    if (!definition || !modal || !options) return;

    title.textContent = definition.title;
    question.textContent = definition.question;
    options.innerHTML = "";

    definition.options.forEach(function(option) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "maki-settings-option" + (settingsValues[key] === option ? " selected" : "");
        button.textContent = option;
        button.setAttribute("data-setting-option", key);
        button.setAttribute("data-setting-choice", option);
        options.appendChild(button);
    });

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    const selected = options.querySelector(".selected") || options.querySelector("button");
    if (selected) selected.focus();
}

function closeSettingsModal() {
    const modal = settingsElement("maki-settings-modal");
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
}

async function saveProfileSetting(key, value) {
    if (!settingsUser || !settingsUser.uid || !settingDefinitions[key]) return;

    const next = Object.assign({}, settingsValues, { [key]: value });
    const updateData = {};
    updateData["users/" + settingsUser.uid + "/profileSettings"] = next;

    try {
        await update(ref(settingsDB), updateData);
        settingsValues = next;
        const valueNode = document.querySelector('[data-setting-value="' + key + '"]');
        if (valueNode) valueNode.textContent = value;
        closeSettingsModal();
        setSettingsFeedback("Setting saved.", false);
    } catch (error) {
        console.error("Could not save profile setting:", error);
        setSettingsFeedback("Could not save this setting. Please try again.", true);
    }
}

async function saveProfileComment() {
    if (!settingsUser || !settingsUser.uid) {
        setSettingsFeedback("You need to sign in to save your profile comment.", true);
        return;
    }

    const input = settingsElement("maki-profile-comment");
    const button = settingsElement("maki-profile-comment-save");
    const bio = String(input ? input.value : "").slice(0, 1200);
    const updateData = {};
    updateData["users/" + settingsUser.uid + "/bio"] = bio;
    if (settingsPublicId && /^[0-9]{9}$/.test(settingsPublicId)) {
        updateData["public_users/" + settingsPublicId + "/bio"] = bio;
    }

    if (button) button.disabled = true;
    setSettingsFeedback("Saving profile comment…", false);

    try {
        await update(ref(settingsDB), updateData);
        const publicBio = settingsElement("profile-bio");
        if (publicBio) publicBio.textContent = bio;
        setSettingsFeedback("Profile comment saved.", false);
    } catch (error) {
        console.error("Could not save profile comment:", error);
        setSettingsFeedback("Could not save your profile comment. Please try again.", true);
    } finally {
        if (button) button.disabled = false;
    }
}


function escapeMemoPickerHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function(char) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
}

function getMemoPickerImage(post) {
    if (!post || typeof post !== "object") return "";
    const candidates = [post.imagenAdjunta, post.contenido];
    for (const candidate of candidates) {
        const value = String(candidate || "").trim();
        if (/^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(value)) return value;
        if (/^https:\/\/[^\s"'<>]+$/i.test(value)) return value;
    }
    return "";
}

function closeFavoritePostPicker() {
    const modal = settingsElement("maki-profile-memo-picker");
    if (modal) {
        modal.hidden = true;
        modal.setAttribute("aria-hidden", "true");
    }
}

async function openFavoritePostPicker() {
    const modal = settingsElement("maki-profile-memo-picker");
    const list = settingsElement("maki-profile-memo-picker-list");
    const clearButton = settingsElement("maki-profile-memo-clear");
    if (!modal || !list) return;

    const user = settingsAuth.currentUser || settingsUser;
    if (!user) {
        setSettingsFeedback("Sign in before choosing a Favorite Post.", true);
        return;
    }

    if (!settingsPublicId || !/^[0-9]{9}$/.test(settingsPublicId)) {
        await loadUserSettings();
    }
    if (!settingsPublicId || !/^[0-9]{9}$/.test(settingsPublicId)) {
        setSettingsFeedback("Your public Profile ID is not ready yet. Open Your Profile and try again.", true);
        return;
    }

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    list.innerHTML = '<div class="maki-public-empty">Loading your image posts…</div>';

    if (clearButton) clearButton.disabled = !settingsFavoritePostId;

    try {
        const [postsSnapshot, publicSnapshot] = await Promise.all([
            get(ref(settingsDB, "posts")),
            get(ref(settingsDB, "public_users/" + settingsPublicId))
        ]);

        if (publicSnapshot.exists()) {
            settingsFavoritePostId = String(publicSnapshot.val().favoritePostId || "");
        }
        if (clearButton) clearButton.disabled = !settingsFavoritePostId;

        const posts = [];
        if (postsSnapshot.exists()) {
            postsSnapshot.forEach(function(child) {
                const post = child.val() || {};
                const image = getMemoPickerImage(post);
                if (String(post.uid || "") === user.uid && image) {
                    posts.push({ id: child.key, post: post, image: image });
                }
            });
        }
        posts.sort(function(a, b) {
            return Number(b.post.createdAt || 0) - Number(a.post.createdAt || 0);
        });

        if (!posts.length) {
            list.innerHTML = '<div class="maki-profile-memo-empty">You have not published an image post yet.<small>Publish a drawing or attach an image to one of your posts, then choose it here.</small></div>';
            return;
        }

        list.innerHTML = posts.map(function(item) {
            const post = item.post;
            const isCurrent = item.id === settingsFavoritePostId;
            const date = String(post.fecha || "");
            const description = String(post.tipo === "dibujo" ? "Drawing" : (post.contenido || "Image post")).replace(/^data:image\/.*/, "Image post").slice(0, 85);
            return '<button type="button" class="maki-profile-memo-choice' + (isCurrent ? ' selected' : '') + '" data-profile-memo-choice="' + escapeMemoPickerHTML(item.id) + '">' +
                '<span class="maki-profile-memo-choice-image"><img src="' + escapeMemoPickerHTML(item.image) + '" alt="" loading="lazy"></span>' +
                '<span class="maki-profile-memo-choice-copy"><strong>' + escapeMemoPickerHTML(description || "Image post") + '</strong><small>' + escapeMemoPickerHTML(date) + '</small></span>' +
                '<span class="maki-profile-memo-choice-status">' + (isCurrent ? 'CURRENT' : 'SET') + '</span>' +
                '</button>';
        }).join("");
    } catch (error) {
        console.error("Could not load image posts for Profile Memo:", error);
        list.innerHTML = '<div class="maki-profile-memo-empty error">Could not load your image posts. Please try again.</div>';
    }
}

async function saveFavoritePost(postId) {
    const user = settingsAuth.currentUser || settingsUser;
    if (!user) throw new Error("Sign in before choosing a Favorite Post.");
    if (!settingsPublicId || !/^[0-9]{9}$/.test(settingsPublicId)) {
        await loadUserSettings();
    }
    if (!settingsPublicId || !/^[0-9]{9}$/.test(settingsPublicId)) {
        throw new Error("Your public Profile ID is not ready yet.");
    }

    const postSnapshot = await get(ref(settingsDB, "posts/" + postId));
    if (!postSnapshot.exists()) throw new Error("That post is no longer available.");
    const post = postSnapshot.val() || {};
    if (String(post.uid || "") !== user.uid || !getMemoPickerImage(post)) {
        throw new Error("You can only feature an image post published by your own account.");
    }

    await update(ref(settingsDB, "public_users/" + settingsPublicId), {
        favoritePostId: postId
    });
    settingsFavoritePostId = String(postId);

    if (typeof window.actualizarMakiProfileMemo === "function") {
        await window.actualizarMakiProfileMemo(settingsFavoritePostId);
    }
    closeFavoritePostPicker();
    setSettingsFeedback("Favorite Post updated.", false);
}

async function clearFavoritePost() {
    const user = settingsAuth.currentUser || settingsUser;
    if (!user || !settingsPublicId) return;
    await update(ref(settingsDB, "public_users/" + settingsPublicId), {
        favoritePostId: null
    });
    settingsFavoritePostId = "";
    if (typeof window.actualizarMakiProfileMemo === "function") {
        await window.actualizarMakiProfileMemo("");
    }
    closeFavoritePostPicker();
    setSettingsFeedback("Favorite Post removed.", false);
}

window.setMakiProfileMemoFromPost = async function(postId) {
    try {
        await saveFavoritePost(String(postId || ""));
    } catch (error) {
        console.error("Could not set Profile Memo from post:", error);
        window.alert(error.message || "Could not update your Profile Memo.");
    }
};

function updateWutLinkedState(linkedAccount) {
    const button = settingsElement("maki-wut-link-open");
    const note = document.querySelector(".maki-setting-wut .maki-settings-note");
    if (!button) return;
    if (linkedAccount && linkedAccount.verified === true) {
        button.disabled = true;
        button.innerHTML = '<span>Linked</span><span class="maki-wut-miiverse-icon" aria-hidden="true">a</span>';
        if (note) note.textContent = "Your WUT-Miiverse account is linked to this profile.";
    } else {
        button.disabled = false;
        button.innerHTML = '<span>LINK with WUT-Miiverse</span><span class="maki-wut-miiverse-icon" aria-hidden="true">a</span>';
    }
}

function openWutLinkScreen() {
    const mainView = settingsElement("maki-settings-main-view");
    const screen = settingsElement("maki-wut-link-screen");
    const feedback = settingsElement("maki-wut-link-feedback");
    const password = settingsElement("maki-wut-password");
    if (!mainView || !screen) return;

    if (feedback) feedback.textContent = "";
    if (password) password.value = "";
    mainView.hidden = true;
    screen.hidden = false;
    window.scrollTo(0, 0);
    if (password) password.focus();
}

function closeWutLinkScreen() {
    const mainView = settingsElement("maki-settings-main-view");
    const screen = settingsElement("maki-wut-link-screen");
    const password = settingsElement("maki-wut-password");
    const feedback = settingsElement("maki-wut-link-feedback");
    if (password) password.value = "";
    if (feedback) feedback.textContent = "";
    if (screen) screen.hidden = true;
    if (mainView) mainView.hidden = false;
    showSettingsTab("account");
    window.scrollTo(0, 0);
}

async function submitWutLink(event) {
    event.preventDefault();
    const passwordInput = settingsElement("maki-wut-password");
    const feedback = settingsElement("maki-wut-link-feedback");
    const submit = settingsElement("maki-wut-link-submit");
    const endpoint = String(window.MAKI_WUT_LINK_ENDPOINT || "").trim();
    const user = settingsAuth.currentUser || settingsUser;

    if (!user || !user.email) {
        if (feedback) feedback.textContent = "Your Maki's Bio account needs a verified email address to link WUT.";
        return;
    }
    if (!endpoint) {
        if (feedback) feedback.textContent = "WUT account verification is not connected yet. The WUT authentication endpoint must be configured before linking can be completed.";
        return;
    }
    if (window.location.protocol !== "https:" || !/^https:\/\//i.test(endpoint)) {
        if (feedback) feedback.textContent = "Secure HTTPS is required to verify a WUT account.";
        return;
    }

    const password = passwordInput ? passwordInput.value : "";
    if (!password) return;
    if (submit) submit.disabled = true;
    if (feedback) feedback.textContent = "Verifying your WUT account…";

    try {
        const idToken = await user.getIdToken();
        const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + idToken },
            credentials: "omit",
            body: JSON.stringify({ email: user.email, password: password })
        });
        const result = await response.json().catch(function() { return {}; });
        if (!response.ok || result.verified !== true || !result.wutUserId || result.linked !== true) {
            throw new Error(result.message || "WUT could not verify these account credentials.");
        }

        // The trusted WUT endpoint must write the verified link with its server-side
        // Firebase Admin credentials. The browser never writes a verified flag itself.
        const linkedRecord = { verified: true, wutUserId: String(result.wutUserId) };
        updateWutLinkedState(linkedRecord);
        if (feedback) feedback.textContent = "WUT account linked successfully.";
        if (passwordInput) passwordInput.value = "";
        window.setTimeout(closeWutLinkScreen, 1100);
    } catch (error) {
        console.error("WUT account linking failed:", error);
        if (feedback) feedback.textContent = error.message || "Could not link your WUT account.";
    } finally {
        if (submit) submit.disabled = false;
        if (passwordInput) passwordInput.value = "";
    }
}

function initializeSettingsUI() {
    document.querySelectorAll(".maki-settings-tab").forEach(function(button) {
        button.addEventListener("click", function() {
            showSettingsTab(button.getAttribute("data-settings-tab"));
        });
    });

    document.querySelectorAll("[data-open-setting]").forEach(function(button) {
        button.addEventListener("click", function() {
            openSettingsModal(button.getAttribute("data-open-setting"));
        });
    });

    const saveButton = settingsElement("maki-profile-comment-save");
    if (saveButton) saveButton.addEventListener("click", saveProfileComment);

    const favoriteOpen = settingsElement("maki-favorite-post-open");
    if (favoriteOpen) favoriteOpen.addEventListener("click", openFavoritePostPicker);

    document.addEventListener("click", function(event) {
        const postButton = event.target.closest("[data-profile-memo-post]");
        if (!postButton || postButton.classList.contains("is-current")) return;
        const postId = String(postButton.getAttribute("data-profile-memo-post") || "");
        if (!postId) return;
        postButton.disabled = true;
        saveFavoritePost(postId).catch(function(error) {
            console.error("Could not set Profile Memo from the post list:", error);
            window.alert(error.message || "Could not update your Profile Memo.");
        }).finally(function() {
            postButton.disabled = false;
        });
    });

    const favoriteList = settingsElement("maki-profile-memo-picker-list");
    if (favoriteList) favoriteList.addEventListener("click", function(event) {
        const choice = event.target.closest("[data-profile-memo-choice]");
        if (!choice) return;
        const postId = String(choice.getAttribute("data-profile-memo-choice") || "");
        if (!postId) return;
        choice.disabled = true;
        saveFavoritePost(postId).catch(function(error) {
            console.error("Could not save Favorite Post:", error);
            setSettingsFeedback(error.message || "Could not save Favorite Post.", true);
            choice.disabled = false;
        });
    });
    const favoriteClear = settingsElement("maki-profile-memo-clear");
    if (favoriteClear) favoriteClear.addEventListener("click", function() {
        clearFavoritePost().catch(function(error) {
            console.error("Could not remove Favorite Post:", error);
            setSettingsFeedback(error.message || "Could not remove Favorite Post.", true);
        });
    });
    document.querySelectorAll("[data-close-profile-memo-picker]").forEach(function(node) {
        node.addEventListener("click", closeFavoritePostPicker);
    });

    const wutOpen = settingsElement("maki-wut-link-open");
    if (wutOpen) wutOpen.addEventListener("click", openWutLinkScreen);
    const wutForm = settingsElement("maki-wut-link-form");
    if (wutForm) wutForm.addEventListener("submit", submitWutLink);
    const wutBack = settingsElement("maki-wut-link-back");
    if (wutBack) wutBack.addEventListener("click", closeWutLinkScreen);
    const wutCancel = settingsElement("maki-wut-link-cancel");
    if (wutCancel) wutCancel.addEventListener("click", closeWutLinkScreen);

    const options = settingsElement("maki-settings-modal-options");
    if (options) {
        options.addEventListener("click", function(event) {
            const button = event.target.closest("[data-setting-option]");
            if (!button) return;
            saveProfileSetting(button.getAttribute("data-setting-option"), button.getAttribute("data-setting-choice"));
        });
    }

    document.querySelectorAll("[data-close-settings-modal]").forEach(function(node) {
        node.addEventListener("click", closeSettingsModal);
    });

    document.addEventListener("keydown", function(event) {
        const modal = settingsElement("maki-settings-modal");
        if (event.key === "Escape" && modal && !modal.hidden) closeSettingsModal();
        const wutScreen = settingsElement("maki-wut-link-screen");
        if (event.key === "Escape" && wutScreen && !wutScreen.hidden) closeWutLinkScreen();
        const favoritePicker = settingsElement("maki-profile-memo-picker");
        if (event.key === "Escape" && favoritePicker && !favoritePicker.hidden) closeFavoritePostPicker();
    });
}

onAuthStateChanged(settingsAuth, function(user) {
    settingsUser = user || null;
    if (!user) {
        settingsLoaded = false;
        return;
    }
    if (!settingsLoaded) loadUserSettings();
});

document.addEventListener("DOMContentLoaded", initializeSettingsUI);
window.openMakiUserSettings = openSettingsPage;
