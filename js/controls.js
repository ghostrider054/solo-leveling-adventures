
import * as THREE from "three";

// ==========================================
// ISLAND MONARCH 3D - FIRST PERSON CONTROLS
// ==========================================

export function createControls(camera) {

    const keys = {};

    let yaw = 0;
    let pitch = 0;

    const sensitivity = 0.002;

    let pointerLocked = false;

    // ======================================
    // KEYBOARD INPUT
    // ======================================

    window.addEventListener("keydown", (event) => {
        keys[event.code] = true;

        // Prevent browser scrolling
        if (
            event.code === "Space" ||
            event.code.startsWith("Arrow")
        ) {
            event.preventDefault();
        }
    });

    window.addEventListener("keyup", (event) => {
        keys[event.code] = false;
    });

    // ======================================
    // MOUSE LOOK
    // ======================================

    document.addEventListener("pointerlockchange", () => {

        pointerLocked =
            document.pointerLockElement ===
            document.getElementById("gameContainer")
                ?.querySelector("canvas");
    });

    document.addEventListener("mousemove", (event) => {

        if (!pointerLocked) return;

        yaw -= event.movementX * sensitivity;
        pitch -= event.movementY * sensitivity;

        // Limit vertical camera rotation
        pitch = THREE.MathUtils.clamp(
            pitch,
            -Math.PI / 2 + 0.05,
            Math.PI / 2 - 0.05
        );

        camera.rotation.order = "YXZ";
        camera.rotation.y = yaw;
        camera.rotation.x = pitch;
    });

    // ======================================
    // POINTER LOCK
    // ======================================

    function lockPointer() {

        const canvas = document.querySelector(
            "#gameContainer canvas"
        );

        if (canvas) {
            canvas.requestPointerLock();
        }
    }
    function togglePointerLock() {
        const canvas = document.querySelector("#gameContainer canvas");
        if (!canvas) return;
        if (document.pointerLockElement === canvas) {
            document.exitPointerLock();
        } 
        else {
            canvas.requestPointerLock();
        }
    }

window.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;

  if (e.key === "Shift") {
    togglePointerLock();
  }
});

    // ======================================
    // INPUT DATA
    // ======================================

    function getInput() {

        return {
            forward: keys["KeyW"] || keys["ArrowUp"],
            backward: keys["KeyS"] || keys["ArrowDown"],

            left: keys["KeyA"] || keys["ArrowLeft"],
            right: keys["KeyD"] || keys["ArrowRight"],

            sprint: keys["ShiftLeft"] || keys["ShiftRight"],

            jump: keys["Space"]
        };
    }

    // ======================================
    // PUBLIC CONTROLS API
    // ======================================

    return {
        getInput,
        lockPointer,

        isPointerLocked: () => pointerLocked
    };
}
