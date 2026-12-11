import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, query, where, doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyDoVnxkHuyFmrXUqizmPT4d7DuLUi8hgKQ",
    authDomain: "christmas-tree-database.firebaseapp.com",
    projectId: "christmas-tree-database",
    storageBucket: "christmas-tree-database.firebasestorage.app",
    messagingSenderId: "939173000473",
    appId: "1:939173000473:web:abd1f244d73e4dc7bbc188",
    measurementId: "G-84L868KLD4"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const UNLOCK_DATE = new Date("2027-01-01T00:00:00");
const FORCE_LOCK_FOR_TEST = false;

const urlParams = new URLSearchParams(window.location.search);
let currentTreeId = urlParams.get('tree') || 'varsayilan-agac';
let selectedImg = "noelcatdeco1.png";
let countdownInterval = null;
let currentOrnaments = [];

function isMessagesUnlocked() {
    if (FORCE_LOCK_FOR_TEST) return false;
    return new Date() >= UNLOCK_DATE;
}

function formatRemainingTime() {
    const diff = UNLOCK_DATE - new Date();
    if (diff <= 0) return "Açıldı!";

    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return `⏳ ${days} gün ${hours} sa ${minutes} dk ${seconds} sn kaldı`;
}

async function init() {
    await loadTreeInfo();
    await loadOrnaments();
    setupEventListeners();
}

async function loadTreeInfo() {
    const titleEl = document.getElementById('tree-owner-title');
    if (currentTreeId === 'varsayilan-agac') {
        titleEl.innerText = "🎄 Sümeyye'nin Yılbaşı Ağacı";
        return;
    }

    const treeRef = doc(db, "trees", currentTreeId);
    const treeSnap = await getDoc(treeRef);

    if (treeSnap.exists()) {
        titleEl.innerText = `🎄 ${treeSnap.data().ownerName}'in Yılbaşı Ağacı`;
    } else {
        titleEl.innerText = "🎄 Yılbaşı Ağacı";
    }
}

async function loadOrnaments() {
    const layer = document.getElementById('ornaments-layer');
    layer.innerHTML = "";
    currentOrnaments = [];

    const q = query(collection(db, "messages"), where("treeId", "==", currentTreeId));
    const querySnapshot = await getDocs(q);

    querySnapshot.forEach((doc) => {
        const data = doc.data();
        currentOrnaments.push({ x: data.posX, y: data.posY });
        createOrnamentElement(data);
    });
}

function openReadModal(data) {
    const modal = document.getElementById('read-msg-modal');
    const lockedView = document.getElementById('locked-view');
    const unlockedView = document.getElementById('unlocked-view');
    const countdownEl = document.getElementById('countdown-display');
    const readTextEl = document.getElementById('read-text');

    document.getElementById('read-icon-img').src = data.img;
    document.getElementById('read-sender').innerText = `${data.sender} diyor ki:`;

    if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
    }

    if (!isMessagesUnlocked()) {
        readTextEl.innerText = "";
        unlockedView.classList.add('hidden');
        lockedView.classList.remove('hidden');

        const updateCountdown = () => {
            countdownEl.innerText = formatRemainingTime();
        };
        updateCountdown();
        countdownInterval = setInterval(updateCountdown, 1000);
    } else {
        lockedView.classList.add('hidden');
        unlockedView.classList.remove('hidden');
        readTextEl.innerText = data.message;
    }

    modal.classList.remove('hidden');
}

function createOrnamentElement(data) {
    const layer = document.getElementById('ornaments-layer');
    const item = document.createElement('div');
    item.className = 'ornament-item';

    item.style.left = `${data.posX}%`;
    item.style.top = `${data.posY}%`;

    item.innerHTML = `
        <img src="${data.img}" class="ornament-img" alt="Süs">
        <span class="ornament-name">${data.sender}</span>
    `;

    item.addEventListener('click', () => openReadModal(data));

    layer.appendChild(item);
}

function getRandomTreePosition(minDistance = 11, maxAttempts = 25) {
    const pickCandidate = () => {
        const y = Math.floor(Math.random() * 56) + 23;
        const maxSpread = (y / 100) * 25;
        const minX = 50 - maxSpread;
        const maxX = 50 + maxSpread;
        const x = Math.floor(Math.random() * (maxX - minX)) + minX;
        return { x, y };
    };

    let bestCandidate = pickCandidate();
    let bestMinDist = -1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const candidate = pickCandidate();

        if (currentOrnaments.length === 0) {
            return candidate;
        }

        const nearestDist = Math.min(
            ...currentOrnaments.map(pos => Math.hypot(candidate.x - pos.x, candidate.y - pos.y))
        );

        if (nearestDist >= minDistance) {
            return candidate;
        }

        if (nearestDist > bestMinDist) {
            bestMinDist = nearestDist;
            bestCandidate = candidate;
        }
    }

    return bestCandidate;
}

function setupEventListeners() {
    document.getElementById('open-msg-modal-btn').onclick = () => document.getElementById('add-msg-modal').classList.remove('hidden');
    document.getElementById('create-new-tree-btn').onclick = () => document.getElementById('new-tree-modal').classList.remove('hidden');

    document.querySelectorAll('.close-btn').forEach(btn => {
        btn.onclick = () => {
            const modalId = btn.getAttribute('data-close');
            document.getElementById(modalId).classList.add('hidden');
            if (modalId === 'read-msg-modal' && countdownInterval) {
                clearInterval(countdownInterval);
                countdownInterval = null;
            }
        };
    });

    document.querySelectorAll('.opt').forEach(opt => {
        opt.onclick = () => {
            document.querySelectorAll('.opt').forEach(o => o.classList.remove('selected'));
            opt.classList.add('selected');
            selectedImg = opt.getAttribute('data-img');
        };
    });

    document.getElementById('submit-msg-btn').onclick = async () => {
        const sender = document.getElementById('sender-name').value.trim();
        const message = document.getElementById('sender-message').value.trim();

        if (!sender || !message) return alert("Lütfen ismini ve mesajını yaz!");

        const pos = getRandomTreePosition();

        await addDoc(collection(db, "messages"), {
            treeId: currentTreeId,
            sender: sender,
            message: message,
            img: selectedImg,
            posX: pos.x,
            posY: pos.y,
            createdAt: new Date()
        });

        document.getElementById('sender-name').value = "";
        document.getElementById('sender-message').value = "";
        document.getElementById('add-msg-modal').classList.add('hidden');
        loadOrnaments();
    };

    document.getElementById('generate-tree-btn').onclick = async () => {
        const ownerName = document.getElementById('new-owner-name').value.trim();
        if (!ownerName) return alert("Lütfen ismini yaz!");

        const slug = ownerName.toLowerCase().replace(/[^a-z0-9]/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);

        await setDoc(doc(db, "trees", slug), {
            ownerName: ownerName,
            createdAt: new Date()
        });

        window.location.href = `${window.location.pathname}?tree=${slug}`;
    };
}

init();