const { Subject } = require("rxjs");

const {
    filter,
    map,
    scan,
    throttleTime,
    share
} = require("rxjs/operators");

function createEventSystem() {
    // Entrada de eventos
    const incoming$ = new Subject();

    // Flujo de operaciones del lienzo
    const operations$ = incoming$.pipe(
        filter(event => event.type === "operation"),
        map(event => event.payload),
        share()
    );

    // Contador de operaciones recibidas
    const operationCount$ = operations$.pipe(
        scan(count => count + 1, 0)
    );

    // Flujo de presencia de usuarios
    const presence$ = incoming$.pipe(
        filter(event => event.type === "presence"),
        throttleTime(100),
        map(event => event.payload),
        share()
    );

    return {
        incoming$,
        operations$,
        operationCount$,
        presence$
    };
}

module.exports = {
    createEventSystem
};