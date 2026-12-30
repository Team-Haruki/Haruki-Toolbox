import { OriginalBundleStore as ot, n as t } from "./originalBundleStore-C4V081Yq.js";
import { t as n } from "./unityBundle-CmqpJDBe.js";
import { n as r, r as i, t as a } from "./texturePixels-X3dfLYCy.js";
import { d as o, i as s, p as c, s as l, u } from "./unityAnimationClip-f9-H9fDL.js";
// src/unity/partSpring.ts
function d(e) {
	if (typeof e == "bigint") return Number(e);
	if (e instanceof Uint8Array || ArrayBuffer.isView(e)) return Array.from(e);
	if (Array.isArray(e)) return e.map(d);
	if (e && typeof e == "object") {
		let t = {};
		for (let [n, r] of Object.entries(e)) t[n] = d(r);
		return t;
	}
	return e;
}
function f(e, t) {
	if (!e || typeof e != "object" || Array.isArray(e)) return;
	if (t in e) return e[t];
	let n = t.toLowerCase();
	for (let t of Object.keys(e)) if (t.toLowerCase() === n) return e[t];
}
function p(e) {
	return !!e && typeof e == "object" && !Array.isArray(e);
}
var m = (e, t) => {
	let n = f(e, t);
	return typeof n == "number" ? Math.fround(n) : null;
}, h = (e, t) => {
	let n = f(e, t);
	return typeof n == "number" && n >= -0x80000000 && n <= 0x7fffffff ? Math.trunc(n) : null;
}, g = (e, t) => {
	let n = f(e, t);
	return typeof n == "number" && Number.isInteger(n) ? n : null;
}, _ = (e, t) => {
	let n = f(e, t);
	return typeof n == "boolean" ? n : typeof n == "number" ? Number.isInteger(n) ? n !== 0 : Math.abs(n) > 1e-5 : null;
}, v = (e, t) => {
	let n = f(e, t);
	return typeof n == "string" && n.trim() ? n : null;
}, y = (e, t) => {
	let n = f(e, t);
	return p(n) ? b(n) : null;
};
function b(e) {
	let t = m(e, "x") ?? m(e, "X"), n = m(e, "y") ?? m(e, "Y"), r = m(e, "z") ?? m(e, "Z");
	return t !== null && n !== null && r !== null ? {
		x: t,
		y: n,
		z: r
	} : null;
}
var x = (e, t) => {
	let n = f(e, t);
	return Array.isArray(n) ? n : null;
};
function S(e) {
	if (e == null) return null;
	if (typeof e == "boolean") return e;
	if (typeof e == "number" || typeof e == "bigint") return Number(e) === 1 || Number(e) !== 0 && null;
	let t = String(e).trim().toLowerCase();
	return t === "true" || t !== "false" && null;
}
var C = (e, t, n) => S(e[t]) ?? n, w = (e, t, n) => {
	let r = e[t];
	return typeof r == "number" ? Math.fround(r) : n;
}, T = (e, t) => {
	let n = e[t];
	return typeof n == "number" ? Math.fround(n) : null;
}, E = (e, t) => {
	let n = e[t];
	return p(n) ? {
		x: w(n, "x", w(n, "X", 0)),
		y: w(n, "y", w(n, "Y", 0)),
		z: w(n, "z", w(n, "Z", 0))
	} : null;
};
function D(e, t) {
	return e === t ? 0 : e == null ? -1 : t == null ? 1 : e < t ? -1 : 1;
}
function O(e, ...t) {
	return [...e].sort((e, n) => {
		for (let r of t) {
			let t = r(e), i = r(n), a = typeof t == "string" || typeof i == "string" || t === null || i === null || t === void 0 || i === void 0 ? D(t, i) : t < i ? -1 : +(t > i);
			if (a) return a;
		}
		return 0;
	});
}
var k = (e) => {
	if (!e || !e.trim()) return null;
	let t = e.indexOf("/");
	return t < 0 ? e : e.slice(0, t);
};
function A(e) {
	for (let t of Object.keys(e)) (e[t] === null || e[t] === void 0) && delete e[t];
	return e;
}
var ee = {
	0x6c61fb21: "RotationConstraint",
	0x69b45d86: "ParentConstraint",
	895512359: "AimConstraint",
	0x6c61fb20: "PositionConstraint"
}, j = [
	"RotationConstraint",
	"ParentConstraint",
	"AimConstraint",
	"PositionConstraint"
], M = {
	[n.MeshRenderer]: "MeshRenderer",
	[n.SkinnedMeshRenderer]: "SkinnedMeshRenderer"
}, te = new Set([
	"SpringManager",
	"SpringBone",
	"SpringSphereCollider",
	"SpringCapsuleCollider",
	"SpringPanelCollider",
	"SpringBonePivot",
	"ExtraBone",
	"ForceVolume",
	"WindVolume",
	"WindVolumeOneSelf",
	"SekaiCharacterHair",
	"SekaiCharacterEye",
	"CharacterAccessoryTransformController",
	"CharacterAccessoryTransformData"
].map((e) => e.toLowerCase())), ne = class {
	bundle;
	objects;
	refs = /* @__PURE__ */ new Map();
	activeSelf = /* @__PURE__ */ new Map();
	constructor(e, t) {
		this.bundle = e, this.objects = t;
		for (let r of t) {
			if (r.classId !== n.GameObject) continue;
			let t = r.read(), i = e.gameObjectTransform(t), a = i === null ? null : e.transformPath(i), o = this.goActiveSelf(r.pathId), s = this.goActiveInHierarchy(r.pathId, /* @__PURE__ */ new Set());
			this.refs.set(Number(r.pathId), {
				fileId: 0,
				pathId: Number(r.pathId),
				name: t.m_Name,
				transformPath: a,
				activeSelf: o,
				activeInHierarchy: s
			}), i !== null && this.refs.set(Number(i), {
				fileId: 0,
				pathId: Number(i),
				name: t.m_Name,
				transformPath: a,
				activeSelf: o,
				activeInHierarchy: s
			});
		}
		for (let r of t) if (r.classId === n.MonoBehaviour) {
			let t = r.read(), n = this.gameObjectRef(t.m_GameObject);
			this.refs.set(Number(r.pathId), {
				fileId: 0,
				pathId: Number(r.pathId),
				name: n?.name ?? e.script(t).name,
				transformPath: n?.transformPath,
				activeSelf: n?.activeSelf,
				activeInHierarchy: n?.activeInHierarchy
			});
		} else if (M[r.classId]) {
			let e = r.read(), t = this.gameObjectRef(e.m_GameObject);
			this.refs.set(Number(r.pathId), {
				fileId: 0,
				pathId: Number(r.pathId),
				name: t?.name ?? M[r.classId],
				transformPath: t?.transformPath,
				activeSelf: t?.activeSelf,
				activeInHierarchy: t?.activeInHierarchy
			});
		}
	}
	goActiveSelf(e) {
		if (!this.activeSelf.has(e)) {
			let t = this.bundle.object(e)?.read();
			this.activeSelf.set(e, t ? !!t.m_IsActive : null);
		}
		return this.activeSelf.get(e);
	}
	goActiveInHierarchy(e, t) {
		if (t.has(e)) return null;
		t.add(e);
		let n = this.goActiveSelf(e);
		if (n === !1) return !1;
		let r = this.bundle.object(e)?.read(), i = r ? this.bundle.gameObjectTransform(r) : null, a = i === null ? null : this.bundle.object(i)?.read(), o = a ? this.bundle.read(a.m_Father) : null, s = o ? this.bundle.local(o.m_GameObject) : null;
		if (!s) return n;
		let c = this.goActiveInHierarchy(s.pathId, t);
		return c === !1 ? !1 : n === null || c === null ? null : !0;
	}
	gameObjectRef(e) {
		if (!e || e.m_PathID === 0n) return null;
		let t = this.bundle.local(e);
		if (!t) return {
			fileId: e.m_FileID,
			pathId: Number(e.m_PathID),
			name: null,
			transformPath: null
		};
		let n = t.read(), r = this.bundle.gameObjectTransform(n);
		return {
			fileId: e.m_FileID,
			pathId: Number(e.m_PathID),
			name: n.m_Name,
			transformPath: r === null ? null : this.bundle.transformPath(r),
			transformPathId: r === null ? null : Number(r),
			activeSelf: this.goActiveSelf(t.pathId),
			activeInHierarchy: this.goActiveInHierarchy(t.pathId, /* @__PURE__ */ new Set())
		};
	}
	objectRef(e) {
		if (!p(e)) return null;
		let t = h(e, "m_FileID") ?? 0, n = g(e, "m_PathID") ?? 0;
		if (n === 0) return null;
		let r = this.refs.get(n);
		return r ? {
			...r,
			fileId: t,
			pathId: n
		} : {
			fileId: t,
			pathId: n,
			name: null,
			transformPath: null
		};
	}
}, N = (e) => e ? A({ ...e }) : null;
function re(e) {
	let t = [], n = (e, t) => {
		if (Array.isArray(e)) for (let r of e) n(r, t);
		else if (p(e)) {
			let r = h(e, "m_FileID"), i = g(e, "m_PathID");
			if (r !== null && i !== null) {
				t.push({
					fileId: r,
					pathId: i
				});
				return;
			}
			for (let r of Object.values(e)) n(r, t);
		}
	};
	for (let [r, i] of Object.entries(e)) {
		let e = [];
		if (n(i, e), !e.length) continue;
		let a = /* @__PURE__ */ new Set();
		t.push({
			fieldPath: r,
			references: e.filter((e) => {
				let t = `${e.fileId}:${e.pathId}`;
				return e.pathId === 0 || a.has(t) ? !1 : (a.add(t), !0);
			})
		});
	}
	return t;
}
function ie(e, t) {
	let n = _(e, `${t}X`), r = _(e, `${t}Y`), i = _(e, `${t}Z`);
	return n === null && r === null && i === null ? null : !!n | (r ? 2 : 0) | (i ? 4 : 0);
}
function P(e, t) {
	return !t || !t.trim() || !p(e) || ![
		"pos",
		"position",
		"rot",
		"rotation",
		"rotationEulerDegrees",
		"scale"
	].some((t) => function(e, t) {
		return p(f(e, t));
	}(e, t)) ? null : {
		faceId: t,
		position: y(e, "pos") ?? y(e, "position") ?? {
			x: 0,
			y: 0,
			z: 0
		},
		rotationEulerDegrees: y(e, "rot") ?? y(e, "rotation") ?? y(e, "rotationEulerDegrees") ?? {
			x: 0,
			y: 0,
			z: 0
		},
		scale: y(e, "scale") ?? {
			x: 1,
			y: 1,
			z: 1
		}
	};
}
function F(e) {
	let t = e.split("/");
	return t.length === 2 && t.every((e) => e.trim());
}
function I(e, t, n) {
	if (Array.isArray(e)) {
		for (let r of e) I(r, t, n);
		return;
	}
	if (!p(e)) return;
	let r = v(e, "key") ?? v(e, "Key") ?? v(e, "faceId") ?? v(e, "FaceId") ?? t, i = f(e, "value") ?? f(e, "Value");
	if (i != null) {
		let e = P(i, r);
		e && n.push(e), I(i, r, n);
		return;
	}
	let a = P(e, r);
	if (a) {
		n.push(a);
		return;
	}
	let o = x(e, "keys") ?? x(e, "Keys") ?? x(e, "_keys") ?? x(e, "m_keys"), s = x(e, "values") ?? x(e, "Values") ?? x(e, "_values") ?? x(e, "m_values");
	if (o && s) for (let e = 0; e < Math.min(o.length, s.length); e++) {
		let t = typeof o[e] == "string" && o[e].trim() ? o[e] : null, r = P(s[e], t);
		r && n.push(r);
	}
	else for (let [t, i] of Object.entries(e)) {
		let e = F(t) ? t : r, a = P(i, e);
		a ? n.push(a) : I(i, e, n);
	}
}
var L = .01, ae = .05, oe = [
	{
		mask: 1,
		prefix: "CL_Hip"
	},
	{
		mask: 2,
		prefix: "CL_Chest"
	},
	{
		mask: 4,
		prefix: "CL_Left_Arm"
	},
	{
		mask: 8,
		prefix: "CL_Right_Arm"
	},
	{
		mask: 16,
		prefix: "CL_Left_Elbow"
	},
	{
		mask: 32,
		prefix: "CL_Right_Elbow"
	}
], R = (e, t, n) => e?.name && e.name.trim() ? e.name : `${t}:${n}`, se = (e) => e ? [
	e.x,
	e.y,
	e.z
] : [
	0,
	0,
	0
], z = (e, t) => !!e && e.trim() !== "" && (e === t || e.startsWith(`${t}/`)), B = (e) => !e || !e.trim() ? 2 ** 53 - 1 : e.split("/").length - 1, V = (e) => {
	let t = e.lastIndexOf("/");
	return t <= 0 ? null : e.slice(0, t);
};
function ce(e) {
	if (!e.length) return [];
	let t = new Map(e.map((e, t) => [e.pathId, t])), n = (e) => O(e, (e) => B(e.gameObject?.transformPath), (e) => t.get(e.pathId) ?? 2 ** 53 - 1), r = new Set(e.flatMap((e) => [e.pivotNode?.transformPath, e.gameObject?.transformPath]).filter((e) => !!e && !!e.trim())), i = O([...r].filter((e) => {
		let t = V(e);
		return t === null || !r.has(t);
	}), (e) => B(e), (e) => e);
	if (!i.length) return [{
		rootName: "unresolved",
		bones: n(e)
	}];
	let a = /* @__PURE__ */ new Set(), o = [];
	for (let t of i) {
		let r = e.filter((e) => !a.has(e.pathId) && (z(e.gameObject?.transformPath, t) || z(e.pivotNode?.transformPath, t)));
		if (r.length) {
			for (let e of r) a.add(e.pathId);
			o.push({
				rootName: t.split("/").pop(),
				bones: n(r)
			});
		}
	}
	let s = e.filter((e) => !a.has(e.pathId));
	return s.length && o.push({
		rootName: "unresolved",
		bones: n(s)
	}), o;
}
function H(e, t) {
	let n = e[t];
	if (!p(n)) return null;
	let r = (e) => S(n[e]);
	return A({
		active: r("active") ?? r("enabled") ?? r("Active") ?? r("Enabled") ?? r("m_Enabled") ?? !0,
		min: T(n, "min"),
		max: T(n, "max")
	});
}
var le = [
	"CL_Hip",
	"CL_Chest",
	"CL_Left_Arm",
	"CL_Right_Arm",
	"CL_Left_Elbow",
	"CL_Right_Elbow"
];
// src/unity/unityMesh.ts
function U(e, t) {
	if (!e) throw Error(t);
}
var W = [
	4,
	2,
	1,
	1,
	2,
	2,
	1,
	1,
	2,
	2,
	4,
	4
];
function G(e) {
	let t = (e & 32768) >> 15, n = (e & 31744) >> 10, r = e & 1023;
	return n === 0 ? (t ? -1 : 1) * 2 ** -14 * (r / 1024) : n === 31 ? r ? NaN : (t ? -1 : 1) * 1e400 : (t ? -1 : 1) * 2 ** (n - 15) * (1 + r / 1024);
}
function ue(e, t, n = !1) {
	U(e.m_MeshCompression === 0, `${e.m_Name}: compressed meshes are not supported`), U(e.m_VariableBoneCountWeights.m_Data.length === 0, `${e.m_Name}: variable bone count weights`);
	let r = e.m_StreamData.path ? t(e.m_StreamData.path, Number(e.m_StreamData.offset), e.m_StreamData.size) : null, i = function(e, t) {
		let n = e.m_VertexCount, r = e.m_Channels, i = t ?? e.m_DataSize, a = [];
		for (let e of r) {
			let t = e.dimension & 15;
			t && (U(W[e.format] !== void 0, `vertex format ${e.format}`), a[e.stream] = Math.max(a[e.stream] ?? 0, e.offset + t * W[e.format]));
		}
		let o = [], s = 0;
		for (let e = 0; e < a.length; e++) o[e] = s, s += (a[e] ?? 0) * n, s = Math.ceil(s / 16) * 16;
		U(i.length >= s - 15, `vertex data ${i.length} bytes, layout needs ${s}`);
		let c = new DataView(i.buffer, i.byteOffset, i.byteLength);
		return {
			vertexCount: n,
			channel(e) {
				let t = r[e], s = t ? t.dimension & 15 : 0;
				if (!t || !s) return null;
				let l = W[t.format], u = a[t.stream], d = o[t.stream] + t.offset;
				U(d + u * (n - 1) + s * l <= i.length, `channel ${e} exceeds vertex data`);
				let f = t.format >= 6 ? new Uint32Array(n * s) : new Float32Array(n * s);
				for (let e = 0; e < n; e++) for (let n = 0; n < s; n++) {
					let r = d + e * u + n * l, i;
					switch (t.format) {
						case 0:
							i = c.getFloat32(r, !0);
							break;
						case 1:
							i = G(c.getUint16(r, !0));
							break;
						case 2:
							i = c.getUint8(r) / 255;
							break;
						case 3:
							i = Math.max(c.getInt8(r) / 127, -1);
							break;
						case 4:
							i = c.getUint16(r, !0) / 65535;
							break;
						case 5:
							i = Math.max(c.getInt16(r, !0) / 32767, -1);
							break;
						case 6:
							i = c.getUint8(r);
							break;
						case 7:
							i = c.getInt8(r);
							break;
						case 8:
							i = c.getUint16(r, !0);
							break;
						case 9:
							i = c.getInt16(r, !0);
							break;
						case 10:
							i = c.getUint32(r, !0);
							break;
						default: i = c.getInt32(r, !0);
					}
					f[e * s + n] = i;
				}
				return {
					dimension: s,
					values: f
				};
			}
		};
	}(e.m_VertexData, r), a = i.vertexCount, o = (e, t = !1) => {
		if (!e) return null;
		let n = e.dimension, r = new Float32Array(a * (t ? 4 : 3));
		for (let i = 0; i < a; i++) r[i * (t ? 4 : 3)] = -e.values[i * n], r[i * (t ? 4 : 3) + 1] = e.values[i * n + 1], r[i * (t ? 4 : 3) + 2] = e.values[i * n + 2], t && (r[i * 4 + 3] = -e.values[i * n + 3]);
		return r;
	}, s = i.channel(0);
	U(s && s.dimension >= 3, `${e.m_Name}: no position channel`);
	let c = o(s), l = o(i.channel(1)), u = i.channel(2), d = u && u.dimension === 4 ? o(u, !0) : null, f = i.channel(3), p = null;
	if (f) {
		p = new Float32Array(a * 4);
		for (let e = 0; e < a; e++) for (let t = 0; t < 4; t++) p[e * 4 + t] = t < f.dimension ? f.values[e * f.dimension + t] : 1;
	}
	let m = [
		4,
		5,
		6
	].map((e) => {
		let t = i.channel(e);
		if (!t) return null;
		let n = new Float32Array(a * 2);
		for (let e = 0; e < a; e++) n[e * 2] = t.values[e * t.dimension], n[e * 2 + 1] = t.dimension > 1 ? t.values[e * t.dimension + 1] : 0;
		return n;
	}), h = n ? Array.from({ length: 8 }, (e, t) => {
		let n = i.channel(4 + t);
		if (!n) return null;
		let r = new Float32Array(a * 4);
		for (let e = 0; e < a; e++) for (let t = 0; t < n.dimension; t++) r[e * 4 + t] = n.values[e * n.dimension + t];
		return r;
	}) : void 0, g = i.channel(13), _ = i.channel(12), v = null, y = null;
	if (g) {
		v = new Uint16Array(a * 4), y = new Float32Array(a * 4);
		let t = g.dimension, n = _?.dimension ?? 0;
		U(!_ || n === t || t === 1 && !_, `${e.m_Name}: bone index / weight dimensions ${t} / ${n}`);
		for (let e = 0; e < a; e++) for (let r = 0; r < t; r++) v[e * 4 + r] = g.values[e * t + r], y[e * 4 + r] = _ ? _.values[e * n + r] : 1;
	}
	let b = e.m_IndexFormat === 0 ? 2 : 4, x = e.m_IndexBuffer, S = new DataView(x.buffer, x.byteOffset, x.byteLength), C = [], w = 0;
	for (let t of e.m_SubMeshes) {
		U(t.topology === 0, `${e.m_Name}: sub-mesh topology ${t.topology} (only triangles)`), U(t.indexCount % 3 == 0, `${e.m_Name}: index count ${t.indexCount}`);
		let n = new Uint32Array(t.indexCount), r = t.firstByte;
		U(r + t.indexCount * b <= x.length, `${e.m_Name}: sub-mesh exceeds index buffer`);
		let i = (e) => (b === 2 ? S.getUint16(r + e * 2, !0) : S.getUint32(r + e * 4, !0)) + t.baseVertex;
		for (let e = 0; e < t.indexCount; e += 3) n[e] = i(e + 2), n[e + 1] = i(e + 1), n[e + 2] = i(e);
		for (let t of n) U(t < a, `${e.m_Name}: vertex index ${t} out of range`);
		C.push({
			start: w,
			count: n.length,
			indices: n
		}), w += n.length;
	}
	let T = new Float32Array(e.m_BindPose.length * 16);
	e.m_BindPose.forEach((e, t) => function(e, t, n) {
		let r = (t, n) => e[`e${t}${n}`], i = (e, t) => e === 0 == (t === 0) ? 1 : -1;
		for (let e = 0; e < 4; e++) for (let a = 0; a < 4; a++) t[n + e * 4 + a] = i(a, e) * r(a, e);
	}(e, T, t * 16));
	let E = e.m_Shapes, D = E.channels.map((t) => {
		U(t.frameCount === 1, `${e.m_Name}: blend shape ${t.name} has ${t.frameCount} frames`), U(E.fullWeights[t.frameIndex] === 100, `${e.m_Name}: blend shape ${t.name} full weight ${E.fullWeights[t.frameIndex]}`);
		let n = E.shapes[t.frameIndex], r = n.vertexCount, i = new Uint32Array(r), o = new Float32Array(r * 3), s = n.hasNormals ? new Float32Array(r * 3) : null, c = n.hasTangents ? new Float32Array(r * 3) : null;
		for (let l = 0; l < r; l++) {
			let r = (n.firstVertex + l) * 10, { floats: u, words: d } = E.vertices, f = d[r + 9];
			U(f < a, `${e.m_Name}: blend shape vertex ${f}`), U(l === 0 || f > i[l - 1], `${e.m_Name}: blend shape ${t.name} vertices not ascending`), i[l] = f, o[l * 3] = -u[r], o[l * 3 + 1] = u[r + 1], o[l * 3 + 2] = u[r + 2], s && (s[l * 3] = -u[r + 3], s[l * 3 + 1] = u[r + 4], s[l * 3 + 2] = u[r + 5]), c && (c[l * 3] = -u[r + 6], c[l * 3 + 1] = u[r + 7], c[l * 3 + 2] = u[r + 8]);
		}
		return {
			name: t.name,
			indices: i,
			positionDeltas: o,
			normalDeltas: s,
			tangentDeltas: c
		};
	});
	return {
		name: e.m_Name,
		vertexCount: a,
		positions: c,
		normals: l,
		tangents: d,
		colors: p,
		uv: m,
		texCoords: h,
		skinIndices: v,
		skinWeights: y,
		submeshes: C,
		bindPoses: T,
		morphs: D
	};
}
// src/unity/partBuilder.ts
function K(e, t) {
	if (!e) throw Error(t);
}
var de = (e, t) => `original:${e}:${t}`;
function q(e, t, r) {
	if (t.m_PathID === 0n) return null;
	let i = t.m_FileID === 0 ? e : (() => {
		let n = e.externalCab(t.m_FileID);
		return n ? r(n) : null;
	})();
	K(i, `${e.name}: texture ${t.m_FileID}:${t.m_PathID} is in a bundle that is not loaded`);
	let a = i.object(t.m_PathID);
	return K(a && a.classId === n.Texture2D, `${i.name}: ${t.m_PathID} is not a Texture2D`), {
		bundle: i,
		object: a
	};
}
function et(e, t, n) {
	if (!t || t.m_PathID === 0n) return null;
	if (t.m_FileID === 0) return e;
	let r = e.externalCab(t.m_FileID);
	return r ? n(r) : null;
}
function tt(e, t, n, r) {
	let i = r?.object.read();
	return {
		name: e,
		textureName: i?.m_Name ?? null,
		textureFileId: t.m_FileID,
		texturePathId: Number(t.m_PathID),
		textureKey: t.m_PathID === 0n ? null : `ref:${t.m_FileID}:${t.m_PathID}`,
		scaleX: n.m_Scale.x,
		scaleY: n.m_Scale.y,
		offsetX: n.m_Offset.x,
		offsetY: n.m_Offset.y,
		colorSpace: i?.m_ColorSpace ?? 0,
		uri: r ? de(r.bundle.cabName, r.object.pathId) : null,
		sourceWidth: i?.m_Width ?? 0,
		sourceHeight: i?.m_Height ?? 0,
		sourceMipCount: i?.m_MipCount ?? 0,
		sourceFormat: i?.m_TextureFormat ?? 0,
		filterMode: i?.m_TextureSettings.m_FilterMode ?? 0,
		anisoLevel: i?.m_TextureSettings.m_Aniso ?? 0,
		mipBias: i?.m_TextureSettings.m_MipBias ?? 0,
		wrapU: i?.m_TextureSettings.m_WrapU ?? 0,
		wrapV: i?.m_TextureSettings.m_WrapV ?? 0,
		wrapW: i?.m_TextureSettings.m_WrapW ?? 0
	};
}
function nt(e, t, n, r = q) {
	let i = t.m_SavedProperties;
	return {
		shaderFileId: t.m_Shader.m_FileID,
		shaderPathId: Number(t.m_Shader.m_PathID),
		shaderKey: `ref:${t.m_Shader.m_FileID}:${t.m_Shader.m_PathID}`,
		textureProperties: i.m_TexEnvs.map((t) => tt(t.first, t.second.m_Texture, t.second, r(e, t.second.m_Texture, n))),
		colorProperties: i.m_Colors.map((e) => ({
			name: e.first,
			...e.second
		})),
		floatProperties: i.m_Floats.map((e) => ({
			name: e.first,
			value: e.second
		})),
		intProperties: i.m_Ints.map((e) => ({
			name: e.first,
			value: e.second
		})),
		validKeywords: [...t.m_ValidKeywords],
		invalidKeywords: [...t.m_InvalidKeywords],
		lightmapFlags: t.m_LightmapFlags,
		enableInstancingVariants: t.m_EnableInstancingVariants,
		doubleSidedGi: t.m_DoubleSidedGI,
		customRenderQueue: t.m_CustomRenderQueue,
		stringTags: Object.fromEntries(t.stringTagMap.map((e) => [e.first, e.second])),
		disabledShaderPasses: [...t.disabledShaderPasses]
	};
}
function rt(e, t, n) {
	let r = t.toLowerCase();
	return e === "body" ? r.includes("skin") ? "skin" : "body" : e === "head_optional" ? "accessory" : r.includes("eyelash") ? "eyelash" : r.includes("eyebrow") ? "eyebrow" : r.includes("eye_highlight") || r.includes("_ehl_") ? "eyelight" : r.includes("_eye") ? "eye" : r.includes("_hair_") ? "hair" : r.includes("_acc_") ? "accessory" : n ? "face_sdf" : "face";
}
function J(e, t) {
	let r = e.assetBundle.m_Container.filter((r) => {
		let i = r.first.split("/").pop().replace(/\.[^.]+$/, "").trim();
		return e.local(r.second.asset)?.classId === n.Texture2D && i.toLowerCase() === t.toLowerCase();
	});
	return K(r.length > 0, `${e.name}: no texture named ${t}`), e.local(r[0].second.asset);
}
var it = {
	body: "body",
	head: "face",
	hair: "face",
	head_optional: "optional"
};
// src/unity/texturePayload.ts
function Y(e, t) {
	if (!e) throw Error(t);
}
function at(e, t) {
	let o = e.object(t);
	Y(o && o.classId === n.Texture2D, `${e.name}: ${t} is not a Texture2D`);
	let s = o.readOnce(), c = s.m_StreamData.path ? e.stream(s.m_StreamData.path, Number(s.m_StreamData.offset), s.m_StreamData.size) : s["image data"];
	return Y(a[s.m_TextureFormat] || s.m_TextureFormat in r || s.m_TextureFormat === 7 || s.m_TextureFormat in i, `${s.m_Name}: texture format ${s.m_TextureFormat} is not supported`), {
		name: s.m_Name,
		width: s.m_Width,
		height: s.m_Height,
		format: s.m_TextureFormat,
		data: c,
		mipCount: s.m_MipCount
	};
}
// src/unity/originalPartWorker.ts
var X = /* @__PURE__ */ new Map();
function e(e, t) {
	X.set(e, t);
}
var st = 1, Z = /* @__PURE__ */ new Map();
function ct(e, t, n, r) {
	let i = st++;
	return new Promise((a, o) => {
		Z.set(i, {
			resolve: a,
			reject: o
		}), self.postMessage({
			hostRequest: i,
			contentId: e,
			what: t,
			element: n,
			version: r
		});
	});
}
var lt = /* @__PURE__ */ new Map();
function Q({ contentId: e, cacheBytes: t, indexed: n }) {
	let r = lt.get(e);
	return r || (r = new ot(X.get(e) ?? {
		...n && { onBundleIndex: (e) => self.postMessage({ index: e }) },
		catalog: () => ct(e, "catalog"),
		bundle: (t, n) => ct(e, "bundle", t, n),
		gameMeshes: () => ct(e, "gameMeshes")
	}, t), lt.set(e, r)), r;
}
function ut(e) {
	lt.delete(e), X.delete(e);
}
async function dt(e) {
	let t = Q(e), r = {};
	return await Promise.all(e.bundleNames.map(async (e) => {
		if (!await t.has(e)) {
			r[e] = null;
			return;
		}
		let i = await t.load(e);
		r[e] = i.assetBundle.m_Container.map((e) => i.object(e.second.asset.m_PathID)).filter((e) => e?.classId === n.AnimationClip).map((e) => s(e.readOnce()));
	})), { clips: r };
}
async function en(e) {
	let t = await Q(e).catalog(), n = l(e.common, e.character, e.characterId, e.unit, (e) => t.bundles.has(e));
	return { roleIndex: {
		...n,
		masterVersion: n.masterVersion || t.version
	} };
}
async function tn(e) {
	let t = await Q(e).catalog(), n = u(e.common, e.gameCharacterId, e.unit);
	return { bundleName: o(e.common, n, e.motionType, (e) => t.bundles.has(e)) };
}
async function nn(e) {
	let r = Q(e), [i, a] = await Promise.all([r.load(e.bundleName), e.colorBundleName ? r.load(e.colorBundleName) : Promise.resolve(null)]);
	await r.loadGameMeshes(i);
	let o = function(e) {
		let { entry: r, partType: i, bundle: a } = e, o = r.prefabName, s = o && a.assetBundle.m_Container.some((e) => e.first.endsWith(`/${a.name}/${o}.prefab`)) ? o : it[i], c = a.resource(s, `/${a.name}/${s}.prefab`), l = i === "body" ? "Body" : "Head", u = function(e, r, i, a) {
			let o = new ne(e, r), s = r.filter((e) => M[e.classId]), c = new Map(s.map((e) => [Number(e.pathId), d(e.read())])), l = new Map(s.map((e) => [Number(e.pathId), _(c.get(Number(e.pathId)), "m_Enabled")])), u = r.filter((e) => e.classId === n.MonoBehaviour).map((t) => {
				let n = t.read(), r = e.script(n);
				return {
					object: t,
					pathId: Number(t.pathId),
					scriptName: r.name,
					scriptNamespace: r.namespace,
					raw: d(n)
				};
			}), v = (e, t) => e.scriptName.toLowerCase() === t.toLowerCase(), S = /* @__PURE__ */ new Set();
			for (let e of u.filter((e) => v(e, "SpringManager"))) for (let t of x(e.raw, "springBones") ?? []) {
				let e = o.objectRef(t);
				e && S.add(e.pathId);
			}
			let C = u.filter((e) => te.has(e.scriptName.toLowerCase())), w = new Map(u.map((e) => [e.pathId, e])), T = [];
			for (let e of C) Object.keys(e.raw).length || T.push(`MonoBehaviour ${e.scriptName}:${e.pathId} has no readable typetree payload.`);
			let E = (e) => o.gameObjectRef(e.object.read().m_GameObject), N = (e) => ({
				pathId: e.pathId,
				scriptName: e.scriptName,
				gameObject: E(e),
				raw: e.raw
			}), P = C.filter((e) => v(e, "SpringManager")).map(N);
			for (let e of u) (v(e, "SpringBone") || v(e, "SekaiSpringBone")) && S.add(e.pathId);
			let F = [...S].map((e) => w.get(e)).filter((e) => !!e).map((e) => ({
				pathId: e.pathId,
				scriptName: e.scriptName,
				gameObject: E(e),
				pivotNode: o.objectRef(f(e.raw, "pivotNode")),
				radius: m(e.raw, "radius"),
				stiffnessForce: m(e.raw, "stiffnessForce"),
				dragForce: m(e.raw, "dragForce"),
				windInfluence: m(e.raw, "windInfluence"),
				springForce: y(e.raw, "springForce"),
				lengthLimitTargets: (x(e.raw, "lengthLimitTargets") ?? []).map((e) => o.objectRef(e)).filter((e) => !!e),
				colliders: [
					"colliders",
					"sphereColliders",
					"capsuleColliders",
					"panelColliders"
				].flatMap((t) => x(e.raw, t) ?? []).map((e) => o.objectRef(e)).filter((e) => !!e),
				raw: e.raw
			}));
			for (let e of S) w.has(e) || T.push(`SpringManager referenced missing spring bone MonoBehaviour PathID ${e}.`);
			let L = (e) => {
				let t = f(e.raw, "linkedRenderer"), n = p(t) ? g(t, "m_PathID") : null, r = n !== null && l.has(n) ? l.get(n) : null;
				return {
					pathId: e.pathId,
					scriptName: e.scriptName,
					gameObject: E(e),
					linkedRenderer: o.objectRef(t),
					linkedRendererEnabled: r,
					radius: m(e.raw, "radius"),
					height: m(e.raw, "height") ?? m(e.raw, "length"),
					center: y(e.raw, "center") ?? y(e.raw, "offset"),
					direction: y(e.raw, "direction"),
					raw: e.raw
				};
			}, ae = C.filter((e) => v(e, "SpringSphereCollider")).map(L), oe = C.filter((e) => v(e, "SpringCapsuleCollider")).map(L), R = C.filter((e) => v(e, "SpringPanelCollider")).map(L), se = u.filter((e) => v(e, "ForceVolume") || v(e, "WindVolume") || v(e, "WindVolumeOneSelf")).map(N), z = C.filter((e) => v(e, "SpringBonePivot")).map(N), B = C.filter((e) => v(e, "ExtraBone")).map((e) => ({
				pathId: e.pathId,
				scriptName: e.scriptName,
				gameObject: E(e),
				referenceBone: o.objectRef(f(e.raw, "referenceBone")),
				rotationOrder: h(e.raw, "rotationOrder"),
				coefficient: m(e.raw, "coefficient"),
				defaultEulerAngles: y(e.raw, "defaultEulerAngles"),
				axisX: h(e.raw, "axisX"),
				axisY: h(e.raw, "axisY"),
				axisZ: h(e.raw, "axisZ"),
				raw: e.raw
			})), V = function(e) {
				let t = /* @__PURE__ */ new Set();
				for (let n of e.filter((e) => e.scriptName.toLowerCase() === "characteraccessorytransformcontroller")) {
					let e = f(n.raw, "_characterAccessoryTransformData") ?? f(n.raw, "characterAccessoryTransformData"), r = p(e) ? g(e, "m_PathID") : null;
					r !== null && t.add(r);
				}
				let n = e.filter((e) => e.scriptName.toLowerCase() === "characteraccessorytransformdata" && (!t.size || t.has(e.pathId))), r = /* @__PURE__ */ new Map();
				for (let e of n) {
					let t = f(e.raw, "_faceIdAccessoryTransformDict") ?? f(e.raw, "faceIdAccessoryTransformDict") ?? f(e.raw, "FaceIdAccessoryTransformDict") ?? e.raw, n = [];
					I(t, null, n);
					for (let e of n) r.has(e.faceId) || r.set(e.faceId, e);
				}
				return [...r.values()].sort((e, t) => D(e.faceId, t.faceId));
			}(u), ce = function(e) {
				let t = e.filter((e) => e.scriptNamespace === "FUnit" || e.scriptNamespace.startsWith("FUnit.")), n = [...new Set(t.map((e) => e.scriptNamespace.trim() ? `${e.scriptNamespace}.${e.scriptName}` : e.scriptName))].sort(D), r = (e) => t.filter((t) => t.scriptName.toLowerCase() === e.toLowerCase()).length;
				return {
					present: t.length > 0,
					scriptCount: t.length,
					springManagerCount: r("SpringManager"),
					springBoneCount: r("SpringBone"),
					sphereColliderCount: r("SpringSphereCollider"),
					capsuleColliderCount: r("SpringCapsuleCollider"),
					panelColliderCount: r("SpringPanelCollider"),
					detectedScripts: n,
					policy: "metadata_only; do not merge with UTJ/Sekai SpringBone runtime"
				};
			}(u), H = C.find((e) => v(e, "SekaiCharacterHair")), le = H ? {
				pathId: H.pathId,
				scriptName: H.scriptName,
				gameObject: E(H),
				headTransform: o.objectRef(f(H.raw, "headTransform")),
				offset: y(H.raw, "offset"),
				raw: H.raw
			} : null, U = C.find((e) => v(e, "SekaiCharacterEye")), W = (e, t) => {
				let n = f(e, t);
				if (!p(n)) return null;
				let r = h(n, "TileX"), i = h(n, "TileY"), a = h(n, "Sample");
				return r !== null && i !== null && a !== null ? {
					tileX: r,
					tileY: i,
					sample: a
				} : null;
			}, G = (e, t) => {
				let n = f(e, t);
				if (!p(n)) return null;
				let r = m(n, "r") ?? m(n, "R"), i = m(n, "g") ?? m(n, "G"), a = m(n, "b") ?? m(n, "B"), o = m(n, "a") ?? m(n, "A");
				return r !== null && i !== null && a !== null && o !== null ? {
					r,
					g: i,
					b: a,
					a: o
				} : null;
			}, ue = U ? {
				pathId: U.pathId,
				scriptName: U.scriptName,
				gameObject: E(U),
				lightInfluence: m(U.raw, "lightInfluence"),
				lightInfluenceForEyeHighlight: m(U.raw, "lightInfluenceForEyeHighlight"),
				tintColor: G(U.raw, "tintColor"),
				emissionColor: G(U.raw, "emissionColor"),
				baseTiling: W(U.raw, "baseTiling"),
				highlightTiling: W(U.raw, "highlightTiling"),
				leftEyeCloseBlendShapeValue: m(U.raw, "leftEyeCloseBlendShapeValue"),
				rightEyeCloseBlendShapeValue: m(U.raw, "rightEyeCloseBlendShapeValue"),
				raw: U.raw
			} : null;
			return C.length || T.push("No SpringManager/SpringBone/Spring*Collider MonoBehaviours found."), !P.length && F.length && T.push("SpringBone entries were found, but SpringManager was not found."), {
				version: 1,
				bundlePath: a,
				partKind: i,
				prefabGraph: function(e, r, i, a, o) {
					let { bundle: s, objects: c } = e, l = O(c.filter((e) => e.classId === n.GameObject).map((e) => {
						let t = e.read(), n = s.gameObjectTransform(t);
						return {
							o: e,
							go: t,
							t: n,
							path: n === null ? t.m_Name : s.transformPath(n)
						};
					}), (e) => e.path, (e) => e.o.pathId).map((t) => A({
						pathId: Number(t.o.pathId),
						name: t.go.m_Name,
						activeSelf: e.goActiveSelf(t.o.pathId),
						activeInHierarchy: e.goActiveInHierarchy(t.o.pathId, /* @__PURE__ */ new Set()),
						transformPathId: t.t === null ? null : Number(t.t),
						transformPath: t.t === null ? null : s.transformPath(t.t),
						componentPathIds: t.go.m_Component.map((e) => Number(e.component.m_PathID)).filter((e) => e !== 0)
					})), u = O(c.filter((e) => e.classId === n.Transform).map((e) => ({
						o: e,
						t: e.read(),
						path: s.transformPath(e.pathId)
					})), (e) => e.path, (e) => e.o.pathId).map((e) => {
						let t = s.read(e.t.m_GameObject);
						return A({
							pathId: Number(e.o.pathId),
							gameObjectPathId: e.t.m_GameObject.m_PathID === 0n ? null : Number(e.t.m_GameObject.m_PathID),
							name: t?.m_Name ?? null,
							transformPath: e.path,
							poseRoot: k(e.path),
							parentPathId: e.t.m_Father.m_PathID === 0n ? null : Number(e.t.m_Father.m_PathID),
							childPathIds: e.t.m_Children.map((e) => Number(e.m_PathID)).filter((e) => e !== 0),
							localPosition: { ...e.t.m_LocalPosition },
							localRotation: { ...e.t.m_LocalRotation },
							localScale: { ...e.t.m_LocalScale }
						});
					}), g = O(c.filter((e) => M[e.classId]).map((t) => {
						let n = t.read();
						return {
							o: t,
							r: n,
							go: e.gameObjectRef(n.m_GameObject)
						};
					}), (e) => e.go?.transformPath, (e) => e.o.pathId).map((r) => {
						let i = r.o.classId === n.SkinnedMeshRenderer, a = null;
						if (i) a = r.r.m_Mesh ?? null;
						else {
							let t = e.bundle.read(r.r.m_GameObject)?.m_Component.map((t) => e.bundle.local(t.component)).find((e) => e?.classId === n.MeshFilter);
							a = t ? t.read().m_Mesh : null;
						}
						let s = t(e.bundle, a)?.read(), c = o.get(Number(r.o.pathId));
						return A({
							pathId: Number(r.o.pathId),
							typeName: M[r.o.classId],
							gameObjectPathId: r.r.m_GameObject.m_PathID === 0n ? null : Number(r.r.m_GameObject.m_PathID),
							transformPathId: r.go?.transformPathId ?? null,
							name: r.go?.name ?? null,
							transformPath: r.go?.transformPath ?? null,
							poseRoot: k(r.go?.transformPath),
							activeSelf: r.go?.activeSelf ?? null,
							activeInHierarchy: r.go?.activeInHierarchy ?? null,
							enabled: _(c, "m_Enabled") ?? !1,
							meshPathId: a && a.m_PathID !== 0n ? Number(a.m_PathID) : null,
							meshName: s?.m_Name ?? null,
							skinnedMeshBones: i ? (r.r.m_Bones ?? []).map((e) => Number(e.m_PathID)).filter((e) => e !== 0) : [],
							rootBonePathId: c ? e.objectRef(f(c, "m_RootBone"))?.pathId ?? null : null,
							materialFileIds: r.r.m_Materials.map((e) => e.m_FileID),
							materialPathIds: r.r.m_Materials.map((e) => Number(e.m_PathID))
						});
					}), v = O(c.filter((e) => e.classId === n.Animator).map((t) => {
						let n = t.read();
						return {
							o: t,
							a: n,
							go: e.gameObjectRef(n.m_GameObject)
						};
					}), (e) => e.go?.transformPath, (e) => e.o.pathId).map((e) => A({
						pathId: Number(e.o.pathId),
						gameObjectPathId: e.a.m_GameObject.m_PathID === 0n ? null : Number(e.a.m_GameObject.m_PathID),
						name: e.go?.name ?? null,
						transformPath: e.go?.transformPath ?? null,
						poseRoot: k(e.go?.transformPath),
						enabled: Number(e.a.m_Enabled) !== 0,
						hasTransformHierarchy: !!e.a.m_HasTransformHierarchy,
						avatarPathId: e.a.m_Avatar.m_PathID === 0n ? null : Number(e.a.m_Avatar.m_PathID),
						controllerPathId: e.a.m_Controller.m_PathID === 0n ? null : Number(e.a.m_Controller.m_PathID)
					})), x = O(a.map((t) => ({
						m: t,
						go: e.gameObjectRef(t.object.read().m_GameObject)
					})), (e) => e.go?.transformPath, (e) => e.m.scriptName, (e) => e.m.object.pathId).map((e) => {
						let t = e.m.object.read().m_GameObject;
						return A({
							pathId: e.m.pathId,
							scriptName: e.m.scriptName,
							gameObjectPathId: t.m_PathID === 0n ? null : Number(t.m_PathID),
							name: e.go?.name ?? null,
							transformPath: e.go?.transformPath ?? null,
							poseRoot: k(e.go?.transformPath),
							enabled: _(e.m.raw, "m_Enabled"),
							objectReferenceFields: re(e.m.raw)
						});
					}), S = O(c.filter((e) => ee[e.classId]).map((t) => {
						let n = d(t.read());
						return {
							o: t,
							raw: n,
							owner: e.objectRef(f(n, "m_GameObject")),
							typeName: ee[t.classId]
						};
					}), (e) => e.owner?.transformPath, (e) => e.o.pathId).map((t) => ({
						...function(e, t, n, r, i) {
							let a = e.objectRef(f(n, "m_WorldUpObject") ?? f(n, "worldUpObject") ?? f(n, "WorldUpObject")), o = (e) => {
								if (Array.isArray(e)) return e;
								if (!p(e)) return null;
								for (let t of [
									"data",
									"Array",
									"items"
								]) if (f(e, t) !== void 0) return o(f(e, t));
								return null;
							}, s = (...e) => {
								for (let t of e) {
									let e = f(n, t);
									if (e === void 0) continue;
									let r = o(e);
									if (r) return r;
								}
								return null;
							}, c = s("m_Sources", "sources", "Sources") ?? [], l = s("m_TranslationOffsets", "translationOffsets", "TranslationOffsets"), u = s("m_RotationOffsets", "rotationOffsets", "RotationOffsets"), d = (e, t) => e && p(e[t]) ? b(e[t]) : null, g = c.flatMap((t, n) => {
								if (!p(t)) return [];
								let r = e.objectRef(f(t, "sourceTransform") ?? f(t, "m_SourceTransform") ?? f(t, "transform") ?? f(t, "Transform"));
								return [A({
									sourcePathId: r?.pathId ?? null,
									sourceName: r?.name ?? null,
									sourcePath: r?.transformPath ?? null,
									weight: m(t, "weight") ?? m(t, "m_Weight") ?? 1,
									translationOffset: y(t, "translationOffset") ?? y(t, "m_TranslationOffset") ?? y(t, "offset") ?? y(t, "m_Offset") ?? d(l, n),
									rotationOffset: y(t, "rotationOffset") ?? y(t, "m_RotationOffset") ?? d(u, n)
								})];
							}), v = i === "RotationConstraint" ? "rotation" : i === "ParentConstraint" ? "parent" : i === "PositionConstraint" ? "position" : "aim";
							return A({
								pathId: Number(t.pathId),
								type: v,
								typeName: i,
								gameObjectPathId: r?.pathId ?? null,
								ownerName: r?.name ?? null,
								ownerPath: r?.transformPath ?? null,
								poseRoot: k(r?.transformPath),
								enabled: _(n, "m_Enabled"),
								active: _(n, "m_ConstraintActive") ?? _(n, "constraintActive") ?? _(n, "m_Active"),
								weight: m(n, "m_Weight") ?? m(n, "weight") ?? 1,
								locked: _(n, "m_Locked") ?? _(n, "locked"),
								translationAxis: ie(n, "m_AffectTranslation") ?? h(n, "m_TranslationAxes") ?? h(n, "m_TranslationAxis") ?? h(n, "translationAxis"),
								rotationAxis: ie(n, "m_AffectRotation") ?? h(n, "m_RotationAxes") ?? h(n, "m_RotationAxis") ?? h(n, "m_Axes") ?? h(n, "rotationAxis"),
								translationAtRest: y(n, "m_TranslationAtRest") ?? y(n, "translationAtRest"),
								rotationAtRest: y(n, "m_RotationAtRest") ?? y(n, "rotationAtRest"),
								translationOffset: y(n, "m_TranslationOffset") ?? y(n, "translationOffset"),
								rotationOffset: y(n, "m_RotationOffset") ?? y(n, "rotationOffset"),
								aimVector: y(n, "m_AimVector") ?? y(n, "aimVector"),
								upVector: y(n, "m_UpVector") ?? y(n, "upVector"),
								worldUpVector: y(n, "m_WorldUpVector") ?? y(n, "worldUpVector"),
								worldUpType: h(n, "m_UpType") ?? h(n, "m_WorldUpType") ?? h(n, "worldUpType"),
								worldUpObjectPathId: a?.pathId ?? null,
								worldUpObjectName: a?.name ?? null,
								worldUpObjectPath: a?.transformPath ?? null,
								sources: g,
								objectReferenceFields: re(n)
							});
						}(e, t.o, t.raw, t.owner, t.typeName),
						componentIndex: ((t) => e.bundle.local(t.read().m_GameObject)?.read().m_Component.findIndex(({ component: e }) => e.m_PathID === t.pathId) ?? -1)(t.o)
					})), C = u.filter((e) => e.parentPathId === void 0).map((e) => e.pathId);
					return {
						version: 1,
						partKind: r,
						bundlePath: i,
						gameObjects: l,
						transforms: u,
						renderers: g,
						animators: v,
						monoBehaviours: x,
						constraints: S,
						constraintCapability: {
							requestedTypes: j,
							supportedTypes: j,
							missingTypes: []
						},
						rootTransformPathIds: C
					};
				}(o, i, a, u, c),
				managers: P,
				bones: F,
				sphereColliders: ae,
				capsuleColliders: oe,
				panelColliders: R,
				forceProviders: se,
				springBonePivots: z,
				extraBones: B,
				accessoryTransformAdjustments: V,
				funit: ce,
				characterHair: le,
				characterEye: ue,
				warnings: T
			};
		}(a, c.objects, l, a.name), v = function(e, t) {
			let n = e === "body" ? "Body" : "Head", r = function(e) {
				let t = [], n = [], r = /* @__PURE__ */ new Map(), i = (t, i) => {
					if (r.has(t.pathId)) return;
					let a = n.length;
					n.push(A({
						index: a,
						partKind: e.partKind,
						name: `${e.partKind}:${R(t.gameObject, t.scriptName, t.pathId)}`,
						sourcePathId: t.pathId,
						scriptName: t.scriptName,
						enabled: (_(t.raw, "m_Enabled") ?? !0) && t.linkedRendererEnabled !== !1,
						linkedRenderer: t.linkedRenderer ? A({
							pathId: t.linkedRenderer.pathId,
							name: t.linkedRenderer.name,
							path: t.linkedRenderer.transformPath
						}) : null,
						linkedRendererEnabled: t.linkedRendererEnabled,
						nodeName: t.gameObject?.name ?? null,
						nodePath: t.gameObject?.transformPath ?? null,
						poseRoot: k(t.gameObject?.transformPath),
						shape: i
					})), r.set(t.pathId, a);
				};
				for (let t of e.sphereColliders) i(t, { sphere: {
					offset: se(t.center),
					radius: Math.max(0, t.radius ?? L)
				} });
				for (let t of e.capsuleColliders) {
					let e = Math.max(0, t.height ?? ae);
					i(t, { capsule: {
						offset: se(t.center),
						radius: Math.max(0, t.radius ?? L),
						tail: [
							0,
							Math.fround(e),
							0
						]
					} });
				}
				for (let n of e.panelColliders) i(n, { panel: {
					width: Math.max(0, m(n.raw, "width") ?? n.radius ?? 0),
					height: Math.max(0, m(n.raw, "height") ?? n.height ?? 0)
				} }), t.push(`${e.partKind}: SpringPanelCollider ${R(n.gameObject, n.scriptName, n.pathId)} was preserved for PJSK runtime; VRMC_springBone has no direct panel collider shape.`);
				let a = [], o = new Map(e.bones.map((e) => [e.pathId, e])), s = (e) => [
					"colliders",
					"sphereColliders",
					"capsuleColliders",
					"panelColliders"
				].flatMap((t) => (x(e, t) ?? []).flatMap((e) => {
					if (!p(e)) return [];
					let t = g(e, "m_PathID") ?? 0;
					return t === 0 ? [] : [t];
				}));
				for (let n of e.managers) {
					let i = n.gameObject?.transformPath, c;
					i && i.trim() ? (c = O(e.bones.filter((e) => z(e.gameObject?.transformPath, i)), (e) => B(e.gameObject?.transformPath), (e) => e.gameObject?.transformPath), c.length || t.push(`${e.partKind}: SpringManager ${n.pathId} has no SpringBone under ${i}; runtime FindSpringBones(true) would return none.`)) : (t.push(`${e.partKind}: SpringManager ${n.pathId} has no transform path; falling back to serialized springBones.`), c = (x(n.raw, "springBones") ?? []).flatMap((r) => {
						let i = p(r) ? g(r, "m_PathID") ?? 0 : 0;
						if (i === 0) return [];
						let a = o.get(i);
						return a || t.push(`${e.partKind}: SpringManager ${n.pathId} references missing SpringBone PathID ${i}.`), a ? [a] : [];
					}));
					for (let n of ce(c)) {
						for (let i of n.bones) {
							let n = s(i.raw), o = [];
							for (let a of n) {
								let n = r.get(a);
								n === void 0 ? t.push(`${e.partKind}: SpringBone ${R(i.gameObject, i.scriptName, i.pathId)} references unsupported or missing collider PathID ${a}.`) : o.push(n);
							}
							o.length && a.push(A({
								index: a.length,
								name: `${e.partKind}:${R(i.gameObject, i.scriptName, i.pathId)}:colliders`,
								partKind: e.partKind,
								sourceSpringBonePathId: i.pathId,
								colliders: o,
								sourceColliderPathIds: n,
								sourceKind: "direct",
								defaultRoot: k(i.gameObject?.transformPath)
							}));
						}
						if (n.bones.length) for (let i of n.bones) {
							let o = h(i.raw, "colliderFlag") ?? 0;
							if (o === 0) continue;
							let s = e.partKind.toLowerCase() === "head" ? null : e, c = oe.filter((e) => (o & e.mask) !== 0), l = s ? [...s.capsuleColliders, ...s.sphereColliders].filter((e) => e.gameObject?.activeInHierarchy !== !1).filter((e) => c.some((t) => (e.gameObject?.name ?? "").toLowerCase().startsWith(t.prefix.toLowerCase()))) : [], u = l.map((e) => ({
								c: e,
								index: r.get(e.pathId)
							})).filter((e) => e.index !== void 0), d = /* @__PURE__ */ new Map();
							for (let e of u) {
								let t = k(e.c.gameObject?.transformPath) ?? "unknown", n = d.get(t) ?? [];
								n.includes(e.index) || n.push(e.index), d.set(t, n);
							}
							let f = k(i.gameObject?.transformPath), p = f === "body" || f === "sit_body" || f === "guitar_body" ? f : e.partKind.toLowerCase() === "head" || f === "face" ? "body" : null, m = p && d.get(p)?.length ? [...d.get(p)] : [...new Set(u.map((e) => e.index))];
							m.length ? a.push(A({
								index: a.length,
								name: `${e.partKind}:${n.rootName}:${R(i.gameObject, i.scriptName, i.pathId)}:colliderFlag:${o}:runtime_body`,
								partKind: (s ?? e).partKind,
								sourceSpringBonePathId: i.pathId,
								colliders: m,
								sourceColliderPathIds: l.map((e) => e.pathId),
								sourceKind: "colliderFlag",
								colliderFlag: o,
								matchedPrefixes: c.map((e) => e.prefix),
								collidersByRoot: d.size ? Object.fromEntries(d) : null,
								defaultRoot: p
							})) : t.push(`${e.partKind}: Spring chain ${n.rootName} has colliderFlag ${o}, but no body colliders matched runtime CL_* prefixes [${c.map((e) => e.prefix).join(", ")}].`);
						}
					}
				}
				return {
					colliders: n,
					groups: a,
					warnings: t
				};
			}(t), i = t.managers.map((e) => A({
				partKind: n,
				pathId: e.pathId,
				nodeName: e.gameObject?.name ?? null,
				nodePath: e.gameObject?.transformPath ?? null,
				poseRoot: k(e.gameObject?.transformPath),
				activeSelf: e.gameObject?.activeSelf ?? null,
				activeInHierarchy: e.gameObject?.activeInHierarchy ?? null,
				enabled: C(e.raw, "m_Enabled", !0),
				automaticUpdates: C(e.raw, "automaticUpdates", !0),
				enableLengthLimits: C(e.raw, "enableLengthLimits", !0),
				enableAngleLimits: C(e.raw, "enableAngleLimits", !0),
				enableCollision: C(e.raw, "enableCollision", !0),
				collideWithGround: C(e.raw, "collideWithGround", !1),
				groundHeight: w(e.raw, "groundHeight", 0),
				isSumOfForcesOnBone: C(e.raw, "isSumOfForcesOnBone", !0),
				isPaused: C(e.raw, "isPaused", !1),
				dynamicRatio: w(e.raw, "dynamicRatio", 1),
				simulationFrameRate: Math.trunc(w(e.raw, "simulationFrameRate", 60)),
				slowMotionScale: w(e.raw, "slowMotionScale", 1),
				bounce: w(e.raw, "bounce", 0),
				friction: w(e.raw, "friction", 0),
				animatedBoneNames: [],
				rawGravity: E(e.raw, "gravity"),
				forceProviders: function(e, t) {
					let n = (e, t) => (x(e, t) ?? []).flatMap((e) => {
						let t = p(e) ? g(e, "m_PathID") : null;
						return t !== null && t !== 0 ? [t] : [];
					});
					return e.forceProviders.filter((e) => {
						let r = [
							...n(e.raw, "springManager"),
							...n(e.raw, "springManagers"),
							...n(e.raw, "SpringManager"),
							...n(e.raw, "<SpringManager>k__BackingField"),
							...n(e.raw, "_SpringManager_k__BackingField")
						][0] ?? 0;
						return r === t.pathId || r === 0 && k(e.gameObject?.transformPath) === k(t.gameObject?.transformPath);
					}).map((e) => A({
						sourcePathId: e.pathId,
						scriptName: e.scriptName,
						nodeName: e.gameObject?.name ?? null,
						nodePath: e.gameObject?.transformPath ?? null,
						activeSelf: e.gameObject?.activeSelf ?? null,
						activeInHierarchy: e.gameObject?.activeInHierarchy ?? null,
						springManagerPathId: t.pathId,
						raw: e.raw
					}));
				}(t, e),
				bonePathIds: t.bones.filter((t) => {
					let n = t.raw.m_manager, r = p(n) ? Number(String(n.m_PathID)) : NaN;
					return Number.isFinite(r) && r === e.pathId;
				}).map((e) => e.pathId)
			})), a = t.bones.map((e) => {
				let t = E(e.raw, "gravityDir");
				return A({
					partKind: n,
					pathId: e.pathId,
					nodeName: e.gameObject?.name ?? null,
					nodePath: e.gameObject?.transformPath ?? null,
					poseRoot: k(e.gameObject?.transformPath),
					activeSelf: e.gameObject?.activeSelf ?? null,
					activeInHierarchy: e.gameObject?.activeInHierarchy ?? null,
					enabled: C(e.raw, "m_Enabled", !0),
					pivotNodePath: e.pivotNode?.transformPath ?? null,
					pivotNodeName: e.pivotNode?.name ?? null,
					pivotSourcePathId: e.pivotNode?.pathId ?? null,
					hitRadius: e.radius ?? 0,
					stiffness: e.stiffnessForce ?? 0,
					dragForce: e.dragForce ?? 0,
					gravityPower: w(e.raw, "gravityPower", 0),
					gravityDir: t ? [
						t.x,
						t.y,
						t.z
					] : [
						0,
						-1,
						0
					],
					rawStiffnessForce: e.stiffnessForce,
					rawDragForce: e.dragForce,
					rawSpringForce: e.springForce,
					rawWindInfluence: e.windInfluence,
					rawAngularStiffness: T(e.raw, "angularStiffness"),
					rawSpringConstant: T(e.raw, "SpringConstant") ?? T(e.raw, "springConstant"),
					lengthLimitTargets: e.lengthLimitTargets.map((e) => A({
						name: e.name ?? null,
						path: e.transformPath ?? null,
						pathId: e.pathId
					})),
					rawAngleLimits: A({
						y: H(e.raw, "yAngleLimits"),
						z: H(e.raw, "zAngleLimits")
					}),
					directColliderPathIds: e.colliders.map((e) => e.pathId),
					colliderFlag: Math.trunc(w(e.raw, "colliderFlag", 0))
				});
			}), o = r.colliders.filter((e) => String(e.partKind).toLowerCase() === n.toLowerCase()).map((e) => A({
				partKind: e.partKind,
				index: e.index,
				pathId: e.sourcePathId,
				scriptName: e.scriptName,
				nodeName: e.nodeName,
				nodePath: e.nodePath,
				poseRoot: e.poseRoot,
				enabled: e.enabled,
				linkedRenderer: e.linkedRenderer,
				linkedRendererEnabled: e.linkedRendererEnabled,
				shape: e.shape
			})), s = n === "Head" ? a.filter((e) => e.colliderFlag > 0).map((e) => {
				let t = e.colliderFlag, r = le.filter((e, n) => !!(t & 1 << n));
				return A({
					sourceKind: "deferred_body_colliderFlag",
					partKind: n,
					sourceSpringBonePathId: e.pathId,
					colliderFlag: t,
					matchedPrefixes: r,
					collidersByRoot: r.length ? { body: [] } : null,
					defaultRoot: "body",
					sourceColliderPathIds: [],
					colliders: []
				});
			}) : [], c = [...r.groups.filter((e) => String(e.partKind).toLowerCase() === n.toLowerCase()).map((e) => A({
				sourceKind: e.sourceKind ?? "direct",
				partKind: e.partKind,
				sourceSpringBonePathId: e.sourceSpringBonePathId,
				colliderFlag: e.colliderFlag ?? null,
				matchedPrefixes: e.matchedPrefixes ?? null,
				collidersByRoot: e.collidersByRoot ?? null,
				defaultRoot: e.defaultRoot ?? null,
				sourceColliderPathIds: e.sourceColliderPathIds,
				colliders: e.colliders
			})), ...s], l = [...new Set(t.prefabGraph.transforms.map((e) => k(e.transformPath)).filter((e) => !!e))].sort(D), u = l[0] ?? (e === "body" ? "body" : "face"), d = t.prefabGraph.constraints.map((e) => function(e, t) {
				let n = t.sources.map((e) => A({
					sourcePathId: e.sourcePathId,
					sourceName: e.sourceName,
					sourcePath: e.sourcePath,
					weight: e.weight,
					translationOffset: e.translationOffset,
					rotationOffset: e.rotationOffset
				})), r = n.length > 0 && n.every((e) => typeof e.sourcePath == "string" && e.sourcePath.trim() || typeof e.sourceName == "string" && e.sourceName.trim()), i = (typeof t.ownerPath == "string" && t.ownerPath.trim() || typeof t.ownerName == "string" && t.ownerName.trim()) && r ? "resolved" : "unresolved_source";
				return A({
					partKind: e,
					type: t.type,
					pathId: t.pathId,
					componentIndex: t.componentIndex,
					ownerPath: t.ownerPath,
					ownerName: t.ownerName,
					enabled: t.enabled,
					active: t.active,
					weight: t.weight,
					locked: t.locked,
					translationAxis: t.translationAxis,
					rotationAxis: t.rotationAxis,
					translationAtRest: t.translationAtRest,
					rotationAtRest: t.rotationAtRest,
					translationOffset: t.translationOffset,
					rotationOffset: t.rotationOffset,
					aimVector: t.aimVector,
					upVector: t.upVector,
					worldUpVector: t.worldUpVector,
					worldUpType: t.worldUpType,
					worldUpObjectPathId: t.worldUpObjectPathId,
					worldUpObjectName: t.worldUpObjectName,
					worldUpObjectPath: t.worldUpObjectPath,
					sources: n,
					status: i,
					reason: i === "resolved" ? "Constraint source transforms were exported by the AssetStudio runtime payload." : "Constraint component was detected, but owner/source transform path or name is incomplete in the normalized payload."
				});
			}(t.prefabGraph.partKind, e)), f = d.length ? [...new Set(d.filter((e) => e.status !== "resolved").map((e) => `Constraint ${e.type} at ${e.ownerPath ?? e.ownerName ?? String(e.pathId)} is ${e.status}: ${e.reason}`))] : [`No Unity constraint components were found in this package. AssetStudio supports [${[...j].sort(D).join(", ")}]; missing [].`];
			return {
				partKind: n,
				prefabGraph: t.prefabGraph,
				managers: i,
				bones: a,
				extraBones: t.extraBones.map((e) => A({
					...e,
					gameObject: N(e.gameObject),
					referenceBone: N(e.referenceBone)
				})),
				colliders: o,
				colliderBindings: c,
				managerColliderCaches: i.map((e) => A({
					managerPathId: e.pathId,
					partKind: e.partKind,
					sourcePoseRoot: e.poseRoot ?? null,
					runtimeRoot: e.poseRoot ?? "unknown",
					managerNodeName: e.nodeName ?? null,
					managerNodePath: e.nodePath ?? null,
					springBonePathIds: e.bonePathIds,
					sphereColliderIndexes: o.filter((e) => p(e.shape) && "sphere" in e.shape).map((e) => e.index),
					capsuleColliderIndexes: o.filter((e) => p(e.shape) && "capsule" in e.shape).map((e) => e.index),
					panelColliderIndexes: o.filter((e) => p(e.shape) && "panel" in e.shape).map((e) => e.index),
					reason: "single-part package cache; viewer composer must re-filter after body collider merge"
				})),
				activeRootProfile: {
					defaultBodyRoot: u,
					activeRoots: l.length ? l : [u],
					inactiveRoots: []
				},
				funit: t.funit,
				constraintSetup: {
					version: "0414",
					sourceKind: "single_part_runtime_package",
					constraints: d,
					warnings: f
				},
				warnings: [.../* @__PURE__ */ new Set([...t.warnings, ...r.warnings])]
			};
		}(i, u), S = i === "body" ? "Body" : i === "head_optional" ? "Accessory" : "Head", P = u.prefabGraph, F = new Map(P.transforms.map((e) => [e.pathId, e.transformPath])), V = [], U = [], W = [], G = /* @__PURE__ */ new Set();
		for (let r of P.renderers) {
			if (!r.enabled) continue;
			let o = c.objects.find((e) => Number(e.pathId) === r.pathId), s = o.read(), l = null;
			if (o.classId === n.SkinnedMeshRenderer) l = s.m_Mesh ?? null;
			else {
				let e = a.read(s.m_GameObject).m_Component.map((e) => a.local(e.component)).find((e) => e?.classId === n.MeshFilter);
				l = e ? e.read().m_Mesh : null;
			}
			let u = et(a, l, e.resolveBundle), d = u?.object(l.m_PathID) ?? t(a, l);
			if (!d) {
				V.push(`${S} renderer '${r.transformPath}' has no mesh.`);
				continue;
			}
			let f = ue(d.readOnce(), (e, t, n) => (u ?? a).stream(e, t, n)), p = f.bindPoses.length / 16, m = s.m_Bones ?? [];
			K(m.length === 0 || m.length >= p, `${r.transformPath}: ${m.length} bones for ${p} bind poses`);
			let h = m.slice(0, p), g = /* @__PURE__ */ new Set();
			if (f.skinIndices && f.skinWeights) for (let e = 0; e < f.skinIndices.length; e++) f.skinWeights[e] !== 0 && (K(f.skinIndices[e] < h.length, `${r.transformPath}: vertex bone index ${f.skinIndices[e]} >= ${h.length}`), g.add(f.skinIndices[e]));
			let _ = h.map((e, t) => {
				if (Number(e.m_PathID) === 0) return K(!g.has(t), `${r.transformPath}: vertices weigh on the empty bone slot ${t}`), "";
				let n = F.get(Number(e.m_PathID));
				return K(n, `${r.transformPath}: bone ${e.m_PathID} is not in the prefab`), n;
			});
			K(f.submeshes.length <= s.m_Materials.length, `${r.transformPath}: ${f.submeshes.length} sub-meshes, ${s.m_Materials.length} materials`);
			let v = r.transformPath.split("/").pop(), y = r.rootBonePathId === void 0 ? null : F.get(r.rootBonePathId) ?? null, b = f.submeshes.map((t, n) => {
				let o = s.m_Materials[n], c = et(a, o, e.resolveBundle), l = c?.object(o.m_PathID)?.read();
				K(c && l, `${r.transformPath}: material slot ${n} is empty or in no loaded bundle`);
				let u = `${o.m_FileID}:${o.m_PathID}`, d = `${v}::${n}::${u}`;
				if (!G.has(d)) {
					G.add(d);
					let t = nt(c, l, e.resolveBundle), a = t.textureProperties.some((e) => e.name === "_FaceShadowTex" && e.texturePathId !== 0);
					W.push({
						part: i,
						meshName: v,
						slotIndex: n,
						materialKey: u,
						materialFileId: o.m_FileID,
						materialPathId: Number(o.m_PathID),
						materialName: l.m_Name,
						materialKind: rt(i, l.m_Name, a),
						isAccessory: i === "head_optional",
						rawMaterial: t,
						rendererPathId: r.pathId
					});
				}
				return {
					slotIndex: n,
					materialKey: u,
					materialFileId: o.m_FileID,
					materialPathId: Number(o.m_PathID),
					materialName: l.m_Name,
					start: t.start,
					count: t.count,
					indices: t.indices
				};
			}), x = f.vertexCount;
			U.push({
				partKind: S,
				meshPath: r.transformPath,
				meshName: v,
				rendererPathId: r.pathId,
				rendererTransformPathId: r.transformPathId,
				rendererTransformPath: r.transformPath,
				rootBonePathId: r.rootBonePathId ?? null,
				rootBonePath: y,
				bonePathIds: h.map((e) => Number(e.m_PathID)),
				bonePaths: _,
				boneInverseBindMatrices: h.length ? f.bindPoses : /* @__PURE__ */ new Float32Array(),
				submeshes: b,
				positions: f.positions,
				normals: f.normals ?? new Float32Array(x * 3).map((e, t) => +(t % 3 == 1)),
				tangents: f.tangents ?? /* @__PURE__ */ new Float32Array(),
				uv0: f.uv[0] ?? new Float32Array(x * 2),
				uv1: f.uv[1] ?? /* @__PURE__ */ new Float32Array(),
				uv2: f.uv[2] ?? /* @__PURE__ */ new Float32Array(),
				...f.colors ? { colors: f.colors } : {},
				...h.length && f.skinIndices ? {
					skinIndices: f.skinIndices,
					skinWeights: f.skinWeights
				} : {},
				morphTargets: f.morphs.map((e) => ({
					name: e.name,
					indices: e.indices,
					hasPositionDeltas: !0,
					positionDeltas: e.positionDeltas,
					hasNormalDeltas: e.normalDeltas !== null,
					normalDeltas: e.normalDeltas ?? /* @__PURE__ */ new Float32Array(),
					hasTangentDeltas: e.tangentDeltas !== null,
					tangentDeltas: e.tangentDeltas ?? /* @__PURE__ */ new Float32Array()
				}))
			});
		}
		if (K(U.length > 0 || i === "head_optional", `${a.name}: ${s} has no renderers`), e.colorBundle && (i === "body" || i === "head_optional")) {
			let t = i === "body" ? "tex_body" : "tex_acc", n = i === "body" ? P.renderers.find((e) => e.typeName === "SkinnedMeshRenderer") : P.renderers.find((e) => e.typeName === "MeshRenderer");
			K(n, `${a.name}: no renderer for the color variation`);
			let r = W.find((e) => e.rendererPathId === n.pathId && e.slotIndex === 0);
			K(r, `${a.name}: renderer ${n.transformPath} has no material`);
			let o = e.colorBundle, s = {
				_MainTex: J(o, `${t}_C`),
				_ShadowTex: J(o, `${t}_S`),
				_ValueTex: J(o, `${t}_H`)
			}, c = r.rawMaterial;
			c.textureProperties = c.textureProperties.map((e) => {
				let t = s[e.name];
				if (!t) return e;
				let n = {
					m_FileID: 0,
					m_PathID: t.pathId
				};
				return {
					...tt(e.name, n, {
						m_Scale: {
							x: e.scaleX,
							y: e.scaleY
						},
						m_Offset: {
							x: e.offsetX,
							y: e.offsetY
						}
					}, {
						bundle: o,
						object: t
					}),
					textureKey: `ref:color:${t.pathId}`
				};
			});
		}
		for (let e of W) delete e.rendererPathId;
		let de = c.root.read().m_Name, q = i === "head_optional" && u.accessoryTransformAdjustments.length ? Object.fromEntries(u.accessoryTransformAdjustments.map((e) => [e.faceId, {
			position: e.position,
			rotationEulerDegrees: e.rotationEulerDegrees,
			scale: e.scale
		}])) : null, Y = {
			version: "original-1",
			packagePath: r.packagePath,
			part: {
				costume3dId: r.costume3dId,
				partType: i,
				characterId: r.characterId,
				unit: r.unit ?? null,
				name: r.name ?? null,
				modelAssetbundleName: r.modelAssetbundleName ?? null,
				headCostume3dAssetbundleType: r.headCostume3dAssetbundleType ?? null
			},
			source: {
				bundlePath: a.name,
				colorVariationBundlePath: e.colorBundle?.name ?? null
			},
			mount: {
				mountKind: i === "body" ? "character_root" : i === "head_optional" ? "attach_node" : "head_origin",
				rootNodeName: de,
				attachNode: e.attachNode ?? null,
				...q ? { accessoryTransformAdjustments: q } : {}
			},
			nativeMeshes: {
				version: "0414",
				coordinateSpace: "assetstudio-modelconverter-viewer-space",
				meshes: U,
				warnings: V
			},
			materialSlots: W,
			springBone: v,
			characterControllers: function(e) {
				let t = {};
				if (e.characterHair) {
					let n = e.characterHair;
					t.hair = A({
						pathId: n.pathId,
						scriptName: n.scriptName,
						gameObject: N(n.gameObject),
						headTransform: N(n.headTransform),
						offset: n.offset,
						raw: n.raw
					});
				}
				if (e.characterEye) {
					let n = e.characterEye;
					t.eye = A({
						...n,
						gameObject: N(n.gameObject)
					});
				}
				return t;
			}(u),
			warnings: [...v.warnings, ...V]
		};
		if (i === "body" && s !== "body") {
			function e(t) {
				if (typeof t == "string" && (t === s || t.startsWith(`${s}/`))) return `body${t.slice(s.length)}`;
				if (t && typeof t == "object" && !ArrayBuffer.isView(t)) for (let n of Object.keys(t)) t[n] = e(t[n]);
				return t;
			}
			e(Y);
		}
		return Y;
	}({
		entry: e.entry,
		partType: e.partType,
		bundle: i,
		colorBundle: a,
		resolveBundle: (e) => r.byCab(e),
		attachNode: e.attachNode
	}), s = {};
	for (let e of o.materialSlots ?? []) for (let t of e.rawMaterial.textureProperties) {
		if (!t.uri || s[t.uri]) continue;
		let e = /^original:([^:]+):(-?\d+)$/.exec(t.uri), n = r.byCab(e[1]);
		if (!n) throw Error(`texture bundle ${e[1]} is not loaded`);
		let i = at(n, BigInt(e[2]));
		s[t.uri] = {
			...i,
			data: i.data.slice()
		};
	}
	return {
		runtime: o,
		textures: s,
		bytes: c([o, s])
	};
}
var $ = /* @__PURE__ */ new Map(), rn = ({ bundleName: e, colorBundleName: t }) => [e, t].filter((e) => e !== null);
async function an(e) {
	let t = Q(e), n = rn(e);
	for (let e of n) $.set(e, ($.get(e) ?? 0) + 1);
	try {
		return await t.use(() => nn(e));
	} finally {
		for (let e of n) {
			let n = $.get(e) - 1;
			n ? $.set(e, n) : ($.delete(e), t.release(e));
		}
	}
}
function on(e) {
	switch (e.kind) {
		case "part": return e.brief ? an(e) : Q(e).use(() => nn(e));
		case "clips": return Q(e).use(() => dt(e));
		case "roleIndex": return en(e);
		case "motionName": return tn(e);
	}
}
function sn(e, t = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Set()) {
	if (!e || typeof e != "object") return t;
	if (ArrayBuffer.isView(e)) return e.buffer instanceof ArrayBuffer && e.byteOffset === 0 && e.byteLength === e.buffer.byteLength && e.byteLength > 0 && t.add(e.buffer), t;
	if (n.has(e)) return t;
	n.add(e);
	for (let r of Array.isArray(e) ? e : Object.values(e)) sn(r, t, n);
	return t;
}
typeof WorkerGlobalScope < "u" && self instanceof WorkerGlobalScope && (self.onmessage = async (e) => {
	let t = e.data;
	if ("hostResponse" in t) {
		let e = Z.get(t.hostResponse);
		Z.delete(t.hostResponse), t.error !== void 0 || !t.bytes ? e?.reject(Error(t.error ?? "no bytes")) : e?.resolve(new Uint8Array(t.bytes));
		return;
	}
	if ("release" in t) {
		ut(t.release);
		return;
	}
	let { id: n, ...r } = t;
	try {
		let e = await on(r);
		self.postMessage({
			id: n,
			...e
		}, [...sn(e)]);
	} catch (e) {
		self.postMessage({
			id: n,
			error: e instanceof Error ? `${e.message}
${e.stack}` : String(e)
		});
	}
});
export { nn as buildOriginalPartRequest, dt as loadOriginalClipsRequest, en as loadOriginalRoleIndexRequest, e as registerOriginalHost, ut as releaseOriginalContent, tn as resolveOriginalMotionNameRequest, on as runOriginalWorkerRequest };
