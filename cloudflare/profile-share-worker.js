/*
 * Makiiverse public profile preview Worker
 * Routes:
 *   GET /u/123456789       -> Open Graph profile card + redirect for browsers
 *   GET /u/123456789/mii.png -> proxy the user's Mii face image
 *
 * Required Worker variables:
 *   APP_BASE_URL       GitHub Pages project base (e.g. https://user.github.io/repo)
 *                      or custom-domain base (e.g. https://makiiverse.example)
 *   APP_ROUTE_MODE     "hash" for GitHub Pages, "path" for Firebase/custom hosting
 * Optional:
 *   FIREBASE_DATABASE_URL (defaults to the current Makiiverse RTDB endpoint)
 */

const DEFAULT_DATABASE_URL = "https://maki-s-bio-default-rtdb.firebaseio.com";
const MII_API_BASE = "https://mii-unsecure.ariankordi.net";

function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char];
    });
}

function cleanText(value, maxLength) {
    return String(value == null ? "" : value)
        .replace(/[\u0000-\u001f\u007f]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maxLength || 300);
}

function formatNumber(value) {
    const number = Number(value || 0);
    return Number.isFinite(number)
        ? Math.max(0, Math.floor(number)).toLocaleString("en-US")
        : "0";
}

function resolveIdentityType(profile) {
    const saved = String(profile && profile.identityType || "").toLowerCase();
    if (saved === "nnid" || saved === "pnid") return saved;

    const nnid = String(profile && profile.nnid || "").trim().toLowerCase();
    const primary = String(profile && profile.pnid || "").trim().toLowerCase();
    return nnid && nnid === primary ? "nnid" : "pnid";
}

function makeMiiUrl(identity, identityType, width) {
    const apiId = identityType === "nnid" ? "0" : "1";
    return MII_API_BASE + "/miis/image.png?nnid=" + encodeURIComponent(identity) +
        "&type=face&width=" + (width || 512) + "&api_id=" + apiId;
}

async function fetchJson(url, fallback) {
    try {
        const response = await fetch(url, {
            headers: { "Accept": "application/json" },
            cf: { cacheTtl: 45, cacheEverything: true }
        });
        if (!response.ok) return fallback;
        return await response.json();
    } catch (error) {
        return fallback;
    }
}

function getProfileAppUrl(env, publicId) {
    const configuredBase = String(env.APP_BASE_URL || "").trim().replace(/\/+$/, "");
    if (!configuredBase || !/^https:\/\//i.test(configuredBase)) return "";

    const mode = String(env.APP_ROUTE_MODE || "hash").toLowerCase();
    if (mode === "path") {
        return configuredBase + "/user/" + publicId + "/";
    }
    return configuredBase + "/index.html#/user/" + publicId + "/";
}

function getDatabaseBase(env) {
    return String(env.FIREBASE_DATABASE_URL || DEFAULT_DATABASE_URL).replace(/\/+$/, "");
}

async function getProfileData(env, publicId) {
    const databaseBase = getDatabaseBase(env);
    const profile = await fetchJson(
        databaseBase + "/public_users/" + encodeURIComponent(publicId) + ".json",
        null
    );
    if (!profile || String(profile.publicId || "") !== publicId) return null;

    const identity = cleanText(profile.pnid, 80);
    if (!identity) return null;

    const identityType = resolveIdentityType(profile);
    const databaseData = await Promise.all([
        fetchJson(databaseBase + "/mii_clicker.json", {}),
        fetchJson(databaseBase + "/posts.json", {})
    ]);
    const clickerData = databaseData[0] || {};
    const postsData = databaseData[1] || {};

    // Mii Clicker stores lifetime points by Firebase UID. Public profile records
    // intentionally do not expose a UID, so resolve the public identity instead.
    let points = 0;
    let bestMatch = null;
    const primaryLower = identity.toLowerCase();
    const linkedNNIDLower = String(profile.nnid || "").trim().toLowerCase();

    Object.keys(clickerData).forEach(function (uid) {
        const player = clickerData[uid] || {};
        const playerIdentityType = String(player.identityType || "").toLowerCase();
        const identityCandidates = [player.identityId, player.pnid, player.nnid]
            .map(function (value) { return String(value || "").trim().toLowerCase(); })
            .filter(Boolean);
        const matchesPrimary = identityCandidates.indexOf(primaryLower) !== -1;
        const matchesLinked = linkedNNIDLower && identityCandidates.indexOf(linkedNNIDLower) !== -1;
        const typeMatches = !playerIdentityType || playerIdentityType === identityType;

        if ((matchesPrimary && typeMatches) || matchesLinked) {
            const clicks = Number(player.clicks || 0);
            if (Number.isFinite(clicks) && (!bestMatch || clicks > Number(bestMatch.clicks || 0))) {
                bestMatch = player;
            }
        }
    });

    if (bestMatch) points = Number(bestMatch.clicks || 0);

    // Keep the count consistent with the profile page, which filters public posts
    // by the primary profile identity (post.autor).
    let postCount = 0;
    Object.keys(postsData).forEach(function (postId) {
        const post = postsData[postId] || {};
        if (String(post.autor || "").trim().toLowerCase() === primaryLower) {
            postCount += 1;
        }
    });

    const apiId = identityType === "nnid" ? "0" : "1";
    const miiData = await fetchJson(
        MII_API_BASE + "/mii_data/" + encodeURIComponent(identity) + "?api_id=" + apiId,
        null
    );
    const miiName = cleanText(
        (miiData && (miiData.name || miiData.miiName || (miiData.mii && miiData.mii.name))) ||
        (bestMatch && bestMatch.miiName) || identity,
        80
    );

    return {
        publicId: publicId,
        identity: identity,
        identityType: identityType,
        miiName: miiName,
        bio: cleanText(profile.bio || "", 220),
        points: Number.isFinite(points) ? Math.max(0, Math.floor(points)) : 0,
        postCount: postCount
    };
}

function buildPreviewHtml(requestUrl, profile, appUrl) {
    const origin = new URL(requestUrl).origin;
    const title = profile.miiName + " | Makiiverse";
    const stats = formatNumber(profile.points) + " points · " +
        formatNumber(profile.postCount) + " posts";
    const description = (profile.bio ? profile.bio + " · " : "") + stats;
    const imageUrl = origin + "/u/" + profile.publicId + "/mii.png";
    const canonicalUrl = origin + "/u/" + profile.publicId;
    const safeAppUrl = escapeHtml(appUrl);

    const html = "<!doctype html>\n" +
        "<html lang=\"en\"><head><meta charset=\"utf-8\">" +
        "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
        "<title>" + escapeHtml(title) + "</title>" +
        "<meta name=\"description\" content=\"" + escapeHtml(description) + "\">" +
        "<meta property=\"og:type\" content=\"profile\">" +
        "<meta property=\"og:site_name\" content=\"Makiiverse\">" +
        "<meta property=\"og:title\" content=\"" + escapeHtml(title) + "\">" +
        "<meta property=\"og:description\" content=\"" + escapeHtml(description) + "\">" +
        "<meta property=\"og:url\" content=\"" + escapeHtml(canonicalUrl) + "\">" +
        "<meta property=\"og:image\" content=\"" + escapeHtml(imageUrl) + "\">" +
        "<meta property=\"og:image:secure_url\" content=\"" + escapeHtml(imageUrl) + "\">" +
        "<meta property=\"og:image:type\" content=\"image/png\">" +
        "<meta property=\"og:image:width\" content=\"512\">" +
        "<meta property=\"og:image:height\" content=\"512\">" +
        "<meta name=\"twitter:card\" content=\"summary\">" +
        "<meta name=\"twitter:title\" content=\"" + escapeHtml(title) + "\">" +
        "<meta name=\"twitter:description\" content=\"" + escapeHtml(description) + "\">" +
        "<meta name=\"twitter:image\" content=\"" + escapeHtml(imageUrl) + "\">" +
        "<link rel=\"canonical\" href=\"" + escapeHtml(appUrl) + "\">" +
        "<meta http-equiv=\"refresh\" content=\"0;url=" + safeAppUrl + "\">" +
        "</head><body><p>Opening <a href=\"" + safeAppUrl + "\">Makiiverse profile</a>…</p>" +
        "<script>location.replace(" + JSON.stringify(appUrl) + ");</script>" +
        "</body></html>";

    return new Response(html, {
        status: 200,
        headers: {
            "Content-Type": "text/html; charset=UTF-8",
            "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=60",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "strict-origin-when-cross-origin"
        }
    });
}

async function handleMiiImage(request, env, publicId) {
    // The image endpoint only needs the public profile identity. Avoid loading
    // the Mii Clicker and posts collections a second time for every preview card.
    const profile = await fetchJson(
        getDatabaseBase(env) + "/public_users/" + encodeURIComponent(publicId) + ".json",
        null
    );
    if (!profile || String(profile.publicId || "") !== publicId) {
        return new Response("Profile not found", { status: 404 });
    }
    const identity = cleanText(profile.pnid, 80);
    if (!identity) return new Response("Profile identity unavailable", { status: 404 });
    const identityType = resolveIdentityType(profile);

    const upstreamUrl = makeMiiUrl(identity, identityType, 512);
    try {
        const upstream = await fetch(upstreamUrl, {
            headers: { "Accept": "image/png,image/*;q=0.8,*/*;q=0.5" },
            cf: { cacheTtl: 3600, cacheEverything: true }
        });
        if (!upstream.ok) return new Response("Mii image unavailable", { status: 502 });

        const headers = new Headers(upstream.headers);
        headers.set("Content-Type", upstream.headers.get("Content-Type") || "image/png");
        headers.set("Cache-Control", "public, max-age=3600, s-maxage=86400");
        headers.set("X-Content-Type-Options", "nosniff");
        return new Response(upstream.body, { status: 200, headers: headers });
    } catch (error) {
        return new Response("Mii image unavailable", { status: 502 });
    }
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        const match = url.pathname.match(/^\/u\/([0-9]{9})(\/mii\.png)?\/?$/);
        if (!match) {
            return new Response("Makiiverse Profile Share Worker", {
                status: 200,
                headers: { "Content-Type": "text/plain; charset=UTF-8" }
            });
        }

        if (request.method !== "GET" && request.method !== "HEAD") {
            return new Response("Method not allowed", {
                status: 405,
                headers: { "Allow": "GET, HEAD" }
            });
        }

        const publicId = match[1];
        if (match[2]) return handleMiiImage(request, env, publicId);

        const appUrl = getProfileAppUrl(env, publicId);
        if (!appUrl) {
            return new Response(
                "Worker is deployed. Set APP_BASE_URL and APP_ROUTE_MODE in Worker Settings > Variables, then try again.",
                { status: 503, headers: { "Content-Type": "text/plain; charset=UTF-8" } }
            );
        }

        const profile = await getProfileData(env, publicId);
        if (!profile) {
            return new Response("Makiiverse profile not found", {
                status: 404,
                headers: { "Content-Type": "text/plain; charset=UTF-8" }
            });
        }

        if (request.method === "HEAD") {
            return new Response(null, {
                status: 200,
                headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "public, max-age=60" }
            });
        }

        return buildPreviewHtml(request.url, profile, appUrl);
    }
};
