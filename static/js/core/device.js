/* Device capability detection — computed once, used to gate heavy effects. */
const coarse = window.matchMedia("(pointer: coarse)").matches;
const narrow = window.matchMedia("(max-width: 720px)").matches;
const cores = navigator.hardwareConcurrency || 4;
const deviceMemory = navigator.deviceMemory || 4;

export const device = {
  coarse,                       // touch / no fine pointer
  narrow,                       // phone-width layout
  mobile: coarse && narrow,
  lowPower: cores <= 4 || deviceMemory <= 4 || (coarse && narrow),
  cores,
  // Fine pointer + not a phone → we can show the custom cursor.
  get pointerFine() { return window.matchMedia("(pointer: fine)").matches; },
};
