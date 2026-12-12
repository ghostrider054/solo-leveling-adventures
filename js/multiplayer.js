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
    // CHARACTER MATERIALS (CUSTOMIZABLE)
    // --------------------------------------------------

    function createMaterials(appearance = {}) {
        const skinHex = /^#[0-9a-fA-F]{6}$/.test(appearance.skinColor || "")
            ? appearance.skinColor
            : "#b98d79";
        const hairHex = /^#[0-9a-fA-F]{6}$/.test(appearance.hairColor || "")
            ? appearance.hairColor
            : "#080912";
        const auraHex = /^#[0-9a-fA-F]{6}$/.test(appearance.auraColor || "")
            ? appearance.auraColor
            : "#762aff";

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
                color: new THREE.Color(skinHex),
                roughness: 0.85
            }),

            hair: new THREE.MeshStandardMaterial({
                color: new THREE.Color(hairHex),
                roughness: 0.6
            }),

            accent: new THREE.MeshStandardMaterial({
                color: new THREE.Color(auraHex),
                emissive: new THREE.Color(auraHex).multiplyScalar(0.75),
                emissiveIntensity: 2
            }),

            eye: new THREE.MeshStandardMaterial({
                color: 0xffffff,
                emissive: new THREE.Color(auraHex).lerp(new THREE.Color(0xffffff), 0.35),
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
    // CUSTOMIZABLE HUNTER CHARACTER (MALE / FEMALE + HAIR)
    // --------------------------------------------------

    function addHair(group, hairMat, hairStyle, isFemale) {
        const style = hairStyle || (isFemale ? "long" : "spiky");

        // Base hair cap
        addPart(
            group,
            new THREE.SphereGeometry(0.29, 16, 12),
            hairMat,
            0, 2.27, 0.015
        );

        if (style === "spiky") {
            for (let i = 0; i < 5; i++) {
                const spike = addPart(
                    group,
                    new THREE.ConeGeometry(0.09, 0.32, 6),
                    hairMat,
                    -0.18 + i * 0.09,
                    2.47,
                    -0.04
                );
                spike.rotation.z = (i - 2) * 0.22;
            }
        } else if (style === "short") {
            addPart(
                group,
                new THREE.BoxGeometry(0.56, 0.14, 0.56),
                hairMat,
                0, 2.34, 0.02
            );
        } else if (style === "long") {
            const backHair = addPart(
                group,
                new THREE.BoxGeometry(0.52, 0.78, 0.22),
                hairMat,
                0, 1.92, 0.16
            );
            backHair.rotation.x = 0.08;

            for (const side of [-1, 1]) {
                addPart(
                    group,
                    new THREE.BoxGeometry(0.11, 0.52, 0.18),
                    hairMat,
                    side * 0.25, 2.02, 0.03
                );
            }
        } else if (style === "ponytail") {
            const tail = addPart(
                group,
                new THREE.ConeGeometry(0.13, 0.65, 8),
                hairMat,
                0, 2.06, 0.28
            );
            tail.rotation.x = 0.55;
        }
    }

    function createPlayerAppearance(name, customAppearance = {}) {
        const group = new THREE.Group();

        const isFemale = customAppearance.gender === "female";
        const shoulderScaleX = isFemale ? 0.86 : 1.05;
        const torsoRadius = isFemale ? 0.33 : 0.38;
        const limbScale = isFemale ? 0.88 : 1.0;

        const materials = createMaterials(customAppearance);

        // BODY / CHEST ARMOUR
        const torso = addPart(
            group,
            new THREE.CapsuleGeometry(torsoRadius, 0.72, 5, 10),
            materials.armour,
            0, 1.35, 0
        );
        torso.scale.x = shoulderScaleX;

        // LONG DARK COAT
        const coatBack = addPart(
            group,
            new THREE.BoxGeometry(isFemale ? 0.68 : 0.78, 0.85, 0.16),
            materials.coat,
            0, 0.85, 0.12
        );
        coatBack.visible = !isFemale;

        // COAT SIDE PANELS
        const leftCoat = addPart(
            group,
            new THREE.BoxGeometry(0.26, 0.92, 0.12),
            materials.coat,
            isFemale ? -0.24 : -0.29, 0.85, 0.1
        );

        const rightCoat = addPart(
            group,
            new THREE.BoxGeometry(0.26, 0.92, 0.12),
            materials.coat,
            isFemale ? 0.24 : 0.29, 0.85, 0.1
        );

        leftCoat.rotation.z = 0.08;
        rightCoat.rotation.z = -0.08;

        // CHEST EMBLEM
        addPart(
            group,
            new THREE.OctahedronGeometry(0.12),
            materials.accent,
            0, 1.52, isFemale ? -0.32 : -0.37
        );

        // BELT
        const belt = addPart(
            group,
            new THREE.BoxGeometry(isFemale ? 0.62 : 0.76, 0.12, 0.4),
            materials.metal,
            0, 0.98, 0
        );
        belt.scale.x = isFemale ? 0.92 : 1;

        // BELT GEM
        addPart(
            group,
            new THREE.OctahedronGeometry(0.09),
            materials.accent,
            0, 0.99, -0.21
        );

        // HEAD
        addPart(
            group,
            new THREE.SphereGeometry(0.27, 20, 16),
            materials.skin,
            0, 2.12, 0
        );

        // HAIR
        addHair(group, materials.hair, customAppearance.hairStyle, isFemale);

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

        // SHOULDERS, ARMS, LEGS & BOOTS
        const armOffsetX = isFemale ? 0.44 : 0.52;
        const legOffsetX = isFemale ? 0.16 : 0.19;

        for (const side of [-1, 1]) {
            const shoulder = addPart(
                group,
                new THREE.SphereGeometry(0.23 * limbScale, 12, 10),
                materials.metal,
                side * (armOffsetX - 0.04), 1.72, 0
            );
            shoulder.scale.set(1.15, 0.78, 0.95);

            const upperArm = addPart(
                group,
                new THREE.CapsuleGeometry(0.11 * limbScale, 0.42, 4, 8),
                materials.armour,
                side * armOffsetX, 1.35, 0
            );
            upperArm.scale.setScalar(limbScale);

            const forearm = addPart(
                group,
                new THREE.CapsuleGeometry(0.1 * limbScale, 0.34, 4, 8),
                materials.metal,
                side * (armOffsetX + 0.04), 0.99, -0.02
            );
            forearm.scale.setScalar(limbScale);

            const glove = addPart(
                group,
                new THREE.SphereGeometry(0.12 * limbScale, 12, 10),
                materials.boot,
                side * (armOffsetX + 0.04), 0.77, -0.02
            );
            glove.scale.setScalar(limbScale);

            const leg = addPart(
                group,
                new THREE.CapsuleGeometry(0.14 * limbScale, 0.43, 4, 8),
                materials.armour,
                side * legOffsetX, 0.38, 0
            );
            leg.scale.setScalar(limbScale);

            const boot = addPart(
                group,
                new THREE.BoxGeometry(0.26 * limbScale, 0.2, 0.4),
                materials.boot,
                side * legOffsetX, 0.12, -0.07
            );
            boot.scale.setScalar(limbScale);

            const bootDetail = addPart(
                group,
                new THREE.BoxGeometry(0.27 * limbScale, 0.06, 0.08),
                materials.metal,
                side * legOffsetX, 0.18, -0.25
            );
            bootDetail.scale.setScalar(limbScale);
        }

        // ENERGY RING
        const aura = new THREE.Mesh(
            new THREE.TorusGeometry(0.75, 0.035, 8, 40),
            new THREE.MeshStandardMaterial({
                color: materials.accent.color.clone(),
                emissive: materials.accent.emissive.clone(),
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
                    color: materials.accent.color.clone()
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

        const customAppearance =
            remotePlayer.appearance ||
            player.getAppearance?.() ||
            {};

        const appearance = createPlayerAppearance(
            remotePlayer.name || "Hunter",
            customAppearance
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
            appearance: customAppearance,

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
    // UPDATE REMOTE POSITION & APPEARANCE
    // --------------------------------------------------

    function updateRemotePosition(message) {
        const remote = remotePlayers.get(message.playerId);

        if (!remote) return;

        if (message.appearance && typeof message.appearance === "object") {
            const prev = remote.appearance || {};
            const next = message.appearance;
            const changed =
                prev.gender !== next.gender ||
                prev.hairStyle !== next.hairStyle ||
                prev.hairColor !== next.hairColor ||
                prev.skinColor !== next.skinColor ||
                prev.auraColor !== next.auraColor;

            if (changed) {
                const pos = remote.mesh.position.clone();
                addRemotePlayer({
                    id: remote.id,
                    name: remote.name,
                    position: { x: pos.x, y: pos.y + 2, z: pos.z },
                    appearance: next
                });
                return;
            }
        }

        if (!message.position) return;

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
                break;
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
            name: playerName,
            appearance: player.getAppearance?.() || null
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
            name: playerName,
            appearance: player.getAppearance?.() || null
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

        for (const remote of remotePlayers.values()) {
            remote.mesh.position.lerp(
                remote.targetPosition,
                Math.min(1, safeDelta * 12)
            );

            remote.aura.rotation.z += safeDelta * 1.5;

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
            },
            appearance: player.getAppearance?.() || null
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
        getState,
        remotePlayers,
        getPlayerId: () => playerId,
        send
    };
}