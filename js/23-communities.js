/* ============================================================
   MAKIIVERSE — FIXED COMMUNITY CATALOG
   All ten catalog entries reuse the existing General Chat page
   and its Firebase live feed. No separate page copies required.
   ============================================================ */
(function () {
    "use strict";

    var catalog = [
        { id: "general", name: "General", description: "Talk about anything, share ideas and meet other players.", image: "img/COMMU WiiU v24/NintendoHomebrewLogo.png" },
        { id: "mario-kart-8", name: "Mario Kart 8", description: "Races, time trials, highlights and tournaments.", image: "img/COMMU WiiU v24/mariokakas8.jpg" },
        { id: "super-smash-bros", name: "Super Smash Bros.", description: "Fighters, battles, combos and match clips.", image: "img/COMMU WiiU v24/SuperSmashBros .png" },
        { id: "splatoon", name: "Splatoon", description: "Share battles, gear, art and your freshest moments.", image: "img/COMMU WiiU v24/splatoon_icon.png" },
        { id: "minecraft", name: "Minecraft", description: "Worlds, builds, survival stories and creations.", image: "img/COMMU WiiU v24/minecraft.png" },
        { id: "super-mario-3d-world", name: "Super Mario 3D World", description: "Levels, secrets, multiplayer and screenshots.", image: "img/COMMU WiiU v24/mario 3d word.png" },
        { id: "super-mario-maker", name: "Super Mario Maker", description: "Course IDs, level ideas and creative challenges.", image: "img/COMMU WiiU v24/super_Mario_maker.png" },
        { id: "wii-party-u", name: "Wii Party U", description: "Minigames, funny moments and party sessions.", image: "img/COMMU WiiU v24/WiiPartyU.png" },
        { id: "yoshis-woolly-world", name: "Yoshi's Woolly World", description: "Adventures, collectibles and handmade-looking worlds.", image: "img/COMMU WiiU v24/YoshiWollyWord.png" },
        { id: "warioware", name: "WarioWare", description: "Microgames, high scores and chaotic fun.", image: "img/COMMU WiiU v24/wario ware.png" }
    ];

    var byId = {};
    catalog.forEach(function (community) { byId[community.id] = community; });

    window.MakiCommunityCatalog = catalog;
    window.MakiActiveCommunityId = "general";
    window.getMakiCommunityConfig = function (id) {
        return byId[String(id || "general")] || byId.general;
    };

    function applyCommunity(community) {
        var pageTitle = document.getElementById("maki-community-page-title");
        var pageBadge = document.getElementById("maki-community-page-badge");
        var heroName = document.getElementById("maki-community-hero-name");
        var heroDescription = document.getElementById("maki-community-hero-description");
        var heroIcon = document.getElementById("maki-community-hero-icon");
        var bannerImage = document.getElementById("maki-community-banner-image");
        var composerLogo = document.getElementById("maki-post-community-logo");
        var composerName = document.getElementById("maki-post-community-name");

        if (pageTitle) pageTitle.textContent = community.name;
        if (pageBadge) pageBadge.textContent = community.id === "general" ? "GENERAL COMMUNITY" : "GAME COMMUNITY";
        if (heroName) heroName.textContent = community.name;
        if (heroDescription) heroDescription.textContent = community.description;
        if (heroIcon) heroIcon.style.backgroundImage = "url(\"" + community.image.replace(/"/g, "%22") + "\")";
        if (bannerImage) bannerImage.src = community.image;
        if (composerLogo) {
            composerLogo.src = community.image;
            composerLogo.alt = community.name;
        }
        if (composerName) composerName.textContent = community.name;
    }

    window.abrirMakiCommunity = function (id) {
        var community = window.getMakiCommunityConfig(id);
        window.MakiActiveCommunityId = community.id;
        applyCommunity(community);

        if (typeof window.conmutarPortal === "function") {
            window.conmutarPortal(7, "global-menu-community");
        }

        if (typeof window.renderMakiCommunityFeed === "function") {
            window.renderMakiCommunityFeed();
        }

        if (typeof window.scrollTo === "function") {
            window.scrollTo(0, 0);
        }
    };

    document.addEventListener("DOMContentLoaded", function () {
        applyCommunity(byId.general);
    });
}());
