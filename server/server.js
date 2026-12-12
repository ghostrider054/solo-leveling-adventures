
import { createServer } from "node:http";
import { randomUUID, randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";

const PORT = Number(process.env.PORT) || 3001;
const MAX_PLAYERS_PER_ROOM = 8;
const MAX_MESSAGE_LENGTH = 2048;
const rooms = new Map();
const clients = new Map();

const server = createServer((request, response) => {
    if (request.url === "/health") {
        response.writeHead(200, {
            "Content-Type": "application/json"
        });

        response.end(JSON.stringify({
            status: "online",
            rooms: rooms.size,
            players: clients.size
        }));

        return;
    }

    response.writeHead(200, {
        "Content-Type": "text/plain"
    });

    response.end("Solo Leveling Multiplayer Server");
});

const wss = new WebSocketServer({
    server,
    path: "/ws",
    maxPayload: MAX_MESSAGE_LENGTH
});

function createRoomCode() {
    return randomBytes(3).toString("hex").toUpperCase();
}

function send(socket, data) {
    if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(data));
    }
}

function broadcast(room, data, excludedSocket = null) {
    for (const socket of room.players.values()) {
        if (socket !== excludedSocket) {
            send(socket, data);
        }
    }
}

function getSafeName(value) {
    if (typeof value !== "string") {
        return "Hunter";
    }

    return value
        .replace(/[<>]/g, "")
        .trim()
        .slice(0, 18) || "Hunter";
}

function getSafePosition(position) {
    if (!position || typeof position !== "object") {
        return null;
    }

    const { x, y, z } = position;

    if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(z)
    ) {
        return null;
    }

    return {
        x: Math.max(-500, Math.min(500, x)),
        y: Math.max(-50, Math.min(150, y)),
        z: Math.max(-500, Math.min(500, z))
    };
}

function leaveRoom(socket) {
    const client = clients.get(socket);

    if (!client?.roomCode) {
        clients.delete(socket);
        return;
    }

    const room = rooms.get(client.roomCode);

    if (room) {
        room.players.delete(client.id);

        broadcast(room, {
            type: "player_left",
            playerId: client.id
        });

        if (room.players.size === 0) {
            rooms.delete(client.roomCode);
        }
    }

    clients.delete(socket);
}

function createRoom(socket, name) {
    let roomCode;

    do {
        roomCode = createRoomCode();
    } while (rooms.has(roomCode));

    const client = clients.get(socket);

    const room = {
        code: roomCode,
        players: new Map(),
        createdAt: Date.now()
    };

    rooms.set(roomCode, room);

    client.name = name;
    client.roomCode = roomCode;

    const player = {
        id: client.id,
        name,
        position: { x: 0, y: 2, z: 0 }
    };

    client.player = player;
    room.players.set(client.id, socket);

    send(socket, {
        type: "room_created",
        roomCode,
        player,
        players: []
    });

    console.log(`Room created: ${roomCode}`);
}

function joinRoom(socket, roomCode, name) {
    const code = String(roomCode || "")
        .trim()
        .toUpperCase();

    const room = rooms.get(code);

    if (!room) {
        send(socket, {
            type: "error",
            message: "Room not found."
        });
        return;
    }

    if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
        send(socket, {
            type: "error",
            message: "This room is full."
        });
        return;
    }

    const client = clients.get(socket);

    client.name = name;
    client.roomCode = code;

    const player = {
        id: client.id,
        name,
        position: { x: 0, y: 2, z: 0 }
    };

    client.player = player;

    const existingPlayers = [];

    for (const playerSocket of room.players.values()) {
        const existingClient = clients.get(playerSocket);

        if (existingClient?.player) {
            existingPlayers.push(existingClient.player);
        }
    }

    room.players.set(client.id, socket);

    send(socket, {
        type: "room_joined",
        roomCode: code,
        player,
        players: existingPlayers
    });

    broadcast(room, {
        type: "player_joined",
        player
    }, socket);

    console.log(`${name} joined room ${code}`);
}

function handleMessage(socket, message) {
    const client = clients.get(socket);

    if (!client) return;

    if (message.type === "create_room") {
        if (client.roomCode) {
            send(socket, {
                type: "error",
                message: "You are already in a room."
            });
            return;
        }

        createRoom(socket, getSafeName(message.name));
        return;
    }

    if (message.type === "join_room") {
        if (client.roomCode) {
            send(socket, {
                type: "error",
                message: "You are already in a room."
            });
            return;
        }

        joinRoom(
            socket,
            message.roomCode,
            getSafeName(message.name)
        );

        return;
    }

    if (message.type === "leave_room") {
        leaveRoom(socket);

        send(socket, {
            type: "room_left"
        });

        return;
    }

    if (message.type === "player_move") {
        if (!client.roomCode || !client.player) return;

        const now = Date.now();

        // Limit movement messages to approximately 20 per second.
        if (now - client.lastMoveAt < 50) return;

        client.lastMoveAt = now;

        const position = getSafePosition(message.position);

        if (!position) return;

        client.player.position = position;

        const room = rooms.get(client.roomCode);

        if (room) {
            broadcast(room, {
                type: "player_moved",
                playerId: client.id,
                position
            }, socket);
        }

        return;
    }

    if (message.type === "ping") {
        send(socket, { type: "pong" });
    }
}

wss.on("connection", (socket) => {
    const id = randomUUID();

    clients.set(socket, {
        id,
        roomCode: null,
        player: null,
        lastMoveAt: 0
    });

    send(socket, {
        type: "connected",
        playerId: id
    });

    socket.on("message", (rawMessage) => {
        try {
            const message = JSON.parse(rawMessage.toString());

            if (!message || typeof message.type !== "string") {
                return;
            }

            handleMessage(socket, message);
        } catch {
            send(socket, {
                type: "error",
                message: "Invalid message."
            });
        }
    });

    socket.on("close", () => {
        leaveRoom(socket);
    });

    socket.on("error", (error) => {
        console.error("WebSocket error:", error.message);
        leaveRoom(socket);
    });
});

server.listen(PORT, "0.0.0.0", () => {
    console.log("------------------------------------");
    console.log(" SOLO LEVELING MULTIPLAYER SERVER");
    console.log("------------------------------------");
    console.log(`Server running on port ${PORT}`);
    console.log(`Local health check: http://localhost:${PORT}/health`);
    console.log(`WebSocket: ws://localhost:${PORT}/ws`);
    console.log("------------------------------------");
});
