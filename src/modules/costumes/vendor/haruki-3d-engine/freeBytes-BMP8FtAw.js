// src/unity/freeBytes.ts
function e(e) {
	e.byteLength && e.transfer?.(0);
}
function t({ buffer: t, byteLength: n }) {
	n === t.byteLength && e(t);
}
export { t as n, e as t };
