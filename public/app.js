
/* =================================
   ELEMENTOS DEL HTML
================================= */

const board = document.getElementById("board");
const ctx = board.getContext("2d");

const pencilButton = document.getElementById("pencilButton");
const eraserButton = document.getElementById("eraserButton");
const noteButton = document.getElementById("noteButton");
const clearButton = document.getElementById("clearButton");

const connectionStatus = document.getElementById("connectionStatus");
const usersList = document.getElementById("usersList");
const joinButton = document.getElementById("joinButton");
const usernameInput = document.getElementById("username");

/* =================================
   VARIABLES
================================= */

let socket;
let drawing = false;
let currentTool = "pencil";
let currentPoints = [];
let currentUsername = "";

let canvasState = {
    elements: [],
    version: 0
};

let operationQueue = [];
let pendingOperation = null;
let waitingForState = false;

const participants = new Map();

/* =================================
   CONEXION WEBSOCKET
================================= */

function connectWebSocket() {
    const protocol = location.protocol === "https:" ? "wss:" : "ws:";

    socket = new WebSocket(`${protocol}//${location.host}`);

    socket.addEventListener("open", () => {
        connectionStatus.textContent = "Conectado";
        connectionStatus.style.color = "#86efac";

        if (currentUsername) {
            sendPresence();
        }

        processNextOperation();
    });

    socket.addEventListener("close", () => {
        connectionStatus.textContent = "Desconectado";
        connectionStatus.style.color = "#ff8585";
    });

    socket.addEventListener("error", () => {
        connectionStatus.textContent = "Error de conexión";
    });

    socket.addEventListener("message", event => {
        let data;

        try {
            data = JSON.parse(event.data);
        } catch (error) {
            console.error("Mensaje recibido no válido:", error);
            return;
        }

        if (data.type === "state") {
            canvasState = data.payload;

            if (waitingForState) {
                waitingForState = false;
                pendingOperation = null;
            }

            renderCanvas();
            processNextOperation();
        }

        if (data.type === "conflict") {
            canvasState = data.currentState;

            if (pendingOperation) {
                operationQueue.unshift(pendingOperation);
            }

            pendingOperation = null;
            waitingForState = false;

            renderCanvas();
            processNextOperation();
        }

        if (data.type === "presence") {
            updatePresence(data.payload);
        }

        if (data.type === "error") {
            console.error("Error del servidor:", data.message);
        }
    });
}

connectWebSocket();

/* =================================
   PRESENCIA DE USUARIOS
================================= */

function sendPresence() {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
        return;
    }

    socket.send(JSON.stringify({
        type: "presence",
        payload: {
            username: currentUsername,
            status: "connected"
        }
    }));
}

joinButton.addEventListener("click", () => {
    const username = usernameInput.value.trim();

    if (!username) {
        alert("Ingresa tu nombre para continuar.");
        return;
    }

    currentUsername = username;

    if (socket.readyState === WebSocket.OPEN) {
        sendPresence();
        alert("Te has identificado correctamente.");
    } else {
        alert("Esperando conexión con el servidor.");
    }
});

function updatePresence(presence) {
    const userId = presence.userId;

    if (!userId) return;

    if (presence.status === "disconnected") {
        participants.delete(userId);
        renderParticipants();
        return;
    }

    participants.set(userId, presence.username || "Usuario");

    renderParticipants();
}

function renderParticipants() {
    usersList.innerHTML = "";

    if (participants.size === 0) {
        usersList.innerHTML = "<li>Esperando participantes...</li>";
        return;
    }

    participants.forEach((username, userId) => {
        const user = document.createElement("li");

        user.textContent = username;
        user.dataset.userId = userId;

        usersList.appendChild(user);
    });
}

/* =================================
   ENVIAR OPERACIONES
================================= */

function sendOperation(operation) {
    operationQueue.push(operation);
    processNextOperation();
}

function processNextOperation() {
    if (
        waitingForState ||
        operationQueue.length === 0 ||
        !socket ||
        socket.readyState !== WebSocket.OPEN
    ) {
        return;
    }

    pendingOperation = operationQueue.shift();
    waitingForState = true;

    socket.send(JSON.stringify({
        type: "operation",
        version: canvasState.version,
        payload: pendingOperation
    }));
}

/* =================================
   POSICION DEL MOUSE
================================= */

function getMousePosition(event) {
    const rect = board.getBoundingClientRect();

    return {
        x: (event.clientX - rect.left) * (board.width / rect.width),
        y: (event.clientY - rect.top) * (board.height / rect.height)
    };
}

/* =================================
   DIBUJAR ELEMENTOS
================================= */

function renderCanvas() {
    ctx.clearRect(0, 0, board.width, board.height);

    canvasState.elements.forEach(element => {
        if (element.type === "stroke") {
            drawStroke(element);
        }

        if (element.type === "note") {
            drawNote(element);
        }
    });

    if (drawing && currentPoints.length > 0) {
        drawStroke({
            points: currentPoints,
            color: "#222222",
            width: 3
        });
    }
}

function drawStroke(element) {
    if (!element.points || element.points.length === 0) {
        return;
    }

    ctx.beginPath();
    ctx.strokeStyle = element.color || "#222222";
    ctx.lineWidth = element.width || 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.moveTo(element.points[0].x, element.points[0].y);

    element.points.forEach(point => {
        ctx.lineTo(point.x, point.y);
    });

    ctx.stroke();
}

function drawNote(element) {
    ctx.fillStyle = "#fff2a8";
    ctx.fillRect(element.x, element.y, 170, 100);

    ctx.strokeStyle = "#d5bd62";
    ctx.strokeRect(element.x, element.y, 170, 100);

    ctx.fillStyle = "#333333";
    ctx.font = "15px Arial";

    const words = (element.text || "").split(" ");

    let line = "";
    let y = element.y + 25;

    words.forEach(word => {
        const test = line + word + " ";

        if (ctx.measureText(test).width > 145) {
            ctx.fillText(line, element.x + 10, y);
            line = word + " ";
            y += 20;
        } else {
            line = test;
        }
    });

    ctx.fillText(line, element.x + 10, y);
}

/* =================================
   COMENZAR DIBUJO
================================= */

board.addEventListener("mousedown", event => {
    if (currentTool !== "pencil") return;

    drawing = true;
    currentPoints = [getMousePosition(event)];
});

/* =================================
   MOVIMIENTO DEL MOUSE
================================= */

board.addEventListener("mousemove", event => {
    if (!drawing) return;

    currentPoints.push(getMousePosition(event));
    renderCanvas();
});

/* =================================
   FINALIZAR DIBUJO
================================= */

function stopDrawing() {
    if (!drawing) return;

    drawing = false;

    if (currentPoints.length > 0) {
        const element = {
            id: crypto.randomUUID(),
            type: "stroke",
            x: currentPoints[0].x,
            y: currentPoints[0].y,
            points: [...currentPoints],
            color: "#222222",
            width: 3
        };

        sendOperation({
            action: "create",
            element
        });
    }

    currentPoints = [];
    renderCanvas();
}

board.addEventListener("mouseup", stopDrawing);
board.addEventListener("mouseleave", stopDrawing);

/* =================================
   SELECCIONAR HERRAMIENTAS
================================= */

pencilButton.addEventListener("click", () => {
    currentTool = "pencil";
    board.style.cursor = "crosshair";
});

eraserButton.addEventListener("click", () => {
    currentTool = "eraser";
    board.style.cursor = "not-allowed";
});

noteButton.addEventListener("click", () => {
    currentTool = "note";

    const text = prompt("Escribe el contenido de tu nota:");

    if (!text || !text.trim()) {
        currentTool = "pencil";
        return;
    }

    const element = {
        id: crypto.randomUUID(),
        type: "note",
        x: 30 + Math.random() * 300,
        y: 30 + Math.random() * 200,
        text: text.trim()
    };

    sendOperation({
        action: "create",
        element
    });

    currentTool = "pencil";
    board.style.cursor = "crosshair";
});

/* =================================
   BORRAR ELEMENTOS
================================= */

board.addEventListener("click", event => {
    if (currentTool !== "eraser") return;

    const position = getMousePosition(event);

    const element = [...canvasState.elements].reverse().find(item => {
        if (item.type === "note") {
            return position.x >= item.x &&
                position.x <= item.x + 170 &&
                position.y >= item.y &&
                position.y <= item.y + 100;
        }

        if (item.type === "stroke" && item.points) {
            return item.points.some(point =>
                Math.hypot(
                    point.x - position.x,
                    point.y - position.y
                ) < 15
            );
        }

        return false;
    });

    if (element) {
        sendOperation({
            action: "delete",
            id: element.id
        });
    }
});

/* =================================
   LIMPIAR PIZARRA
================================= */

clearButton.addEventListener("click", () => {
    const elements = [...canvasState.elements];

    elements.forEach(element => {
        sendOperation({
            action: "delete",
            id: element.id
        });
    });
});
