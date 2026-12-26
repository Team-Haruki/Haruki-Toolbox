import { a as e, n as t, t as n } from "./unityBundle-CmqpJDBe.js";
import { t as r } from "./freeBytes-BMP8FtAw.js";
// \0rolldown/runtime.js
var i = Object.defineProperty, a = (e, t) => {
	let n = Object.setPrototypeOf({}, null);
	for (var r in e) i(n, r, {
		get: e[r],
		enumerable: !0
	});
	return t & 1 || i(n, Symbol.toStringTag, { value: "Module" }), t & 2 ? n : Object.preventExtensions(n);
};
new TextEncoder();
var o = 4096;
function s(e, t, n) {
	let r = t, i = r + n, a = [], s = "";
	for (; r < i;) {
		let t = e[r++];
		if (!(t & 128)) a.push(t);
		else if ((t & 224) == 192) {
			let n = e[r++] & 63;
			a.push((t & 31) << 6 | n);
		} else if ((t & 240) == 224) {
			let n = e[r++] & 63, i = e[r++] & 63;
			a.push((t & 31) << 12 | n << 6 | i);
		} else if ((t & 248) == 240) {
			let n = e[r++] & 63, i = e[r++] & 63, o = e[r++] & 63, s = (t & 7) << 18 | n << 12 | i << 6 | o;
			s > 65535 && (s -= 65536, a.push(s >>> 10 & 1023 | 55296), s = 56320 | s & 1023), a.push(s);
		} else a.push(t);
		a.length >= o && (s += String.fromCharCode(...a), a.length = 0);
	}
	return a.length > 0 && (s += String.fromCharCode(...a)), s;
}
var c = new TextDecoder(), l = 200, 
// node_modules/@msgpack/msgpack/dist.esm/ExtData.mjs
u = class {
	type;
	data;
	constructor(e, t) {
		this.type = e, this.data = t;
	}
}, 
// node_modules/@msgpack/msgpack/dist.esm/DecodeError.mjs
d = class e extends Error {
	constructor(t) {
		super(t);
		let n = Object.create(e.prototype);
		Object.setPrototypeOf(this, n), Object.defineProperty(this, "name", {
			configurable: !0,
			enumerable: !1,
			value: e.name
		});
	}
};
function f(e, t) {
	let n = e.getInt32(t), r = e.getUint32(t + 4);
	return n * 4294967296 + r;
}
function p({ sec: e, nsec: t }) {
	if (e >= 0 && t >= 0 && e <= 0x3ffffffff) {
		if (t === 0 && e <= 0xffffffff) {
			let t = /* @__PURE__ */ new Uint8Array(4);
			return new DataView(t.buffer).setUint32(0, e), t;
		}
		{
			let n = e / 4294967296, r = e | 0, i = /* @__PURE__ */ new Uint8Array(8), a = new DataView(i.buffer);
			return a.setUint32(0, t << 2 | n & 3), a.setUint32(4, r), i;
		}
	}
	{
		let n = /* @__PURE__ */ new Uint8Array(12), r = new DataView(n.buffer);
		return r.setUint32(0, t), function(e, t, n) {
			let r = Math.floor(n / 4294967296);
			e.setUint32(t, r), e.setUint32(8, n);
		}(r, 4, e), n;
	}
}
var m = {
	type: -1,
	encode: function(e) {
		return e instanceof Date ? p(function(e) {
			let t = e.getTime(), n = Math.floor(t / 1e3), r = (t - n * 1e3) * 1e6, i = Math.floor(r / 1e9);
			return {
				sec: n + i,
				nsec: r - i * 1e9
			};
		}(e)) : null;
	},
	decode: function(e) {
		let t = function(e) {
			let t = new DataView(e.buffer, e.byteOffset, e.byteLength);
			switch (e.byteLength) {
				case 4: return {
					sec: t.getUint32(0),
					nsec: 0
				};
				case 8: {
					let e = t.getUint32(0), n = t.getUint32(4);
					return {
						sec: (e & 3) * 4294967296 + n,
						nsec: e >>> 2
					};
				}
				case 12: return {
					sec: f(t, 4),
					nsec: t.getUint32(0)
				};
				default: throw new d(`Unrecognized data size for timestamp (expected 4, 8, or 12): ${e.length}`);
			}
		}(e);
		return /* @__PURE__ */ new Date(t.sec * 1e3 + t.nsec / 1e6);
	}
}, 
// node_modules/@msgpack/msgpack/dist.esm/ExtensionCodec.mjs
h = class e {
	static defaultCodec = new e();
	__brand;
	builtInEncoders = [];
	builtInDecoders = [];
	encoders = [];
	decoders = [];
	constructor() {
		this.register(m);
	}
	register({ type: e, encode: t, decode: n }) {
		if (e >= 0) this.encoders[e] = t, this.decoders[e] = n;
		else {
			let r = -1 - e;
			this.builtInEncoders[r] = t, this.builtInDecoders[r] = n;
		}
	}
	tryToEncode(e, t) {
		for (let n = 0; n < this.builtInEncoders.length; n++) {
			let r = this.builtInEncoders[n];
			if (r != null) {
				let i = r(e, t);
				if (i != null) return new u(-1 - n, i);
			}
		}
		for (let n = 0; n < this.encoders.length; n++) {
			let r = this.encoders[n];
			if (r != null) {
				let i = r(e, t);
				if (i != null) return new u(n, i);
			}
		}
		return e instanceof u ? e : null;
	}
	decode(e, t, n) {
		let r = t < 0 ? this.builtInDecoders[-1 - t] : this.decoders[t];
		return r ? r(e, t, n) : new u(t, e);
	}
};
function g(e) {
	return e instanceof Uint8Array ? e : ArrayBuffer.isView(e) ? new Uint8Array(e.buffer, e.byteOffset, e.byteLength) : e instanceof ArrayBuffer || typeof SharedArrayBuffer < "u" && e instanceof SharedArrayBuffer ? new Uint8Array(e) : Uint8Array.from(e);
}
// node_modules/@msgpack/msgpack/dist.esm/utils/prettyByte.mjs
function _(e) {
	return `${e < 0 ? "-" : ""}0x${Math.abs(e).toString(16).padStart(2, "0")}`;
}
// node_modules/@msgpack/msgpack/dist.esm/CachedKeyDecoder.mjs
var v = 16, y = 16, b = class {
	hit = 0;
	miss = 0;
	caches;
	maxKeyLength;
	maxLengthPerKey;
	constructor(e = v, t = y) {
		this.maxKeyLength = e, this.maxLengthPerKey = t, this.caches = [];
		for (let e = 0; e < this.maxKeyLength; e++) this.caches.push([]);
	}
	canBeCached(e) {
		return e > 0 && e <= this.maxKeyLength;
	}
	find(e, t, n) {
		let r = this.caches[n - 1];
		e: for (let i of r) {
			let r = i.bytes;
			for (let i = 0; i < n; i++) if (r[i] !== e[t + i]) continue e;
			return i.str;
		}
		return null;
	}
	store(e, t) {
		let n = this.caches[e.length - 1], r = {
			bytes: e,
			str: t
		};
		n.length >= this.maxLengthPerKey ? n[Math.random() * n.length | 0] = r : n.push(r);
	}
	decode(e, t, n) {
		let r = this.find(e, t, n);
		if (r != null) return this.hit++, r;
		this.miss++;
		let i = s(e, t, n), a = Uint8Array.prototype.slice.call(e, t, t + n);
		return this.store(a, i), i;
	}
}, 
// node_modules/@msgpack/msgpack/dist.esm/Decoder.mjs
x = "array", S = "map_key", C = "map_value", w = (e) => {
	if (typeof e == "string" || typeof e == "number") return e;
	throw new d("The type of key must be string or number but " + typeof e);
}, T = class {
	stack = [];
	stackHeadPosition = -1;
	get length() {
		return this.stackHeadPosition + 1;
	}
	top() {
		return this.stack[this.stackHeadPosition];
	}
	pushArrayState(e) {
		let t = this.getUninitializedStateFromPool();
		t.type = x, t.position = 0, t.size = e, t.array = Array(e);
	}
	pushMapState(e) {
		let t = this.getUninitializedStateFromPool();
		t.type = S, t.readCount = 0, t.size = e, t.map = {};
	}
	getUninitializedStateFromPool() {
		return this.stackHeadPosition++, this.stackHeadPosition === this.stack.length && this.stack.push({
			type: void 0,
			size: 0,
			array: void 0,
			position: 0,
			readCount: 0,
			map: void 0,
			key: null
		}), this.stack[this.stackHeadPosition];
	}
	release(e) {
		if (this.stack[this.stackHeadPosition] !== e) throw Error("Invalid stack state. Released state is not on top of the stack.");
		if (e.type === x) {
			let t = e;
			t.size = 0, t.array = void 0, t.position = 0, t.type = void 0;
		}
		if (e.type === S || e.type === C) {
			let t = e;
			t.size = 0, t.map = void 0, t.readCount = 0, t.type = void 0;
		}
		this.stackHeadPosition--;
	}
	reset() {
		this.stack.length = 0, this.stackHeadPosition = -1;
	}
}, E = -1, D = /* @__PURE__ */ new DataView(/* @__PURE__ */ new ArrayBuffer(0)), O = new Uint8Array(D.buffer);
try {
	D.getInt8(0);
} catch (e) {
	if (!(e instanceof RangeError)) throw Error("This module is not supported in the current JavaScript engine because DataView does not throw RangeError on out-of-bounds access");
}
var k = /* @__PURE__ */ RangeError("Insufficient data"), A = new b(), j = class e {
	extensionCodec;
	context;
	useBigInt64;
	rawStrings;
	maxStrLength;
	maxBinLength;
	maxArrayLength;
	maxMapLength;
	maxExtLength;
	keyDecoder;
	mapKeyConverter;
	totalPos = 0;
	pos = 0;
	view = D;
	bytes = O;
	headByte = E;
	stack = new T();
	entered = !1;
	constructor(e) {
		this.extensionCodec = e?.extensionCodec ?? h.defaultCodec, this.context = e?.context, this.useBigInt64 = e?.useBigInt64 ?? !1, this.rawStrings = e?.rawStrings ?? !1, this.maxStrLength = e?.maxStrLength ?? 0xffffffff, this.maxBinLength = e?.maxBinLength ?? 0xffffffff, this.maxArrayLength = e?.maxArrayLength ?? 0xffffffff, this.maxMapLength = e?.maxMapLength ?? 0xffffffff, this.maxExtLength = e?.maxExtLength ?? 0xffffffff, this.keyDecoder = e?.keyDecoder === void 0 ? A : e.keyDecoder, this.mapKeyConverter = e?.mapKeyConverter ?? w;
	}
	clone() {
		return new e({
			extensionCodec: this.extensionCodec,
			context: this.context,
			useBigInt64: this.useBigInt64,
			rawStrings: this.rawStrings,
			maxStrLength: this.maxStrLength,
			maxBinLength: this.maxBinLength,
			maxArrayLength: this.maxArrayLength,
			maxMapLength: this.maxMapLength,
			maxExtLength: this.maxExtLength,
			keyDecoder: this.keyDecoder
		});
	}
	reinitializeState() {
		this.totalPos = 0, this.headByte = E, this.stack.reset();
	}
	setBuffer(e) {
		let t = g(e);
		this.bytes = t, this.view = new DataView(t.buffer, t.byteOffset, t.byteLength), this.pos = 0;
	}
	appendBuffer(e) {
		if (this.headByte === E && !this.hasRemaining(1)) this.setBuffer(e);
		else {
			let t = this.bytes.subarray(this.pos), n = g(e), r = new Uint8Array(t.length + n.length);
			r.set(t), r.set(n, t.length), this.setBuffer(r);
		}
	}
	hasRemaining(e) {
		return this.view.byteLength - this.pos >= e;
	}
	createExtraByteError(e) {
		let { view: t, pos: n } = this;
		return /* @__PURE__ */ RangeError(`Extra ${t.byteLength - n} of ${t.byteLength} byte(s) found at buffer[${e}]`);
	}
	decode(e) {
		if (this.entered) return this.clone().decode(e);
		try {
			this.entered = !0, this.reinitializeState(), this.setBuffer(e);
			let t = this.doDecodeSync();
			if (this.hasRemaining(1)) throw this.createExtraByteError(this.pos);
			return t;
		} finally {
			this.entered = !1;
		}
	}
	*decodeMulti(e) {
		if (this.entered) yield* this.clone().decodeMulti(e);
		else try {
			for (this.entered = !0, this.reinitializeState(), this.setBuffer(e); this.hasRemaining(1);) yield this.doDecodeSync();
		} finally {
			this.entered = !1;
		}
	}
	async decodeAsync(e) {
		if (this.entered) return this.clone().decodeAsync(e);
		try {
			this.entered = !0;
			let t = !1, n;
			for await (let r of e) {
				if (t) throw this.entered = !1, this.createExtraByteError(this.totalPos);
				this.appendBuffer(r);
				try {
					n = this.doDecodeSync(), t = !0;
				} catch (e) {
					if (!(e instanceof RangeError)) throw e;
				}
				this.totalPos += this.pos;
			}
			if (t) {
				if (this.hasRemaining(1)) throw this.createExtraByteError(this.totalPos);
				return n;
			}
			let { headByte: r, pos: i, totalPos: a } = this;
			throw RangeError(`Insufficient data in parsing ${_(r)} at ${a} (${i} in the current buffer)`);
		} finally {
			this.entered = !1;
		}
	}
	decodeArrayStream(e) {
		return this.decodeMultiAsync(e, !0);
	}
	decodeStream(e) {
		return this.decodeMultiAsync(e, !1);
	}
	async *decodeMultiAsync(e, t) {
		if (this.entered) yield* this.clone().decodeMultiAsync(e, t);
		else try {
			this.entered = !0;
			let n = t, r = -1;
			for await (let i of e) {
				if (t && r === 0) throw this.createExtraByteError(this.totalPos);
				this.appendBuffer(i), n && (r = this.readArraySize(), n = !1, this.complete());
				try {
					for (; yield this.doDecodeSync(), --r !== 0;);
				} catch (e) {
					if (!(e instanceof RangeError)) throw e;
				}
				this.totalPos += this.pos;
			}
		} finally {
			this.entered = !1;
		}
	}
	doDecodeSync() {
		e: for (;;) {
			let e = this.readHeadByte(), t;
			if (e >= 224) t = e - 256;
			else if (e < 192) {
				if (e < 128) t = e;
				else if (e < 144) {
					let n = e - 128;
					if (n !== 0) {
						this.pushMapState(n), this.complete();
						continue;
					}
					t = {};
				} else if (e < 160) {
					let n = e - 144;
					if (n !== 0) {
						this.pushArrayState(n), this.complete();
						continue;
					}
					t = [];
				} else {
					let n = e - 160;
					t = this.decodeString(n, 0);
				}
			} else if (e === 192) t = null;
			else if (e === 194) t = !1;
			else if (e === 195) t = !0;
			else if (e === 202) t = this.readF32();
			else if (e === 203) t = this.readF64();
			else if (e === 204) t = this.readU8();
			else if (e === 205) t = this.readU16();
			else if (e === 206) t = this.readU32();
			else if (e === 207) t = this.useBigInt64 ? this.readU64AsBigInt() : this.readU64();
			else if (e === 208) t = this.readI8();
			else if (e === 209) t = this.readI16();
			else if (e === 210) t = this.readI32();
			else if (e === 211) t = this.useBigInt64 ? this.readI64AsBigInt() : this.readI64();
			else if (e === 217) {
				let e = this.lookU8();
				t = this.decodeString(e, 1);
			} else if (e === 218) {
				let e = this.lookU16();
				t = this.decodeString(e, 2);
			} else if (e === 219) {
				let e = this.lookU32();
				t = this.decodeString(e, 4);
			} else if (e === 220) {
				let e = this.readU16();
				if (e !== 0) {
					this.pushArrayState(e), this.complete();
					continue;
				}
				t = [];
			} else if (e === 221) {
				let e = this.readU32();
				if (e !== 0) {
					this.pushArrayState(e), this.complete();
					continue;
				}
				t = [];
			} else if (e === 222) {
				let e = this.readU16();
				if (e !== 0) {
					this.pushMapState(e), this.complete();
					continue;
				}
				t = {};
			} else if (e === 223) {
				let e = this.readU32();
				if (e !== 0) {
					this.pushMapState(e), this.complete();
					continue;
				}
				t = {};
			} else if (e === 196) {
				let e = this.lookU8();
				t = this.decodeBinary(e, 1);
			} else if (e === 197) {
				let e = this.lookU16();
				t = this.decodeBinary(e, 2);
			} else if (e === 198) {
				let e = this.lookU32();
				t = this.decodeBinary(e, 4);
			} else if (e === 212) t = this.decodeExtension(1, 0);
			else if (e === 213) t = this.decodeExtension(2, 0);
			else if (e === 214) t = this.decodeExtension(4, 0);
			else if (e === 215) t = this.decodeExtension(8, 0);
			else if (e === 216) t = this.decodeExtension(16, 0);
			else if (e === 199) {
				let e = this.lookU8();
				t = this.decodeExtension(e, 1);
			} else if (e === 200) {
				let e = this.lookU16();
				t = this.decodeExtension(e, 2);
			} else if (e === 201) {
				let e = this.lookU32();
				t = this.decodeExtension(e, 4);
			} else throw new d(`Unrecognized type byte: ${_(e)}`);
			this.complete();
			let n = this.stack;
			for (; n.length > 0;) {
				let e = n.top();
				if (e.type === x) {
					if (e.array[e.position] = t, e.position++, e.position === e.size) t = e.array, n.release(e);
					else continue e;
				} else if (e.type === S) {
					if (t === "__proto__") throw new d("The key __proto__ is not allowed");
					e.key = this.mapKeyConverter(t), e.type = C;
					continue e;
				} else if (e.map[e.key] = t, e.readCount++, e.readCount === e.size) t = e.map, n.release(e);
				else {
					e.key = null, e.type = S;
					continue e;
				}
			}
			return t;
		}
	}
	readHeadByte() {
		return this.headByte === E && (this.headByte = this.readU8()), this.headByte;
	}
	complete() {
		this.headByte = E;
	}
	readArraySize() {
		let e = this.readHeadByte();
		switch (e) {
			case 220: return this.readU16();
			case 221: return this.readU32();
			default:
				if (e < 160) return e - 144;
				throw new d(`Unrecognized array type byte: ${_(e)}`);
		}
	}
	pushMapState(e) {
		if (e > this.maxMapLength) throw new d(`Max length exceeded: map length (${e}) > maxMapLengthLength (${this.maxMapLength})`);
		this.stack.pushMapState(e);
	}
	pushArrayState(e) {
		if (e > this.maxArrayLength) throw new d(`Max length exceeded: array length (${e}) > maxArrayLength (${this.maxArrayLength})`);
		this.stack.pushArrayState(e);
	}
	decodeString(e, t) {
		return !this.rawStrings || this.stateIsMapKey() ? this.decodeUtf8String(e, t) : this.decodeBinary(e, t);
	}
	decodeUtf8String(e, t) {
		if (e > this.maxStrLength) throw new d(`Max length exceeded: UTF-8 byte length (${e}) > maxStrLength (${this.maxStrLength})`);
		if (this.bytes.byteLength < this.pos + t + e) throw k;
		let n = this.pos + t, r;
		return r = this.stateIsMapKey() && this.keyDecoder?.canBeCached(e) ? this.keyDecoder.decode(this.bytes, n, e) : function(e, t, n) {
			return n > l ? function(e, t, n) {
				let r = e.subarray(t, t + n);
				return c.decode(r);
			}(e, t, n) : s(e, t, n);
		}(this.bytes, n, e), this.pos += t + e, r;
	}
	stateIsMapKey() {
		return this.stack.length > 0 && this.stack.top().type === S;
	}
	decodeBinary(e, t) {
		if (e > this.maxBinLength) throw new d(`Max length exceeded: bin length (${e}) > maxBinLength (${this.maxBinLength})`);
		if (!this.hasRemaining(e + t)) throw k;
		let n = this.pos + t, r = this.bytes.subarray(n, n + e);
		return this.pos += t + e, r;
	}
	decodeExtension(e, t) {
		if (e > this.maxExtLength) throw new d(`Max length exceeded: ext length (${e}) > maxExtLength (${this.maxExtLength})`);
		let n = this.view.getInt8(this.pos + t), r = this.decodeBinary(e, t + 1);
		return this.extensionCodec.decode(r, n, this.context);
	}
	lookU8() {
		return this.view.getUint8(this.pos);
	}
	lookU16() {
		return this.view.getUint16(this.pos);
	}
	lookU32() {
		return this.view.getUint32(this.pos);
	}
	readU8() {
		let e = this.view.getUint8(this.pos);
		return this.pos++, e;
	}
	readI8() {
		let e = this.view.getInt8(this.pos);
		return this.pos++, e;
	}
	readU16() {
		let e = this.view.getUint16(this.pos);
		return this.pos += 2, e;
	}
	readI16() {
		let e = this.view.getInt16(this.pos);
		return this.pos += 2, e;
	}
	readU32() {
		let e = this.view.getUint32(this.pos);
		return this.pos += 4, e;
	}
	readI32() {
		let e = this.view.getInt32(this.pos);
		return this.pos += 4, e;
	}
	readU64() {
		let e = function(e, t) {
			let n = e.getUint32(t), r = e.getUint32(t + 4);
			return n * 4294967296 + r;
		}(this.view, this.pos);
		return this.pos += 8, e;
	}
	readI64() {
		let e = f(this.view, this.pos);
		return this.pos += 8, e;
	}
	readU64AsBigInt() {
		let e = this.view.getBigUint64(this.pos);
		return this.pos += 8, e;
	}
	readI64AsBigInt() {
		let e = this.view.getBigInt64(this.pos);
		return this.pos += 8, e;
	}
	readF32() {
		let e = this.view.getFloat32(this.pos);
		return this.pos += 4, e;
	}
	readF64() {
		let e = this.view.getFloat64(this.pos);
		return this.pos += 8, e;
	}
}, 
// src/unity/gameBuiltins.json
M = [
	[
		"unity default resources",
		10101,
		"Shader",
		"GUI/Text Shader",
		"d85b9760b677ddd70bc34eb11aca07f72419733babfc73f9bde805fea5ce1ec1"
	],
	[
		"unity default resources",
		10200,
		"Mesh",
		"pSphere1",
		"7f42e737c7441a0d3aaecac6a7a05e5beb7f80ad9d47bf424dcbb79bd1064ef8"
	],
	[
		"unity default resources",
		10202,
		"Mesh",
		"Cube",
		"d8f0b9cf294e3ec49acb73d4a738a70b282c4e06890f354bb2ffe09c9be47b19"
	],
	[
		"unity default resources",
		10206,
		"Mesh",
		"Cylinder",
		"08d35810887944dd5a910300910893a50b18978072f25729fa3a62a853200f9a"
	],
	[
		"unity default resources",
		10207,
		"Mesh",
		"Sphere",
		"c4495d82afd6189fb73b70b42a2835b00fbbe16e14a19feab2bdde7ece7f15e6"
	],
	[
		"unity default resources",
		10209,
		"Mesh",
		"Plane",
		"2f4a5ee17d263469e0db65a691f17623ec514c5d69a4ecf4bd4daaba7e9ecf1b"
	],
	[
		"unity default resources",
		10210,
		"Mesh",
		"Quad",
		"a011b7668060df09340e550322f72f1ea635e5c8461ea3fbfb2a6f4071fff82a"
	],
	[
		"unity_builtin_extra",
		6,
		"Shader",
		"Legacy Shaders/VertexLit",
		"b8a7778953a692e095487691b60520a5133577ee9e8d2dcfc948a8de06dd45d7"
	],
	[
		"unity_builtin_extra",
		7,
		"Shader",
		"Legacy Shaders/Diffuse",
		"0c9a9fb5b53b96ba19841f618d3a92aed3c972fe0b1a7181992b5022e7010574"
	],
	[
		"unity_builtin_extra",
		10720,
		"Shader",
		"Mobile/Particles/Additive",
		"7de0fcab29d6e4c86747633b527085f803b306163ef8d1087c71d71fc69f7976"
	],
	[
		"unity_builtin_extra",
		10721,
		"Shader",
		"Mobile/Particles/Alpha Blended",
		"85fa6093c8cc2adff2e0db957cef8e54fabbc34badb7e4cb49a87fb9bba10074"
	],
	[
		"unity_builtin_extra",
		10753,
		"Shader",
		"Sprites/Default",
		"4cd08bfd25a678e1a06bcdd44ab32660cb01d97f2ceeac8387ebd5e7f62a7149"
	],
	[
		"unity_builtin_extra",
		10757,
		"Shader",
		"Sprites/Mask",
		"c45aed6d274b809d8b7fc872d7e9906c29eafbf98817e8596283ec8739c5adbc"
	]
], N = null, P = null, F = /* @__PURE__ */ new Map();
function I(e) {
	return Uint8Array.from(atob(e), (e) => e.charCodeAt(0));
}
function L(e) {
	if (!N) throw Error(`The built-in mesh ${e} has not been loaded`);
	let t = N[String(e)];
	return {
		...t,
		m_IndexBuffer: I(t.m_IndexBuffer),
		m_VertexData: {
			...t.m_VertexData,
			m_DataSize: I(t.m_VertexData.m_DataSize)
		},
		m_StreamData: {
			...t.m_StreamData,
			offset: BigInt(t.m_StreamData.offset)
		}
	};
}
function R(e) {
	let r = e.toLowerCase(), i = F.get(r);
	if (i) return i;
	if (r !== "unity default resources" && r !== "unity_builtin_extra") return null;
	let a = /* @__PURE__ */ new Map();
	for (let [e, t, i, o] of M) {
		if (e !== r) continue;
		let s = BigInt(t), c = i === "Mesh" ? n.Mesh : n.Shader;
		if (i !== "Mesh" && i !== "Shader") throw Error(`Unsupported built-in ${i} ${o}`);
		let l;
		a.set(s, {
			pathId: s,
			classId: c,
			typeName: i,
			scriptTypeIndex: -1,
			byteStart: 0,
			byteSize: 0,
			readOnce() {
				return this.read();
			},
			read() {
				return l ??= c === n.Mesh ? L(Number(t)) : {
					m_Name: o,
					m_ParsedForm: { m_Name: o }
				};
			}
		});
	}
	let o = new t(r, a);
	return F.set(r, o), o;
}
function z(e, t) {
	if (!t?.m_PathID) return null;
	let r = e.externalCab(t.m_FileID), i = r ? R(r)?.object(t.m_PathID) : e.local(t);
	return i?.classId === n.Mesh ? i : null;
}
// src/unity/originalBundleStore.ts
var B = /* @__PURE__ */ a({
	OriginalBundleStore: () => q,
	SHADERS: () => V,
	decodeOriginalBundleBytes: () => G,
	readOriginalCatalog: () => K
}), V = "shader/live";
function H(e, t) {
	if (!e) throw Error(t);
}
var U = [
	85,
	110,
	105,
	116,
	121,
	70,
	83,
	0
], W = (e, t = 0) => U.every((n, r) => e[t + r] === n);
function G(e, t) {
	if (W(e)) return e;
	let n = e[0];
	H(e.length > 4 && (n === 16 || n === 32) && e[1] === 0 && e[2] === 0 && e[3] === 0, `original bundle ${t} is neither UnityFS nor an encrypted game bundle`);
	let r = e.subarray(4);
	if (n === 16 && r.length >= 128) for (let e = 0; e < 128; e++) (e & 7) < 5 && (r[e] ^= 255);
	return H(W(r), `original bundle ${t} has header 0x${n.toString(16)} but does not decrypt to UnityFS`), r;
}
function K(e) {
	let t = e.find((e) => e !== 32 && e !== 10 && e !== 13 && e !== 9) === 123 ? JSON.parse(new TextDecoder().decode(e)) : new j(void 0).decode(e);
	return H(t && typeof t.bundles == "object" && t.bundles, "AssetBundleInfo has no bundles"), {
		version: String(t.version ?? ""),
		bundles: new Map(Object.entries(t.bundles))
	};
}
var q = class {
	host;
	cacheBytes;
	read;
	catalogPromise = null;
	open = /* @__PURE__ */ new Map();
	sizes = /* @__PURE__ */ new Map();
	byCabName = /* @__PURE__ */ new Map();
	total = 0;
	users = 0;
	constructor(e, n = 402653184, r = (e, n) => new t(e, n)) {
		this.host = e, this.cacheBytes = n, this.read = r;
	}
	catalog() {
		if (!this.catalogPromise) {
			let e = this.host.catalog().then(K);
			this.catalogPromise = e, e.catch(() => {
				this.catalogPromise === e && (this.catalogPromise = null);
			});
		}
		return this.catalogPromise;
	}
	async has(e) {
		return (await this.catalog()).bundles.has(e);
	}
	byCab(e) {
		return this.byCabName.get(e) ?? R(e);
	}
	async loadGameMeshes(e) {
		e.externalFiles.includes("unity default resources") && await function(e) {
			return P ??= e().then((e) => {
				N = JSON.parse(new TextDecoder().decode(e));
			}).catch((e) => {
				throw P = null, e;
			});
		}(() => this.host.gameMeshes());
	}
	async use(e) {
		this.users++;
		try {
			return await e();
		} finally {
			this.users--, this.evict(null);
		}
	}
	async load(e) {
		let t = await this.loadOne(e), n = t.assetBundle.m_Dependencies.filter((e) => e !== "shader/live" || this.host.onBundleIndex);
		return await Promise.all(n.map((e) => this.load(e))), t;
	}
	release(e) {
		let t = this.sizes.get(e);
		t === void 0 || [...this.byCabName.values()].some(({ assetBundle: t }) => t.m_Dependencies.includes(e)) || (this.open.get(e)?.then((e) => {
			this.byCabName.get(e.cabName) === e && this.byCabName.delete(e.cabName), e.compact().forEach(r);
		}), this.open.delete(e), this.sizes.delete(e), this.total -= t);
	}
	async compact(e) {
		let t = [], n = e === void 0 ? [...this.open.values()] : [this.open.get(e)];
		for (let e of n) t.push(...(await e?.catch(() => void 0))?.compact() ?? []);
		return t;
	}
	loadOne(t) {
		let n = this.open.get(t);
		return n ? (this.open.delete(t), this.open.set(t, n)) : (n = (async () => {
			let n = await this.catalog(), r = n.bundles.get(t);
			H(r, `original bundle ${t} is not in the AssetBundleInfo`);
			let i = G(await this.host.bundle(r, n.version), t), a = this.read(t, i);
			return this.host.onBundleIndex?.(e(a)), this.byCabName.set(a.cabName, a), this.sizes.set(t, a.size), this.total += a.size, this.evict(t), a;
		})(), this.open.set(t, n), n.catch(() => this.open.delete(t))), n;
	}
	evict(e) {
		if (!(this.users > 0)) for (let t of this.open.keys()) {
			if (this.total <= this.cacheBytes) break;
			let n = this.sizes.get(t);
			t !== e && t !== "shader/live" && n !== void 0 && (this.open.get(t).then((e) => {
				this.byCabName.get(e.cabName) === e && this.byCabName.delete(e.cabName);
			}), this.open.delete(t), this.sizes.delete(t), this.total -= n);
		}
	}
};
export { q as OriginalBundleStore, V as SHADERS, G as decodeOriginalBundleBytes, z as n, K as readOriginalCatalog, B as t };
