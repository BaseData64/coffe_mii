/* ============================================================
   MAKI'S BIO — LEGACY PORTAL INIT GUARD
   The old initPortal() entry point was removed during navigation
   refactoring. Keep this compatibility file harmless.
   ============================================================ */
document.addEventListener('DOMContentLoaded', function () {
    if (typeof window.initPortal === 'function') {
        window.initPortal();
    }
});
