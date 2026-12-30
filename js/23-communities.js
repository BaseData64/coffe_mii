/* ============================================================
   MAKIIVERSE — COMMUNITY DIRECTORY
   Numbered pages with up to 10 communities each.
   Community cards and feeds are driven by this catalog.
   ============================================================ */
(function () {
    "use strict";

    var catalog = [
        {
            id: "general",
            name: "General",
            description: "Talk about anything, share ideas and meet other players.",
            image: "img/games/wii-u-logo-png_seeklogo-312570.png",
            fit: "contain"
        },
        {
            id: "mario-kart-8",
            name: "Mario Kart 8",
            description: "Races, time trials, highlights and tournaments.",
            image: "img/COMMU WiiU v24/mariokakas8.jpg"
        },
        {
            id: "super-smash-bros",
            name: "Super Smash Bros. for Wii U",
            description: "Fighters, battles, combos and match clips.",
            image: "img/COMMU WiiU v24/SuperSmashBros .png"
        },
        {
            id: "splatoon",
            name: "Splatoon",
            description: "Share battles, gear, art and your freshest moments.",
            image: "img/COMMU WiiU v24/splatoon_icon.png"
        },
        {
            id: "minecraft",
            name: "Minecraft: Wii U Edition",
            description: "Worlds, builds, survival stories and creations.",
            image: "img/COMMU WiiU v24/minecraft.png"
        },
        {
            id: "super-mario-3d-world",
            name: "Super Mario 3D World",
            description: "Levels, secrets, multiplayer and screenshots.",
            image: "img/COMMU WiiU v24/mario 3d word.png"
        },
        {
            id: "super-mario-maker",
            name: "Super Mario Maker",
            description: "Course IDs, level ideas and creative challenges.",
            image: "img/COMMU WiiU v24/super_Mario_maker.png"
        },
        {
            id: "wii-party-u",
            name: "Wii Party U",
            description: "Minigames, funny moments and party sessions.",
            image: "img/COMMU WiiU v24/WiiPartyU.png"
        },
        {
            id: "yoshis-woolly-world",
            name: "Yoshi's Woolly World",
            description: "Adventures, collectibles and handmade-looking worlds.",
            image: "img/COMMU WiiU v24/YoshiWollyWord.png"
        },
        {
            id: "warioware",
            name: "Game & Wario",
            description: "Microgames, high scores and chaotic fun.",
            image: "img/COMMU WiiU v24/wario ware.png"
        },
        {
            id: "sonic-wii-u",
            name: "Sonic the Hedgehog",
            description: "Share your favorite Sonic adventures and moments on Wii U.",
            image: "img/COMMU WiiU v24/160256.png"
        },
        {
            id: "meme-run",
            name: "Meme Run",
            description: "Funny runs, records and memorable moments.",
            image: "img/COMMU WiiU v24/166289.png"
        },
        {
            id: "wii-u-homebrew",
            name: "Wii U Homebrew",
            description: "Homebrew projects, apps, tools and discoveries.",
            image: "img/COMMU WiiU v24/NintendoHomebrewLogo.png",
            fit: "contain"
        },
        {
            id: "new-super-mario-bros-u",
            name: "New Super Mario Bros. U",
            description: "Levels, secrets, challenges and multiplayer runs.",
            image: "img/COMMU WiiU v24/SuperMarioBros_U.png"
        },
        {
            id: "new-super-luigi-u",
            name: "New Super Luigi U",
            description: "Share tricky courses, speedruns and Luigi adventures.",
            image: "img/COMMU WiiU v24/SuperMario_U luigi.png"
        },
        {
            id: "nintendo-land",
            name: "Nintendo Land",
            description: "Attractions, multiplayer sessions and high scores.",
            image: "img/COMMU WiiU v24/nintendo_land.png"
        },
        {
            id: "shantae-pirates-curse",
            name: "Shantae and the Pirate's Curse",
            description: "Adventures, secrets, bosses and discoveries.",
            image: "img/COMMU WiiU v24/shantae.png"
        },
        {
            id: "splatoon-gallery",
            name: "Splatoon — Art & Screenshots",
            description: "A space for drawings, screenshots and creative posts.",
            image: "img/COMMU WiiU v24/splatoon icon.png"
        },
        {
            id: "tvii",
            name: "Nintendo TVii",
            description: "Memories and discussion about the Wii U TVii service.",
            image: "img/COMMU WiiU v24/tvii.png",
            fit: "contain"
        }
    ];

    var PAGE_SIZE = 10;
    var currentPage = 1;
    var byId = {};
    var i;

    for (i = 0; i < catalog.length; i += 1) {
        byId[catalog[i].id] = catalog[i];
    }

    window.MakiCommunityCatalog = catalog;
    window.MakiActiveCommunityId = "general";
    window.MakiCommunityPage = currentPage;
    window.getMakiCommunityConfig = function (id) {
        return byId[String(id || "general")] || byId.general;
    };

    function escapeHTML(value) {
        return String(value == null ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function renderCommunitySections() {
        var mount = document.getElementById("maki-community-sections");
        if (!mount) return;

        var totalPages = Math.ceil(catalog.length / PAGE_SIZE);
        if (currentPage < 1) currentPage = 1;
        if (currentPage > totalPages) currentPage = totalPages;

        var startIndex = (currentPage - 1) * PAGE_SIZE;
        var endIndex = Math.min(startIndex + PAGE_SIZE, catalog.length);
        var cards = "";
        var communityIndex;

        for (communityIndex = startIndex; communityIndex < endIndex; communityIndex += 1) {
            var community = catalog[communityIndex];
            var fitClass = community.fit === "contain" ? " maki-cf-home-icon-contain" : "";
            cards +=
                '<li class="maki-cf-home-item maki-cf-game-community" data-community-id="' + escapeHTML(community.id) + '" role="button" tabindex="0" aria-label="Open ' + escapeHTML(community.name) + '">' +
                    '<span class="maki-cf-home-icon-container"><img class="maki-cf-home-icon' + fitClass + '" src="' + escapeHTML(community.image) + '" alt="' + escapeHTML(community.name) + '"></span>' +
                    '<div class="maki-cf-home-item-body"><span class="maki-cf-home-item-title">' + escapeHTML(community.name) + '</span><span class="maki-cf-home-item-text">' + escapeHTML(community.description) + '</span></div>' +
                    '<span class="maki-cf-home-arrow" aria-hidden="true">›</span>' +
                '</li>';
        }

        var pageButtons = "";
        var pageIndex;
        for (pageIndex = 1; pageIndex <= totalPages; pageIndex += 1) {
            pageButtons +=
                '<button type="button" class="maki-community-page-button' + (pageIndex === currentPage ? ' is-active' : '') + '" data-community-page="' + pageIndex + '" aria-label="Page ' + pageIndex + '"' + (pageIndex === currentPage ? ' aria-current="page"' : '') + '>' + pageIndex + '</button>';
        }

        var firstVisible = startIndex + 1;
        var lastVisible = endIndex;
        mount.innerHTML =
            '<div class="maki-cf-home-headline maki-cf-home-community-heading maki-community-page-toolbar">' +
                '<h2>General</h2>' +
                '<span class="maki-community-page-count">' + firstVisible + '–' + lastVisible + ' of ' + catalog.length + '</span>' +
            '</div>' +
            '<ul class="maki-cf-home-items maki-cf-home-community-items" aria-label="Communities page ' + currentPage + '">' + cards + '</ul>' +
            '<nav class="maki-community-pagination" aria-label="Community pages">' +
                '<button type="button" class="maki-community-page-arrow" data-community-page="' + Math.max(1, currentPage - 1) + '" aria-label="Previous page"' + (currentPage === 1 ? ' disabled' : '') + '>‹</button>' +
                pageButtons +
                '<button type="button" class="maki-community-page-arrow" data-community-page="' + Math.min(totalPages, currentPage + 1) + '" aria-label="Next page"' + (currentPage === totalPages ? ' disabled' : '') + '>›</button>' +
            '</nav>';
    }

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
        if (pageBadge) pageBadge.textContent = community.id === "general" ? "GENERAL COMMUNITY" : "COMMUNITY";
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

    window.setMakiCommunityPage = function (page) {
        var requestedPage = parseInt(page, 10);
        if (isNaN(requestedPage)) return;
        currentPage = requestedPage;
        window.MakiCommunityPage = currentPage;
        renderCommunitySections();
    };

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
        var mount = document.getElementById("maki-community-sections");
        if (!mount) return;

        mount.addEventListener("click", function (event) {
            var node = event.target;
            while (node && node !== mount && !(node.getAttribute && (node.getAttribute("data-community-id") || node.getAttribute("data-community-page")))) {
                node = node.parentNode;
            }
            if (!node || node === mount) return;

            if (node.getAttribute("data-community-page")) {
                window.setMakiCommunityPage(node.getAttribute("data-community-page"));
                return;
            }
            window.abrirMakiCommunity(node.getAttribute("data-community-id"));
        });

        mount.addEventListener("keydown", function (event) {
            var key = event.key || event.keyCode;
            if (key !== "Enter" && key !== " " && key !== 13 && key !== 32) return;
            var node = event.target;
            while (node && node !== mount && !(node.getAttribute && node.getAttribute("data-community-id"))) {
                node = node.parentNode;
            }
            if (!node || node === mount) return;
            event.preventDefault();
            window.abrirMakiCommunity(node.getAttribute("data-community-id"));
        });

        renderCommunitySections();
        applyCommunity(byId.general);
    });
}());
