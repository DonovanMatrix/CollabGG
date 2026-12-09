const test = require("node:test");
const assert = require("node:assert");
const { createEventSystem } = require("../src/reactive/events");

test("Debe recibir operaciones del lienzo", (t) => {
    const events = createEventSystem();
    let received = null;

    const subscription = events.operations$.subscribe(value => {
        received = value;
    });

    events.incoming$.next({
        type: "operation",
        payload: { action: "create", id: 1 }
    });

    assert.deepStrictEqual(received, { action: "create", id: 1 });

    subscription.unsubscribe();
});

test("Debe contar las operaciones recibidas", (t) => {
    const events = createEventSystem();
    let count = 0;

    const subscription = events.operationCount$.subscribe(value => {
        count = value;
    });

    events.incoming$.next({
        type: "operation",
        payload: { action: "create", id: 1 }
    });

    events.incoming$.next({
        type: "operation",
        payload: { action: "delete", id: 1 }
    });

    assert.strictEqual(count, 2);

    subscription.unsubscribe();
});

test("Debe recibir eventos de presencia", (t) => {
    const events = createEventSystem();
    let received = null;

    const subscription = events.presence$.subscribe(value => {
        received = value;
    });

    events.incoming$.next({
        type: "presence",
        payload: { user: "Usuario 1" }
    });

    assert.deepStrictEqual(received, { user: "Usuario 1" });

    subscription.unsubscribe();
});
test("Debe permitir dos consumidores del mismo flujo", () => {
    const events = createEventSystem();

    let consumerOne = null;
    let consumerTwo = null;

    const subscriptionOne = events.operations$.subscribe(value => {
        consumerOne = value;
    });

    const subscriptionTwo = events.operations$.subscribe(value => {
        consumerTwo = value;
    });

    const operation = { action: "create", id: 5 };

    events.incoming$.next({
        type: "operation",
        payload: operation
    });

    assert.deepStrictEqual(consumerOne, operation);
    assert.deepStrictEqual(consumerTwo, operation);

    subscriptionOne.unsubscribe();
    subscriptionTwo.unsubscribe();
});