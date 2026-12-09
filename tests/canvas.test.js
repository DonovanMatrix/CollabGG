const test = require("node:test");
const assert = require("node:assert");
const {
    initialState,
    createElement,
    moveElement,
    deleteElement
} = require("../src/core/canvas");

test("Debe crear un elemento en el lienzo", () => {
    const element = { id: 1, x: 10, y: 20 };

    const newState = createElement(initialState, element);

    assert.strictEqual(newState.elements.length, 1);
    assert.strictEqual(newState.version, 1);
});

test("Debe mover un elemento", () => {
    const state = {
        elements: [{ id: 1, x: 10, y: 20 }],
        version: 1
    };

    const newState = moveElement(state, 1, 50, 60);

    assert.strictEqual(newState.elements[0].x, 50);
    assert.strictEqual(newState.elements[0].y, 60);
    assert.strictEqual(newState.version, 2);
});

test("Debe eliminar un elemento", () => {
    const state = {
        elements: [{ id: 1, x: 10, y: 20 }],
        version: 1
    };

    const newState = deleteElement(state, 1);

    assert.strictEqual(newState.elements.length, 0);
    assert.strictEqual(newState.version, 2);
});

test("No debe modificar el estado original", () => {
    const state = {
        elements: [{ id: 1, x: 10, y: 20 }],
        version: 1
    };

    createElement(state, { id: 2, x: 30, y: 40 });

    assert.strictEqual(state.elements.length, 1);
    assert.strictEqual(state.version, 1);
});