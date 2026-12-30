import { n as e } from "./freeBytes-BMP8FtAw.js";
import { t } from "./workerPool-ClN10lV1.js";
// src/content/bundleDownload.ts
async function n(e, t, n, r) {
	let i = 0, a = null, o, s = "", c, l = [], u = 0, d = 0;
	for (;;) {
		t?.throwIfAborted();
		let f = o ? i : 0;
		try {
			let p = o && f ? {
				Range: `bytes=${f}-`,
				"If-Range": o
			} : void 0;
			d++;
			let m = await fetch(e, {
				headers: p,
				signal: t
			}), h = m.headers.get("ETag");
			s = m.headers.get("Content-Encoding")?.toLowerCase() ?? "";
			let g = !s || s === "identity", _;
			if (m.status === 206) {
				let [t, n, r] = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(m.headers.get("Content-Range") ?? "")?.slice(1).map(Number) ?? [];
				if (!f || !g || h !== o || t !== f || !Number.isSafeInteger(n) || !Number.isSafeInteger(r) || n < t || n >= r || a !== null && a !== r) throw await m.body?.cancel(), Error(`${e.pathname}: invalid resume response at byte ${f}`);
				a = r, _ = n + 1;
			} else if (m.status === 200) {
				i = 0, l.length = 0;
				let e = Number(m.headers.get("Content-Length") ?? NaN);
				a = g && Number.isSafeInteger(e) && e >= 0 ? e : null, c = a === null ? void 0 : new Uint8Array(a);
				let t = m.headers.get("Accept-Ranges")?.toLowerCase() === "bytes";
				o = g && t && h && /^"[^"]*"$/.test(h) ? h : void 0, _ = a;
			} else {
				await m.body?.cancel();
				let t = `${e.pathname}: HTTP ${m.status}`;
				throw m.status === 408 || m.status >= 500 ? TypeError(t) : Error(t);
			}
			r?.(i, a);
			let v = m.body?.getReader();
			if (!v) throw Error(`${e.pathname}: no response body`);
			try {
				for (;;) {
					let { done: t, value: o } = await v.read();
					if (t) break;
					if (_ !== null && i + o.byteLength > _) throw Error(`${e.pathname}: response exceeds its byte range`);
					c ? c.set(o, i) : l.push(o), i += o.byteLength, n?.(c ?? /* @__PURE__ */ new Uint8Array(), i), r?.(i, a);
				}
			} catch (e) {
				throw v.cancel().catch(() => {}), e;
			} finally {
				v.releaseLock();
			}
			if (_ !== null && i !== _) throw TypeError(`${e.pathname}: response ended at byte ${i}`);
			if (a === null || i === a) break;
			u = 0;
		} catch (e) {
			if (t?.throwIfAborted(), !(e instanceof TypeError || e instanceof DOMException && e.name === "NetworkError")) throw e;
			if (a !== null && i === a) break;
			if ((u = o && i > f ? 0 : u + 1) > 10) throw e;
			await new Promise((e) => setTimeout(e, Math.min(125 * 2 ** u, 4e3)));
		}
	}
	return {
		bytes: c?.buffer ?? await new Blob(l).arrayBuffer(),
		encoding: s,
		requests: d
	};
}
function r(e) {
	if (!e) return n;
	let t = [], r = 0, i = () => {
		let n = 0, i = 0;
		for (let e of t) n += e.received, i = i === null || e.total === null ? null : i + e.total;
		e({
			received: n,
			total: i,
			active: r
		});
	};
	return async (e, a, o) => {
		let s = {
			received: 0,
			total: null
		};
		t.push(s), r++, i();
		try {
			return await n(e, a, o, (e, t) => {
				s.received = e, s.total = t, i();
			});
		} finally {
			s.total = s.received, r--, i();
		}
	};
}
// src/content/unpack.ts
async function i() {
	let e = (e) => Uint8Array.from(atob(e), (e) => e.charCodeAt(0)), t = (t) => WebAssembly.compile(e(t)), [{ module: n, plain: r }, i] = await Promise.all([import("./unpackWasm-7fhzcaR6.js").then(async ({ unpackWasm: e }) => ({
		module: await t(e),
		plain: !1
	})).catch(() => import("./unpackWasmPlain-CL0x3tao.js").then(async ({ unpackWasmPlain: e }) => ({
		module: await t(e),
		plain: !0
	}))), import("./typeTrees-C7tU--Js.js").then(({ typeTrees: t }) => e(t))]);
	return {
		module: n,
		plain: r,
		start: p({
			module: n,
			plain: r,
			start: /* @__PURE__ */ new Uint8Array()
		}, i)
	};
}
var a, o = 24 << 20;
function s({ module: e, plain: t }, n) {
	let r = a?.plain === t ? a.unpacker : new WebAssembly.Instance(e).exports;
	a = void 0, r.clear();
	let [i, s] = n(r, (e) => {
		let t = r.take(e.length);
		return new Uint8Array(r.memory.buffer).set(e, t), t;
	});
	if (!i) throw Error("Damaged content file");
	let c = new Uint32Array(r.memory.buffer, i, s >> 2), l = new Uint8Array(s);
	for (let e = 0; e < s; e += 16384) {
		let t = Math.min(e + 16384, s), n = e >> 2;
		for (; n < t >> 2 && !c[n];) n++;
		(n < t >> 2 || t & 3) && l.set(new Uint8Array(r.memory.buffer, i + e, t - e), e);
	}
	return r.memory.buffer.byteLength <= o && (a = {
		unpacker: r,
		plain: t
	}), l;
}
var c = (e) => e.length > 24 && e[0] === 72 && e[1] === 77 && e[2] === 86 && e[3] === 52, l = (e) => {
	let t = new DataView(e.buffer, e.byteOffset, e.length);
	return (n) => n + 4 <= e.length ? t.getUint32(n, !0) : NaN;
};
function u(e, t = e.length) {
	if (t < Math.min(e.length, 24)) return null;
	if (!c(e)) throw Error("Damaged content file");
	let n = l(e), r = n(8);
	if (t < Math.min(e.length, 24 + r * 16)) return null;
	let i = 24 + r * 16 + n(12) + n(20);
	if (!(i <= e.length)) throw Error("Damaged content file");
	let a = [], o = [], s = [];
	for (let e = 0; e < r; e++) {
		let [t, i, c, l] = [
			0,
			4,
			8,
			12
		].map((t) => n(24 + e * 16 + t));
		if (c < 0x80000000 && c >= 0x40000000) continue;
		let u = i * 4 * (c && c < 0x80000000 ? c : 1);
		if (l >= r) throw Error("Damaged content file");
		s[l] ??= 0, (a[l] ??= []).push(s[l], i, c, 0), (o[l] ??= []).push([t, u]), s[l] += u;
	}
	return {
		rest: i,
		groups: Array.from(a, (e, t) => {
			if (!e) throw Error("Damaged content file");
			return {
				parts: new Uint32Array(e),
				size: s[t],
				places: o[t]
			};
		})
	};
}
function d(e, t) {
	let n = t + 4 + l(e)(t);
	if (!(n <= e.length)) throw Error("Damaged content file");
	return n;
}
function f(e, t, n) {
	return t.forEach(({ places: t }, r) => {
		let i = 0;
		for (let [a, o] of t) e.set(n[r].subarray(i, i += o), a);
	}), e;
}
var p = (e, t) => s(e, (n, r) => {
	if (t instanceof Uint8Array) {
		let i = r(t), a = n.unpacked_size(i, t.length);
		return [a && n.unpack(i, t.length, r(e.start), e.start.length), a];
	}
	let { bytes: i, parts: a, size: o } = t;
	return [n.unpack_group(r(i), i.length, r(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)), a.length / 4, o), o];
}), m = new t(() => new Worker(new URL(
	/* @vite-ignore */
	new URL("assets/unpack.worker-8D1ENTOB.js", import.meta.url).href,
	"" + import.meta.url
), { type: "module" }), (e) => p(e.decoder, e.job), 15, 1e3, (e) => !!e && e.length > o, (e) => {
	if (e.job instanceof Uint8Array) {
		let t = e.job.slice();
		return [{
			...e,
			job: t
		}, [t.buffer]];
	}
	let t = e.job.bytes.slice();
	return [{
		...e,
		job: {
			...e.job,
			bytes: t
		}
	}, [t.buffer]];
}), h = /* @__PURE__ */ new Uint8Array(), g;
function _(t = !1) {
	let n, r = null, a = 0, o, s = [], c = (e) => {
		let n = (g ??= i()).then(({ module: n, plain: r, start: i }) => m.run({
			decoder: {
				module: n,
				plain: r,
				start: e instanceof Uint8Array ? i : h
			},
			job: e
		}, t));
		return n.catch(() => {}), n;
	}, _ = (t, i) => {
		if (t.buffer !== n?.buffer && (n = t, [r, o, s] = [
			null,
			void 0,
			[]
		]), !(!(r ??= u(t, i))?.groups.length || i < r.rest)) for (o || (o = c(t.subarray(0, r.rest)), a = r.rest); s.length < r.groups.length && i >= a + 4;) {
			let n = d(t, a), { parts: l, size: u } = r.groups[s.length];
			if (i < n) break;
			let p = o, m = r.groups[s.length], h = c({
				bytes: t.subarray(a + 4, n),
				parts: l,
				size: u
			}).then(async (t) => {
				f(await p, [m], [t]), e(t);
			});
			h.catch(() => {}), s.push(h), a = n;
		}
	};
	return {
		arrived(e, t) {
			try {
				_(e, t);
			} catch {}
		},
		async finish(e) {
			if (_(e, e.length), o) {
				if (s.length < r.groups.length) throw Error("Damaged content file");
				let e = o;
				return await Promise.all(s), await e;
			}
			let n = await (g ??= i());
			if (l(e)(4) < 1 << 18) try {
				return p(n, e);
			} catch {}
			return await m.run({
				decoder: n,
				job: e
			}, t);
		}
	};
}
// src/content/packedBundles.ts
var v = /^(live_pv\/model\/characterv2\/face\/\d+\/)\d{4}$/, y = /* @__PURE__ */ new WeakMap();
function b(e, t) {
	let n = v.exec(e)?.[1];
	if (!n) return null;
	let r = y.get(t);
	if (!r) {
		y.set(t, r = /* @__PURE__ */ new Map());
		for (let e of [...t.keys()].filter((e) => v.test(e)).sort()) {
			let t = v.exec(e)[1], n = r.get(t);
			n ? n.length < 2 && n.push(e) : r.set(t, [e]);
		}
	}
	let i = r.get(n);
	return i?.length === 2 ? {
		folder: n,
		faces: i
	} : null;
}
function x(e, t) {
	let n = (e) => `${t.get(e).crc}-${t.get(e).fileSize}`, r = b(e, t);
	if (!r) return [`${e}-${n(e)}.hmv4`];
	let i = r.faces.map(n).join("-");
	return [`${e}-${n(e)}-${i}.hmv4`, `${r.folder}shared-${i}.hmv4`];
}
var S = [
	85,
	110,
	105,
	116,
	121,
	70,
	83,
	0
], C = (e) => S.every((t, n) => e[n] === t), w = (e, t) => C(e) ? e : function(e, t) {
	let [n, r] = new Uint32Array(e.buffer, e.byteOffset, 2), i = new Uint32Array(e.buffer, e.byteOffset + 8, n * 3), a = new Uint8Array(r), o = 0, s = 8 + n * 12, c = (t) => {
		a.set(e.subarray(s, s += t - o), o), o = t;
	};
	for (let e = 0; e < n * 3; e += 3) {
		let n = i[e + 1] * 4, r = i[e + 2] * 4;
		c(i[e] * 4), a.set(t.subarray(n, n + r), o), o += r;
	}
	if (c(r), s !== e.length) throw Error("Damaged content file");
	return a;
}(e, t), T = (e, { crc: t, fileSize: n }) => `${e.split("/").map(encodeURIComponent).join("/")}-${t >>> 0}-${n}.bundle.br`;
function E(e) {
	let t = r(), n = !1;
	return async (r, i, a) => {
		let o = new URL(T(r.bundleName, r), e);
		if (n) throw Error(`${o.pathname} cannot be read here`);
		let { bytes: s, requests: c } = await t(o, i, a), l = new Uint8Array(s);
		if (!C(l)) {
			try {
				let e = new Blob([l]).stream().pipeThrough(new DecompressionStream("brotli"));
				l = new Uint8Array(await new Response(e).arrayBuffer());
			} catch {
				n = !0;
			}
			if (!C(l)) throw Error(`${o.pathname} is no bundle`);
		}
		return {
			bytes: l,
			size: s.byteLength,
			requests: c
		};
	};
}
function D(e) {
	let t = r(), n = /* @__PURE__ */ new Map();
	g ??= i(), m.warm();
	let a = async (n, r) => {
		let { arrived: i, finish: a } = _();
		return await a(new Uint8Array((await t(new URL(n.split("/").map(encodeURIComponent).join("/"), e), r, i)).bytes));
	};
	return async (e, t, r) => {
		let [i, o] = x(e, t);
		if (!o) return await a(i, r);
		let s = n.get(o) ?? a(o);
		n.delete(o), n.set(o, s), s.catch(() => n.delete(o)), n.size > 3 && n.delete(n.keys().next().value);
		let [c, l] = await Promise.all([a(i, r), s]);
		return w(c, l);
	};
}
export { E as brotliBundles, T as brotliFile, w as joinFace, D as packedBundles, x as packedFiles, b as sharedFaces };
