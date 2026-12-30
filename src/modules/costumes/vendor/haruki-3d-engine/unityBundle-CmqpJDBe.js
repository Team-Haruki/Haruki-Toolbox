// src/unity/unityDrawSort.ts
var e = class {
	runtime;
	serialized;
	shaders = /* @__PURE__ */ new Map();
	files = /* @__PURE__ */ new Map();
	range;
	constructor(e = 0, t = 0) {
		this.runtime = e, this.serialized = t;
	}
	create(e = 1) {
		return this.runtime -= 2 * Math.max(e, 1);
	}
	advance(e) {
		if (e > 0x7fffffff - this.serialized) throw RangeError("Unity instance ID overflow");
		return this.serialized += e;
	}
	reserve(e, t) {
		if (t < 0n || t > BigInt(0x7fffffff - this.serialized - 2 >> 1)) throw RangeError("Invalid file range");
		this.range = {
			file: e,
			base: this.advance(2),
			max: t
		}, this.advance(Number(t) * 2);
	}
	resolve(e, t) {
		if (!e || !t) return 0;
		let n = this.files.get(e);
		n || this.files.set(e, n = /* @__PURE__ */ new Map());
		let r = n.get(t);
		if (r !== void 0) return r;
		let i = this.range, a = i?.file === e && t >= 0n && t <= i.max ? i.base + 2 * Number(t) : this.advance(2);
		return n.set(t, a), a;
	}
	open(e) {
		this.resolve(e.file, e.path);
		for (let t of e.shaders) this.shaders.set(t.name, {
			...t,
			file: e.file
		});
		for (let [t, n] of e.refs) t !== "unity_builtin_extra" && t !== "unity default resources" && this.resolve(t, n);
	}
};
function t(e) {
	let { m_PreloadTable: t, m_Container: n } = e.assetBundle, r = [], i = (t) => {
		t.m_PathID && r.push([t.m_FileID ? e.externalCab(t.m_FileID) : e.cabName, t.m_PathID]);
	};
	t.forEach(i);
	for (let e of n) i(e.second.asset);
	let a = 0n, o = [];
	for (let t of e.objects) if (t.classId === 142 && (a = t.pathId), t.classId === 48 && e.name.startsWith("shader/")) {
		let e = t.read().m_ParsedForm;
		e?.m_Name && o.push({
			name: e.m_Name,
			path: t.pathId,
			space: e.m_KeywordNames
		});
	}
	return {
		shaders: o,
		name: e.name,
		file: e.cabName,
		path: a,
		refs: r
	};
}
var n = 0, r = (e) => typeof e == "number" ? e : h.resolve(...e), i = 0x9e3779b1, a = 0x85ebca77, o = 0xc2b2ae3d, s = 668265263, c = Math.imul, l = (e, t) => e << t | e >>> 32 - t;
function u(e, t, n, r, i = 0, a = !1) {
	return (r ? e << 24 | n & 0xffff00 | t & 255 : (e ^ n) << 24 | (t & 255) << 16 | (a ? 0 : i & 65535)) >>> 0;
}
var d = /* @__PURE__ */ new WeakMap(), f = /* @__PURE__ */ new WeakMap(), p = /* @__PURE__ */ new WeakMap(), m = 0, h = new e(-552, 32900), g = {
	srp: !0,
	opaque: 59,
	startupObjects: 3,
	waterObjects: 7
}, _ = Math.fround, v = /* @__PURE__ */ new Float32Array(1), y = new Uint32Array(v.buffer);
function b(e, t, n, r) {
	let i = _(e.x), a = _(e.y), o = _(e.z);
	if ("isOrthographicCamera" in n) {
		let e = n.matrixWorldInverse.elements;
		return _(_(_(_(_(i * _(e[2])) + _(a * _(e[6]))) + _(o * _(e[10]))) + _(e[14])) - r);
	}
	let s = _(i - _(t.x)), c = _(a - _(t.y)), l = _(o - _(t.z)), u = _(_(_(s * s) + _(c * c)) + _(l * l));
	if (!r) return -u;
	let d = _(_(Math.sqrt(u)) + _(r));
	return _(-d * Math.abs(d));
}
var x = class {
	state;
	kind;
	slot;
	ordinal;
	resource;
	pass = 0;
	layer = 0;
	queue = 0;
	depth = 0;
	bucket = 0;
	group = 0xffffffff;
	canvas = 0;
	compatible = 0;
	lod = 0;
	batch = 0;
	first = 0;
	lightmap = 0;
	key = 0;
	meshSlot = 0;
	flags = 23;
	hash = 0;
	node;
	sortingGroup;
	ids = {
		material: 0,
		shader: 0,
		space: []
	};
	identity;
	generation = -1;
	mesh = 0;
	lastKeywords;
	constructor(e, t, n, r, i, a, o = 0) {
		this.state = n, this.kind = r, this.slot = i, this.ordinal = a, this.resource = o, p.has(t) || function(e, t) {
			p.set(e, {
				index: m++,
				renderer: t
			});
		}(t, h.create()), this.node = p.get(t), this.sortingGroup = function(e) {
			for (let t = e; t; t = t.parent) {
				let e = d.get(t);
				if (e) return {
					...e,
					root: t,
					center: t.position.clone()
				};
			}
		}(t), f.has(n) || function(e, t, n, r) {
			f.set(e, {
				material: t,
				shader: n,
				space: [...new Set(e.table.subShaders.flatMap((e) => e.passes.flatMap((e) => e.keywordSpace)))]
			});
		}(n, h.create(), ["shaders/" + n.table.shader, 1n]), this.identity = f.get(n), e.harukiSort = this;
	}
	prepare(e, t, n, r, i, a) {
		this.follow(e, t, n, b(r, n, t, i?.m_SortingFudge ?? 0), i, a);
	}
	follow(e, t, d, f, p, m) {
		this.flags = e ? g.opaque : 23;
		let _ = e ? void 0 : this.sortingGroup, x = ((p?.m_SortingLayerID === 0xeb3cda7b ? 1 : p?.m_SortingLayer ?? 0) << 16 | Math.round(p?.m_SortingOrder ?? 0) + 32768 & 65535) >>> 0;
		if (this.layer = _?.layer ?? x, this.queue = this.state.renderQueue, this.depth = _ ? b(_.center.setFromMatrixPosition(_.root.matrixWorld), d, t, 0) : f, v[0] = this.depth, this.bucket = y[0] >>> 24, this.group = _ ? (_.id << 12 | x & 4095) >>> 0 : 0xffffffff, this.generation !== n) {
			this.generation = n, this.lod = p?.m_LODFadeMode ?? 0, this.canvas = p?.m_CanvasOrder ?? 0, this.first = p?.m_StaticBatchInfo?.firstSubMesh ?? 0, this.batch = Number(!!p?.m_StaticBatchInfo?.subMeshCount), this.lightmap = ((p?.m_LightmapIndexDynamic ?? -1) << 16 | (p?.m_LightmapIndex ?? -1) & 65535) >>> 0, this.ids.material = r(this.identity.material);
			let e = h.shaders.get(this.state.table.shader);
			this.ids.shader = r(e ? [e.file, e.path] : this.identity.shader), this.ids.space = e?.space ?? this.identity.space, this.mesh = r(this.resource), this.lastKeywords = void 0, this.meshSlot = (this.mesh << 16 | this.first + this.slot & 65535) >>> 0;
		}
		m !== this.lastKeywords && (this.lastKeywords = m, this.hash = function(e, t) {
			let n = new Uint32Array(Math.ceil(e.length / 64) * 2);
			e.forEach((e, r) => {
				t.has(e) && (n[r >>> 5] |= 1 << (r & 31));
			});
			let r = 0, u = 0xa58d7cfc;
			if (n.length >= 4) {
				let e = [
					7304010099,
					4649574338,
					0x8f37154b,
					-0xf006466
				];
				for (; r + 4 <= n.length;) for (let t = 0; t < 4; t++) e[t] = c(l(e[t] + c(n[r++], a), 13), i);
				u = l(e[0], 1) + l(e[1], 7) + l(e[2], 12) + l(e[3], 18);
			}
			for (u += n.byteLength; r < n.length;) u = c(l(u + c(n[r++], o), 17), s);
			return u = c(u ^ u >>> 15, a), ((u = c(u ^ u >>> 13, o)) ^ u >>> 16) >>> 0;
		}(this.ids.space, this.state.enabledKeywords), this.key = u(this.ids.shader, this.ids.material, this.hash, g.srp));
	}
};
function S(e, t, n) {
	let r = f.get(e);
	r && e.table === t.table && f.set(t, {
		...r,
		material: n ? r.material : h.create()
	});
}
// src/unity/unityFile.ts
var C = new TextDecoder("utf-8", { fatal: !0 });
function w(e, t) {
	if (!e) throw Error(t);
}
var T = class {
	bytes;
	little;
	view;
	offset = 0;
	views = !1;
	constructor(e, t = !1) {
		this.bytes = e, this.little = t, this.view = new DataView(e.buffer, e.byteOffset, e.byteLength);
	}
	ensure(e) {
		w(e >= 0 && this.offset + e <= this.bytes.length, "truncated Unity data");
	}
	take(e) {
		this.ensure(e);
		let t = this.bytes.subarray(this.offset, this.offset + e);
		return this.offset += e, t;
	}
	u8() {
		return this.ensure(1), this.bytes[this.offset++];
	}
	i8() {
		return this.ensure(1), this.view.getInt8(this.offset++);
	}
	u16() {
		this.ensure(2);
		let e = this.view.getUint16(this.offset, this.little);
		return this.offset += 2, e;
	}
	i16() {
		this.ensure(2);
		let e = this.view.getInt16(this.offset, this.little);
		return this.offset += 2, e;
	}
	u32() {
		this.ensure(4);
		let e = this.view.getUint32(this.offset, this.little);
		return this.offset += 4, e;
	}
	i32() {
		this.ensure(4);
		let e = this.view.getInt32(this.offset, this.little);
		return this.offset += 4, e;
	}
	i64() {
		this.ensure(8);
		let e = this.view.getBigInt64(this.offset, this.little);
		return this.offset += 8, e;
	}
	u64() {
		this.ensure(8);
		let e = this.view.getBigUint64(this.offset, this.little);
		return this.offset += 8, e;
	}
	f32() {
		this.ensure(4);
		let e = this.view.getFloat32(this.offset, this.little);
		return this.offset += 4, e;
	}
	f64() {
		this.ensure(8);
		let e = this.view.getFloat64(this.offset, this.little);
		return this.offset += 8, e;
	}
	align(e = 4) {
		let t = (e - this.offset % e) % e;
		this.ensure(t), this.offset += t;
	}
	cstring() {
		let e = this.bytes.indexOf(0, this.offset);
		w(e >= 0, "unterminated Unity string");
		let t = C.decode(this.bytes.subarray(this.offset, e));
		return this.offset = e + 1, t;
	}
	count(e = 0x7fffffff) {
		let t = this.i32();
		return w(t >= 0 && t <= e, `invalid Unity array length ${t}`), t;
	}
};
function E(e, t) {
	return w(e >= 0n && e <= BigInt(2 ** 53 - 1), `${t} out of range`), Number(e);
}
function D(e, t, n) {
	let r = n & 63;
	return r === 0 ? (w(e.length === t, "uncompressed UnityFS block size mismatch"), e) : (w(r === 2 || r === 3, `unsupported UnityFS block compression ${r}`), function(e, t) {
		let n = new Uint8Array(t), r = 0, i = 0, a = e.length;
		for (; r < a;) {
			let o = e[r++], s = o >>> 4;
			if (s === 15) {
				let t;
				do
					t = e[r++], s += t;
				while (t === 255);
			}
			if (w(r + s <= a && i + s <= t, "LZ4 literal run out of range"), n.set(e.subarray(r, r + s), i), r += s, i += s, r >= a) break;
			let c = e[r] | e[r + 1] << 8;
			r += 2, w(c > 0 && c <= i, "invalid LZ4 match distance");
			let l = o & 15;
			if (l === 15) {
				let t;
				do
					t = e[r++], l += t;
				while (t === 255);
			}
			l += 4, w(i + l <= t, "LZ4 match out of range");
			let u = i - c;
			if (c >= l) n.copyWithin(i, u, u + l), i += l;
			else for (let e = 0; e < l; e++) n[i++] = n[u++];
		}
		return w(i === t, "LZ4 output size mismatch"), n;
	}(e, t));
}
var O = new TextEncoder().encode((/* @__PURE__ */ "AABB.AnimationClip.AnimationCurve.AnimationState.Array.Base.BitField.bitset.bool.char.ColorRGBA.Component.data.deque.double.dynamic_array.FastPropertyName.first.float.Font.GameObject.Generic Mono.GradientNEW.GUID.GUIStyle.int.list.long long.map.Matrix4x4f.MdFour.MonoBehaviour.MonoScript.m_ByteSize.m_Curve.m_EditorClassIdentifier.m_EditorHideFlags.m_Enabled.m_ExtensionPtr.m_GameObject.m_Index.m_IsArray.m_IsStatic.m_MetaFlag.m_Name.m_ObjectHideFlags.m_PrefabInternal.m_PrefabParentObject.m_Script.m_StaticEditorFlags.m_Type.m_Version.Object.pair.PPtr<Component>.PPtr<GameObject>.PPtr<Material>.PPtr<MonoBehaviour>.PPtr<MonoScript>.PPtr<Object>.PPtr<Prefab>.PPtr<Sprite>.PPtr<TextAsset>.PPtr<Texture>.PPtr<Texture2D>.PPtr<Transform>.Prefab.Quaternionf.Rectf.RectInt.RectOffset.second.set.short.size.SInt16.SInt32.SInt64.SInt8.staticvector.string.TextAsset.TextMesh.Texture.Texture2D.Transform.TypelessData.UInt16.UInt32.UInt64.UInt8.unsigned int.unsigned long long.unsigned short.vector.Vector2f.Vector3f.Vector4f.m_ScriptingClassIdentifier.Gradient.Type*.int2_storage.int3_storage.BoundsInt.m_CorrespondingSourceObject.m_PrefabInstance.m_PrefabAsset.FileSize.Hash128.RenderingLayerMask.fixed_array.EntityId.".split(".")).join("\0")), k = 16384;
function A(e, t) {
	return (n, r, i, a) => {
		let o = e.BYTES_PER_ELEMENT;
		if (a && i && n.byteOffset % o === 0) return new e(n.buffer, n.byteOffset, r);
		if (i) {
			let t = new ArrayBuffer(r * o);
			return new Uint8Array(t).set(n.subarray(0, r * o)), new e(t, 0, r);
		}
		let s = new DataView(n.buffer, n.byteOffset, r * o);
		return Array.from({ length: r }, (e, n) => t(s, n * o, !1));
	};
}
var j = (() => {
	let e = {
		size: 1,
		read: (e) => e.u8(),
		array: (e, t) => e.slice(0, t)
	}, t = {
		size: 1,
		read: (e) => e.u8() !== 0,
		array: (e, t) => Array.from(e.subarray(0, t), (e) => e !== 0)
	}, n = {
		size: 1,
		read: (e) => e.i8(),
		array: (e, t) => new Int8Array(e.slice(0, t).buffer)
	}, r = {
		size: 2,
		read: (e) => e.u16(),
		array: A(Uint16Array, (e, t, n) => e.getUint16(t, n))
	}, i = {
		size: 2,
		read: (e) => e.i16(),
		array: A(Int16Array, (e, t, n) => e.getInt16(t, n))
	}, a = {
		size: 4,
		read: (e) => e.u32(),
		array: A(Uint32Array, (e, t, n) => e.getUint32(t, n))
	}, o = {
		size: 4,
		read: (e) => e.i32(),
		array: A(Int32Array, (e, t, n) => e.getInt32(t, n))
	}, s = {
		size: 4,
		read: (e) => e.f32(),
		array: A(Float32Array, (e, t, n) => e.getFloat32(t, n))
	}, c = {
		size: 8,
		read: (e) => e.f64(),
		array: A(Float64Array, (e, t, n) => e.getFloat64(t, n))
	}, l = (e) => ({
		size: 8,
		read: (t) => e ? t.i64() : t.u64(),
		array: (t, n, r) => {
			let i = new DataView(t.buffer, t.byteOffset, n * 8);
			return Array.from({ length: n }, (t, n) => e ? i.getBigInt64(n * 8, r) : i.getBigUint64(n * 8, r));
		}
	});
	return {
		UInt8: e,
		char: e,
		bool: t,
		SInt8: n,
		UInt16: r,
		"unsigned short": r,
		SInt16: i,
		short: i,
		UInt32: a,
		"unsigned int": a,
		"Type*": a,
		SInt32: o,
		int: o,
		float: s,
		double: c,
		UInt64: l(!1),
		"unsigned long long": l(!1),
		FileSize: l(!1),
		SInt64: l(!0),
		"long long": l(!0)
	};
})();
function M(e) {
	let t = (e.metaFlags & k) !== 0, n = (e, t) => t ? (t) => {
		let n = e(t);
		return t.align(), n;
	} : e, r = j[e.type];
	if (r && e.children.length === 0) return n(r.read, t);
	if (e.type === "string") return (e) => {
		let t = e.count(), n = C.decode(e.take(t));
		return e.align(), n;
	};
	if (e.type === "TypelessData") return n((e) => {
		let t = e.take(e.count());
		return e.views ? t : t.slice();
	}, t);
	let i = e.children[0];
	if (i && i.type === "Array") {
		w(i.children.length === 2, `invalid TypeTree array ${e.name}`);
		let r = i.children[1], a = t || (i.metaFlags & k) !== 0, o = j[r.type];
		if (o && r.children.length === 0 && (r.metaFlags & k) === 0) return n((e) => {
			let t = e.count(), n = e.take(t * o.size);
			return o.array(n, t, e.little, e.views);
		}, a);
		if (r.type === "BlendShapeVertex" && r.byteSize === 40) return n((e) => {
			w(e.little, "big-endian blend shapes");
			let { buffer: t } = e.take(e.count() * 40).slice();
			return {
				floats: new Float32Array(t),
				words: new Uint32Array(t)
			};
		}, a);
		let s = M(r);
		return n((e) => {
			let t = e.count();
			r.byteSize > 0 && e.ensure(t * r.byteSize);
			let n = Array(t);
			for (let r = 0; r < t; r++) n[r] = s(e);
			return n;
		}, a);
	}
	if (e.children.length === 0) return e.byteSize === 0 ? n(() => ({}), t) : () => {
		throw Error(`unsupported TypeTree leaf ${e.type} ${e.name}`);
	};
	let a = e.children.map((e) => [e.name, M(e)]);
	return n((e) => {
		let t = {};
		for (let [n, r] of a) t[n] = r(e);
		return t;
	}, t);
}
var N = /* @__PURE__ */ new Map();
function P(e) {
	let t = e.count(1 << 20), n = e.count(1 << 26);
	w(t > 0, "missing embedded TypeTree"), e.take(t * 32 + n);
}
var F = (e, t) => e.length === t.length && e.every((e, n) => e === t[n]);
function I(e, t, n) {
	let r = N.get(e), i;
	r || N.set(e, r = []);
	for (let e of r) F(e.tree, t) && (i = e);
	return i || (i = function(e, t) {
		let n = () => function(e) {
			let t = e.count(1 << 20), n = e.count(1 << 26);
			w(t > 0, "missing embedded TypeTree");
			let r = Array(t);
			for (let n = 0; n < t; n++) {
				e.u16();
				let t = e.u8();
				e.u8();
				let i = e.u32(), a = e.u32(), o = e.i32();
				e.i32();
				let s = e.i32();
				w(e.u64() === 0n, "managed-reference TypeTrees are not supported"), r[n] = {
					level: t,
					typeOffset: i,
					nameOffset: a,
					byteSize: o,
					metaFlags: s
				};
			}
			let i = e.take(n), a = (e) => {
				let t = !(e & 0x80000000), n = t ? i : O, r = t ? e : e & 0x7fffffff, a = n.indexOf(0, r);
				return C.decode(n.subarray(r, a < 0 ? n.length : a));
			}, o = [], s = null;
			for (let e of r) {
				let t = {
					type: a(e.typeOffset),
					name: a(e.nameOffset),
					byteSize: e.byteSize,
					metaFlags: e.metaFlags,
					children: []
				};
				w(e.level <= o.length, "invalid TypeTree nesting"), o.length = e.level, e.level === 0 ? s = t : o[e.level - 1].children.push(t), o.push(t);
			}
			return s;
		}(new T(e, t)), r;
		return {
			tree: e,
			typeName: n().type,
			read: (e) => (r ??= M(n()))(e)
		};
	}(t.slice(), n), r.push(i)), i;
}
function L(e) {
	let t = new T(e);
	t.u32(), t.u32();
	let n = t.u32();
	t.u32(), w(n === 22, `unsupported SerializedFile version ${n}`);
	let r = t.u8();
	t.take(3);
	let i = t.u32(), a = E(t.i64(), "file size"), o = E(t.i64(), "data offset");
	t.i64(), w(a === e.length, "SerializedFile size mismatch"), t.little = r === 0;
	let s = t.cstring(), c = t.i32();
	w(t.u8() === 1, "SerializedFile without TypeTrees");
	let l = [];
	for (let n = t.count(65536); n > 0; n--) {
		let n = t.i32();
		t.u8();
		let r = t.i16();
		n === 114 && t.take(16);
		let i = t.take(16).join(), a = t.offset;
		P(t);
		let { typeName: o, read: s } = I(`${n}:${t.little}:${i}`, e.subarray(a, t.offset), t.little);
		t.take(t.count(1 << 20) * 4), l.push({
			classId: n,
			typeName: o,
			scriptTypeIndex: r,
			read: s
		});
	}
	let u = /* @__PURE__ */ new Map(), d = [], f = t.offset, p = t.little;
	for (let n = t.count(1 << 24); n > 0; n--) {
		t.align();
		let n = t.i64(), r = E(t.i64(), "object offset") + o, i = t.u32(), s = l[t.i32()];
		w(s && r + i <= a && !u.has(n), `invalid object entry ${n}`);
		let c, f = !1, m = e.subarray(r, r + i), h = (e) => {
			w(m, `object ${n} (class ${s.classId}) has been let go`);
			let t = new T(m, p);
			t.views = e;
			let r = s.read(t);
			return w(t.offset === i, `object ${n} (class ${s.classId}): ${i - t.offset} bytes unread`), r;
		};
		d.push(() => {
			m = m && c === void 0 && !f ? m.slice() : null;
		}), u.set(n, {
			pathId: n,
			classId: s.classId,
			typeName: s.typeName,
			scriptTypeIndex: s.scriptTypeIndex,
			byteStart: r,
			byteSize: i,
			read() {
				return c ??= h(!1);
			},
			readOnce() {
				if (c !== void 0) return c;
				let e = h(!0);
				return f = !0, e;
			}
		});
	}
	for (let e = t.count(1 << 20); e > 0; e--) t.i32(), t.align(), t.i64();
	let m = [];
	for (let e = t.count(65536); e > 0; e--) {
		t.cstring(), t.take(16);
		let e = t.i32();
		m.push({
			type: e,
			path: t.cstring()
		});
	}
	return w(t.count(65536) === 0, "SerializedFile reference types are not supported"), t.cstring(), w(t.offset === 48 + i, "SerializedFile metadata size mismatch"), {
		unityVersion: s,
		targetPlatform: c,
		objects: u,
		externals: m,
		objectTableOffset: f,
		compact: () => {
			for (let e of d.splice(0)) e();
		}
	};
}
// src/unity/unityBundle.ts
var R = /* @__PURE__ */ function(e) {
	return e[e.TextAsset = 49] = "TextAsset", e[e.GameObject = 1] = "GameObject", e[e.Transform = 4] = "Transform", e[e.Material = 21] = "Material", e[e.MeshRenderer = 23] = "MeshRenderer", e[e.Renderer = 25] = "Renderer", e[e.Texture2D = 28] = "Texture2D", e[e.MeshFilter = 33] = "MeshFilter", e[e.Mesh = 43] = "Mesh", e[e.Shader = 48] = "Shader", e[e.AnimationClip = 74] = "AnimationClip", e[e.Animator = 95] = "Animator", e[e.MonoBehaviour = 114] = "MonoBehaviour", e[e.MonoScript = 115] = "MonoScript", e[e.SkinnedMeshRenderer = 137] = "SkinnedMeshRenderer", e[e.AssetBundle = 142] = "AssetBundle", e[e.RectTransform = 224] = "RectTransform", e;
}({});
function z(e, t) {
	if (!e) throw Error(t);
}
var B = class {
	name;
	serialized;
	streams = /* @__PURE__ */ new Map();
	taken = /* @__PURE__ */ new Map();
	rest = /* @__PURE__ */ new Map();
	files = [];
	pathCache = /* @__PURE__ */ new Map();
	assetBundle;
	cabName;
	size;
	constructor(e, t) {
		if (this.name = e, t instanceof Map) {
			this.cabName = e, this.size = 0, this.serialized = {
				objects: t,
				externals: [],
				unityVersion: "2022.3.62f2",
				targetPlatform: 13,
				objectTableOffset: 0,
				compact() {}
			}, this.assetBundle = {
				m_Name: e,
				m_Container: [],
				m_PreloadTable: [],
				m_Dependencies: []
			};
			return;
		}
		let n = function(e) {
			let t = new T(e);
			w(t.cstring() === "UnityFS", "not a UnityFS bundle");
			let n = t.u32();
			w(n === 8, `unsupported UnityFS version ${n}`);
			let r = t.cstring(), i = t.cstring();
			w(E(t.i64(), "UnityFS size") === e.length, "UnityFS size mismatch");
			let a = t.u32(), o = t.u32(), s = t.u32();
			t.align(16);
			let c = t.offset, l = !!(s & 128), u = l ? e.length - a : c, d = new T(D(e.subarray(u, u + a), o, s));
			d.take(16);
			let f = Array.from({ length: d.count(1 << 20) }, () => ({
				size: d.u32(),
				compressed: d.u32(),
				flags: d.u16()
			})), p = Array.from({ length: d.count(65536) }, () => ({
				offset: E(d.i64(), "node offset"),
				size: E(d.i64(), "node size"),
				flags: d.u32(),
				path: d.cstring()
			})), m = l ? c : u + a;
			s & 512 && (m = Math.ceil(m / 16) * 16);
			let h = f.reduce((e, t) => e + t.size, 0), g;
			if (f.every((e) => !(e.flags & 63))) g = e.subarray(m, m + h), w(g.length === h, "truncated UnityFS data");
			else {
				g = new Uint8Array(h);
				let t = 0;
				for (let n of f) g.set(D(e.subarray(m, m + n.compressed), n.size, n.flags), t), m += n.compressed, t += n.size;
			}
			let _ = /* @__PURE__ */ new Map();
			for (let e of p) w(e.offset + e.size <= g.length && !_.has(e.path), `invalid UnityFS node ${e.path}`), _.set(e.path, {
				path: e.path,
				flags: e.flags,
				bytes: g.subarray(e.offset, e.offset + e.size)
			});
			return {
				unityVersion: r,
				unityRevision: i,
				nodes: _
			};
		}(t);
		this.files = [...new Set([...n.nodes.values()].map((e) => e.bytes.buffer))], this.size = [...n.nodes.values()].reduce((e, t) => e + t.bytes.length, 0);
		let r = null, i = "";
		for (let t of n.nodes.values()) t.flags & 4 ? (z(!r, `${e}: more than one SerializedFile`), r = L(t.bytes), i = t.path) : this.streams.set(t.path, t.bytes);
		z(r, `${e}: no SerializedFile`), this.serialized = r, this.cabName = i;
		let a = [...r.objects.values()].find((e) => e.classId === 142);
		z(a, `${e}: no AssetBundle object`), this.assetBundle = a.read();
	}
	get objects() {
		return this.serialized.objects.values();
	}
	object(e) {
		return this.serialized.objects.get(e) ?? null;
	}
	local(e) {
		return !e || e.m_PathID === 0n || e.m_FileID !== 0 ? null : this.object(e.m_PathID);
	}
	read(e) {
		return this.local(e)?.read() ?? null;
	}
	get externalFiles() {
		return this.serialized.externals.map(({ path: e }) => e.split("/").pop().toLowerCase());
	}
	externalCab(e) {
		let t = e > 0 ? this.serialized.externals[e - 1]?.path ?? null : null;
		return t ? t.split("/").pop() : null;
	}
	stream(e, t, n) {
		let r = e.split("/").pop(), i = this.rest.get(r)?.find(({ from: e, bytes: r }) => e <= t && t + n <= e + r.length);
		if (i) return i.bytes.subarray(t - i.from, t - i.from + n);
		let a = this.streams.get(r);
		z(a, `${this.name}: stream ${e} ${this.rest.has(r) ? "has been let go" : "not in bundle"}`), z(t + n <= a.length, `${this.name}: stream range ${t}+${n} exceeds ${r}`);
		let o = this.taken.get(r);
		return o || this.taken.set(r, o = []), o.push([t, t + n]), a.subarray(t, t + n);
	}
	compact() {
		this.serialized.compact();
		for (let [e, t] of this.streams) {
			let n = [], r = 0;
			for (let [i, a] of [...this.taken.get(e) ?? [], [t.length, t.length]].sort((e, t) => e[0] - t[0])) i > r && n.push({
				from: r,
				bytes: t.slice(r, i)
			}), r = Math.max(r, a);
			this.rest.set(e, n);
		}
		return this.streams.clear(), this.files.splice(0);
	}
	resource(e, t) {
		let n = this.assetBundle.m_Container.filter((n) => {
			let r = this.local(n.second.asset);
			if (!r || r.classId !== 1 || r.read().m_Name.toLowerCase() !== e.toLowerCase()) return !1;
			let i = n.first.replace(/\\/g, "/"), a = /\/(fbx|sourceimages)\//i.test(i);
			return i.toLowerCase().endsWith(t.toLowerCase()) && !a;
		});
		z(n.length === 1, `${this.name}: resource ${e} matches ${n.length} container entries ending in ${t}`);
		let r = n[0], i = this.local(r.second.asset), a = this.assetBundle.m_PreloadTable, o = Math.max(r.second.preloadIndex, 0), s = Math.min(o + Math.max(r.second.preloadSize, 0), a.length), c = [], l = /* @__PURE__ */ new Set();
		for (let e = o; e < s; e++) {
			let t = this.local(a[e]);
			t && !l.has(t.pathId) && (l.add(t.pathId), c.push(t));
		}
		return l.has(i.pathId) || c.push(i), {
			containerPath: r.first,
			root: i,
			objects: c
		};
	}
	transformPath(e) {
		let t = this.pathCache.get(e);
		if (t !== void 0) return t;
		let n = this.object(e)?.read(), r = n ? this.read(n.m_GameObject) : null, i;
		return i = !n || !r ? `transform:${e}` : this.local(n.m_Father) ? `${this.transformPath(n.m_Father.m_PathID)}/${r.m_Name}` : r.m_Name, this.pathCache.set(e, i), i;
	}
	gameObjectTransform(e) {
		for (let t of e.m_Component) {
			let e = this.local(t.component);
			if (e && (e.classId === 4 || e.classId === 224)) return e.pathId;
		}
		return null;
	}
	script(e) {
		let t = this.read(e.m_Script);
		return t ? {
			name: t.m_ClassName || t.m_Name,
			namespace: t.m_Namespace ?? ""
		} : {
			name: `missing-script:${e.m_Script.m_PathID}`,
			namespace: ""
		};
	}
};
export { t as a, S as i, B as n, x as r, R as t };
