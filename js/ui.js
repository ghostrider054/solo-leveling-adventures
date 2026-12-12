
import * as THREE from "three";

// ==========================================
// ISLAND MONARCH 3D - USER INTERFACE
// ==========================================

export function createUI() {

    const messageElement = document.getElementById("message");

    let messageTimeout = null;
    let mapVisible = false;

    // ======================================
    // CREATE WORLD MAP
    // ======================================

    const map = document.createElement("div");

    map.id = "worldMap";

    map.style.cssText = `
        display: none;
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: min(85vw, 700px);
        height: min(80vh, 650px);
        background: rgba(2, 6, 23, 0.97);
        border: 2px solid #60a5fa;
        border-radius: 12px;
        z-index: 20;
        padding: 20px;
        color: white;
        box-shadow: 0 0 40px rgba(37, 99, 235, 0.4);
    `;

    map.innerHTML = `
        <h2 style="
            text-align:center;
            color:#60a5fa;
            letter-spacing:4px;
            margin-bottom:15px;
        ">
            HUNTER WORLD MAP
        </h2>

        <div id="mapCanvasContainer" style="
            position:relative;
            width:100%;
            height:calc(100% - 75px);
            overflow:hidden;
            border:1px solid #475569;
            background:#0f172a;
            border-radius:8px;
        ">
            <canvas id="mapCanvas" style="
                width:100%;
                height:100%;
                display:block;
            "></canvas>
        </div>

        <p style="
            text-align:center;
            margin-top:12px;
            color:#94a3b8;
            font-size:12px;
        ">
            PRESS M OR ESC TO CLOSE
        </p>
    `;

    document.body.appendChild(map);

    // ======================================
    // DRAW MAP
    // ======================================

    function drawMap() {

        const canvas = document.getElementById("mapCanvas");

        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();

        const width = Math.max(1, rect.width);
        const height = Math.max(1, rect.height);

        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);

        const ctx = canvas.getContext("2d");

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const centerX = width / 2;
        const centerY = height / 2;

        const scale = Math.min(width, height) / 1100;

        // Background
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, width, height);

        // Island
        ctx.beginPath();
        ctx.arc(
            centerX,
            centerY,
            540 * scale,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = "#365d3d";
        ctx.fill();

        // Regions
        const regions = [
            {
                x: 0,
                z: 0,
                color: "#64748b",
                name: "HUNTER CITY"
            },
            {
                x: -230,
                z: 0,
                color: "#166534",
                name: "FOREST"
            },
            {
                x: 0,
                z: -230,
                color: "#64748b",
                name: "MOUNTAIN"
            },
            {
                x: 230,
                z: 0,
                color: "#b45309",
                name: "DESERT"
            },
            {
                x: 0,
                z: 230,
                color: "#bfdbfe",
                name: "FROZEN"
            },
            {
                x: 230,
                z: 230,
                color: "#581c87",
                name: "FORBIDDEN"
            }
        ];

        for (const region of regions) {

            const x = centerX + region.x * scale;
            const y = centerY + region.z * scale;

            ctx.beginPath();

            ctx.arc(
                x,
                y,
                145 * scale,
                0,
                Math.PI * 2
            );

            ctx.fillStyle = region.color;
            ctx.globalAlpha = 0.85;
            ctx.fill();
            ctx.globalAlpha = 1;

            ctx.strokeStyle = "#facc15";
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 10px Arial";
            ctx.textAlign = "center";

            ctx.fillText(
                region.name,
                x,
                y + 4
            );
        }

        // Player marker
        ctx.beginPath();
        ctx.arc(centerX, centerY, 5, 0, Math.PI * 2);

        ctx.fillStyle = "#facc15";
        ctx.fill();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    // ======================================
    // MAP VISIBILITY
    // ======================================

    function toggleMap() {

        mapVisible = !mapVisible;

        map.style.display = mapVisible
            ? "block"
            : "none";

        if (mapVisible) {
            drawMap();
            document.exitPointerLock?.();
        }
    }

    // ======================================
    // MESSAGE SYSTEM
    // ======================================

    function showMessage(message, duration = 3000) {

        if (!messageElement) return;

        messageElement.textContent = message;
        messageElement.style.opacity = "1";

        clearTimeout(messageTimeout);

        messageTimeout = setTimeout(() => {
            messageElement.style.opacity = "0";
        }, duration);
    }

    // ======================================
    // HUD UPDATE
    // ======================================

    function update(stats) {

        if (!stats) return;

        const level = document.getElementById("level");
        const rank = document.getElementById("rank");

        const hpBar = document.getElementById("hpBar");
        const manaBar = document.getElementById("manaBar");

        if (level) {
            level.textContent = stats.level;
        }

        if (rank) {
            rank.textContent = stats.rank;
        }

        if (hpBar) {

            const hpPercentage =
                (stats.hp / stats.maxHp) * 100;

            hpBar.style.width =
                `${THREE.MathUtils.clamp(hpPercentage, 0, 100)}%`;
        }

        if (manaBar) {

            const manaPercentage =
                (stats.mana / stats.maxMana) * 100;

            manaBar.style.width =
                `${THREE.MathUtils.clamp(manaPercentage, 0, 100)}%`;
        }
    }

    // ======================================
    // ESCAPE KEY
    // ======================================

    window.addEventListener("keydown", (event) => {

        if (event.code === "Escape" && mapVisible) {

            mapVisible = false;
            map.style.display = "none";
        }
    });

    // ======================================
    // PUBLIC UI API
    // ======================================

    return {
        update,
        showMessage,
        toggleMap,
        drawMap,

        isMapVisible: () => mapVisible
    };
}
