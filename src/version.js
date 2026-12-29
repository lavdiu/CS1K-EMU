// @ts-check

/**
 * Software version injected from `package.json` by Vite (`__APP_VERSION__`).
 * @type {string}
 */
// @ts-ignore -- Defined globally by vite.config.js at build and test time
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.10.0';
