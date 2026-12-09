
const express = require("express");
const http = require("http");
const path = require("path");
const WebSocket = require("ws");
const { randomUUID } = require("crypto");

const {
    initialState,
    createElement,
    moveElement,
    deleteElement
} = require("../core/canvas");

const { createEventSystem } = require("../reactive/events");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = 3000;

// Estado compartido del lienzo
let canvasState = {
    ...initialState,
    elements: [...initialState.elements]
};

// Sistema de eventos RxJS
const eventSystem = createEventSystem();

// Servir los archivos del frontend
app.use(express.static(path.join(__dirname, "../../public")));

// Enviar un mensaje a un usuario
function sendToClient(socket, data) {
    if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(data));
    }
}

// Enviar un mensaje a todos los usuarios conectados
function broadcast(data) {
    const message = JSON.stringify(data);

    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

// Primer consumidor: aplica las operaciones al lienzo
eventSystem.operations$.subscribe((operation) => {
    switch (operation.action) {
        case "create":
            canvasState = createElement(canvasState, operation.element);
            break;

        case "move":
            canvasState = moveElement(
                canvasState,
                operation.id,
                operation.x,
                operation.y
            );
            break;

        case "delete":
            canvasState = deleteElement(canvasState, operation.id);
            break;
    }

    // Enviar el nuevo estado a todos los usuarios
    broadcast({
        type: "state",
        payload: canvasState
    });

    console.log("Lienzo actualizado. Version:", canvasState.version);
});

// Segundo consumidor: cuenta las operaciones
eventSystem.operationCount$.subscribe((count) => {
    console.log("Operaciones recibidas:", count);
});

// Procesar eventos de presencia
eventSystem.presence$.subscribe((presence) => {
    broadcast({
        type: "presence",
        payload: presence
    });
});

// Cuando un usuario se conecta
wss.on("connection", (socket) => {
    socket.userId = randomUUID();

    console.log("Usuario conectado:", socket.userId);

    // Enviar el estado actual al nuevo usuario
    sendToClient(socket, {
        type: "state",
        payload: canvasState
    });

    // Recibir mensajes
    socket.on("message", (message) => {
        let data;

        try {
            data = JSON.parse(message.toString());
        } catch (error) {
            sendToClient(socket, {
                type: "error",
                message: "El mensaje no contiene JSON valido"
            });
            return;
        }

        if (!data || typeof data !== "object" || Array.isArray(data)) {
            return;
        }

        // Recibir operaciones del lienzo
        if (data.type === "operation") {
            const operation = data.payload;

            // Validar identificador de solicitud
            if (
                typeof data.requestId !== "string" ||
                data.requestId.length === 0
            ) {
                sendToClient(socket, {
                    type: "error",
                    message: "Falta el identificador de la operacion"
                });
                return;
            }

            if (!operation || typeof operation !== "object") {
                sendToClient(socket, {
                    type: "error",
                    message: "Operacion no valida"
                });
                return;
            }

            // Comprobar que el usuario trabaja con la version actual
            if (
                !Number.isInteger(data.version) ||
                data.version !== canvasState.version
            ) {
                sendToClient(socket, {
                    type: "conflict",
                    requestId: data.requestId,
                    message: "El lienzo ha cambiado. Debes actualizar tu estado.",
                    currentState: canvasState
                });

                console.log("Conflicto de version para:", socket.userId);
                return;
            }

            // Validar identificadores
            const validId = (id) =>
                (typeof id === "string" && id.length > 0) ||
                (typeof id === "number" && Number.isFinite(id));

            // Validar coordenadas
            const validCoordinate = (value) =>
                typeof value === "number" && Number.isFinite(value);

            // Comprobar que la operacion sea correcta
            const validOperation =
                (operation.action === "create" &&
                    operation.element &&
                    typeof operation.element === "object" &&
                    validId(operation.element.id) &&
                    validCoordinate(operation.element.x) &&
                    validCoordinate(operation.element.y)) ||

                (operation.action === "move" &&
                    validId(operation.id) &&
                    validCoordinate(operation.x) &&
                    validCoordinate(operation.y)) ||

                (operation.action === "delete" &&
                    validId(operation.id));

            if (!validOperation) {
                sendToClient(socket, {
                    type: "error",
                    requestId: data.requestId,
                    message: "Operacion no valida"
                });
                return;
            }

            // Enviar la operacion al flujo reactivo
            eventSystem.incoming$.next({
                type: "operation",
                payload: operation
            });

            // Confirmar que la operacion fue procesada
            sendToClient(socket, {
                type: "ack",
                requestId: data.requestId,
                version: canvasState.version,
                message: "Operacion procesada correctamente"
            });

            console.log("Operacion confirmada:", data.requestId);

            return;
        }

        // Recibir actualizaciones de presencia
        if (data.type === "presence") {
            if (!data.payload || typeof data.payload !== "object") {
                return;
            }

            eventSystem.incoming$.next({
                type: "presence",
                payload: {
                    ...data.payload,
                    userId: socket.userId
                }
            });
        }
    });

    // Cuando un usuario se desconecta
    socket.on("close", () => {
        console.log("Usuario desconectado:", socket.userId);

        eventSystem.incoming$.next({
            type: "presence",
            payload: {
                userId: socket.userId,
                status: "disconnected"
            }
        });
    });

    // Manejar errores de WebSocket
    socket.on("error", (error) => {
        console.error("Error de WebSocket:", error.message);
    });
});

// Manejar errores del servidor
server.on("error", (error) => {
    console.error("Error del servidor:", error.message);
});

// Iniciar servidor
server.listen(PORT, () => {
    console.log(`CollabGG esta funcionando en http://localhost:${PORT}`);
    console.log("Servidor WebSocket preparado");
});

