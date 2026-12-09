// Estado inicial del lienzo
const initialState = {
    elements: [],
    version: 0
};

// Crear un nuevo elemento
function createElement(state, element) {
    return {
        ...state,
        elements: [...state.elements, element],
        version: state.version + 1
    };
}

// Mover un elemento
function moveElement(state, id, x, y) {
    return {
        ...state,
        elements: state.elements.map(element =>
            element.id === id
                ? { ...element, x, y }
                : element
        ),
        version: state.version + 1
    };
}

// Eliminar un elemento
function deleteElement(state, id) {
    return {
        ...state,
        elements: state.elements.filter(element => element.id !== id),
        version: state.version + 1
    };
}

module.exports = {
    initialState,
    createElement,
    moveElement,
    deleteElement
};