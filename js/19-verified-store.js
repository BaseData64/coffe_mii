/* ============================================================
   MAKI'S BIO — VERIFIED BADGE STORE
   Uses the existing portal history; no real payment is processed.
   ============================================================ */
(function () {
    'use strict';

    function byId(id) {
        return document.getElementById(id);
    }

    function updateVerifiedMiiPreview() {
        var preview = byId('verified-store-product-mii-preview');
        if (!preview) return;

        var pnid = '';
        try {
            pnid = String(window.localStorage.getItem('makiiverse_pnid') || '').replace(/^\s+|\s+$/g, '');
        } catch (error) {
            pnid = '';
        }

        var profileMii = byId('profile-mii-img');
        var sidebarMii = byId('user-sidebar-avatar');
        var currentSource = '';

        if (pnid) {
            var loginMethod = String(window.localStorage.getItem('makiiverse_login_method') ||
                window.localStorage.getItem('makiiverse_mii_source') || 'pnid').toLowerCase();
            var apiId = loginMethod === 'nnid' ? '0' : '1';
            currentSource = typeof window.makiiverseGetMiiImageURL === 'function'
                ? window.makiiverseGetMiiImageURL(pnid, 'normal', 270)
                : 'https://mii-unsecure.ariankordi.net/miis/image.png?nnid=' +
                    encodeURIComponent(pnid) + '&type=face&width=270&api_id=' + apiId;
        } else {
            var candidate = profileMii || sidebarMii;
            if (candidate) {
                currentSource = candidate.currentSrc || candidate.src || candidate.getAttribute('src') || '';
            }
        }

        if (!currentSource || currentSource.indexOf('Dummy_mii_user.png') !== -1) {
            currentSource = 'img/games/Dummy_mii_user.png';
        }

        preview.onerror = function () {
            this.onerror = null;
            this.src = 'img/games/Dummy_mii_user.png';
        };

        if (preview.getAttribute('src') !== currentSource) {
            preview.src = currentSource;
        }
    }

    function resetStoreMessage() {
        updateVerifiedMiiPreview();
        var offer = byId('verified-store-main');
        var result = byId('verified-store-result');
        if (offer) offer.hidden = false;
        if (result) result.hidden = true;
    }

    function enterStore() {
        resetStoreMessage();
        if (typeof window.conmutarPortal === 'function') {
            window.conmutarPortal(8, 'global-menu-community');
        }
        window.scrollTo(0, 0);
    }

    function leaveStore() {
        if (typeof window.manejadorNavegacionFija === 'function') {
            window.manejadorNavegacionFija();
        } else if (typeof window.conmutarPortal === 'function') {
            window.conmutarPortal(0, 'global-menu-community');
        }
    }

    function showPurchaseMessage() {
        var offer = byId('verified-store-main');
        var result = byId('verified-store-result');
        if (offer) offer.hidden = true;
        if (result) {
            result.hidden = false;
            var heading = result.querySelector('h2');
            if (heading) heading.setAttribute('tabindex', '-1');
            if (heading) heading.focus();
        }
    }

    function returnToOffer() {
        resetStoreMessage();
        var buyButton = byId('verified-store-buy');
        if (buyButton) buyButton.focus();
    }

    document.addEventListener('DOMContentLoaded', function () {
        var trigger = byId('verified-store-trigger');
        var noButton = byId('verified-store-no');
        var buyButton = byId('verified-store-buy');
        var returnButton = byId('verified-store-return');

        if (trigger) trigger.addEventListener('click', enterStore);
        if (noButton) noButton.addEventListener('click', leaveStore);
        if (buyButton) buyButton.addEventListener('click', showPurchaseMessage);
        if (returnButton) returnButton.addEventListener('click', returnToOffer);
    });
}());
