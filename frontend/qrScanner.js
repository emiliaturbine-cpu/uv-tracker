// qrScanner.js - Управление QR-сканером

const QrScannerManager = {
    scanner: null,
    isActive: false,
    containerId: null,
    onSuccess: null,
    onError: null,

    init(containerId, onSuccess, onError) {
        this.containerId = containerId;
        this.onSuccess = onSuccess || this.defaultOnSuccess;
        this.onError = onError || this.defaultOnError;
    },

    async start() {
        const container = document.getElementById(this.containerId);
        if (!container) {
            console.error('Контейнер не найден:', this.containerId);
            if (window.showToast) window.showToast('Контейнер сканера не найден', 'error');
            return false;
        }

        if (this.scanner && this.isActive) {
            console.log('Сканер уже работает');
            return true;
        }

        try {
            await this.loadLibrary();

            // Очищаем контейнер перед созданием нового сканера
            container.innerHTML = '';

            this.scanner = new Html5Qrcode(this.containerId);

            const config = {
                fps: 10,
                qrbox: { width: 250, height: 250 },
                aspectRatio: 1.0
            };

            await this.scanner.start(
                { facingMode: "environment" },
                config,
                (qrCode) => this.handleSuccess(qrCode),
                (error) => this.handleError(error)
            );

            this.isActive = true;
            console.log('Сканер запущен');

            // Обновляем состояние кнопок
            const startBtn = document.getElementById('startScannerBtn');
            const stopBtn = document.getElementById('stopScannerBtn');
            if (startBtn) startBtn.disabled = true;
            if (stopBtn) stopBtn.disabled = false;

            return true;

        } catch (err) {
            console.error('Ошибка запуска сканера:', err);
            this.handleError(err);
            return false;
        }
    },

    async stop() {
        if (this.scanner && this.isActive) {
            try {
                await this.scanner.stop();
                this.isActive = false;
                console.log('Сканер остановлен');

                // Обновляем состояние кнопок
                const startBtn = document.getElementById('startScannerBtn');
                const stopBtn = document.getElementById('stopScannerBtn');
                if (startBtn) startBtn.disabled = false;
                if (stopBtn) stopBtn.disabled = true;

                return true;
            } catch (err) {
                console.error('Ошибка остановки:', err);
                return false;
            }
        }
        return true;
    },

    loadLibrary() {
        return new Promise((resolve, reject) => {
            if (typeof Html5Qrcode !== 'undefined') {
                resolve();
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Не удалось загрузить библиотеку сканера'));
            document.head.appendChild(script);
        });
    },

    handleSuccess(qrCode) {
        console.log('QR отсканирован:', qrCode);
        if (this.onSuccess) this.onSuccess(qrCode);
    },

    handleError(error) {
        if (this.onError) this.onError(error);
    },

    defaultOnSuccess(qrCode) {
        if (window.showToast) window.showToast('✅ QR-код распознан!', 'success');
    },

    defaultOnError(error) {
        console.warn('Ошибка сканирования:', error);
    }
};

// Глобальный доступ
window.QrScannerManager = QrScannerManager;