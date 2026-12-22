/**
 * Stands in for @excalidraw/mermaid-to-excalidraw (vite.config.ts): Mermaid diagrams would add megabytes and dozens
 * of packages for something the board doesn't offer. Excalidraw treats the failure as "not a diagram" and pastes text.
 */
export const parseMermaidToExcalidraw = () => Promise.reject(new Error('Mermaid is not included'))
