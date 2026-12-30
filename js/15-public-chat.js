/* ============================================================
   MAKI'S BIO V23 — extracted from index.html
   Original inline script #15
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
    onAuthStateChanged
}
from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

import {
    getDatabase,
    ref,
    get,
    set,
    push,
    update,
    remove,
    onValue,
    query,
    orderByChild,
    startAt,
    endAt,
    limitToLast,
    serverTimestamp
}
from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

import {
    getStorage,
    ref as storageRef,
    uploadBytes,
    getDownloadURL,
    deleteObject
}
from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";


const makiChatFirebaseConfig = {
    apiKey: "AIzaSyBC1CU5NvbyYvgb6W2nbxAWXtdPV63qhnA",
    authDomain: "maki-s-bio.firebaseapp.com",
    databaseURL: "https://maki-s-bio-default-rtdb.firebaseio.com",
    projectId: "maki-s-bio",
    storageBucket: "maki-s-bio.firebasestorage.app",
    messagingSenderId: "267692056127",
    appId: "1:267692056127:web:472b5f1ca8c82db4a3228a"
};

const makiChatApp =
    getApps().length > 0
        ? getApp()
        : initializeApp(makiChatFirebaseConfig);

const makiChatAuth = getAuth(makiChatApp);
const makiChatDB = getDatabase(makiChatApp);
const makiChatStorage = getStorage(makiChatApp);

const MAKI_OWNER_PNID = "YosMakii99_PN";
const MAKI_NEWS_OFFICIAL_ICON = "img/makis-bio-icon.png";
const MAX_NEWS_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_CHAT_POSTS = 100;
const MAX_PUBLIC_IMAGE_DATAURL = 950000;

// Cf_Miiverse-style notification navigation: open a dedicated content view.
window.openMakiNewsDetail = function(type, cardOrId) {
    const source = cardOrId && typeof cardOrId.getAttribute === "function"
        ? cardOrId
        : null;
    const id = source
        ? String(source.getAttribute("data-news-id") || "")
        : String(cardOrId || "");
    const kind = type === "official" ? "official" : "private";
    const collection = kind === "official" ? makiPublicNews : makiNewsNotifications;
    const item = collection.find(function(entry) {
        return entry && String(entry.id || "") === id;
    });
    if (!item) return;

    makiSelectedNewsDetail = { type: kind, id: id };
    renderMakiNews();
    markMakiNewsItemRead(kind, id, item);
};

window.closeMakiNewsDetail = function() {
    makiSelectedNewsDetail = null;
    renderMakiNews();
};

window.handleMakiNewsCardKey = function(event, card) {
    if (!event || !card || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    const type = card.getAttribute("data-news-type") || "private";
    window.openMakiNewsDetail(type, card);
};

let makiChatUser = null;
let makiChatPnid = "";
let makiChatPosts = [];
let makiChatAdmins = {};
let makiChatDevs = {};
let makiChatVerified = {};
let makiChatYeahs = {};
let makiPageYeahs = {};
let makiMiiNameCache = {};
let makiSelectedPostId = null;
let makiNewsNotifications = [];
let makiSelectedNewsDetail = null;
let makiPublicNews = [];
let makiNewsReads = {};
let makiCanPublishNews = false;
let makiCanSeeNewsPost = false;
let makiWeeklyChampionUid = "";
let makiClickerWeeklyRecords = {};
let makiClickerLifetimeRecords = {};
let stopWeeklyChampion = null;
let makiNewsImagePreviewUrl = "";
let makiKnownPublicNewsIds = null;
let stopPublicNews = null;
let stopNewsReads = null;

let stopPosts = null;
let stopDailyUserPosts = null;
let dailyUserRolloverTimer = null;
let makiDailyUserPosts = [];
let makiDailyUserLoading = true;
let makiDailyUserLoadError = false;
let stopNewsNotifications = null;
let stopAdmins = null;
let stopDevs = null;
let stopVerified = null;
let stopYeahs = null;
let stopPageYeahs = null;


/* ============================================================
   HELPERS
   ============================================================ */

function escapeChatHTML(value) {
    return String(value ?? "").replace(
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


/* ============================================================
   DAILY COMMUNITY USER
   Counts every community post made during the current day in
   America/Mexico_City. Official News is stored in /news and is
   intentionally not included. Accounts are grouped by Firebase UID.
   ============================================================ */

const MAKI_DAILY_USER_TIME_ZONE = "America/Mexico_City";
const MAKI_DAILY_USER_DAY_MS = 24 * 60 * 60 * 1000;

function getMakiDailyUserDayBounds(referenceDate) {
    const sourceDate = referenceDate instanceof Date ? referenceDate : new Date();
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: MAKI_DAILY_USER_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(sourceDate);
    const values = {};
    parts.forEach(function(part) {
        if (part.type !== "literal") values[part.type] = part.value;
    });

    const year = Number(values.year);
    const month = Number(values.month);
    const day = Number(values.day);

    // Jalisco/Mexico City use UTC-6 year-round under the current time-zone rules.
    const startAt = Date.UTC(year, month - 1, day, 6, 0, 0, 0);
    return {
        startAt: startAt,
        endAt: startAt + MAKI_DAILY_USER_DAY_MS - 1,
        nextStartAt: startAt + MAKI_DAILY_USER_DAY_MS
    };
}

function findMakiDailyUserWinner(posts) {
    const accounts = Object.create(null);

    (Array.isArray(posts) ? posts : []).forEach(function(post) {
        if (!post || typeof post !== "object") return;

        const uid = String(post.uid || "").trim();
        const identifier = String(post.autor || "").trim();
        const createdAt = Number(post.createdAt || 0);
        if (!uid || !identifier || !Number.isFinite(createdAt) || createdAt <= 0) return;

        if (!accounts[uid]) {
            accounts[uid] = {
                uid: uid,
                count: 0,
                latestAt: 0,
                autor: identifier,
                identityType: "pnid",
                miiName: identifier
            };
        }

        const account = accounts[uid];
        account.count += 1;

        // The most recent post supplies the Mii identity shown for this account.
        if (createdAt >= account.latestAt) {
            account.latestAt = createdAt;
            account.autor = identifier;
            account.identityType = String(post.identityType || "pnid").toLowerCase() === "nnid"
                ? "nnid"
                : "pnid";
            account.miiName = String(post.miiName || identifier).trim() || identifier;
        }
    });

    const ranked = Object.keys(accounts).map(function(uid) {
        return accounts[uid];
    });

    ranked.sort(function(a, b) {
        if (b.count !== a.count) return b.count - a.count;
        if (b.latestAt !== a.latestAt) return b.latestAt - a.latestAt;
        return String(a.uid).localeCompare(String(b.uid));
    });

    return ranked.length ? ranked[0] : null;
}

function renderMakiDailyUserBanner() {
    const image = document.getElementById("maki-daily-user-mii");
    const name = document.getElementById("maki-daily-user-name");
    const identifier = document.getElementById("maki-daily-user-id");
    const activity = document.getElementById("maki-daily-user-count");
    const badge = document.getElementById("maki-daily-user-badge");
    if (!image || !name || !identifier || !activity || !badge) return;

    badge.textContent = "EL USUARIO DEL DÍA";
    const winner = findMakiDailyUserWinner(makiDailyUserPosts);

    if (!winner) {
        const fallbackKey = "daily-user-none";
        name.textContent = makiDailyUserLoading
            ? "Cargando..."
            : (makiDailyUserLoadError ? "No disponible" : "Aún sin ganador");
        identifier.textContent = "";
        activity.textContent = makiDailyUserLoading
            ? "Buscando las publicaciones de hoy..."
            : (makiDailyUserLoadError
                ? "No se pudieron cargar las publicaciones de hoy."
                : "Todavía no hay publicaciones hoy. ¡Sé el primero!");
        image.alt = "Mii del usuario del día";
        if (image.getAttribute("data-daily-user-key") !== fallbackKey) {
            image.setAttribute("data-daily-user-key", fallbackKey);
            image.onerror = function() { this.onerror = null; };
            image.src = "img/games/Dummy_mii_user.png";
        }
        return;
    }

    const identityType = winner.identityType === "nnid" ? "nnid" : "pnid";
    const apiId = identityType === "nnid" ? "0" : "1";
    const miiUrl = "https://mii-unsecure.ariankordi.net/miis/image.png?nnid=" +
        encodeURIComponent(winner.autor) +
        "&type=face&width=270&api_id=" + apiId;
    const renderKey = winner.uid + ":" + identityType + ":" + winner.autor;

    name.textContent = winner.miiName || winner.autor;
    identifier.textContent = identityType.toUpperCase() + ": " + winner.autor;
    activity.textContent = winner.count + (winner.count === 1
        ? " publicación hoy"
        : " publicaciones hoy");
    image.alt = "Mii de " + (winner.miiName || winner.autor);

    if (image.getAttribute("data-daily-user-key") !== renderKey) {
        image.setAttribute("data-daily-user-key", renderKey);
        image.onerror = function() {
            this.onerror = null;
            this.src = "img/games/Dummy_mii_user.png";
        };
        image.src = miiUrl;
    }
}

function startMakiDailyUserListener() {
    if (typeof stopDailyUserPosts === "function") stopDailyUserPosts();
    if (dailyUserRolloverTimer) {
        clearTimeout(dailyUserRolloverTimer);
        dailyUserRolloverTimer = null;
    }

    const bounds = getMakiDailyUserDayBounds(new Date());
    makiDailyUserPosts = [];
    makiDailyUserLoading = true;
    makiDailyUserLoadError = false;
    renderMakiDailyUserBanner();

    const dailyQuery = query(
        ref(makiChatDB, "posts"),
        orderByChild("createdAt"),
        startAt(bounds.startAt),
        endAt(bounds.endAt)
    );

    stopDailyUserPosts = onValue(
        dailyQuery,
        function(snapshot) {
            const posts = [];
            snapshot.forEach(function(child) {
                const post = child.val() || {};
                posts.push(Object.assign({ id: child.key }, post));
            });
            makiDailyUserPosts = posts;
            makiDailyUserLoading = false;
            makiDailyUserLoadError = false;
            renderMakiDailyUserBanner();
        },
        function(error) {
            console.warn("Could not load today's community posts for the daily user banner:", error);
            makiDailyUserPosts = [];
            makiDailyUserLoading = false;
            makiDailyUserLoadError = true;
            renderMakiDailyUserBanner();
        }
    );

    // Re-query automatically at the next Jalisco midnight if the page stays open.
    dailyUserRolloverTimer = setTimeout(function() {
        startMakiDailyUserListener();
    }, Math.max(1000, bounds.nextStartAt - Date.now() + 250));
}


/* ============================================================
   NEWS — PRIVATE SYSTEM NOTIFICATIONS
   A user receives a Maki's Bio Bot notice after publishing a
   General Chat post. Notifications are stored under that user's
   Firebase UID, so they sync across their signed-in devices.
   ============================================================ */

function formatNewsTimestamp(value) {
    const timestamp = Number(value || 0);
    if (!Number.isFinite(timestamp) || timestamp <= 0) return "Just now";
    try {
        return new Date(timestamp).toLocaleString();
    } catch (error) {
        return "Just now";
    }
}

function newsCategoryLabel(category) {
    const labels = {
        announcement: "Announcement",
        update: "Update",
        maintenance: "Maintenance"
    };
    return labels[String(category || "announcement")] || "Announcement";
}

function getSafeNewsImageUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    try {
        const parsed = new URL(raw);
        return parsed.protocol === "https:" ? parsed.href : "";
    } catch (error) {
        return "";
    }
}

function markMakiNewsItemRead(type, id, item) {
    if (!makiChatUser || !id || !item) return;

    if (type === "official") {
        if (makiNewsReads && makiNewsReads[id] === true) return;
        makiNewsReads[id] = true;
        renderMakiNews();
        update(
            ref(makiChatDB, "news_reads/" + makiChatUser.uid),
            (function() {
                const values = {};
                values[id] = true;
                return values;
            })()
        ).catch(function(error) {
            console.warn("Could not mark official News as read:", error);
        });
        return;
    }

    if (item.read === true) return;
    item.read = true;
    renderMakiNews();
    const changes = {};
    changes[id + "/read"] = true;
    update(
        ref(makiChatDB, "notifications/" + makiChatUser.uid),
        changes
    ).catch(function(error) {
        console.warn("Could not mark notification as read:", error);
    });
}

function renderMakiNewsDetail() {
    const view = document.getElementById("maki-news-detail-view");
    if (!view) return;

    if (!makiSelectedNewsDetail) {
        view.hidden = true;
        view.innerHTML = "";
        return;
    }

    const selected = makiSelectedNewsDetail;
    const isOfficial = selected.type === "official";
    const collection = isOfficial ? makiPublicNews : makiNewsNotifications;
    const item = collection.find(function(entry) {
        return entry && String(entry.id || "") === selected.id;
    });

    if (!item) {
        makiSelectedNewsDetail = null;
        view.hidden = true;
        view.innerHTML = "";
        return;
    }

    const author = isOfficial ? "MAKI'S BIO OFFICIAL" : "MAKI'S BIO BOT";
    const title = String(item.title || (isOfficial ? "Official update" : "Message sent"));
    const message = String(item.message || (isOfficial ? "" : "Your update was saved."));
    const timestamp = formatNewsTimestamp(item.createdAt);
    const category = isOfficial ? newsCategoryLabel(item.category) : "Notification";
    const avatar = '<img src="' + escapeChatHTML(MAKI_NEWS_OFFICIAL_ICON) + '" alt="' + escapeChatHTML(author) + '" loading="lazy">';
    const imageUrl = isOfficial ? getSafeNewsImageUrl(item.imageUrl) : "";
    const imageHTML = imageUrl
        ? '<div class="maki-news-detail-image-wrap"><img class="maki-news-detail-image" src="' + escapeChatHTML(imageUrl) + '" alt="News attachment" loading="lazy" referrerpolicy="no-referrer"></div>'
        : "";
    const preview = !isOfficial && String(item.preview || "").trim()
        ? '<div class="maki-news-detail-preview">' + escapeChatHTML(item.preview) + '</div>'
        : "";
    const notificationCommunity = typeof window.getMakiCommunityConfig === "function"
        ? window.getMakiCommunityConfig(item.communityId || "general")
        : { id: "general" };
    const chatAction = !isOfficial
        ? '<div class="maki-news-detail-actions"><button class="maki-news-detail-action" type="button" onclick="abrirMakiCommunity(\'' + escapeChatHTML(notificationCommunity.id) + '\')">OPEN COMMUNITY</button></div>'
        : "";

    view.innerHTML =
        '<div class="maki-news-detail-toolbar">' +
            '<button class="maki-news-detail-back" type="button" onclick="closeMakiNewsDetail()"><span aria-hidden="true">‹</span> Back to notifications</button>' +
            '<span class="maki-news-detail-toolbar-label">NOTIFICATION</span>' +
        '</div>' +
        '<article class="maki-news-detail-panel">' +
            '<div class="maki-news-detail-panel-header">' +
                '<span>' + escapeChatHTML(author) + '</span>' +
                '<span class="maki-news-detail-category">' + escapeChatHTML(category) + '</span>' +
            '</div>' +
            '<div class="maki-news-detail-body">' +
                '<div class="maki-news-detail-author">' +
                    '<div class="maki-news-detail-avatar">' + avatar + '</div>' +
                    '<div class="maki-news-detail-author-meta">' +
                        '<div class="maki-news-detail-author-name">' + escapeChatHTML(author) + '</div>' +
                        '<time class="maki-news-detail-time">' + escapeChatHTML(timestamp) + '</time>' +
                    '</div>' +
                '</div>' +
                '<div class="maki-news-detail-content">' +
                    '<h2 class="maki-news-detail-title">' + escapeChatHTML(title) + '</h2>' +
                    '<p class="maki-news-detail-message">' + escapeChatHTML(message) + '</p>' +
                    preview +
                    imageHTML +
                    chatAction +
                '</div>' +
            '</div>' +
            '<div class="maki-news-detail-footer"><span>' + escapeChatHTML(category) + '</span><span>MAKI\'S BIO</span></div>' +
        '</article>';

    view.hidden = false;
}

function renderMakiNews() {
    const list = document.getElementById("maki-news-list");
    const detailView = document.getElementById("maki-news-detail-view");
    const count = document.getElementById("global-menu-news-count");
    const adminPanel = document.getElementById("maki-news-admin-panel");
    const unreadPrivate = makiNewsNotifications.filter(function(item) {
        return item && item.read !== true;
    }).length;
    const unreadPublic = makiPublicNews.filter(function(item) {
        return item && !(makiNewsReads && makiNewsReads[item.id] === true);
    }).length;
    const unreadCount = unreadPrivate + unreadPublic;

    if (count) {
        count.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
        count.hidden = unreadCount === 0;
        count.setAttribute("aria-label", unreadCount + " unread notifications");
    }

    if (adminPanel) adminPanel.hidden = !makiCanSeeNewsPost || Boolean(makiSelectedNewsDetail);
    const newsPostToggle = document.getElementById("maki-news-create-toggle");
    if (newsPostToggle) {
        newsPostToggle.hidden = !makiCanSeeNewsPost;
        newsPostToggle.setAttribute("aria-hidden", makiCanSeeNewsPost ? "false" : "true");
    }

    const newsSubmitButton = document.getElementById("maki-news-publish");
    if (newsSubmitButton) newsSubmitButton.disabled = !makiCanPublishNews;
    if (!makiCanPublishNews) {
        const publisherForm = document.getElementById("maki-news-form");
        if (publisherForm) publisherForm.hidden = true;
    }

    const roleNotice = document.getElementById("maki-news-role-notice");
    if (roleNotice) {
        const uid = makiChatUser && makiChatUser.uid;
        const isAdmin = isRoleEnabled(makiChatAdmins, uid);
        const isDeveloper = isRoleEnabled(makiChatDevs, uid);
        const isOwnerIdentity = isCurrentMakiOwnerIdentity(uid);
        const ownerNeedsAdminSetup = isOwnerIdentity && !isAdmin && !isDeveloper;
        const isDeveloperOnly = isDeveloper && !isAdmin;
        roleNotice.hidden = !(ownerNeedsAdminSetup || isDeveloperOnly);
        roleNotice.textContent = ownerNeedsAdminSetup
            ? "Maki's Bio owner account detected. The Post button is visible, but publishing is locked until this Firebase UID is added as true under Realtime Database /admins/" + uid + "."
            : isDeveloperOnly
                ? "Developer access enabled. Only administrators can publish News to all Maki's Bio accounts."
                : "";
    }

    if (!list) return;

    if (makiSelectedNewsDetail) {
        list.hidden = true;
        renderMakiNewsDetail();
        return;
    }

    list.hidden = false;
    if (detailView) {
        detailView.hidden = true;
        detailView.innerHTML = "";
    }

    const publicCards = makiPublicNews.map(function(item) {
        const unread = !(makiNewsReads && makiNewsReads[item.id] === true);
        const message = String(item.message || "");
        const previewText = message.length > 125 ? message.slice(0, 122) + "..." : message;
        return '' +
            '<article class="maki-news-item maki-news-official-item' + (unread ? ' is-unread' : '') + '" role="button" tabindex="0" data-news-type="official" data-news-id="' + escapeChatHTML(item.id) + '" onclick="openMakiNewsDetail(\'official\', this)" onkeydown="handleMakiNewsCardKey(event, this)">' +
                '<div class="maki-news-bot-avatar maki-news-official-avatar"><img src="' + escapeChatHTML(MAKI_NEWS_OFFICIAL_ICON) + '" alt="Maki\'s Bio" loading="lazy"></div>' +
                '<div class="maki-news-item-main">' +
                    '<div class="maki-news-item-meta">' +
                        '<span class="maki-news-bot-name">MAKI\'S BIO OFFICIAL</span>' +
                        '<span class="maki-news-category">' + escapeChatHTML(newsCategoryLabel(item.category)) + '</span>' +
                        '<time class="maki-news-time">' + escapeChatHTML(formatNewsTimestamp(item.createdAt)) + '</time>' +
                    '</div>' +
                    '<div class="maki-news-item-title">' + escapeChatHTML(item.title || "Official update") + '<span class="maki-news-expand-indicator" aria-hidden="true">›</span></div>' +
                    '<p class="maki-news-item-message maki-news-list-preview">' + escapeChatHTML(previewText) + '</p>' +
                '</div>' +
                (unread ? '<span class="maki-news-unread-dot" aria-label="Unread"></span>' : '') +
            '</article>';
    });

    const privateCards = makiNewsNotifications.map(function(item) {
        const unread = item.read !== true;
        const preview = String(item.preview || item.message || "").trim();
        const previewText = preview.length > 125 ? preview.slice(0, 122) + "..." : preview;
        return '' +
            '<article class="maki-news-item' + (unread ? ' is-unread' : '') + '" role="button" tabindex="0" data-news-type="private" data-news-id="' + escapeChatHTML(item.id) + '" onclick="openMakiNewsDetail(\'private\', this)" onkeydown="handleMakiNewsCardKey(event, this)">' +
                '<div class="maki-news-bot-avatar" aria-hidden="true"><img src="' + escapeChatHTML(MAKI_NEWS_OFFICIAL_ICON) + '" alt="" loading="lazy"></div>' +
                '<div class="maki-news-item-main">' +
                    '<div class="maki-news-item-meta">' +
                        '<span class="maki-news-bot-name">MAKI\'S BIO BOT</span>' +
                        '<time class="maki-news-time">' + escapeChatHTML(formatNewsTimestamp(item.createdAt)) + '</time>' +
                    '</div>' +
                    '<div class="maki-news-item-title">' + escapeChatHTML(item.title || "Message sent") + '<span class="maki-news-expand-indicator" aria-hidden="true">›</span></div>' +
                    '<p class="maki-news-item-message maki-news-list-preview">' + escapeChatHTML(previewText) + '</p>' +
                '</div>' +
                (unread ? '<span class="maki-news-unread-dot" aria-label="Unread"></span>' : '') +
            '</article>';
    });

    const cards = publicCards.concat(privateCards);
    if (cards.length) {
        list.innerHTML = cards.join("");
        return;
    }

    const message = makiChatUser
        ? "You're all caught up! Official updates and your Maki's Bio Bot notifications will appear here."
        : "Official updates and announcements will appear here. Sign in to receive personal bot notifications.";
    list.innerHTML = '<div class="maki-news-empty"><div class="maki-news-empty-title">You are all caught up!</div><p>' + escapeChatHTML(message) + '</p></div>';
}

function showMakiBotToast(title, message, officialNews) {
    let container = document.getElementById("maki-news-toast-container");
    if (!container) {
        container = document.createElement("div");
        container.id = "maki-news-toast-container";
        container.className = "maki-news-toast-container";
        container.setAttribute("aria-live", "polite");
        container.setAttribute("aria-atomic", "true");
        document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = "maki-news-toast";
    const avatarHTML = officialNews
        ? '<div class="maki-news-toast-avatar maki-news-official-toast-avatar"><img src="' + escapeChatHTML(MAKI_NEWS_OFFICIAL_ICON) + '" alt="Maki\'s Bio"></div>'
        : '<div class="maki-news-toast-avatar" aria-hidden="true">n</div>';
    toast.innerHTML =
        avatarHTML +
        '<div class="maki-news-toast-copy">' +
            '<div class="maki-news-toast-sender">' + (officialNews ? 'MAKI\'S BIO OFFICIAL' : 'MAKI\'S BIO BOT') + '</div>' +
            '<strong>' + escapeChatHTML(title) + '</strong>' +
            '<p>' + escapeChatHTML(message) + '</p>' +
        '</div>' +
        '<button type="button" class="maki-news-toast-close" aria-label="Dismiss notification">×</button>';

    const close = toast.querySelector(".maki-news-toast-close");
    if (close) close.addEventListener("click", function() { toast.remove(); });
    container.appendChild(toast);

    window.setTimeout(function() {
        if (toast.parentNode) toast.remove();
    }, 5200);
}

window.marcarMakiNewsLeidas = async function() {
    if (!makiChatUser || (!makiNewsNotifications.length && !makiPublicNews.length)) return;

    const changes = {};
    makiNewsNotifications.forEach(function(item) {
        if (item && item.id && item.read !== true) {
            changes[item.id + "/read"] = true;
        }
    });

    if (!Object.keys(changes).length) return;

    try {
        const tasks = [];
        if (Object.keys(changes).length) {
            tasks.push(update(
                ref(makiChatDB, "notifications/" + makiChatUser.uid),
                changes
            ));
        }
        const publicReads = {};
        makiPublicNews.forEach(function(item) {
            if (item && item.id && !(makiNewsReads && makiNewsReads[item.id] === true)) {
                publicReads[item.id] = true;
            }
        });
        if (Object.keys(publicReads).length) {
            tasks.push(update(
                ref(makiChatDB, "news_reads/" + makiChatUser.uid),
                publicReads
            ));
        }
        await Promise.all(tasks);
    } catch (error) {
        console.warn("No se pudieron marcar las noticias como leídas:", error);
    }
};

async function resolveMiiName(pnid, apiId) {
    const clean = String(pnid || "").trim();
    if (!clean) return "User";
    const cacheKey = clean.toLowerCase() + "|api=" + (apiId === 0 ? "0" : "1");
    if (makiMiiNameCache[cacheKey]) return makiMiiNameCache[cacheKey];

    try {
        const response = await fetch(
            "https://mii-unsecure.ariankordi.net/mii_data/" +
            encodeURIComponent(clean) +
            "?api_id=" + (apiId === 0 ? "0" : "1")
        );

        if (response.ok) {
            const data = await response.json();
            const name =
                data?.name ||
                data?.miiName ||
                data?.mii?.name ||
                clean;

            makiMiiNameCache[cacheKey] = String(name);
            return String(name);
        }
    } catch (error) {
        console.warn("No se pudo obtener el nombre del Mii:", error);
    }

    makiMiiNameCache[cacheKey] = clean;
    return clean;
}

function chatDisplayName(post) {
    const pnid = String(post?.autor || "");
    return String(
        post?.miiName ||
        makiMiiNameCache[pnid] ||
        pnid ||
        "User"
    );
}

async function hydrateMiiNames(posts) {
    const pnids = [...new Set(
        (posts || []).map(p => String(p?.autor || "").trim()).filter(Boolean)
    )];

    await Promise.all(
        pnids.map(async function(pnid) {
            const stored = (posts || []).find(
                p => String(p?.autor || "") === pnid && String(p?.miiName || "").trim()
            );
            if (stored) {
                makiMiiNameCache[pnid] = String(stored.miiName);
            } else {
                await resolveMiiName(pnid);
            }
        })
    );

    renderRealChat();
    renderChatYeahControlsEverywhere();
}

function safeExpression(value) {
    const expression = String(value || "normal");

    return /^[a-zA-Z0-9_-]{1,32}$/.test(expression)
        ? expression
        : "normal";
}

function getCurrentExpression() {
    const active =
        document.querySelector(
            "#modal-crear-post .emocion-btn.activo"
        );

    if (active && active.dataset.exp) {
        return safeExpression(active.dataset.exp);
    }

    const selectedByStyle =
        Array.from(
            document.querySelectorAll(
                "#modal-crear-post .emocion-btn"
            )
        ).find(function(button) {
            return (
                button.style.backgroundColor === "rgb(35, 188, 233)" ||
                button.style.backgroundColor === "#23bce9" ||
                button.style.backgroundColor === "rgb(121, 193, 0)" ||
                button.style.backgroundColor === "#79c100"
            );
        });

    return selectedByStyle && selectedByStyle.dataset.exp
        ? safeExpression(selectedByStyle.dataset.exp)
        : "normal";
}

function getSelectedImageDataUrl() {
    const button =
        document.getElementById("select-image-post");

    const preview =
        document.getElementById("preview-imagen-post");

    if (
        !button ||
        !preview ||
        !button.classList.contains("tiene-imagen")
    ) {
        return null;
    }

    const src =
        preview.getAttribute("src") ||
        preview.src ||
        "";

    if (
        !src.startsWith("data:image/jpeg;base64,") &&
        !src.startsWith("data:image/png;base64,") &&
        !src.startsWith("data:image/webp;base64,")
    ) {
        return null;
    }

    return src;
}

function isDrawingMode() {
    const text =
        document.getElementById("texto-nuevo-post");

    const canvas =
        document.getElementById("canvas-post");

    const drawingPreview =
        document.getElementById(
            "miiverse-drawing-ready"
        );

    /*
     * V21 FIX:
     * Once the user presses "Listo", the third drawing window closes.
     * The accepted preview is therefore the reliable source of truth.
     */
    if (
        drawingPreview &&
        drawingPreview.classList.contains(
            "active"
        )
    ) {
        return true;
    }

    if (!text || !canvas) {
        return false;
    }

    return (
        window.getComputedStyle(text).display === "none" &&
        window.getComputedStyle(canvas).display !== "none"
    );
}

function isRoleEnabled(map, uid) {
    return Boolean(
        uid &&
        map &&
        map[uid] === true
    );
}

function isCurrentMakiOwnerIdentity(uid) {
    if (!uid) return false;
    const candidates = [String(makiChatPnid || "").trim()];
    try {
        candidates.push(String(localStorage.getItem("makiiverse_pnid") || "").trim());
    } catch (error) {
        // Storage can be unavailable in restricted browser contexts.
    }
    return candidates.indexOf(MAKI_OWNER_PNID) !== -1;
}

function updateNewsRoleAccess() {
    const uid = makiChatUser && makiChatUser.uid;
    const isAdmin = isRoleEnabled(makiChatAdmins, uid);
    const isDeveloper = isRoleEnabled(makiChatDevs, uid);
    const isOwnerIdentity = isCurrentMakiOwnerIdentity(uid);

    // Only the Firebase /admins role grants publication permission.
    // The owner PNID is a UI-only setup fallback so the owner can see
    // the Post control and the diagnostic when their UID has not yet
    // been registered in /admins. It never grants a database write.
    makiCanPublishNews = isAdmin;
    makiCanSeeNewsPost = Boolean(uid && (isAdmin || isDeveloper || isOwnerIdentity));

    renderMakiNews();
}

function isOfficialAuthor(post) {
    return Boolean(
        post &&
        (
            String(post.autor || "") === MAKI_OWNER_PNID ||
            isRoleEnabled(makiChatAdmins, post.uid) ||
            isRoleEnabled(makiChatVerified, post.uid)
        )
    );
}

function currentUserCanModerate() {
    return Boolean(
        makiChatUser &&
        makiChatPnid === MAKI_OWNER_PNID
    );
}

function canDeletePost(post) {
    return Boolean(
        post &&
        currentUserCanModerate()
    );
}

function formatPostDate(post) {
    const timestamp =
        Number(post && post.createdAt);

    if (
        Number.isFinite(timestamp) &&
        timestamp > 0
    ) {
        try {
            return new Date(timestamp).toLocaleString();
        } catch (error) {
            // fallback below
        }
    }

    return String(
        (post && post.fecha) ||
        ""
    );
}

function roleLabel(post) {
    if (!post) {
        return "";
    }

    if (
        isRoleEnabled(
            makiChatAdmins,
            post.uid
        )
    ) {
        return "ADMIN";
    }

    if (
        String(post.autor || "") === MAKI_OWNER_PNID ||
        isRoleEnabled(
            makiChatVerified,
            post.uid
        )
    ) {
        return "VERIFIED";
    }

    return "";
}

function clearPostComposer() {
    const text =
        document.getElementById(
            "texto-nuevo-post"
        );

    if (text) {
        text.value = "";
    }

    const canvas =
        document.getElementById(
            "canvas-post"
        );

    if (canvas) {
        const context =
            canvas.getContext("2d");

        if (context) {
            context.clearRect(
                0,
                0,
                canvas.width,
                canvas.height
            );
        }
    }

    const spoiler =
        document.getElementById(
            "check-spoiler"
        );

    if (spoiler) {
        spoiler.checked = false;
    }

    if (
        typeof window.quitarImagenAdjuntaPost === "function"
    ) {
        window.quitarImagenAdjuntaPost();
    }

    if (
        typeof window.cerrarModalPostGeneral === "function"
    ) {
        window.cerrarModalPostGeneral();
    } else {
        const modal =
            document.getElementById(
                "modal-crear-post"
            );

        if (modal) {
            modal.style.display = "none";
        }

        document.body.style.overflow = "auto";
    }
}


/* ============================================================
   REAL PUBLIC POST
   ============================================================ */

window.publicarPostGeneral =
    async function() {
        if (!makiChatUser) {
            alert(
                "Debes iniciar sesión para publicar."
            );
            return;
        }

        const textarea =
            document.getElementById(
                "texto-nuevo-post"
            );

        const canvas =
            document.getElementById(
                "canvas-post"
            );

        const drawing =
            isDrawingMode();

        const attachedImage =
            getSelectedImageDataUrl();

        let tipo = "texto";
        let contenido = "";

        if (drawing) {
            tipo = "dibujo";

            if (!canvas) {
                alert(
                    "No se encontró el área de dibujo."
                );
                return;
            }

            contenido =
                typeof window.exportarDibujoPost === "function"
                    ? window.exportarDibujoPost()
                    : canvas.toDataURL("image/png");
        } else {
            contenido =
                textarea
                    ? textarea.value
                    : "";

            if (
                contenido.trim() === "" &&
                !attachedImage
            ) {
                alert(
                    "¡Escribe algo o adjunta una imagen!"
                );
                return;
            }
        }

        /*
         * V21 defensive guard:
         * A canvas export can NEVER be text. If contenido is a Data URL,
         * force the correct type before it reaches Firebase.
         */
        if (
            typeof contenido === "string" &&
            contenido.startsWith("data:image/")
        ) {
            tipo = "dibujo";
        }

        if (
            attachedImage &&
            attachedImage.length >
                MAX_PUBLIC_IMAGE_DATAURL
        ) {
            alert(
                "La imagen todavía pesa demasiado para el chat público. " +
                "Prueba con otra imagen o una más pequeña."
            );
            return;
        }

        const pnid =
            String(
                makiChatPnid ||
                localStorage.getItem(
                    "makiiverse_pnid"
                ) ||
                ""
            ).trim();

        if (!pnid) {
            alert(
                "No pude obtener tu PNID. Vuelve a iniciar sesión."
            );
            return;
        }

        const submit =
            document.querySelector(
                "#modal-crear-post button[onclick*='publicarPostGeneral']"
            );

        const previousText =
            submit
                ? submit.textContent
                : "";

        if (submit) {
            submit.disabled = true;
            submit.textContent = "Posting...";
        }

        try {
            const activeMiiIdentity = typeof window.makiiverseGetActiveMiiIdentity === "function"
                ? window.makiiverseGetActiveMiiIdentity(pnid)
                : { apiId: String(localStorage.getItem("makiiverse_login_method") || "pnid").toLowerCase() === "nnid" ? 0 : 1 };
            const postIdentityType = activeMiiIdentity.type ||
                (activeMiiIdentity.apiId === 0 ? "nnid" : "pnid");
            const miiName = await resolveMiiName(pnid, activeMiiIdentity.apiId);
            const activeCommunityId = String(window.MakiActiveCommunityId || "general");
            const activeCommunity = typeof window.getMakiCommunityConfig === "function"
                ? window.getMakiCommunityConfig(activeCommunityId)
                : { id: "general", name: "General" };

            const postRef =
                push(
                    ref(
                        makiChatDB,
                        "posts"
                    )
                );

            await set(
                postRef,
                {
                    uid: makiChatUser.uid,
                    publicId:
                        localStorage.getItem(
                            "makiiverse_public_id"
                        ) || "",
                    autor: pnid,
                    identityType: postIdentityType,
                    communityId: activeCommunity.id,
                    miiName: miiName,
                    tipo: tipo,
                    contenido: contenido,
                    imagenAdjunta:
                        attachedImage || null,
                    expresion:
                        getCurrentExpression(),
                    spoiler: Boolean(
                        document.getElementById(
                            "check-spoiler"
                        )?.checked
                    ),
                    createdAt:
                        serverTimestamp(),
                    fecha:
                        new Date()
                        .toLocaleString()
                }
            );

            // Community posts belong only to /posts. The News section is reserved
            // for official announcements published through its admin-only form.
            clearPostComposer();

        } catch (error) {
            console.error(
                "No se pudo publicar en General Chat:",
                error
            );

            const code =
                error && error.code
                    ? error.code
                    : "UNKNOWN";

            alert(
                "No se pudo publicar el mensaje.\n\n" +
                "Firebase: " + code
            );
        } finally {
            if (submit) {
                submit.disabled = false;
                submit.textContent =
                    previousText ||
                    "Post";
            }
        }
    };


/* ============================================================
   DELETE / MODERATION
   ============================================================ */

window.eliminarMensaje =
    async function(postId) {
        const post =
            makiChatPosts.find(
                function(item) {
                    return item.id === postId;
                }
            );

        if (!post) {
            return;
        }

        if (!canDeletePost(post)) {
            alert(
                "No tienes permisos para borrar este mensaje."
            );
            return;
        }

        if (!confirm("¿Eliminar este mensaje del chat público?")) {
            return;
        }

        try {
            await remove(
                ref(
                    makiChatDB,
                    "posts/" + postId
                )
            );

            if (makiSelectedPostId === postId) {
                window.cerrarDetallePost();
            }

            /*
               También borramos sus Yeahs.
               Las reglas permiten esto solo a moderadores desde
               post_yeahs/{postId}; si no se puede, no bloqueamos
               el borrado principal.
            */
            if (currentUserCanModerate()) {
                try {
                    await remove(
                        ref(
                            makiChatDB,
                            "post_yeahs/" + postId
                        )
                    );
                } catch (yeahError) {
                    console.warn(
                        "El post se borró, pero no sus Yeahs:",
                        yeahError
                    );
                }
            }

        } catch (error) {
            console.error(
                "No se pudo borrar el post:",
                error
            );

            alert(
                "Firebase rechazó el borrado (" +
                (error.code || "UNKNOWN") +
                ")."
            );
        }
    };


/* ============================================================
   REAL SHARED YEAHS
   ============================================================ */

window.toggleYeah =
window.toggleYeahReal =
    async function(postId) {
        if (!makiChatUser) {
            return;
        }

        const userYeahRef =
            ref(
                makiChatDB,
                "post_yeahs/" +
                postId +
                "/" +
                makiChatUser.uid
            );

        const already =
            Boolean(
                makiChatYeahs?.[postId]?.[
                    makiChatUser.uid
                ]
            );

        try {
            if (already) {
                await remove(
                    userYeahRef
                );
            } else {
                const miiName =
                    await resolveMiiName(
                        makiChatPnid
                    );

                await set(
                    userYeahRef,
                    {
                        pnid: makiChatPnid,
                        publicId:
                            localStorage.getItem(
                                "makiiverse_public_id"
                            ) || "",
                        miiName: miiName,
                        givenAt: Date.now()
                    }
                );
            }
        } catch (error) {
            console.error(
                "No se pudo actualizar Yeah!:",
                error
            );
        }
    };


/* ============================================================
   REAL SHARED YEAHS — POSTS DE LA PÁGINA
   ============================================================ */

window.togglePageYeah = async function(postKey) {
    if (!makiChatUser) {
        alert("Debes iniciar sesión para dar Yeah!");
        return;
    }

    const key = String(postKey || "").replace(/[^a-zA-Z0-9_-]/g, "");
    if (!key) return;

    const userRef = ref(
        makiChatDB,
        "page_post_yeahs/" + key + "/" + makiChatUser.uid
    );

    const already = Boolean(makiPageYeahs?.[key]?.[makiChatUser.uid]);

    try {
        if (already) {
            await remove(userRef);
        } else {
            await set(userRef, true);
        }
    } catch (error) {
        console.error("No se pudo actualizar el Yeah de la página:", error);
    }
};

function renderPageYeahs() {
    document.querySelectorAll("[data-page-post]").forEach(function(button) {
        const key = button.getAttribute("data-page-post");
        const data = makiPageYeahs?.[key] || {};
        const count = Object.values(data).filter(Boolean).length;
        const active = Boolean(makiChatUser && data[makiChatUser.uid]);

        button.classList.toggle("active", active);

        const counter = document.querySelector(
            '[data-page-yeah-count="' + key + '"]'
        );
        if (counter) counter.textContent = String(count);
    });
}

function renderChatYeahControlsEverywhere() {
    document.querySelectorAll("[data-chat-yeah-post]").forEach(function(button) {
        const postId = button.getAttribute("data-chat-yeah-post");
        const data = makiChatYeahs?.[postId] || {};
        const count = Object.values(data).filter(Boolean).length;
        const active = Boolean(makiChatUser && data[makiChatUser.uid]);

        button.classList.toggle("active", active);

        const counter = document.querySelector(
            '[data-chat-yeah-count="' + postId + '"]'
        );
        if (counter) counter.textContent = String(count);
    });
}


/* ============================================================
   POST DETAIL / SELECTED POST
   ============================================================ */

function buildDetailContentHTML(post) {
    let html = "";

    if (
        String(post.contenido || "").startsWith("data:image/")
    ) {
        html += `
            <img
                class="maki-post-detail-image"
                src="${escapeChatHTML(post.contenido)}"
                alt="Drawing"
            >
        `;
    } else if (
        String(post.contenido || "").trim() !== ""
    ) {
        html += `
            <div>${escapeChatHTML(post.contenido || "")}</div>
        `;
    }

    if (
        post.imagenAdjunta &&
        String(post.imagenAdjunta).startsWith("data:image/")
    ) {
        html += `
            <img
                class="maki-post-detail-image"
                src="${escapeChatHTML(post.imagenAdjunta)}"
                alt="Attached image"
            >
        `;
    }

    if (!html) {
        html =
            '<div style="color:#999;text-align:center;">Empty post</div>';
    }

    if (post.spoiler) {
        html = `
            <details open>
                <summary style="
                    cursor:pointer;
                    color:#078fbe;
                    font-weight:bold;
                    margin-bottom:14px;
                ">Spoiler</summary>
                ${html}
            </details>
        `;
    }

    return html;
}


function findYeahPersonFallback(uid) {
    if (
        makiChatUser &&
        uid === makiChatUser.uid
    ) {
        return {
            pnid: makiChatPnid,
            publicId:
                localStorage.getItem(
                    "makiiverse_public_id"
                ) || "",
            miiName:
                makiMiiNameCache[makiChatPnid] ||
                makiChatPnid ||
                "User"
        };
    }

    const authoredPost =
        makiChatPosts.find(
            function(post) {
                return post.uid === uid;
            }
        );

    if (authoredPost) {
        return {
            pnid:
                authoredPost.autor || "",
            publicId:
                authoredPost.publicId || "",
            miiName:
                chatDisplayName(authoredPost)
        };
    }

    return {
        pnid: "",
        publicId: "",
        miiName: "User"
    };
}


async function getYeahPeople(postId) {
    const raw =
        makiChatYeahs?.[postId] ||
        {};

    const people =
        await Promise.all(
            Object.entries(raw).map(
                async function(entry) {
                    const uid =
                        entry[0];

                    const value =
                        entry[1];

                    let pnid = "";
                    let publicId = "";
                    let miiName = "";

                    /*
                       V12 Yeah:
                       {
                         pnid,
                         publicId,
                         miiName,
                         givenAt
                       }

                       Los Yeahs viejos eran simplemente true.
                    */
                    if (
                        value &&
                        typeof value === "object"
                    ) {
                        pnid =
                            String(
                                value.pnid || ""
                            );

                        publicId =
                            String(
                                value.publicId || ""
                            );

                        miiName =
                            String(
                                value.miiName || ""
                            );
                    }

                    if (!pnid) {
                        const fallback =
                            findYeahPersonFallback(
                                uid
                            );

                        pnid =
                            fallback.pnid;

                        publicId =
                            publicId ||
                            fallback.publicId;

                        miiName =
                            miiName ||
                            fallback.miiName;
                    }

                    if (
                        pnid &&
                        (
                            !miiName ||
                            miiName === pnid
                        )
                    ) {
                        miiName =
                            await resolveMiiName(
                                pnid
                            );
                    }

                    return {
                        uid: uid,
                        pnid: pnid,
                        publicId: publicId,
                        miiName:
                            miiName ||
                            pnid ||
                            "User"
                    };
                }
            )
        );

    return people;
}


async function renderYeahPeople(postId) {
    const container =
        document.getElementById(
            "maki-post-detail-people"
        );

    const countElement =
        document.getElementById(
            "maki-post-detail-yeah-count"
        );

    if (!container) {
        return;
    }

    const people =
        await getYeahPeople(
            postId
        );

    if (countElement) {
        countElement.textContent =
            String(people.length);
    }

    if (!people.length) {
        container.innerHTML =
            '<div class="maki-post-detail-empty-yeahs">' +
            'Nobody has given this post a Yeah! yet.' +
            '</div>';

        return;
    }

    container.innerHTML =
        people.map(
            function(person) {
                /*
                   La cara "happy" que mostraste corresponde en tu
                   propio selector al expression=like.
                */
                const miiUrl =
                    person.pnid
                        ? (
                            "https://mii-unsecure.ariankordi.net/miis/image.png" +
                            "?nnid=" +
                            encodeURIComponent(
                                person.pnid
                            ) +
                            "&type=face&width=270" +
                            "&expression=like" +
                            "&api_id=1"
                        )
                        : "img/games/Dummy_mii_user.png";

                return `
                    <div class="maki-yeah-person">
                        <div class="maki-yeah-person-mii">
                            <img
                                src="${escapeChatHTML(miiUrl)}"
                                alt=""
                                onerror="this.onerror=null;this.src='img/games/Dummy_mii_user.png';"
                            >
                        </div>

                        <div class="maki-yeah-person-name">
                            ${escapeChatHTML(person.miiName)}
                        </div>

                        <div class="maki-yeah-person-pnid">
                            ${escapeChatHTML(person.pnid || "Unknown user")}
                        </div>
                    </div>
                `;
            }
        ).join("");
}


function renderSelectedPostDetail() {
    const post =
        makiChatPosts.find(
            function(item) {
                return (
                    item.id ===
                    makiSelectedPostId
                );
            }
        );

    if (!post) {
        if (makiSelectedPostId) {
            window.cerrarDetallePost();
        }
        return;
    }

    const activeCommunityId = String(window.MakiActiveCommunityId || "general");
    if (String(post.communityId || "general") !== activeCommunityId) {
        window.cerrarDetallePost();
        return;
    }

    const detail =
        document.getElementById(
            "maki-post-detail-card"
        );

    if (!detail) {
        return;
    }

    const expression =
        safeExpression(
            post.expresion
        );

    const selectedPostApiId = String(post.identityType || "pnid").toLowerCase() === "nnid" ? "0" : "1";
    const selectedPostMiiIdentity =
        String(post.uid || "") === String(makiChatUser && makiChatUser.uid || "") &&
        typeof window.makiiverseGetMiiImageURL === "function"
            ? window.makiiverseGetMiiImageURL(post.autor || localStorage.getItem("makiiverse_pnid") || "", expression, 270)
            : "https://mii-unsecure.ariankordi.net/miis/image.png" +
                "?nnid=" + encodeURIComponent(post.autor || "") +
                "&type=face&width=270&expression=" + encodeURIComponent(expression) +
                "&api_id=" + selectedPostApiId;
    const miiUrl = selectedPostMiiIdentity;

    const postYeahs =
        makiChatYeahs?.[
            post.id
        ] || {};

    const didYeah =
        Boolean(
            makiChatUser &&
            postYeahs[
                makiChatUser.uid
            ]
        );

    const yeahCount =
        Object.values(
            postYeahs
        ).filter(Boolean).length;

    const deleteButton =
        canDeletePost(post)
            ? `
                <button
                    id="maki-post-detail-delete"
                    type="button"
                    onclick="eliminarMensaje('${escapeChatHTML(post.id)}')"
                >
                    Eliminar
                </button>
            `
            : "";

    detail.innerHTML = `
        <article class="maki-post-detail-card">
            <header class="maki-post-detail-author">
                <div class="maki-post-detail-author-mii">
                    <img
                        src="${escapeChatHTML(miiUrl)}"
                        alt=""
                        onerror="this.onerror=null;this.src='img/games/Dummy_mii_user.png';"
                    >
                </div>

                <div class="maki-post-detail-author-info">
                    <div class="maki-post-detail-name">
                        ${escapeChatHTML(chatDisplayName(post))}
                    </div>

                    <div class="maki-post-detail-pnid">
                        ${escapeChatHTML(post.autor || "")}
                    </div>
                </div>

                <div class="maki-post-detail-date">
                    ${escapeChatHTML(formatPostDate(post))}
                </div>
            </header>

            <div class="maki-post-detail-content">
                ${buildDetailContentHTML(post)}
            </div>

            <footer class="maki-post-detail-actions">
                <button
                    type="button"
                    class="maki-post-detail-yeah-button ${didYeah ? "active" : ""}"
                    onclick="toggleYeahReal('${escapeChatHTML(post.id)}')"
                >
                    <span class="maki-yeah-icon">E</span>
                    <span>Yeah!</span>
                </button>

                <span class="maki-profile-yeah-count">
                    ${yeahCount}
                </span>

                ${deleteButton}
            </footer>
        </article>
    `;

    renderYeahPeople(
        post.id
    );
}


window.abrirDetallePost =
    function(postId) {
        const post =
            makiChatPosts.find(
                function(item) {
                    return item.id === postId;
                }
            );

        if (!post) {
            return;
        }

        makiSelectedPostId =
            postId;

        const overlay =
            document.getElementById(
                "maki-post-detail-overlay"
            );

        if (!overlay) {
            return;
        }

        overlay.classList.add(
            "open"
        );

        overlay.setAttribute(
            "aria-hidden",
            "false"
        );

        document.body.style.overflow =
            "hidden";

        renderSelectedPostDetail();
    };


window.cerrarDetallePost =
    function() {
        makiSelectedPostId =
            null;

        const overlay =
            document.getElementById(
                "maki-post-detail-overlay"
            );

        if (overlay) {
            overlay.classList.remove(
                "open"
            );

            overlay.setAttribute(
                "aria-hidden",
                "true"
            );
        }

        document.body.style.overflow =
            "auto";
    };


document.addEventListener(
    "click",
    function(event) {
        const overlay =
            document.getElementById(
                "maki-post-detail-overlay"
            );

        if (
            overlay &&
            event.target === overlay
        ) {
            window.cerrarDetallePost();
        }
    }
);


document.addEventListener(
    "keydown",
    function(event) {
        if (
            event.key === "Escape" &&
            makiSelectedPostId
        ) {
            window.cerrarDetallePost();
        }
    }
);


/* ============================================================
   RENDER
   ============================================================ */

function renderRealChat() {
    const wall =
        document.getElementById(
            "muro-mensajes"
        );

    if (!wall) {
        return;
    }

    wall.innerHTML = "";

    const activeCommunityId = String(window.MakiActiveCommunityId || "general");
    const activeCommunity = typeof window.getMakiCommunityConfig === "function"
        ? window.getMakiCommunityConfig(activeCommunityId)
        : { id: "general", name: "General" };
    const visiblePosts = makiChatPosts.filter(function(post) {
        // Posts created before the catalog existed belong to the General community.
        return String(post.communityId || "general") === activeCommunityId;
    });

    if (!visiblePosts.length) {
        wall.innerHTML =
            '<div class="maki-chat-state">' +
            'No posts yet in ' + escapeChatHTML(activeCommunity.name) + '. Be the first to share something!' +
            '</div>';

        return;
    }

    visiblePosts.forEach(
        function(post) {
            const expression =
                safeExpression(
                    post.expresion
                );
            const postCommunity = typeof window.getMakiCommunityConfig === "function"
                ? window.getMakiCommunityConfig(post.communityId || "general")
                : { name: "General", image: "img/games/wii-u-logo-png_seeklogo-312570.png" };

            const isCurrentAccountPost = Boolean(
                makiChatUser &&
                String(post.uid || "") === String(makiChatUser.uid || "")
            );
            const miiUrl = isCurrentAccountPost && typeof window.makiiverseGetMiiImageURL === "function"
                ? window.makiiverseGetMiiImageURL(post.autor || localStorage.getItem("makiiverse_pnid") || "", expression, 270)
                : (
                    "https://mii-unsecure.ariankordi.net/miis/image.png" +
                    "?nnid=" + encodeURIComponent(post.autor || "") +
                    "&type=face&width=270&expression=" + encodeURIComponent(expression) +
                    "&api_id=" + (String(post.identityType || "pnid").toLowerCase() === "nnid" ? "0" : "1")
                );

            const role =
                roleLabel(post);

            const isWeeklyChampionPost = Boolean(
                makiWeeklyChampionUid &&
                String(post.uid || "") === makiWeeklyChampionUid
            );

            let contentHTML = "";

            if (
                String(post.contenido || "")
                .startsWith("data:image/")
            ) {
                contentHTML += `
                    <img
                        class="maki-chat-image"
                        src="${escapeChatHTML(post.contenido)}"
                        alt="Drawing"
                    >
                `;
            } else if (
                String(
                    post.contenido ||
                    ""
                ).trim() !== ""
            ) {
                contentHTML += `
                    <p style="
                        margin:0;
                        color:#333;
                        font-family:sans-serif;
                        font-size:21px;
                        line-height:1.7;
                        word-break:break-word;
                        white-space:pre-wrap;
                    ">${escapeChatHTML(post.contenido)}</p>
                `;
            }

            if (
                post.imagenAdjunta &&
                String(
                    post.imagenAdjunta
                ).startsWith("data:image/")
            ) {
                contentHTML += `
                    <img
                        class="maki-chat-image"
                        src="${escapeChatHTML(post.imagenAdjunta)}"
                        alt="Attached image"
                    >
                `;
            }

            if (
                post.spoiler &&
                contentHTML
            ) {
                contentHTML = `
                    <details>
                        <summary
                            style="
                                cursor:pointer;
                                color:#078fbe;
                                font-weight:bold;
                                margin-bottom:12px;
                            "
                        >
                            Spoiler — click to view
                        </summary>
                        ${contentHTML}
                    </details>
                `;
            }

            const postYeahs =
                makiChatYeahs?.[
                    post.id
                ] || {};

            const yeahCount =
                Object.values(
                    postYeahs
                ).filter(Boolean).length;

            const didYeah =
                Boolean(
                    makiChatUser &&
                    postYeahs[
                        makiChatUser.uid
                    ]
                );

            const card =
                document.createElement(
                    "div"
                );

            card.className =
                "miiverse-card" + (isWeeklyChampionPost ? " maki-chat-weekly-champion" : "");

            card.style.cssText =
                "display:flex;" +
                "align-items:flex-start;" +
                "gap:20px;" +
                "position:relative;" +
                "margin-bottom:20px;";

            card.innerHTML = `
                <div class="maki-chat-avatar">
                    <img
                        class="mii-face"
                        data-pnid="${escapeChatHTML(post.autor || "")}"
                        src="${escapeChatHTML(miiUrl)}"
                        alt=""
                        onerror="this.src='img/games/Dummy_mii_user.png';"
                    >
                </div>

                <div class="maki-chat-message-panel" style="
                    flex:1;
                    min-width:0;
                    overflow:hidden;
                    position:relative;
                    border:1px solid #c8c8c8;
                    border-radius:8px;
                    background:#fff;
                    box-shadow:0 3px 6px rgba(0,0,0,.06);
                ">
                    <div
                        class="maki-chat-header"
                        style="
                            display:flex;
                            align-items:center;
                            justify-content:space-between;
                            min-height:58px;
                            padding:12px 20px;
                            border-bottom:1px solid #d0d0d0;
                            background:linear-gradient(to bottom,#f2f2f2,#e4e4e4);
                        "
                    >
                        <div class="maki-chat-name-row">
                            <span style="
                                min-width:0;
                                overflow:hidden;
                                color:#444;
                                font-family:sans-serif;
                                font-size:18px;
                                font-weight:bold;
                                text-overflow:ellipsis;
                                white-space:nowrap;
                            ">${escapeChatHTML(chatDisplayName(post))}</span>

                            ${
                                role
                                    ? `
                                        <span class="maki-chat-role">
                                            ${escapeChatHTML(role)}
                                        </span>
                                    `
                                    : ""
                            }
                            ${isWeeklyChampionPost ? '<span class="maki-chat-weekly-champion-badge">Weekly Champion</span>' : ""}
                        </div>

                        <div class="maki-chat-header-right">
                            <span style="
                                color:#888;
                                font-family:sans-serif;
                                font-size:12px;
                            ">${escapeChatHTML(formatPostDate(post))}</span>
                        </div>
                    </div>

                    <div
                        class="maki-chat-body"
                        style="
                            min-height:120px;
                            padding:30px 25px;
                            box-sizing:border-box;
                            background:#fff;
                        "
                    >
                        <div style="
                            display:flex;
                            align-items:flex-start;
                            gap:20px;
                        ">
                            <div
                                class="maki-chat-community-icon"
                                style="
                                    width:66px;
                                    height:66px;
                                    flex:0 0 66px;
                                    overflow:hidden;
                                    display:flex;
                                    align-items:center;
                                    justify-content:center;
                                    border:1px solid #222;
                                    border-radius:8px;
                                    background:linear-gradient(to bottom,#505050,#303030);
                                    box-shadow:inset 0 1px 2px rgba(255,255,255,.2);
                                "
                            >
                                <img
                                    src="${escapeChatHTML(postCommunity.image)}"
                                    alt="${escapeChatHTML(postCommunity.name)}"
                                    style="
                                        width:100%;
                                        height:100%;
                                        object-fit:cover;
                                    "
                                >
                            </div>

                            <div style="
                                min-width:0;
                                flex:1;
                            ">
                                ${contentHTML}
                            </div>
                        </div>
                    </div>

                    <div class="maki-chat-footer">
                        <button
                            type="button"
                            class="maki-chat-yeah ${didYeah ? "active" : ""}"
                            data-chat-yeah-post="${escapeChatHTML(post.id)}"
                            onclick="event.stopPropagation(); toggleYeahReal('${escapeChatHTML(post.id)}')"
                        >
                            <span class="maki-yeah-icon">E</span>
                            <span>Yeah!</span>
                        </button>
                        <span class="maki-profile-yeah-count" data-chat-yeah-count="${escapeChatHTML(post.id)}">${yeahCount}</span>

                        <span class="maki-chat-live-pill">
                            PUBLIC • LIVE
                        </span>
                    </div>
                </div>
            `;

            /* ====================================================
               MII DEL CHAT -> PERFIL PÚBLICO
               ==================================================== */

            const chatAvatar =
                card.querySelector(
                    ".maki-chat-avatar"
                );

            const authorPublicId =
                String(
                    post.publicId || ""
                ).trim();

            if (
                chatAvatar &&
                /^[0-9]{9}$/.test(
                    authorPublicId
                )
            ) {
                chatAvatar.classList.add(
                    "maki-chat-avatar-profile-link"
                );

                chatAvatar.setAttribute(
                    "role",
                    "button"
                );

                chatAvatar.setAttribute(
                    "tabindex",
                    "0"
                );

                chatAvatar.setAttribute(
                    "title",
                    "Open user profile"
                );

                chatAvatar.setAttribute(
                    "aria-label",
                    "Open " +
                    chatDisplayName(post) +
                    " profile"
                );


                function openAuthorProfile(
                    event
                ) {
                    if (event) {
                        event.preventDefault();
                        event.stopPropagation();
                    }

                    if (
                        typeof window.abrirPerfilPublico ===
                        "function"
                    ) {
                        window.abrirPerfilPublico(
                            authorPublicId
                        );
                    }
                }


                chatAvatar.addEventListener(
                    "click",
                    openAuthorProfile
                );


                chatAvatar.addEventListener(
                    "keydown",
                    function(event) {
                        if (
                            event.key === "Enter" ||
                            event.key === " "
                        ) {
                            openAuthorProfile(
                                event
                            );
                        }
                    }
                );
            }


            card.addEventListener(
                "click",
                function(event) {
                    if (
                        event.target.closest(
                            "button, a, input, label, summary, details"
                        )
                    ) {
                        return;
                    }

                    window.abrirDetallePost(
                        post.id
                    );
                }
            );

            wall.appendChild(card);
        }
    );

    if (makiSelectedPostId) {
        renderSelectedPostDetail();
    }
}


/*
   Sobrescribimos definitivamente las funciones viejas de localStorage.
*/
window.renderizarMensajes =
    function() {
        renderRealChat();
    };
window.renderMakiCommunityFeed = renderRealChat;


/* ============================================================
   LIVE FIREBASE LISTENERS
   ============================================================ */

function objectFromSnapshot(snapshot) {
    return snapshot.exists()
        ? (snapshot.val() || {})
        : {};
}

function getPreviousMiiClickerWeekKeyUTC() {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const mondayOffset = (start.getUTCDay() + 6) % 7;
    start.setUTCDate(start.getUTCDate() - mondayOffset - 7);
    const month = String(start.getUTCMonth() + 1).padStart(2, "0");
    const day = String(start.getUTCDate()).padStart(2, "0");
    return start.getUTCFullYear() + "-" + month + "-" + day;
}

function getSafeChampionPNID(weeklyPlayer, lifetimePlayer) {
    const values = [
        weeklyPlayer && weeklyPlayer.pnid,
        lifetimePlayer && lifetimePlayer.pnid,
        weeklyPlayer && weeklyPlayer.PNID,
        lifetimePlayer && lifetimePlayer.PNID,
        weeklyPlayer && weeklyPlayer.email,
        lifetimePlayer && lifetimePlayer.email
    ];

    for (let i = 0; i < values.length; i++) {
        let pnid = String(values[i] || "").trim();
        if (!pnid) continue;
        if (pnid.indexOf("@") !== -1) {
            const suffix = "@makiiverse.com";
            if (pnid.toLowerCase().slice(-suffix.length) === suffix) {
                pnid = pnid.slice(0, -suffix.length);
            } else {
                continue;
            }
        }
        if (/^(unknown|null|undefined|none|---)$/i.test(pnid)) continue;
        return pnid;
    }
    return "Unknown";
}

function findMiiClickerChampionUid(weeklyData, lifetimeData) {
    const candidates = Object.keys(weeklyData || {}).map(function(uid) {
        const weeklyPlayer = weeklyData[uid] || {};
        const lifetimePlayer = (lifetimeData || {})[uid] || {};
        return {
            uid: uid,
            pnid: getSafeChampionPNID(weeklyPlayer, lifetimePlayer),
            clicks: Number(weeklyPlayer.clicks || 0)
        };
    }).filter(function(player) {
        return Number.isFinite(player.clicks) && player.clicks > 0;
    });

    candidates.sort(function(a, b) {
        if (b.clicks !== a.clicks) return b.clicks - a.clicks;
        return String(a.pnid).localeCompare(String(b.pnid));
    });

    return candidates.length ? candidates[0].uid : "";
}

function stopChatListeners() {
    [
        stopPosts,
        stopDailyUserPosts,
        stopAdmins,
        stopDevs,
        stopVerified,
        stopYeahs,
        stopPageYeahs,
        stopNewsNotifications,
        stopNewsReads,
        stopWeeklyChampion
    ].forEach(
        function(stop) {
            if (
                typeof stop === "function"
            ) {
                stop();
            }
        }
    );

    stopPosts = null;
    stopDailyUserPosts = null;
    if (dailyUserRolloverTimer) {
        clearTimeout(dailyUserRolloverTimer);
        dailyUserRolloverTimer = null;
    }
    makiDailyUserPosts = [];
    makiDailyUserLoading = true;
    makiDailyUserLoadError = false;
    renderMakiDailyUserBanner();
    stopAdmins = null;
    stopDevs = null;
    stopVerified = null;
    stopYeahs = null;
    stopPageYeahs = null;
    stopNewsNotifications = null;
    stopNewsReads = null;
    stopWeeklyChampion = null;
    makiWeeklyChampionUid = "";
    makiClickerWeeklyRecords = {};
    makiClickerLifetimeRecords = {};
}

function startChatListeners() {
    stopChatListeners();
    startMakiDailyUserListener();

    const previousChampionWeekKey = getPreviousMiiClickerWeekKeyUTC();
    function refreshWeeklyChampionHighlight() {
        const nextChampionUid = findMiiClickerChampionUid(
            makiClickerWeeklyRecords,
            makiClickerLifetimeRecords
        );
        if (nextChampionUid !== makiWeeklyChampionUid) {
            makiWeeklyChampionUid = nextChampionUid;
            renderRealChat();
        }
    }
    const stopPreviousChampionWeek = onValue(
        ref(makiChatDB, "mii_clicker_weekly/" + previousChampionWeekKey),
        function(snapshot) {
            makiClickerWeeklyRecords = objectFromSnapshot(snapshot);
            refreshWeeklyChampionHighlight();
        },
        function(error) {
            console.warn("Could not load the weekly champion for General Chat highlighting:", error);
            makiClickerWeeklyRecords = {};
            refreshWeeklyChampionHighlight();
        }
    );
    const stopMiiClickerLifetime = onValue(
        ref(makiChatDB, "mii_clicker"),
        function(snapshot) {
            makiClickerLifetimeRecords = objectFromSnapshot(snapshot);
            refreshWeeklyChampionHighlight();
        },
        function(error) {
            console.warn("Could not load Mii Clicker player identities for champion highlighting:", error);
            makiClickerLifetimeRecords = {};
            refreshWeeklyChampionHighlight();
        }
    );
    stopWeeklyChampion = function() {
        stopPreviousChampionWeek();
        stopMiiClickerLifetime();
    };

    if (makiChatUser && makiChatUser.uid) {
        stopNewsNotifications = onValue(
            ref(makiChatDB, "notifications/" + makiChatUser.uid),
            function(snapshot) {
                const raw = objectFromSnapshot(snapshot);
                makiNewsNotifications = Object.keys(raw).map(function(id) {
                    return Object.assign({ id: id }, raw[id] || {});
                }).filter(function(item) {
                    // Hide legacy community-post notices created by older versions.
                    return item && item.type !== "chat_post_sent";
                }).sort(function(a, b) {
                    return Number(b.createdAt || 0) - Number(a.createdAt || 0);
                }).slice(0, 50);
                renderMakiNews();
            },
            function(error) {
                console.error("News notification listener error:", error);
            }
        );

        stopNewsReads = onValue(
            ref(makiChatDB, "news_reads/" + makiChatUser.uid),
            function(snapshot) {
                makiNewsReads = objectFromSnapshot(snapshot);
                renderMakiNews();
            },
            function(error) {
                console.error("News read-state listener error:", error);
            }
        );
    } else {
        makiNewsNotifications = [];
        makiNewsReads = {};
        renderMakiNews();
    }

    const wall =
        document.getElementById(
            "muro-mensajes"
        );

    if (wall) {
        wall.innerHTML =
            '<div class="maki-chat-state">Connecting to public chat...</div>';
    }

    stopAdmins =
        onValue(
            ref(makiChatDB, "admins"),
            function(snapshot) {
                makiChatAdmins = objectFromSnapshot(snapshot);
                updateNewsRoleAccess();
                renderRealChat();
            },
            function(error) {
                console.error("Admin role listener error:", error);
                makiChatAdmins = {};
                updateNewsRoleAccess();
                const roleNotice = document.getElementById("maki-news-role-notice");
                if (roleNotice && makiChatUser) {
                    roleNotice.hidden = false;
                    roleNotice.textContent = "Could not verify administrator access. Check Realtime Database read permissions for /admins.";
                }
            }
        );

    stopDevs =
        onValue(
            ref(makiChatDB, "devs"),
            function(snapshot) {
                makiChatDevs = objectFromSnapshot(snapshot);
                updateNewsRoleAccess();
            },
            function(error) {
                console.error("Developer role listener error:", error);
                makiChatDevs = {};
                updateNewsRoleAccess();
                const roleNotice = document.getElementById("maki-news-role-notice");
                if (roleNotice && makiChatUser) {
                    roleNotice.hidden = false;
                    roleNotice.textContent = "Could not verify developer access. Check Realtime Database read permissions for /devs.";
                }
            }
        );

    stopVerified =
        onValue(
            ref(
                makiChatDB,
                "verified_users"
            ),
            function(snapshot) {
                makiChatVerified =
                    objectFromSnapshot(
                        snapshot
                    );

                renderRealChat();
            }
        );

    stopYeahs =
        onValue(
            ref(
                makiChatDB,
                "post_yeahs"
            ),
            function(snapshot) {
                makiChatYeahs = objectFromSnapshot(snapshot);
                renderRealChat();
                renderChatYeahControlsEverywhere();

                if (
                    typeof window.actualizarYeahsPerfilDesdeMapa === "function"
                ) {
                    window.actualizarYeahsPerfilDesdeMapa(
                        makiChatYeahs
                    );
                }

                if (makiSelectedPostId) {
                    renderSelectedPostDetail();
                }
            }
        );

    stopPageYeahs =
        onValue(
            ref(
                makiChatDB,
                "page_post_yeahs"
            ),
            function(snapshot) {
                makiPageYeahs = objectFromSnapshot(snapshot);
                renderPageYeahs();
            }
        );

    const postsQuery =
        query(
            ref(
                makiChatDB,
                "posts"
            ),
            orderByChild(
                "createdAt"
            ),
            limitToLast(
                MAX_CHAT_POSTS
            )
        );

    stopPosts =
        onValue(
            postsQuery,
            function(snapshot) {
                const items = [];

                snapshot.forEach(
                    function(child) {
                        items.push({
                            id: child.key,
                            ...(child.val() || {})
                        });
                    }
                );

                items.sort(
                    function(a, b) {
                        return (
                            Number(b.createdAt || 0) -
                            Number(a.createdAt || 0)
                        );
                    }
                );

                makiChatPosts = items;
                renderRealChat();
                hydrateMiiNames(items);
                renderChatYeahControlsEverywhere();
            },
            function(error) {
                console.error(
                    "General Chat listener error:",
                    error
                );

                if (wall) {
                    wall.innerHTML =
                        '<div class="maki-chat-state">' +
                        'No se pudo conectar con el chat público (' +
                        escapeChatHTML(error.code || "UNKNOWN") +
                        ').' +
                        '</div>';
                }
            }
        );
}


onAuthStateChanged(
    makiChatAuth,
    async function(user) {
        makiChatUser =
            user || null;
        makiCanPublishNews = false;
        makiCanSeeNewsPost = false;
        makiChatAdmins = {};
        makiChatDevs = {};
        renderMakiNews();

        // The database value is authoritative for News author validation.
        // Do not trust a stale localStorage PNID for publishing.
        makiChatPnid = "";

        if (!user) {
            stopChatListeners();
            // /posts is publicly readable, so the daily-user banner can still
            // be shown before sign-in or while viewing the public landing page.
            startMakiDailyUserListener();
            makiChatPosts = [];
            makiNewsNotifications = [];
            makiNewsReads = {};
            makiChatAdmins = {};
            makiChatDevs = {};
            makiCanSeeNewsPost = false;
            renderRealChat();
            renderMakiNews();
            return;
        }

        /*
           Tomamos el PNID desde users/{uid}.
           Así el autor coincide con las reglas de seguridad,
           no solo con localStorage.
        */
        try {
            const snapshot =
                await get(
                    ref(
                        makiChatDB,
                        "users/" + user.uid
                    )
                );

            if (
                snapshot.exists() &&
                typeof snapshot.val().pnid === "string"
            ) {
                makiChatPnid = String(snapshot.val().pnid).trim();
                if (makiChatPnid) {
                    localStorage.setItem("makiiverse_pnid", makiChatPnid);
                }
            }
        } catch (error) {
            console.warn(
                "No se pudo leer el PNID del usuario:",
                error
            );
        }

        startChatListeners();
    }
);

/* ============================================================
   NEWS — PUBLIC ANNOUNCEMENTS + ADMIN PUBLISHER
   Public news are readable by everyone. Admins and developers can see
   the Post control; only /admins/{uid} can publish global announcements.
   ============================================================ */

function bindNewsPublisher() {
    const form = document.getElementById("maki-news-form");
    const toggle = document.getElementById("maki-news-create-toggle");
    const cancel = document.getElementById("maki-news-cancel");
    const status = document.getElementById("maki-news-form-status");
    const submit = document.getElementById("maki-news-publish");
    const imageField = document.getElementById("maki-news-image-input");
    const imagePreview = document.getElementById("maki-news-image-preview");
    const imagePreviewWrap = document.getElementById("maki-news-image-preview-wrap");
    const imageFileName = document.getElementById("maki-news-image-file-name");

    if (!form || form.dataset.bound === "true") return;
    form.dataset.bound = "true";

    function setStatus(message, kind) {
        if (!status) return;
        status.textContent = message || "";
        status.className = "maki-news-form-status" + (kind ? " is-" + kind : "");
    }

    function clearImagePreview() {
        if (makiNewsImagePreviewUrl) {
            URL.revokeObjectURL(makiNewsImagePreviewUrl);
            makiNewsImagePreviewUrl = "";
        }
        if (imagePreview) imagePreview.removeAttribute("src");
        if (imagePreviewWrap) imagePreviewWrap.hidden = true;
        if (imageFileName) imageFileName.textContent = "No image selected";
    }

    function validateNewsImageFile(file) {
        if (!file) return "";
        const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
        if (allowedTypes.indexOf(String(file.type || "").toLowerCase()) === -1) {
            return "Choose a PNG, JPG, WEBP or GIF image.";
        }
        if (file.size > MAX_NEWS_IMAGE_BYTES) {
            return "The image is too large. Maximum size is 5 MB.";
        }
        return "";
    }

    async function uploadNewsImage(file) {
        const extensionByType = {
            "image/png": "png",
            "image/jpeg": "jpg",
            "image/webp": "webp",
            "image/gif": "gif"
        };
        const extension = extensionByType[file.type];
        const safeName = "news-" + Date.now() + "-" + Math.floor(Math.random() * 1000000) + "." + extension;
        const path = "news-attachments/" + makiChatUser.uid + "/" + safeName;
        const fileRef = storageRef(makiChatStorage, path);
        await uploadBytes(fileRef, file, {
            contentType: file.type,
            cacheControl: "public,max-age=3600"
        });
        try {
            return {
                ref: fileRef,
                url: await getDownloadURL(fileRef)
            };
        } catch (downloadError) {
            try { await deleteObject(fileRef); } catch (cleanupError) {
                console.warn("Could not remove News image without a download URL:", cleanupError);
            }
            throw downloadError;
        }
    }

    if (imageField) {
        imageField.addEventListener("change", function() {
            clearImagePreview();
            const file = imageField.files && imageField.files[0];
            if (!file) return;

            const validationMessage = validateNewsImageFile(file);
            if (validationMessage) {
                imageField.value = "";
                setStatus(validationMessage, "error");
                return;
            }

            makiNewsImagePreviewUrl = URL.createObjectURL(file);
            if (imagePreview) imagePreview.src = makiNewsImagePreviewUrl;
            if (imagePreviewWrap) imagePreviewWrap.hidden = false;
            if (imageFileName) imageFileName.textContent = file.name;
            setStatus("Image selected. It will upload when you publish.", "success");
        });
    }

    if (toggle) {
        toggle.addEventListener("click", function() {
            if (!makiChatUser || !makiCanSeeNewsPost) {
                setStatus("You do not have access to the News posting controls.", "error");
                return;
            }

            if (!makiCanPublishNews) {
                form.hidden = true;
                const roleNotice = document.getElementById("maki-news-role-notice");
                const isOwnerIdentity = isCurrentMakiOwnerIdentity(makiChatUser && makiChatUser.uid);
                if (roleNotice) {
                    roleNotice.hidden = false;
                    roleNotice.textContent = isOwnerIdentity
                        ? "Your owner account is recognized, but this Firebase UID is not registered under /admins. Add /admins/" + makiChatUser.uid + " = true in Realtime Database Data to enable publishing."
                        : "Developer access confirmed. Only administrators can publish News to all Maki's Bio accounts.";
                }
                return;
            }

            form.hidden = !form.hidden;
            if (!form.hidden) {
                setStatus("Your post will be published to every Maki's Bio account.", "");
                const title = document.getElementById("maki-news-title-input");
                if (title) title.focus();
            }
        });
    }

    if (cancel) {
        cancel.addEventListener("click", function() {
            form.reset();
            clearImagePreview();
            form.hidden = true;
            setStatus("", "");
        });
    }

    form.addEventListener("submit", async function(event) {
        event.preventDefault();
        if (!makiChatUser || !makiCanPublishNews) {
            setStatus("Only registered administrators can publish News to all Maki's Bio accounts. Developers may see Post, but cannot publish.", "error");
            return;
        }
        if (!makiChatPnid) {
            setStatus("Your Firebase users/" + makiChatUser.uid + "/pnid is missing. Restore your account PNID before publishing.", "error");
            return;
        }

        const titleField = document.getElementById("maki-news-title-input");
        const categoryField = document.getElementById("maki-news-category-input");
        const messageField = document.getElementById("maki-news-message-input");
        const title = String(titleField && titleField.value || "").trim();
        const message = String(messageField && messageField.value || "").trim();
        const category = String(categoryField && categoryField.value || "announcement");
        const selectedImage = imageField && imageField.files ? imageField.files[0] : null;

        if (!title || !message) {
            setStatus("Add a title and message before publishing.", "error");
            return;
        }
        const imageValidationMessage = validateNewsImageFile(selectedImage);
        if (imageValidationMessage) {
            setStatus(imageValidationMessage, "error");
            return;
        }
        if (["announcement", "update", "maintenance"].indexOf(category) === -1) {
            setStatus("Choose a valid News category.", "error");
            return;
        }

        if (submit) submit.disabled = true;
        let uploadedImage = null;
        try {
            let imageUrl = "";
            if (selectedImage) {
                setStatus("Uploading image to Maki's Bio storage...", "");
                try {
                    uploadedImage = await uploadNewsImage(selectedImage);
                    imageUrl = getSafeNewsImageUrl(uploadedImage.url);
                    if (!imageUrl) throw new Error("storage/invalid-download-url");
                } catch (storageError) {
                    if (uploadedImage && uploadedImage.ref) {
                        try { await deleteObject(uploadedImage.ref); } catch (cleanupError) {
                            console.warn("Could not remove incomplete News image upload:", cleanupError);
                        }
                        uploadedImage = null;
                    }
                    console.error("News image upload failed:", storageError);
                    const storageCode = String(storageError && storageError.code || "");
                    if (storageCode === "storage/unauthorized" || storageCode === "storage/unauthenticated") {
                        setStatus("Firebase Storage denied this image upload. Deploy the provided storage.rules and verify that you're signed in.", "error");
                    } else {
                        setStatus("Could not upload the image (" + (storageCode || "unknown") + "). Check Firebase Storage and try again.", "error");
                    }
                    return;
                }
            }

            setStatus("Publishing News...", "");
            const newsRef = push(ref(makiChatDB, "news"));
            const record = {
                title: title,
                message: message,
                category: category,
                authorUid: makiChatUser.uid,
                authorPnid: makiChatPnid,
                createdAt: Date.now()
            };
            if (imageUrl) record.imageUrl = imageUrl;

            try {
                await set(newsRef, record);
            } catch (databaseError) {
                if (uploadedImage && uploadedImage.ref) {
                    try { await deleteObject(uploadedImage.ref); } catch (cleanupError) {
                        console.warn("Could not remove unused News image:", cleanupError);
                    }
                    uploadedImage = null;
                }
                throw databaseError;
            }

            form.reset();
            clearImagePreview();
            form.hidden = true;
            setStatus("News published successfully.", "success");
            showMakiBotToast("News published", "Your official update is now visible to everyone.", true);
        } catch (error) {
            console.error("News publish failed:", error);
            const errorCode = String(error && error.code || "");
            setStatus(
                errorCode === "PERMISSION_DENIED" || errorCode === "database/permission-denied"
                    ? "Firebase denied this publication. Deploy the updated database.rules.json and verify your admin account."
                    : "Could not publish News (" + (errorCode || "unknown") + ").",
                "error"
            );
        } finally {
            if (submit) submit.disabled = false;
        }
    });
}

function startPublicNewsListener() {
    if (stopPublicNews) stopPublicNews();
    stopPublicNews = onValue(
        ref(makiChatDB, "news"),
        function(snapshot) {
            const raw = objectFromSnapshot(snapshot);
            const nextItems = Object.keys(raw).map(function(id) {
                return Object.assign({ id: id }, raw[id] || {});
            }).filter(function(item) {
                return item.title && item.message;
            }).sort(function(a, b) {
                return Number(b.createdAt || 0) - Number(a.createdAt || 0);
            }).slice(0, 80);

            if (makiKnownPublicNewsIds !== null) {
                const previous = makiKnownPublicNewsIds;
                nextItems.forEach(function(item) {
                    if (!previous[item.id] && (!makiChatUser || item.authorUid !== makiChatUser.uid)) {
                        showMakiBotToast("New announcement", item.title, true);
                    }
                });
            }
            makiKnownPublicNewsIds = {};
            nextItems.forEach(function(item) {
                makiKnownPublicNewsIds[item.id] = true;
            });
            makiPublicNews = nextItems;
            renderMakiNews();
        },
        function(error) {
            console.error("Public News listener error:", error);
            const list = document.getElementById("maki-news-list");
            if (list && !makiPublicNews.length) {
                list.innerHTML = '<div class="maki-news-empty"><div class="maki-news-empty-title">News unavailable</div><p>Could not load official updates (' + escapeChatHTML(error.code || "UNKNOWN") + ').</p></div>';
            }
        }
    );
}

bindNewsPublisher();
startPublicNewsListener();

