import { t as e } from "./unityBundle-CmqpJDBe.js";
// src/unity/recentCache.ts
var t = class {
	limit;
	sizeOf;
	entries = /* @__PURE__ */ new Map();
	total = 0;
	constructor(e, t = () => 1) {
		this.limit = e, this.sizeOf = t;
	}
	has(e) {
		return this.entries.has(e);
	}
	get(e, t) {
		let n = this.entries.get(e);
		if (n) return this.entries.delete(e), this.entries.set(e, n), n.value;
		let r = {
			value: t(),
			size: null
		};
		return this.entries.set(e, r), r.value.then((t) => {
			this.entries.get(e) === r && (r.size = this.sizeOf(t), this.total += r.size, this.evict(e));
		}, () => {
			this.entries.get(e) === r && this.entries.delete(e);
		}), r.value;
	}
	clear() {
		this.entries.clear(), this.total = 0;
	}
	evict(e) {
		for (let [t, n] of this.entries) {
			if (this.total <= this.limit) return;
			t !== e && n.size !== null && (this.entries.delete(t), this.total -= n.size);
		}
	}
};
function n(e) {
	let t = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Set(), r = (e) => {
		if (e && typeof e == "object" && !n.has(e)) {
			if (n.add(e), ArrayBuffer.isView(e)) t.add(e.buffer);
			else if (e instanceof ArrayBuffer) t.add(e);
			else for (let t of Array.isArray(e) ? e : Object.values(e)) r(t);
		}
	};
	r(e);
	let i = 0;
	for (let e of t) i += e.byteLength;
	return i;
}
// src/unity/model3dMotion.ts
var r = "model3d/motion/result/01", i = "character/motion/costume_setting/";
function a(e, t, n) {
	let r = e.gameCharacterUnits.find((e) => e.gameCharacterId === t && e.unit === n);
	if (!r) throw Error(`gameCharacterUnits has no unit ${n ?? "(none)"} of character ${t}`);
	return r;
}
function o(e, t, n, r = Math.random) {
	let i = e.gameCharacterUnit3dMotions.filter((e) => e.motionType === n && e.gameCharacterUnitId === t);
	return i.length ? i[Math.floor(r() * i.length)] : null;
}
function s(e, t, n, s, c = Math.random) {
	let l;
	if (n === "preview") {
		let n = e.gameCharacters.find((e) => e.id === t.gameCharacterId);
		if (!n) throw Error(`gameCharacters has no character ${t.gameCharacterId}`);
		l = i + (n.figure === "ladies" || n.figure === "girls" ? "ladies" : "mens");
	} else if (n === "result") l = `model3d/motion/result/${String(t.id).padStart(2, "0")}`;
	else {
		let n = a(e, t.gameCharacterId, t.unit), r = o(e, n.id, "costume_setting", c);
		if (!r) throw Error(`gameCharacterUnit ${n.id} has no costume_setting motion`);
		l = i + r.assetbundleName;
	}
	return s(l) ? l : r;
}
var c = /* @__PURE__ */ new Set([
	"head_only",
	"head_all",
	"head_front",
	"head_back"
]), l = (e) => !!e && c.has(e.toLowerCase()), u = (e) => e?.toLowerCase() === "head_and_hair";
function d(e, t) {
	let n = `live_pv/model/characterv2/${t}`;
	if (e(n)) return n;
	let r = `live_pv/model/character/${t}`;
	return e(r) ? r : null;
}
var f = (e) => e.breastSize === "none" ? e.figure : `${e.figure}_${e.breastSize}`, p = [
	"head_all",
	"head_front",
	"head_back"
];
function m(e, t, n) {
	let r = (t.includes("0000") || t.includes("0001")) && n && p.includes(n.toLowerCase()) ? `${t}_${n.toLowerCase()}` : t, i = "live_pv/model/character/face/21/0001";
	return d(e, `face/${r}`) ?? d(e, `face/${r.replace("0000", "0001")}`) ?? (e(i) ? i : null);
}
var h = (e) => e ?? "default";
function g(e, t, n, r, i) {
	let a = [], o = l(t.headCostume3dAssetbundleType) ? "head_optional" : e.partType, s = r.get(n), c = null, u = null, g = null, _ = "missing";
	if (o === "body") s ? t.assetbundleName ? ((c = d(i, `body/${t.assetbundleName}/${f(s)}`)) || a.push(`body bundle not found: ${t.assetbundleName}/${f(s)}`), t.colorAssetbundleName && ((u = d(i, `color_variation/body/${t.assetbundleName}/${f(s)}/${t.colorAssetbundleName}`)) || a.push(`body color variation not found: ${t.colorAssetbundleName}`))) : a.push("missing model assetbundleName") : a.push(`missing gameCharacters row ${n}`);
	else if (o === "head_optional") {
		let n = function(e, t) {
			let n = [
				t.assetbundleName,
				e?.assetbundleName,
				t.thumbnailAssetbundleName
			].find((e) => e && e.trim())?.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "") ?? "", r = n.split("/").filter(Boolean);
			if (!r.length) return {
				accessoryId: null,
				attachNode: null,
				empty: !1
			};
			let i = t.part && t.part.trim() ? t.part : r.length > 1 ? r[1] : null, a = !i && (n.split("/").pop() ?? "").toLowerCase().startsWith("head_default_");
			return {
				accessoryId: r[0],
				attachNode: i,
				empty: a
			};
		}(e, t);
		g = n.attachNode, n.empty ? _ = "empty" : !n.accessoryId || !n.attachNode ? a.push("head_only row has no accessory id or attach node") : ((c = d(i, `head_optional/${n.accessoryId}/${n.attachNode}`)) || a.push(`head_optional bundle not found: ${n.accessoryId}/${n.attachNode}`), t.colorAssetbundleName && ((u = d(i, `color_variation/head_optional/${n.accessoryId}/${n.attachNode}/${t.colorAssetbundleName}`)) || a.push(`head_optional color variation not found: ${n.accessoryId}/${n.attachNode}/${t.colorAssetbundleName}`)));
	} else (o === "head" || o === "hair") && (t.assetbundleName ? (c = m(i, t.assetbundleName)) || a.push(`face bundle not found: ${t.assetbundleName}`) : a.push("missing model assetbundleName"));
	c && (_ = "ready");
	let v = (e) => `original/${o}/${e.replace(/^live_pv\/model\//, "")}${u ? `/+${u.split("/").pop()}` : ""}`, y = c ? v(c) : `parts/${o}/${e.id}/${h(t.unit)}`, b = null;
	if (o === "hair" && c && t.assetbundleName) for (let e of p) {
		let n = m(i, t.assetbundleName, e);
		n && n !== c && ((b ??= {})[e] = {
			bundlePath: n,
			packagePath: v(n)
		});
	}
	return {
		costume3dId: e.id,
		partType: o,
		characterId: n,
		unit: t.unit ?? null,
		name: e.name,
		colorId: e.colorId,
		colorName: e.colorName,
		costume3dGroupId: e.costume3dGroupId,
		thumbnailAssetbundleName: t.thumbnailAssetbundleName ?? e.assetbundleName ?? null,
		modelAssetbundleName: t.assetbundleName ?? null,
		headCostume3dAssetbundleType: t.headCostume3dAssetbundleType ?? null,
		bundlePath: c,
		colorVariationBundlePath: u,
		packagePath: y,
		attachNode: g,
		...b ? { headTypeVariants: b } : {},
		status: _,
		warnings: a
	};
}
function _(e) {
	return {
		version: e.version,
		gameCharacters: e.gameCharacters ?? [],
		gameCharacterUnits: e.gameCharacterUnits ?? [],
		gameCharacterUnit3dMotions: e.gameCharacterUnit3dMotions ?? []
	};
}
function v(e, t) {
	let n = (e) => e ?? [], r = n(e.character3ds).filter((e) => e.characterId === t), i = new Set(n(e.costume3ds).filter((e) => e.characterId === t).map((e) => e.id));
	for (let e of r) for (let t of [
		e.bodyCostume3dId,
		e.headCostume3dId,
		e.hairCostume3dId
	]) i.add(t);
	return {
		costume3ds: n(e.costume3ds).filter((e) => i.has(e.id)),
		costume3dModels: n(e.costume3dModels).filter((e) => i.has(e.costume3dId)),
		character3ds: r,
		costume3dModelNotAvailablePatterns: n(e.costume3dModelNotAvailablePatterns).filter((e) => i.has(e.headCostume3dId)),
		costume3dModelDefaultHairs: n(e.costume3dModelDefaultHairs).filter((e) => i.has(e.headCostume3dId))
	};
}
function y(e, t, n, r, a) {
	let o = (e) => e.filter((e) => !e.unit || e.unit === r), s = {
		...e,
		...t,
		costume3dModels: o(t.costume3dModels),
		costume3dModelNotAvailablePatterns: o(t.costume3dModelNotAvailablePatterns),
		costume3dModelDefaultHairs: o(t.costume3dModelDefaultHairs)
	}, c = function(e) {
		let t = (e) => `${e.unit ?? ""}|${e.headCostume3dId}|${e.hairCostume3dId}`, n = /* @__PURE__ */ new Map();
		for (let r of e.costume3dModelNotAvailablePatterns) n.has(t(r)) || n.set(t(r), r);
		let r = /* @__PURE__ */ new Map();
		for (let n of e.costume3dModelDefaultHairs) r.has(t(n)) || r.set(t(n), n);
		let i = /* @__PURE__ */ new Map();
		for (let t of e.costume3dModels) i.set(t.costume3dId, [...i.get(t.costume3dId) ?? [], t]);
		let a = (e, t) => {
			let n = i.get(e) ?? [];
			return n.find((e) => (e.unit ?? "").toLowerCase() === (t ?? "").toLowerCase()) ?? n.find((e) => !e.unit) ?? n[0] ?? null;
		};
		return {
			version: "1",
			rules: [.../* @__PURE__ */ new Set([...n.keys(), ...r.keys()])].sort().map((e) => {
				let t = n.get(e) ?? r.get(e), i = a(t.headCostume3dId, t.unit), o = i && u(i.headCostume3dAssetbundleType) ? {
					kind: "complete_head",
					active: ["head"]
				} : i && l(i.headCostume3dAssetbundleType) ? {
					kind: "base_hair_with_head_optional_accessory",
					active: ["hair", "head_optional"]
				} : {
					kind: "custom_head_hair",
					active: ["head", "hair"]
				};
				return {
					unit: t.unit ?? null,
					headCostume3dId: t.headCostume3dId,
					hairCostume3dId: t.hairCostume3dId,
					state: n.has(e) ? "not_available" : "default_hint",
					headCompositionKind: o.kind,
					activeContributors: o.active
				};
			})
		};
	}(s);
	return {
		masterVersion: e.version ?? "",
		role: function(e, t, n, r) {
			let i = t.character3ds.find((e) => e.id >= 1 && e.id <= 31 && e.characterId === n && e.unit === r);
			if (!i) throw Error(`character3ds has no CostumeShop role ${n}:${r ?? "default"}`);
			let a = e.gameCharacterUnits.find((e) => e.gameCharacterId === n && e.unit === r);
			if (!a) throw Error(`gameCharacterUnits is missing role ${n}/${r ?? "default"}`);
			let o = e.gameCharacters.find((e) => e.id === n)?.height;
			if (!o || o <= 0) throw Error(`gameCharacters has no height for ${n}`);
			return {
				roleId: i.id,
				characterId: n,
				characterHeightMeters: o > 10 ? Math.fround(o / 100) : o,
				unit: r,
				bodyCostume3dId: i.bodyCostume3dId,
				headCostume3dId: i.headCostume3dId,
				hairCostume3dId: i.hairCostume3dId,
				skinColors: {
					default: a.skinColorCode,
					shadow1: a.skinShadowColorCode1,
					shadow2: a.skinShadowColorCode2
				}
			};
		}(e, t, n, r),
		units: (
		// src/unity/costumeIndex.ts
		function(e, t) {
			let n = e.gameCharacters.find((e) => e.id === t), r = e.gameCharacterUnits.filter((e) => e.gameCharacterId === t).sort((e, t) => e.id - t.id).map((e) => e.unit);
			return n?.supportUnitType === "full" || !n?.unit ? r : r.includes(n.unit) ? [n.unit] : r.slice(0, 1);
		})(e, n),
		motions: function(e, t) {
			let n = [...e.gameCharacterUnits].sort((e, t) => e.id - t.id), r = [];
			for (let a of n) {
				let n = {
					motionRoleId: `${a.gameCharacterId}:${a.unit}`,
					characterId: a.gameCharacterId,
					unit: a.unit,
					figure: null
				};
				e.gameCharacterUnit3dMotions.some((e) => e.gameCharacterUnitId === a.id && e.motionType === "costume_setting" && t(i + e.assetbundleName)) && r.push({
					motionType: "costume",
					...n
				}), t(`model3d/motion/result/${String(a.id).padStart(2, "0")}`) && r.push({
					motionType: "result",
					...n
				});
			}
			let a = new Map(e.gameCharacters.map((e) => [e.id, e.figure === "ladies" || e.figure === "girls" ? "ladies" : "mens"]));
			for (let e of ["ladies", "mens"]) {
				let o = n.find((t) => a.get(t.gameCharacterId) === e);
				o && t(i + e) && r.push({
					motionType: "preview",
					motionRoleId: `${o.gameCharacterId}:${o.unit}`,
					characterId: null,
					unit: null,
					figure: e
				});
			}
			return r;
		}(e, a),
		registry: function(e, t) {
			let n = new Map(e.gameCharacters.map((e) => [e.id, e])), r = new Map(e.costume3ds.map((e) => [e.id, e])), i = /* @__PURE__ */ new Map();
			for (let t of e.costume3dModels) {
				let e = i.get(t.costume3dId) ?? [];
				e.push(t), i.set(t.costume3dId, e);
			}
			let a = [];
			for (let r of [...e.costume3ds].sort((e, t) => e.id - t.id)) {
				let e = i.get(r.id) ?? [];
				for (let i of [...e].sort((e, t) => (e.unit ?? "").localeCompare(t.unit ?? ""))) a.push(g(r, i, r.characterId, n, t));
			}
			let o = /* @__PURE__ */ new Map();
			for (let e of a) {
				let t = `${e.costume3dId}|${e.unit ?? ""}`;
				o.set(t, [...o.get(t) ?? [], e]);
			}
			let s = new Set(a.map((e) => `${e.characterId}|${e.unit ?? ""}|${e.partType}|${e.costume3dId}`));
			for (let c of [...e.character3ds].sort((e, t) => e.id - t.id)) for (let e of [
				c.bodyCostume3dId,
				c.headCostume3dId,
				c.hairCostume3dId
			]) {
				let l = o.get(`${e}|${c.unit ?? ""}`) ?? o.get(`${e}|`) ?? [];
				for (let e of l) {
					if (e.characterId === c.characterId) continue;
					let o = g(r.get(e.costume3dId), (i.get(e.costume3dId) ?? []).find((t) => (t.unit ?? null) === (e.unit ?? null)), c.characterId, n, t);
					o.unit = e.unit ?? c.unit, o.presetAlias = !0;
					let l = `${o.characterId}|${o.unit ?? ""}|${o.partType}|${o.costume3dId}`;
					s.has(l) || (s.add(l), a.push(o));
				}
			}
			return a;
		}(s, a).filter((e) => e.characterId === n && (e.unit ?? null) === r),
		compatibility: c
	};
}
// src/unity/unityAnimationClip.ts
function b(e, t) {
	if (!e) throw Error(t);
}
var x = Math.fround, S = /* @__PURE__ */ function(e) {
	return e[e.Transform = 4] = "Transform", e[e.SkinnedMeshRenderer = 137] = "SkinnedMeshRenderer", e;
}({}), C = /* @__PURE__ */ function(e) {
	return e[e.Position = 1] = "Position", e[e.Rotation = 2] = "Rotation", e[e.Scale = 3] = "Scale", e[e.EulerAngles = 4] = "EulerAngles", e;
}({});
function w(e, t) {
	return e === 4 ? t === 2 ? 4 : t === 1 || t === 3 || t === 4 ? 3 : 1 : 1;
}
function T(t, n) {
	let r = t.m_Name, i = t.m_MuscleClip;
	b(!t.m_Legacy && !t.m_Compressed, `${r}: legacy / compressed clips are not built clips`), b(n || t.m_Events.length === 0, `${r}: animation events are not supported`), b(n || t.m_ClipBindingConstant.pptrCurveMapping.length === 0, `${r}: object reference curves are not supported`), b(!i.m_LoopBlend && !i.m_Mirror && i.m_CycleOffset === 0, `${r}: loop pose / mirror / cycle offset are not supported`);
	let a = i.m_Clip.data, o = a.m_StreamedClip, s = a.m_DenseClip, c = a.m_ConstantClip.data;
	b(n || o.discreteCurveCount === 0, `${r}: discrete streamed curves are not supported`), b(s.m_SampleArray.length === s.m_FrameCount * s.m_CurveCount, `${r}: truncated dense clip`);
	let l = [], u = 0;
	for (let i of t.m_ClipBindingConstant.genericBindings) {
		b((n || !i.isPPtrCurve && !i.isIntCurve) && !i.isSerializeReferenceCurve, `${r}: object / integer curves are not supported`);
		let a = i.typeID === 4 && i.customType === 0 && i.attribute >= 1 && i.attribute <= 3 || i.typeID === 4 && i.attribute === 4 && i.customType >= 0 && i.customType <= 5 || i.typeID === 137 && i.customType === 20;
		b(n || a, `${r}: unsupported binding type ${i.typeID} / custom ${i.customType} / attribute ${i.attribute}`);
		let o = w(i.typeID, i.attribute), s = n && i.script?.m_PathID ? n.script({ m_Script: i.script }).name : void 0;
		l.push({
			path: i.path >>> 0,
			attribute: i.attribute >>> 0,
			typeID: i.typeID,
			customType: i.customType,
			offset: u,
			dimension: o,
			script: s,
			discrete: !!(i.isIntCurve || i.isPPtrCurve),
			referencePaths: i.isPPtrCurve ? t.m_ClipBindingConstant.pptrCurveMapping.map((t) => {
				if (!t.m_PathID) return null;
				if (!t.m_FileID && n?.object(t.m_PathID)?.classId === e.Transform) return n.transformPath(t.m_PathID);
			}) : void 0
		}), u += o;
	}
	let d = o.curveCount + o.discreteCurveCount, f = d + s.m_CurveCount + c.length;
	b(u === f, `${r}: bindings cover ${u} curves, the clip has ${f}`);
	let p = o.data, m = new DataView(p.buffer, p.byteOffset, p.byteLength), h = new Uint32Array(d + 1), g = new Uint32Array(d), _ = new Set(l.filter((e) => e.discrete).map((e) => e.offset)), v = 0, y = -1e400;
	for (; v < m.byteLength;) {
		let e = m.getFloat32(v, !0), t = m.getUint32(v + 4, !0);
		v += 8, b(e >= y, `${r}: streamed frames out of order`), y = e;
		for (let e = 0; e < t; e++, v += 20) {
			let e = m.getInt32(v, !0);
			b(e >= 0 && e < d, `${r}: streamed key for curve ${e}`), g[e]++;
		}
	}
	b(v === m.byteLength, `${r}: truncated streamed clip`);
	let x = 0;
	for (let e = 0; e < d; e++) h[e] = x, b(g[e] > 0, `${r}: streamed curve ${e} has no keys`), x += g[e], g[e] = h[e];
	h[d] = x;
	let S = new Float32Array(x), C = new Float32Array(x * 4);
	for (v = 0; v < m.byteLength;) {
		let e = m.getFloat32(v, !0), t = m.getUint32(v + 4, !0);
		v += 8;
		for (let n = 0; n < t; n++, v += 20) {
			let t = m.getInt32(v, !0), n = g[t]++;
			S[n] = e;
			for (let e = 0; e < 4; e++) C[n * 4 + e] = m.getFloat32(v + 4 + e * 4, !0);
			_.has(t) && (C.fill(0, n * 4, n * 4 + 3), C[n * 4 + 3] = m.getInt32(v + 16, !0));
		}
	}
	let T = s.m_SampleArray.slice(), E = c.slice(), D = new Int32Array(s.m_SampleArray.buffer, s.m_SampleArray.byteOffset, s.m_SampleArray.length), O = new Int32Array(c.buffer, c.byteOffset, c.length), k = [];
	for (let e of _) {
		let t = e - d;
		if (!(t < 0)) {
			if (t < s.m_CurveCount) {
				k.push(t);
				for (let e = t; e < D.length; e += s.m_CurveCount) T[e] = D[e];
			} else {
				let e = t - s.m_CurveCount;
				E[e] = O[e];
			}
		}
	}
	return {
		name: r,
		startTime: i.m_StartTime,
		stopTime: i.m_StopTime,
		isLooping: i.m_LoopTime,
		bindings: l,
		curveCount: f,
		streamed: {
			curveCount: d,
			keyStart: h,
			keyTimes: S,
			keyCoefficients: C
		},
		dense: {
			curveCount: s.m_CurveCount,
			frameCount: s.m_FrameCount,
			sampleRate: s.m_SampleRate,
			beginTime: s.m_BeginTime,
			samples: T,
			discrete: k.length ? k : void 0
		},
		constants: E
	};
}
function E(e) {
	return x(e.stopTime - e.startTime);
}
function D(e, t, n) {
	let r = x(t), { streamed: i, dense: a, constants: o } = e, { keyStart: s, keyTimes: c, keyCoefficients: l } = i;
	for (let e = 0; e < i.curveCount; e++) {
		let t = s[e], i = s[e + 1] - 1;
		for (; t < i;) {
			let e = t + i + 1 >> 1;
			c[e] <= r ? t = e : i = e - 1;
		}
		let a = t * 4, o = x(r - c[t]);
		n[e] = x(x(x(x(x(x(l[a] * o) + l[a + 1]) * o) + l[a + 2]) * o) + l[a + 3]);
	}
	let u = i.curveCount;
	if (a.curveCount > 0) {
		let e = x(x(r - a.beginTime) * a.sampleRate), t = Math.floor(e), i = x(e - t), o = a.frameCount - 1, s = Math.min(Math.max(t, 0), o) * a.curveCount, c = Math.min(Math.max(t + 1, 0), o) * a.curveCount;
		for (let e = 0; e < a.curveCount; e++) {
			let t = a.samples[s + e];
			n[u + e] = x(t + x(x(a.samples[c + e] - t) * i));
		}
		for (let e of a.discrete ?? []) n[u + e] = a.samples[s + e];
	}
	return n.set(o, u + a.curveCount), n;
}
export { D as a, v as c, s as d, t as f, T as i, _ as l, C as n, E as o, n as p, w as r, y as s, S as t, a as u };
