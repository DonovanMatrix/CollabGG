
const test = require("node:test");
const assert = require("node:assert/strict");

const { createAckManager } = require("../src/client/ackManager");

// Simular una conexion WebSocket
function createFakeSocket() {
    return {
        readyState: 1,
        lastMessage: null,

        send(message) {
            this.lastMessage = JSON.parse(message);
        }
    };
}

// Prueba 1: confirmar una operacion
test("confirma una operacion cuando recibe ack", () => {
    const socket = createFakeSocket();
    const manager = createAckManager(socket);

    let confirmed = false;

    const requestId = manager.sendOperation(
        {
            action: "create",
            element: { id: 1, x: 100, y: 150 }
        },
        0,
        {
            onConfirmed: () => {
                confirmed = true;
            }
        }
    );

    manager.handleServerMessage({
        type: "ack",
        requestId,
        version: 1
    });

    assert.equal(confirmed, true);
    assert.equal(manager.getPendingCount(), 0);

    manager.cancelAll();
});

// Prueba 2: detectar cuando no llega el ack
test("detecta el tiempo de espera de una operacion", async () => {
    const socket = createFakeSocket();
    const manager = createAckManager(socket, 30);

    let timeoutDetected = false;

    manager.sendOperation(
        {
            action: "create",
            element: { id: 2, x: 200, y: 250 }
        },
        0,
        {
            onTimeout: () => {
                timeoutDetected = true;
            }
        }
    );

    await new Promise(resolve => setTimeout(resolve, 60));

    assert.equal(timeoutDetected, true);
    assert.equal(manager.getPendingCount(), 0);

    manager.cancelAll();
});

// Prueba 3: detectar un conflicto
test("rechaza una operacion cuando recibe un conflicto", () => {
    const socket = createFakeSocket();
    const manager = createAckManager(socket);

    let conflictDetected = false;

    const requestId = manager.sendOperation(
        {
            action: "delete",
            id: 1
        },
        0,
        {
            onRejected: (response) => {
                conflictDetected = response.type === "conflict";
            }
        }
    );

    manager.handleServerMessage({
        type: "conflict",
        requestId,
        message: "Version desactualizada"
    });

    assert.equal(conflictDetected, true);
    assert.equal(manager.getPendingCount(), 0);

    manager.cancelAll();
});
