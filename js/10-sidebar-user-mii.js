/* ============================================================
   MAKI'S BIO V23 — extracted from index.html
   Original inline script #10
   Mode: classic script
   ============================================================ */

window.addEventListener('DOMContentLoaded', () => {
    const pnidGuardado = localStorage.getItem('makiiverse_pnid');
    if (!pnidGuardado) return;

    const avatarSidebar = document.getElementById('user-sidebar-avatar');
    if (!avatarSidebar) return;

    avatarSidebar.setAttribute('data-pnid', pnidGuardado);
    if (typeof window.makiiverseApplyActiveMii === 'function') {
        window.makiiverseApplyActiveMii(avatarSidebar, pnidGuardado, 'normal', 270);
    } else {
        const loginMethod = String(localStorage.getItem('makiiverse_login_method') ||
            localStorage.getItem('makiiverse_mii_source') || 'pnid').toLowerCase();
        const apiId = loginMethod === 'nnid' ? '0' : '1';
        avatarSidebar.onerror = function() {
            this.onerror = null;
            this.src = 'img/games/Dummy_mii_user.png';
        };
        avatarSidebar.src = `https://mii-unsecure.ariankordi.net/miis/image.png?nnid=${encodeURIComponent(pnidGuardado)}&type=face&width=270&api_id=${apiId}`;
    }
});
