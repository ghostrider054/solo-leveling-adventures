
import * as THREE from "three";

export function createMultiplayer(scene, player) {
    let socket = null;
    let connected = false;
    let roomCode = null;
    let playerId = null;
    let playerName = "Hunter";

    const remotePlayers = new Map();

    let movementTimer = 0;
    const MOVEMENT_INTERVAL = 0.05;

    let connectionStatus = "disconnected";
    let lastError = "";

    let serverUrl = "wss://solo-leveling-adventures.onrender.com/ws";
    // --------------------------------------------------
    // SHADOW HUNTER MATERIALS
    // --------------------------------------------------

    function createMaterials() {
        return {
            armour: new THREE.MeshStandardMaterial({
                color: 0x101321,
                roughness: 0.35,
                metalness: 0.65
            }),

            coat: new THREE.MeshStandardMaterial({
                color: 0x080b16,
                roughness: 0.8
            }),

            metal: new THREE.MeshStandardMaterial({
                color: 0x343750,
                metalness: 0.85,
                roughness: 0.25
            }),

            skin: new THREE.MeshStandardMaterial({
                color: 0xb98d79,
                roughness: 0.85
            }),

            hair: new THREE.MeshStandardMaterial({
                color: 0x080912,
                roughness: 0.6
            }),

            purple: new THREE.MeshStandardMaterial({
                color: 0x762aff,
                emissive: 0x5a12ff,
                emissiveIntensity: 2
            }),

            eye: new THREE.MeshStandardMaterial({
                color: 0xffffff,
                emissive: 0x9d45ff,
                emissiveIntensity: 4
            }),

            boot: new THREE.MeshStandardMaterial({
                color: 0x080a10,
                roughness: 0.55
            })
        };
    }

    // --------------------------------------------------
    // CREATE 3D PARTS
    // --------------------------------------------------

    function addPart(group, geometry, material, x, y, z) {
        const mesh = new THREE.Mesh(geometry, material);

        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        group.add(mesh);

        return mesh;
    }

    // --------------------------------------------------
    // HUNTER NAME LABEL
    // --------------------------------------------------

    function createNameLabel(name) {
        const canvas = document.createElement("canvas");

        canvas.width = 512;
        canvas.height = 128;

        const context = canvas.getContext("2d");

        context.fillStyle = "rgba(5, 5, 20, 0.85)";
        context.fillRect(15, 15, 482, 98);

        context.strokeStyle = "#963cff";
        context.lineWidth = 5;
        context.strokeRect(15, 15, 482, 98);

        context.font = "bold 43px Arial";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillStyle = "#ffffff";

        context.fillText(
            String(name || "Hunter").slice(0, 18),
            256,
            64
        );

        const texture = new THREE.CanvasTexture(canvas);

        const sprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: texture,
                transparent: true,
                depthWrite: false
            })
        );

        sprite.position.y = 3.15;
        sprite.scale.set(3.2, 0.8, 1);

        return sprite;
    }

    // --------------------------------------------------
    // SHADOW HUNTER CHARACTER
    // --------------------------------------------------

    function createPlayerAppearance(name) {
        const group = new THREE.Group();

        const materials = createMaterials();

        // BODY / CHEST ARMOUR
        addPart(
            group,
            new THREE.CapsuleGeometry(0.38, 0.75, 5, 10),
            materials.armour,
            0, 1.35, 0
        );

        // LONG DARK COAT
        addPart(
            group,
            new THREE.BoxGeometry(0.78, 0.85, 0.16),
            materials.coat,
            0, 0.85, 0.12
        );

        // COAT SIDE PANELS
        const leftCoat = addPart(
            group,
            new THREE.BoxGeometry(0.28, 0.95, 0.12),
            materials.coat,
            -0.29, 0.85, 0.1
        );

        const rightCoat = addPart(
            group,
            new THREE.BoxGeometry(0.28, 0.95, 0.12),
            materials.coat,
            0.29, 0.85, 0.1
        );

        leftCoat.rotation.z = 0.08;
        rightCoat.rotation.z = -0.08;

        // CHEST EMBLEM
        addPart(
            group,
            new THREE.OctahedronGeometry(0.12),
            materials.purple,
            0, 1.52, -0.37
        );

        // BELT
        addPart(
            group,
            new THREE.BoxGeometry(0.76, 0.12, 0.43),
            materials.metal,
            0, 0.98, 0
        );

        // BELT GEM
        addPart(
            group,
            new THREE.OctahedronGeometry(0.09),
            materials.purple,
            0, 0.99, -0.23
        );

        // HEAD
        addPart(
            group,
            new THREE.SphereGeometry(0.27, 20, 16),
            materials.skin,
            0, 2.12, 0
        );

        // DARK HAIR
        addPart(
            group,
            new THREE.SphereGeometry(0.29, 16, 12),
            materials.hair,
            0, 2.29, 0.015
        );

        // HAIR SPIKES
        for (let i = 0; i < 5; i++) {
            const spike = addPart(
                group,
                new THREE.ConeGeometry(0.09, 0.32, 6),
                materials.hair,
                -0.18 + i * 0.09,
                2.47,
                -0.04
            );

            spike.rotation.z = (i - 2) * 0.22;
        }

        // GLOWING EYES
        addPart(
            group,
            new THREE.SphereGeometry(0.045, 10, 8),
            materials.eye,
            -0.105, 2.16, -0.245
        );

        addPart(
            group,
            new THREE.SphereGeometry(0.045, 10, 8),
            materials.eye,
            0.105, 2.16, -0.245
        );

        // SHOULDER ARMOUR
        for (const side of [-1, 1]) {
            const shoulder = addPart(
                group,
                new THREE.SphereGeometry(0.25, 12, 10),
                materials.metal,
                side * 0.47, 1.72, 0
            );

            shoulder.scale.set(1.2, 0.8, 1);

            // UPPER ARMS
            addPart(
                group,
                new THREE.CapsuleGeometry(0.12, 0.43, 4, 8),
                materials.armour,
                side * 0.52, 1.35, 0
            );

            // FOREARMS
            addPart(
                group,
                new THREE.CapsuleGeometry(0.11, 0.35, 4, 8),
                materials.metal,
                side * 0.56, 0.99, -0.02
            );

            // GLOVES
            addPart(
                group,
                new THREE.SphereGeometry(0.13, 12, 10),
                materials.boot,
                side * 0.56, 0.77, -0.02
            );

            // LEGS
            addPart(
                group,
                new THREE.CapsuleGeometry(0.15, 0.43, 4, 8),
                materials.armour,
                side * 0.19, 0.38, 0
            );

            // BOOTS
            addPart(
                group,
                new THREE.BoxGeometry(0.29, 0.2, 0.42),
                materials.boot,
                side * 0.19, 0.12, -0.07
            );

            // BOOT METAL DETAIL
            addPart(
                group,
                new THREE.BoxGeometry(0.3, 0.06, 0.08),
                materials.metal,
                side * 0.19, 0.18, -0.26
            );
        }

        // PURPLE ENERGY RING
        const aura = new THREE.Mesh(
            new THREE.TorusGeometry(0.75, 0.035, 8, 40),
            new THREE.MeshStandardMaterial({
                color: 0x9b35ff,
                emissive: 0x721cff,
                emissiveIntensity: 2.5,
                transparent: true,
                opacity: 0.75
            })
        );

        aura.rotation.x = Math.PI / 2;
        aura.position.y = 0.08;
        group.add(aura);

        // FLOATING ENERGY ORBS
        const particles = [];

        for (let i = 0; i < 6; i++) {
            const particle = new THREE.Mesh(
                new THREE.SphereGeometry(0.055, 8, 8),
                new THREE.MeshBasicMaterial({
                    color: 0xa64dff
                })
            );

            const angle = (i / 6) * Math.PI * 2;

            particle.position.set(
                Math.cos(angle) * 0.55,
                0.7 + (i % 3) * 0.55,
                Math.sin(angle) * 0.35
            );

            group.add(particle);
            particles.push(particle);
        }

        // NAME
        const nameSprite = createNameLabel(name);
        group.add(nameSprite);

        return {
            group,
            aura,
            particles,
            materials
        };
    }

    // --------------------------------------------------
    // NETWORK SENDING
    // --------------------------------------------------

    function send(data) {
        if (
            !socket ||
            socket.readyState !== WebSocket.OPEN
        ) {
            return false;
        }

        socket.send(JSON.stringify(data));

        return true;
    }

    // --------------------------------------------------
    // ADD REMOTE PLAYER
    // --------------------------------------------------

    function addRemotePlayer(remotePlayer) {
        if (
            !remotePlayer?.id ||
            remotePlayer.id === playerId
        ) {
            return;
        }

        removeRemotePlayer(remotePlayer.id);

        const appearance = createPlayerAppearance(
            remotePlayer.name || "Hunter"
        );

        const position = remotePlayer.position || {
            x: 0,
            y: 2,
            z: 0
        };

        const groundY = position.y - 2;

        appearance.group.position.set(
            position.x,
            groundY,
            position.z
        );

        scene.add(appearance.group);

        remotePlayers.set(remotePlayer.id, {
            id: remotePlayer.id,
            name: remotePlayer.name || "Hunter",

            mesh: appearance.group,
            aura: appearance.aura,
            particles: appearance.particles,

            targetPosition: new THREE.Vector3(
                position.x,
                groundY,
                position.z
            )
        });
    }

    // --------------------------------------------------
    // REMOVE REMOTE PLAYER
    // --------------------------------------------------

    function removeRemotePlayer(id) {
        const remote = remotePlayers.get(id);

        if (!remote) return;

        scene.remove(remote.mesh);

        remote.mesh.traverse(object => {
            if (object.geometry) {
                object.geometry.dispose();
            }

            if (object.material) {
                const materials = Array.isArray(object.material)
                    ? object.material
                    : [object.material];

                for (const material of materials) {
                    if (material.map) {
                        material.map.dispose();
                    }

                    material.dispose();
                }
            }
        });

        remotePlayers.delete(id);
    }

    // --------------------------------------------------
    // UPDATE REMOTE POSITION
    // --------------------------------------------------

    function updateRemotePosition(message) {
        const remote = remotePlayers.get(message.playerId);

        if (!remote || !message.position) return;

        const { x, y, z } = message.position;

        if (
            !Number.isFinite(x) ||
            !Number.isFinite(y) ||
            !Number.isFinite(z)
        ) {
            return;
        }

        remote.targetPosition.set(
            x,
            y - 2,
            z
        );
    }

    // --------------------------------------------------
    // SERVER MESSAGES
    // --------------------------------------------------

    function handleMessage(event) {
        let message;

        try {
            message = JSON.parse(event.data);
        } catch {
            console.warn("Invalid multiplayer message.");
            return;
        }

        switch (message.type) {
            case "connected":
                playerId = message.playerId;
                connected = true;
                connectionStatus = "connected";

                console.log("Connected to multiplayer server.");
                break;

            case "room_created":
            case "room_joined":
                roomCode = message.roomCode;

                if (message.player) {
                    playerId = message.player.id;
                }

                for (const remotePlayer of message.players || []) {
                    addRemotePlayer(remotePlayer);
                }

                console.log(
                    "Joined multiplayer room:",
                    roomCode
                );
                break;

            case "player_joined":
                addRemotePlayer(message.player);

                console.log(
                    `${message.player?.name || "A hunter"} joined.`
                );
                break;

            case "player_moved":
                updateRemotePosition(message);
                break;

            case "player_left":
                removeRemotePlayer(message.playerId);
                break;

            case "room_left":
                roomCode = null;

                for (const id of [...remotePlayers.keys()]) {
                    removeRemotePlayer(id);
                }

                console.log("Left multiplayer room.");
                break;

            case "error":
                lastError = message.message || "Multiplayer error.";

                console.error(lastError);
                break;

            case "pong":
                break;

            default:
                console.log(
                    "Unknown server message:",
                    message.type
                );
        }
    }

    // --------------------------------------------------
    // CONNECT
    // --------------------------------------------------

    function connect(url = serverUrl) {
        if (
            socket &&
            (
                socket.readyState === WebSocket.OPEN ||
                socket.readyState === WebSocket.CONNECTING
            )
        ) {
            return false;
        }

        serverUrl = url;
        connectionStatus = "connecting";
        lastError = "";

        try {
            socket = new WebSocket(serverUrl);
        } catch (error) {
            connectionStatus = "disconnected";
            lastError = error.message;

            console.error("Connection failed:", error);

            return false;
        }

        socket.addEventListener("open", () => {
            connected = true;
            connectionStatus = "connected";

            console.log("Multiplayer connection established.");
        });

        socket.addEventListener("message", handleMessage);

        socket.addEventListener("close", () => {
            connected = false;
            connectionStatus = "disconnected";

            roomCode = null;
            playerId = null;

            for (const id of [...remotePlayers.keys()]) {
                removeRemotePlayer(id);
            }

            console.log("Disconnected from multiplayer server.");
        });

        socket.addEventListener("error", () => {
            lastError = "Could not connect to multiplayer server.";

            console.error(lastError);
        });

        return true;
    }

    // --------------------------------------------------
    // CREATE ROOM
    // --------------------------------------------------

    function createRoom(name = "Hunter") {
        if (!connected) {
            lastError = "Connect to the server first.";
            return false;
        }

        if (roomCode) {
            lastError = "You are already in a room.";
            return false;
        }

        playerName = String(name).trim().slice(0, 18);

        if (!playerName) return false;

        return send({
            type: "create_room",
            name: playerName
        });
    }

    // --------------------------------------------------
    // JOIN ROOM
    // --------------------------------------------------

    function joinRoom(code, name = "Hunter") {
        if (!connected) {
            lastError = "Connect to the server first.";
            return false;
        }

        if (roomCode) {
            lastError = "You are already in a room.";
            return false;
        }

        playerName = String(name).trim().slice(0, 18);

        if (!playerName || !code) return false;

        return send({
            type: "join_room",
            roomCode: String(code).trim().toUpperCase(),
            name: playerName
        });
    }

    // --------------------------------------------------
    // LEAVE ROOM
    // --------------------------------------------------

    function leaveRoom() {
        if (!roomCode) return false;

        return send({
            type: "leave_room"
        });
    }

    // --------------------------------------------------
    // DISCONNECT
    // --------------------------------------------------

    function disconnect() {
        if (socket) {
            socket.close();
            socket = null;
        }

        connected = false;
        connectionStatus = "disconnected";
        roomCode = null;
        playerId = null;

        for (const id of [...remotePlayers.keys()]) {
            removeRemotePlayer(id);
        }
    }

    // --------------------------------------------------
    // GAME UPDATE
    // --------------------------------------------------

    function update(deltaTime) {
        const safeDelta = Math.min(deltaTime, 0.05);

        // Smooth remote player movement.
        for (const remote of remotePlayers.values()) {
            remote.mesh.position.lerp(
                remote.targetPosition,
                Math.min(1, safeDelta * 12)
            );

            // Rotate the energy ring.
            remote.aura.rotation.z += safeDelta * 1.5;

            // Animate floating energy particles.
            for (let i = 0; i < remote.particles.length; i++) {
                const particle = remote.particles[i];

                particle.position.y +=
                    Math.sin(Date.now() * 0.002 + i) *
                    safeDelta * 0.3;
            }
        }

        if (!connected || !roomCode) return;

        movementTimer += safeDelta;

        if (movementTimer < MOVEMENT_INTERVAL) {
            return;
        }

        movementTimer = 0;

        const position = player.getPosition();

        send({
            type: "player_move",
            position: {
                x: position.x,
                y: position.y,
                z: position.z
            },
            rotation: {
                y: player.camera?.rotation?.y ?? 0
            }
        });
    }

    // --------------------------------------------------
    // PUBLIC STATE
    // --------------------------------------------------

    function getState() {
        return {
            connected,
            connectionStatus,
            playerId,
            roomCode,
            playerName,
            remotePlayerCount: remotePlayers.size,
            lastError
        };
    }

    return {
        connect,
        createRoom,
        joinRoom,
        leaveRoom,
        disconnect,
        update,
        getState
    };
}
