/* ============================================================
   MAKIIVERSE — Wii U Memo API-compatible adapter for modern web

   Source behavior studied from Grape / cf_miiverse:
     - wiiuMemo.open(reset)
     - wiiuMemo.isFinish()
     - wiiuMemo.getImage(false) -> PNG base64
     - wiiuMemo.getImage(true)  -> TGA base64
     - wiiuMemo.reset()

   IMPORTANT:
   The original wiiuMemo object is native to the Wii U Miiverse
   applet. It is NOT shipped as a browser library and is not
   available in Chrome, Edge, or mobile browsers.

   This adapter reproduces the API surface used by Grape's
   drawing flow on top of Makiiverse's existing HTML Canvas.
   It does not claim to load Nintendo's native drawing UI.
   ============================================================ */
(function (window, document) {
    'use strict';

    if (window.__makiiverseMemoWebAdapterInstalled) return;

    var canvas = document.getElementById('canvas-post');
    if (!canvas) {
        console.warn('[Makiiverse Memo] #canvas-post was not found; adapter not installed.');
        return;
    }

    /* Do not replace a genuine host implementation if one exists. */
    var existingMemo = window.wiiuMemo;
    if (existingMemo &&
        typeof existingMemo.open === 'function' &&
        typeof existingMemo.isFinish === 'function' &&
        typeof existingMemo.getImage === 'function') {
        window.__makiiverseMemoWebAdapterInstalled = true;
        window.__makiiverseMemoAdapterInfo = {
            mode: 'native',
            source: 'host wiiuMemo API'
        };
        return;
    }

    var originalOpenPanel = window.abrirVentanaDibujo;
    var originalAccept = window.aceptarVentanaDibujo;
    var originalCancel = window.cancelarVentanaDibujo;
    var originalCloseComposer = window.cerrarModalPostGeneral;
    var originalClear = window.limpiarCanvasDibujo;
    var originalExport = window.exportarDibujoPost;

    var state = {
        isOpen: false,
        isFinished: true,
        openedAt: 0
    };

    function getDrawingCanvas() {
        return document.getElementById('canvas-post');
    }

    function createFlattenedCanvas() {
        var source = getDrawingCanvas();
        if (!source || !source.width || !source.height) {
            throw new Error('Makiiverse drawing canvas is unavailable.');
        }

        var output = document.createElement('canvas');
        output.width = source.width;
        output.height = source.height;

        var context = output.getContext('2d');
        if (!context) throw new Error('Canvas 2D context is unavailable.');

        /* Grape exports memo drawings on a solid white sheet. */
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, output.width, output.height);
        context.drawImage(source, 0, 0);
        return output;
    }

    function dataUrlToBase64(dataUrl) {
        var comma = String(dataUrl || '').indexOf(',');
        return comma >= 0 ? String(dataUrl).slice(comma + 1) : '';
    }

    function getPngBase64() {
        var dataUrl;
        if (typeof originalExport === 'function') {
            dataUrl = originalExport.call(window);
        } else {
            dataUrl = createFlattenedCanvas().toDataURL('image/png');
        }

        if (!/^data:image\/png;base64,/i.test(String(dataUrl || ''))) {
            dataUrl = createFlattenedCanvas().toDataURL('image/png');
        }
        return dataUrlToBase64(dataUrl);
    }

    function bytesToBase64(bytes) {
        var binary = '';
        var chunkSize = 0x8000;
        var offset;
        for (offset = 0; offset < bytes.length; offset += chunkSize) {
            binary += String.fromCharCode.apply(
                null,
                bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length))
            );
        }
        return window.btoa(binary);
    }

    function getTgaBase64() {
        var flattened = createFlattenedCanvas();
        var context = flattened.getContext('2d');
        var imageData = context.getImageData(0, 0, flattened.width, flattened.height);
        var width = flattened.width;
        var height = flattened.height;

        if (width > 65535 || height > 65535) {
            throw new Error('TGA dimensions exceed the supported 16-bit range.');
        }

        /* Uncompressed 32-bit TGA, top-left origin, BGRA pixel order. */
        var headerSize = 18;
        var bytes = new Uint8Array(headerSize + (width * height * 4));
        bytes[0] = 0;                 // Image ID length
        bytes[1] = 0;                 // No color map
        bytes[2] = 2;                 // Uncompressed true-color image
        bytes[12] = width & 255;
        bytes[13] = (width >> 8) & 255;
        bytes[14] = height & 255;
        bytes[15] = (height >> 8) & 255;
        bytes[16] = 32;               // 32 bits per pixel
        bytes[17] = 0x28;             // Top-left origin + 8 alpha bits

        var source = imageData.data;
        var target = headerSize;
        var i;
        for (i = 0; i < source.length; i += 4) {
            bytes[target++] = source[i + 2]; // Blue
            bytes[target++] = source[i + 1]; // Green
            bytes[target++] = source[i];     // Red
            bytes[target++] = source[i + 3]; // Alpha
        }

        return bytesToBase64(bytes);
    }

    function clearCanvasForMemo() {
        if (typeof originalClear === 'function') {
            originalClear.call(window);
            return;
        }

        var drawingCanvas = getDrawingCanvas();
        var context = drawingCanvas && drawingCanvas.getContext('2d');
        if (context) context.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    }

    function open(reset) {
        if (typeof originalOpenPanel !== 'function') {
            throw new Error('Makiiverse drawing window is unavailable.');
        }

        if (reset === true) clearCanvasForMemo();

        state.isOpen = true;
        state.isFinished = false;
        state.openedAt = Date.now();

        originalOpenPanel.call(window);
        return true;
    }

    function markFinished() {
        state.isOpen = false;
        state.isFinished = true;
    }

    function reset() {
        clearCanvasForMemo();
        return true;
    }

    function openWithImage(imageSource) {
        /* Grape's original signature is undocumented. This web
           adapter accepts an optional image URL/data URL as a
           useful extension; with no argument it reopens the
           current drawing without clearing it. */
        if (!imageSource) return open(false);

        return new Promise(function (resolve, reject) {
            var image = new Image();
            image.onload = function () {
                var drawingCanvas = getDrawingCanvas();
                var context = drawingCanvas && drawingCanvas.getContext('2d');
                if (!context) {
                    reject(new Error('Makiiverse drawing canvas is unavailable.'));
                    return;
                }

                context.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
                var scale = Math.min(
                    drawingCanvas.width / image.width,
                    drawingCanvas.height / image.height
                );
                var drawWidth = image.width * scale;
                var drawHeight = image.height * scale;
                context.drawImage(
                    image,
                    (drawingCanvas.width - drawWidth) / 2,
                    (drawingCanvas.height - drawHeight) / 2,
                    drawWidth,
                    drawHeight
                );

                try {
                    open(false);
                    resolve(true);
                } catch (error) {
                    reject(error);
                }
            };
            image.onerror = function () {
                reject(new Error('The supplied image could not be loaded.'));
            };
            image.src = String(imageSource);
        });
    }

    var webMemo = {
        open: open,
        openWithImage: openWithImage,
        reset: reset,
        /* The source archive documents setStamp(), but does not
           expose its argument format or call it in the composer.
           Return false rather than guessing Nintendo's semantics. */
        setStamp: function () {
            return false;
        },
        /* Matches Grape's polling flow: false while the drawing
           panel is open, true once it has been accepted/cancelled. */
        isFinish: function () {
            return state.isFinished;
        },
        /* false -> PNG base64; true -> TGA base64, as documented. */
        getImage: function (isTga) {
            return isTga ? getTgaBase64() : getPngBase64();
        }
    };

    window.wiiuMemo = webMemo;

    /* Route Makiiverse's existing Draw tab through the API facade. */
    window.abrirVentanaDibujo = function () {
        return webMemo.open(false);
    };

    if (typeof originalAccept === 'function') {
        window.aceptarVentanaDibujo = function () {
            var result;
            try {
                result = originalAccept.apply(this, arguments);
            } finally {
                markFinished();
            }
            return result;
        };
    }

    if (typeof originalCancel === 'function') {
        window.cancelarVentanaDibujo = function () {
            var result;
            try {
                result = originalCancel.apply(this, arguments);
            } finally {
                markFinished();
            }
            return result;
        };
    }

    if (typeof originalCloseComposer === 'function') {
        window.cerrarModalPostGeneral = function () {
            var result = originalCloseComposer.apply(this, arguments);
            markFinished();
            return result;
        };
    }

    /* Keep the existing Firebase post pipeline unchanged: it still
       receives a normal PNG data URL. The API exposes raw base64. */
    window.exportarDibujoPost = function () {
        var base64 = webMemo.getImage(false);
        return base64 ? 'data:image/png;base64,' + base64 : '';
    };

    window.__makiiverseMemoWebAdapterInstalled = true;
    window.__makiiverseMemoAdapterInfo = {
        mode: 'web-canvas-polyfill',
        source: 'Grape wiiuMemo API behavior adapted to Makiiverse HTML Canvas',
        methods: ['open', 'openWithImage', 'reset', 'setStamp', 'isFinish', 'getImage'],
        imageFormats: { 'getImage(false)': 'PNG base64', 'getImage(true)': 'TGA base64' },
        setStampSupported: false
    };

    console.info('[Makiiverse Memo] Web-compatible wiiuMemo adapter installed.');
})(window, document);
