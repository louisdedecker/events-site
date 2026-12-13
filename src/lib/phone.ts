// "Is this a phone's browser?" for JavaScript: the same media query as the `phone:` variant in src/app/globals.css
// (explained there); change both together. Asked when it is needed (window.matchMedia), never to pick a layout:
// the layout is CSS only, so nothing jumps while the page loads.
export const PHONE_QUERY = "(pointer: coarse) and ((max-width: 639px) or (max-height: 500px))";
