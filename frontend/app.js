// app.js - UV-Tracker (финальная стабильная версия)

const API_URL = `http://${window.location.hostname}:3001/api`;
const USER_ID = 1;

let pendingItemName = null;
let currentUvCode = null;

// Генерация UV-кода (4 символа, буквы + цифры)
function generateUvCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ123456789';
    let code = '';
    for (let i = 0; i < 4; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
}

// Тестовые координаты (заглушка геолокации)
function getTestLocation() {
    return { lat: 55.751244, lng: 37.618423 };
}

async function requestGeolocation() {
    return getTestLocation();
}

// ========== ИСТОРИЯ ==========
window.showHistory = async function (itemId, itemName) {
    try {
        const res = await fetch(`${API_URL}/items/${itemId}/history`);
        if (!res.ok) throw new Error();
        const history = await res.json();
        if (!history.length) {
            showToast('📭 История пуста', 'info');
            return;
        }
        const lastFive = history.slice(0, 5);
        let message = '📜 ПОСЛЕДНИЕ 5 МЕСТ\n\n';
        lastFive.forEach((h, i) => {
            const date = new Date(h.scanned_at).toLocaleString();
            message += `${i + 1}. 📍 ${h.location}\n   🕐 ${date}\n\n`;
        });
        alert(message);
    } catch (e) {
        showToast('❌ Ошибка загрузки истории', 'error');
    }
};

// ========== ПРОСМОТР QR ==========
function closeQrModal() {
    const qrModal = document.getElementById('qrViewModal');
    if (qrModal) {
        qrModal.classList.add('hidden');
        qrModal.classList.remove('flex');
    }
}

window.showItemQr = async function (itemId, itemName) {
    try {
        const res = await fetch(`${API_URL}/items/${USER_ID}`);
        if (!res.ok) throw new Error();
        const items = await res.json();
        const item = items.find(i => i.id === itemId);
        if (!item || !item.qr_code) {
            showToast('❌ QR-код не найден', 'error');
            return;
        }
        const qrModal = document.getElementById('qrViewModal');
        const qrCodeDiv = document.getElementById('qrViewCode');
        const qrTitle = document.getElementById('qrViewTitle');
        if (qrModal && qrCodeDiv && qrTitle) {
            qrTitle.textContent = `QR-код: ${item.name}`;
            qrCodeDiv.innerHTML = '';
            new QRCode(qrCodeDiv, { text: item.qr_code, width: 250, height: 250 });
            qrModal.classList.remove('hidden');
            qrModal.classList.add('flex');
            // Закрытие по клику на фон
            qrModal.onclick = (e) => {
                if (e.target === qrModal) closeQrModal();
            };
        }
    } catch (e) {
        console.error(e);
        showToast('❌ Ошибка загрузки QR', 'error');
    }
};

// ========== ДОБАВЛЕНИЕ ВЕЩИ ==========
function openUvModal() {
    const name = document.getElementById('itemName').value.trim();
    if (!name) {
        showToast('Введите название вещи', 'error');
        return;
    }
    pendingItemName = name;
    currentUvCode = generateUvCode();
    updateUvDisplay();
    const modal = document.getElementById('uvModal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
}

async function confirmUvAndSave() {
    if (!pendingItemName || !currentUvCode) return;
    const contact = prompt('Оставьте контакт для связи (телефон или Telegram):', '');
    const pos = await requestGeolocation();
    const locationString = `${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)}`;
    await addItem(pendingItemName, currentUvCode, locationString, contact);
    closeUvModal();
}

async function addItem(name, uvTag, initialLocation, contact) {
    showToast('Добавление...', 'info');
    try {
        const res = await fetch(`${API_URL}/items`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: USER_ID, name, uv_tag: uvTag, contact: contact || null })
        });
        if (!res.ok) throw new Error('Ошибка сервера');
        const data = await res.json();
        if (initialLocation) {
            await fetch(`${API_URL}/items/${data.id}/location`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ location: initialLocation })
            });
        }
        const qrcodeDiv = document.getElementById('qrcode');
        qrcodeDiv.innerHTML = '';
        new QRCode(qrcodeDiv, { text: data.qr_code, width: 200, height: 200 });
        document.getElementById('qrResult').classList.remove('hidden');
        document.getElementById('itemName').value = '';
        showToast(`✅ "${name}" добавлена (UV: ${uvTag})`, 'success');
        loadItems();
    } catch (e) {
        console.error(e);
        showToast('❌ Ошибка при добавлении', 'error');
    }
}

// ========== ЗАГРУЗКА СПИСКА ==========
async function loadItems() {
    const container = document.getElementById('itemsList');
    if (!container) return;
    container.innerHTML = '<div class="text-center text-gray-500">⏳ Загрузка...</div>';
    try {
        const res = await fetch(`${API_URL}/items/${USER_ID}`);
        if (!res.ok) throw new Error('Ошибка загрузки');
        const items = await res.json();
        if (!items || items.length === 0) {
            container.innerHTML = '<div class="text-center text-gray-500">📭 Нет вещей. Добавьте первую!</div>';
            return;
        }
        container.innerHTML = items.map(item => `
            <div class="border rounded-lg p-3 bg-white shadow-sm mb-2">
                <div class="flex justify-between items-start">
                    <div>
                        <div class="font-bold">${escapeHtml(item.name)}</div>
                        <div class="text-xs text-gray-400 font-mono">🆔 ${item.qr_code}</div>
                        <div class="text-sm text-gray-600">🔐 UV: ${escapeHtml(item.uv_tag) || '—'}</div>
                        <div class="text-sm text-gray-600">📍 ${item.last_location || 'тестовые координаты'}</div>
                        <div class="text-xs text-gray-400">🕐 ${item.last_seen ? new Date(item.last_seen).toLocaleString() : 'никогда'}</div>
                    </div>
                    <div class="flex gap-2">
                        <button onclick="showItemQr(${item.id}, '${escapeHtml(item.name)}')" class="bg-purple-500 text-white px-2 py-1 rounded text-sm" title="Показать QR-код">📱</button>
                        <button onclick="updateLocation(${item.id})" class="bg-green-500 text-white px-2 py-1 rounded text-sm" title="Обновить локацию">📍</button>
                        <button onclick="showHistory(${item.id}, '${escapeHtml(item.name)}')" class="bg-gray-500 text-white px-2 py-1 rounded text-sm" title="История перемещений">📜</button>
                        <button onclick="deleteItem(${item.id})" class="bg-red-500 text-white px-2 py-1 rounded text-sm" title="Удалить вещь">🗑️</button>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (e) {
        container.innerHTML = '<div class="text-center text-red-500">❌ Ошибка загрузки</div>';
    }
}

// ========== ОБНОВЛЕНИЕ ЛОКАЦИИ ==========
window.updateLocation = async function (id) {
    const pos = await requestGeolocation();
    const location = `${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)}`;
    try {
        const res = await fetch(`${API_URL}/items/${id}/location`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ location })
        });
        if (res.ok) {
            showToast('✅ Локация обновлена', 'success');
            loadItems();
        } else {
            throw new Error('Ошибка сервера');
        }
    } catch (e) {
        showToast('❌ Ошибка обновления', 'error');
    }
};

// ========== УДАЛЕНИЕ ==========
window.deleteItem = async function (id) {
    if (!confirm('Удалить вещь навсегда?')) return;
    try {
        const res = await fetch(`${API_URL}/items/${id}`, { method: 'DELETE' });
        if (res.ok) {
            showToast('✅ Вещь удалена', 'success');
            loadItems();
        } else {
            throw new Error('Ошибка сервера');
        }
    } catch (e) {
        showToast('❌ Ошибка удаления', 'error');
    }
};

// ========== РУЧНОЙ ПОИСК ==========
async function manualSearch() {
    const qr = document.getElementById('manualQrInput').value.trim();
    const resultDiv = document.getElementById('manualSearchResult');
    if (!qr) {
        resultDiv.innerHTML = '<p class="text-red-500">❌ Введите QR-код или название вещи</p>';
        return;
    }
    resultDiv.innerHTML = '<p class="text-gray-500">⏳ Поиск...</p>';
    try {
        const res = await fetch(`${API_URL}/items/find/${encodeURIComponent(qr)}`);
        if (res.ok) {
            const item = await res.json();
            let contactHtml = '';
            if (item.contact && item.contact.trim() !== '') {
                contactHtml = `<p class="text-blue-600 mt-2">📞 Контакт владельца: ${escapeHtml(item.contact)}</p>`;
            }
            resultDiv.innerHTML = `
                <div class="bg-green-50 border border-green-200 rounded-lg p-4">
                    <p class="font-bold text-green-700 text-lg">✅ ${escapeHtml(item.name)}</p>
                    <p class="text-sm text-gray-600 mt-1">🔐 UV: ${escapeHtml(item.uv_tag) || '—'}</p>
                    <p class="text-sm text-gray-600">📍 ${item.last_location || '—'}</p>
                    <p class="text-xs text-gray-400 mt-1">🆔 QR: ${item.qr_code}</p>
                    ${contactHtml}
                    <div class="flex flex-wrap gap-2 mt-3">
                        <button onclick="updateLocation(${item.id})" class="bg-blue-600 text-white px-3 py-1 rounded text-sm">📍 Обновить</button>
                        <button onclick="showHistory(${item.id}, '${escapeHtml(item.name)}')" class="bg-gray-600 text-white px-3 py-1 rounded text-sm">📜 История</button>
                        <button onclick="showItemQr(${item.id}, '${escapeHtml(item.name)}')" class="bg-purple-600 text-white px-3 py-1 rounded text-sm">📱 QR</button>
                    </div>
                </div>
            `;
        } else {
            resultDiv.innerHTML = '<p class="text-yellow-600">❌ Вещь не найдена</p>';
        }
    } catch (e) {
        resultDiv.innerHTML = '<p class="text-red-500">❌ Ошибка поиска</p>';
    }
}

// ========== МОДАЛЬНОЕ ОКНО UV ==========
function updateUvDisplay() {
    const display = document.getElementById('uvCodeDisplay');
    if (display && currentUvCode) {
        const formatted = currentUvCode.split('').join(' ');
        display.textContent = formatted;
    }
}

function closeUvModal() {
    const modal = document.getElementById('uvModal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
    pendingItemName = null;
    currentUvCode = null;
}

function regenerateUvCode() {
    currentUvCode = generateUvCode();
    updateUvDisplay();
}

// ========== УВЕДОМЛЕНИЯ ==========
function showToast(msg, type = 'info') {
    const colors = { success: 'bg-green-500', error: 'bg-red-500', info: 'bg-blue-500', warn: 'bg-yellow-500' };
    const toast = document.createElement('div');
    toast.className = `fixed top-4 left-1/2 transform -translate-x-1/2 px-4 py-2 rounded text-white z-50 shadow-lg ${colors[type]}`;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, m => m === '&' ? '&amp;' : (m === '<' ? '&lt;' : '&gt;'));
}

// ========== ПАНЕЛИ ==========
function showPanel(panel) {
    const panels = ['add', 'list'];
    panels.forEach(p => {
        const el = document.getElementById(`panel${p.charAt(0).toUpperCase() + p.slice(1)}`);
        if (el) el.classList.add('hidden');
    });
    document.getElementById(`panel${panel.charAt(0).toUpperCase() + panel.slice(1)}`).classList.remove('hidden');
    panels.forEach(p => {
        const tab = document.getElementById(`tab${p.charAt(0).toUpperCase() + p.slice(1)}`);
        if (tab) {
            tab.classList.remove('text-blue-600', 'border-b-2', 'border-blue-600');
            tab.classList.add('text-gray-600');
        }
    });
    const activeTab = document.getElementById(`tab${panel.charAt(0).toUpperCase() + panel.slice(1)}`);
    if (activeTab) {
        activeTab.classList.remove('text-gray-600');
        activeTab.classList.add('text-blue-600', 'border-b-2', 'border-blue-600');
    }
    if (panel === 'list') loadItems();
}

// ========== ЗАПУСК ==========
document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ UV-Tracker загружен');

    document.getElementById('saveItemBtn').onclick = openUvModal;
    document.getElementById('uvConfirmBtn').onclick = confirmUvAndSave;
    document.getElementById('uvRegenerateBtn').onclick = regenerateUvCode;
    document.getElementById('uvCancelBtn').onclick = closeUvModal;
    document.getElementById('manualSearchBtn').onclick = manualSearch;

    document.getElementById('tabAdd').onclick = () => showPanel('add');
    document.getElementById('tabList').onclick = () => showPanel('list');

    const closeQrBtn = document.getElementById('closeQrModal');
    if (closeQrBtn) closeQrBtn.onclick = closeQrModal;

    const closeHistoryBtn = document.getElementById('closeHistoryModal');
    if (closeHistoryBtn) closeHistoryBtn.onclick = () => {
        document.getElementById('historyModal').classList.add('hidden');
    };

    showPanel('add');
    loadItems();
});