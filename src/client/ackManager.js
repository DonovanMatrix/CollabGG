
let requestCounter = 0;

function createAckManager(socket, timeoutMs = 5000) {
    const pendingRequests = new Map();

    // Enviar una operacion y esperar su confirmacion
    function sendOperation(operation, version, callbacks = {}) {
        if (socket.readyState !== 1) {
            throw new Error("La conexion WebSocket no esta abierta");
        }

        const requestId = `operation-${Date.now()}-${requestCounter++}`;

        // Crear temporizador de espera
        const timeout = setTimeout(() => {
            pendingRequests.delete(requestId);

            if (callbacks.onTimeout) {
                callbacks.onTimeout(requestId);
            }

        }, timeoutMs);

        pendingRequests.set(requestId, {
            timeout,
            callbacks
        });

        try {
            socket.send(JSON.stringify({
                type: "operation",
                requestId,
                version,
                payload: operation
            }));
        } catch (error) {
            clearTimeout(timeout);
            pendingRequests.delete(requestId);
            throw error;
        }

        return requestId;
    }

    // Procesar la respuesta del servidor
    function handleServerMessage(data) {
        if (!data || !data.requestId) {
            return;
        }

        const request = pendingRequests.get(data.requestId);

        if (!request) {
            return;
        }

        if (
            data.type === "ack" ||
            data.type === "conflict" ||
            data.type === "error"
        ) {
            clearTimeout(request.timeout);
            pendingRequests.delete(data.requestId);

            if (data.type === "ack" && request.callbacks.onConfirmed) {
                request.callbacks.onConfirmed(data);
            }

            if (
                (data.type === "conflict" || data.type === "error") &&
                request.callbacks.onRejected
            ) {
                request.callbacks.onRejected(data);
            }
        }
    }

    // Cancelar todas las solicitudes pendientes
    function cancelAll() {
        pendingRequests.forEach((request) => {
            clearTimeout(request.timeout);
        });

        pendingRequests.clear();
    }

    return {
        sendOperation,
        handleServerMessage,
        cancelAll,
        getPendingCount: () => pendingRequests.size
    };
}

module.exports = {
    createAckManager
};
