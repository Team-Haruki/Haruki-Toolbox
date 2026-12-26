var e = {
	48: 4,
	49: 5,
	50: 6,
	51: 8,
	52: 10,
	53: 12
}, t = {
	1: [1, [
		-1,
		-1,
		-1,
		0
	]],
	3: [3, [
		0,
		1,
		2,
		-1
	]],
	4: [4, [
		0,
		1,
		2,
		3
	]],
	5: [4, [
		1,
		2,
		3,
		0
	]],
	14: [4, [
		2,
		1,
		0,
		3
	]]
}, n = {
	34: !1,
	45: !1,
	47: !0
};
function r(e, t, n) {
	let r = 0;
	return Array.from({ length: e.mipCount ?? 1 }, (i, a) => {
		let o = Math.max(1, e.width >> a), s = Math.max(1, e.height >> a), c = r;
		return r += Math.ceil(o / t) * Math.ceil(s / t) * n, (
		// src/unity/texturePixels.ts
		function(e, t) {
			if (!e) throw Error(t);
		})(r <= e.data.length, `${e.name}: truncated mip ${a}`), {
			data: e.data.subarray(c, r),
			width: o,
			height: s
		};
	});
}
function i(e) {
	let [n, i] = t[e.format];
	return r(e, 1, n).map(({ data: e, width: t, height: r }) => {
		let a = new Uint8Array(t * r * 4).fill(255);
		return i.forEach((i, o) => {
			if (i >= 0) for (let s = 0; s < t * r; s++) a[s * 4 + o] = e[s * n + i];
		}), {
			data: a,
			width: t,
			height: r
		};
	});
}
export { r as a, i, n, t as r, e as t };
