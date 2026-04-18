// uvManager.js - Управление UV-метками с генератором 4-значного кода (цифры + латиница)

const UvManager = {
    currentItem: null,
    modal: null,
    onUvConfirmed: null,
    currentCode: null,
    generatedCodes: new Set(), // Хранилище уже сгенерированных кодов

    // Символы для генерации (цифры + заглавные латинские буквы, исключая похожие)
    characters: 'ABCDEFGHJKLMNPQRSTUVWXYZ123456789',
    // Исключены: 0, O, I (чтобы не путать с цифрами)

    init() {
        this.createModal();
        this.bindEvents();
    },

    // Генерация случайного 4-значного кода из цифр и букв
    generateCode() {
        let code;
        let attempts = 0;
        const maxAttempts = 100;
        const codeLength = 4;

        do {
            code = '';
            for (let i = 0; i < codeLength; i++) {
                const randomIndex = Math.floor(Math.random() * this.characters.length);
                code += this.characters[randomIndex];
            }
            attempts++;

            // Если все комбинации исчерпаны (маловероятно), сбрасываем Set
            if (attempts > maxAttempts) {
                this.generatedCodes.clear();
                code = '';
                for (let i = 0; i < codeLength; i++) {
                    const randomIndex = Math.floor(Math.random() * this.characters.length);
                    code += this.characters[randomIndex];
                }
                break;
            }
        } while (this.generatedCodes.has(code));

        this.generatedCodes.add(code);
        return code;
    },

    // Обновление отображаемого кода
    updateDisplay() {
        const display = document.getElementById('uvCodeDisplay');
        if (display) {
            // Разбиваем код на символы для красивого отображения с пробелами
            const formattedCode = this.currentCode ? this.currentCode.split('').join(' ') : '- - - -';
            display.textContent = formattedCode;
        }
    },

    createModal() {
        // Создаём модальное окно, если его нет
        if (document.getElementById('uvModal')) return;

        const modalHtml = `
            <div id="uvModal" class="fixed inset-0 bg-black bg-opacity-50 hidden items-center justify-center z-50">
                <div class="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl">
                    <h3 class="text-xl font-bold mb-4 text-center">🔦 UV-метка</h3>
                    
                    <p class="text-center text-gray-500 text-xs mb-3">
                        Нанесите указанную метку на вещь<br>
                        (латинские буквы и цифры)
                    </p>
                    
                    <div class="text-center mb-4">
                        <div id="uvCodeDisplay" class="text-4xl font-mono font-bold tracking-wider bg-gray-100 p-4 rounded-lg inline-block mx-auto">
                            - - - -
                        </div>
                    </div>
                    
                    <div class="flex flex-row gap-2 justify-center">
                        <button id="uvConfirmBtn" class="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold text-sm hover:bg-green-700 transition" title="Сохранить эту метку для вещи">
                            ✅
                        </button>
                        <button id="uvRegenerateBtn" class="bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold text-sm hover:bg-blue-700 transition" title="Сгенерировать новую метку">
                            🔄
                        </button>
                        <button id="uvCancelBtn" class="bg-gray-300 text-gray-700 px-4 py-2 rounded-lg font-semibold text-sm hover:bg-gray-400 transition" title="Отмена">
                            ✕
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.modal = document.getElementById('uvModal');

        const cancelBtn = document.getElementById('uvCancelBtn');
        const confirmBtn = document.getElementById('uvConfirmBtn');
        const regenerateBtn = document.getElementById('uvRegenerateBtn');

        if (cancelBtn) cancelBtn.onclick = () => this.closeModal();
        if (confirmBtn) confirmBtn.onclick = () => this.confirmUv();
        if (regenerateBtn) regenerateBtn.onclick = () => this.regenerateCode();
    },

    bindEvents() {
        // Закрытие по клику на оверлей
        if (this.modal) {
            this.modal.addEventListener('click', (e) => {
                if (e.target === this.modal) this.closeModal();
            });
        }
    },

    regenerateCode() {
        this.currentCode = this.generateCode();
        this.updateDisplay();
    },

    openUvModal(itemName, itemId = null) {
        this.currentItem = { name: itemName, id: itemId };
        this.currentCode = this.generateCode();
        this.updateDisplay();

        if (this.modal) {
            this.modal.classList.remove('hidden');
            this.modal.classList.add('flex');
        }
    },

    closeModal() {
        if (this.modal) {
            this.modal.classList.add('hidden');
            this.modal.classList.remove('flex');
            this.currentItem = null;
        }
    },

    async confirmUv() {
        if (!this.currentCode) {
            if (window.showToast) window.showToast('Ошибка: метка не сгенерирована', 'error');
            return;
        }

        if (this.currentItem && this.onUvConfirmed) {
            await this.onUvConfirmed(this.currentItem, this.currentCode);
        }

        this.closeModal();
    },

    async verifyUvTag(itemId, qrCode, onComplete) {
        // Здесь можно добавить логику проверки UV-метки
        if (onComplete) {
            const fakeData = { id: itemId, name: 'Загрузка...', last_location: null, last_seen: null };
            onComplete(fakeData);
        }
    },

    setOnUvConfirmed(callback) {
        this.onUvConfirmed = callback;
    }
};

// Глобальный доступ
window.UvManager = UvManager;