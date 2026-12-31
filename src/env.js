// What the page was asked for in its address, and whether this is a phone.

export const $ = (id) => document.getElementById(id);
export const asked = new URLSearchParams(location.search);
/** Phones and tablets: touch controls, and a lighter picture. ?phone tries it on a computer. */
export const phone = matchMedia('(pointer: coarse)').matches || asked.has('phone');
