import "@testing-library/jest-dom/vitest";

// jsdom has no layout engine. Real pointer and keyboard resizing is covered in Playwright.
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
