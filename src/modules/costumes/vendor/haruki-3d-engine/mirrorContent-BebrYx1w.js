import { A as e, B as t, C as n, D as r, E as i, F as a, I as o, L as s, M as c, N as l, R as u, T as d, _ as f, a as p, b as m, c as h, i as g, k as _, l as v, n as y, r as b, s as x, t as S, v as C, x as w, z as ee } from "./unityPrefabRuntime-CnBArVeN.js";
import * as T from "three";
import { CompressedArrayTexture as te, CompressedCubeTexture as ne, CompressedTexture as re, Data3DTexture as E, DataTexture as ie, FileLoader as ae, FloatType as oe, HalfFloatType as se, LinearFilter as ce, LinearMipmapLinearFilter as le, LinearSRGBColorSpace as ue, Loader as de, NoColorSpace as fe, RGBAFormat as pe, RGBA_ASTC_4x4_Format as me, RGBA_ASTC_6x6_Format as he, RGBA_BPTC_Format as ge, RGBA_ETC2_EAC_Format as _e, RGBA_PVRTC_4BPPV1_Format as ve, RGBA_S3TC_DXT1_Format as ye, RGBA_S3TC_DXT3_Format as be, RGBA_S3TC_DXT5_Format as xe, RGB_BPTC_UNSIGNED_Format as Se, RGB_ETC1_Format as Ce, RGB_ETC2_Format as we, RGB_PVRTC_4BPPV1_Format as Te, RGB_S3TC_DXT1_Format as Ee, RGFormat as De, RedFormat as Oe, SRGBColorSpace as ke, UnsignedByteType as D } from "three";
//#region src/data/costumeShopLights.ts
var Ae = {
	x: -15,
	y: 50,
	z: 0
}, je = {
	x: -.7127446532249451,
	y: .258819043636322,
	z: .6519262194633484
}, Me = {
	x: .833125114440918,
	y: -.3420201539993286,
	z: .43465474247932434
}, Ne = {
	ambientColor: {
		r: .5,
		g: .5,
		b: .5
	},
	ambientIntensity: 1,
	specularColor: {
		r: 1,
		g: 1,
		b: 1
	},
	specularIntensity: 1,
	rimColor: {
		r: .5,
		g: .5,
		b: .5
	},
	rimColorAlpha: 1,
	rimRange: 7,
	rimEdgeSmoothness: .0010000000474974513,
	rimEmission: 0,
	rimLightInfluence: 1,
	shadowRimColor: {
		r: 0,
		g: 0,
		b: 0
	},
	rimShadowSharpness: .5
}, Pe = je, Fe = {
	x: Pe.x,
	y: Pe.y,
	z: Pe.z,
	intensity: 1,
	ambient: 0,
	shadowThreshold: .40625,
	shadowWeight: 1,
	characterAmbient: Ne.ambientIntensity,
	rimColorAlpha: Ne.rimColorAlpha,
	rimRange: Ne.rimRange,
	rimEdgeSmoothness: Ne.rimEdgeSmoothness,
	rimEmission: Ne.rimEmission,
	rimLightInfluence: Ne.rimLightInfluence,
	rimShadowSharpness: Ne.rimShadowSharpness
}, Ie = "model3d/motion/result/01", Le = "character/motion/costume_setting/";
function Re(e, t, n) {
	let r = e.gameCharacterUnits.find((e) => e.gameCharacterId === t && e.unit === n);
	if (!r) throw Error(`gameCharacterUnits has no unit ${n ?? "(none)"} of character ${t}`);
	return r;
}
function ze(e, t, n, r = Math.random) {
	let i = e.gameCharacterUnit3dMotions.filter((e) => e.motionType === n && e.gameCharacterUnitId === t);
	return i.length ? i[Math.floor(r() * i.length)] : null;
}
function Be(e, t, n, r, i = Math.random) {
	let a;
	if (n === "preview") {
		let n = e.gameCharacters.find((e) => e.id === t.gameCharacterId);
		if (!n) throw Error(`gameCharacters has no character ${t.gameCharacterId}`);
		a = Le + (n.figure === "ladies" || n.figure === "girls" ? "ladies" : "mens");
	} else if (n === "result") a = `model3d/motion/result/${String(t.id).padStart(2, "0")}`;
	else {
		let n = Re(e, t.gameCharacterId, t.unit), r = ze(e, n.id, "costume_setting", i);
		if (!r) throw Error(`gameCharacterUnit ${n.id} has no costume_setting motion`);
		a = Le + r.assetbundleName;
	}
	return r(a) ? a : Ie;
}
function Ve(e, t) {
	let n = [...e.gameCharacterUnits].sort((e, t) => e.id - t.id), r = [];
	for (let i of n) {
		let n = {
			motionRoleId: `${i.gameCharacterId}:${i.unit}`,
			characterId: i.gameCharacterId,
			unit: i.unit,
			figure: null
		};
		e.gameCharacterUnit3dMotions.some((e) => e.gameCharacterUnitId === i.id && e.motionType === "costume_setting" && t(Le + e.assetbundleName)) && r.push({
			motionType: "costume",
			...n
		}), t(`model3d/motion/result/${String(i.id).padStart(2, "0")}`) && r.push({
			motionType: "result",
			...n
		});
	}
	let i = new Map(e.gameCharacters.map((e) => [e.id, e.figure === "ladies" || e.figure === "girls" ? "ladies" : "mens"]));
	for (let e of ["ladies", "mens"]) {
		let a = n.find((t) => i.get(t.gameCharacterId) === e);
		a && t(Le + e) && r.push({
			motionType: "preview",
			motionRoleId: `${a.gameCharacterId}:${a.unit}`,
			characterId: null,
			unit: null,
			figure: e
		});
	}
	return r;
}
//#endregion
//#region src/original/costumeIndex.ts
function He(e, t) {
	let n = e.gameCharacters.find((e) => e.id === t), r = e.gameCharacterUnits.filter((e) => e.gameCharacterId === t).sort((e, t) => e.id - t.id).map((e) => e.unit);
	return n?.supportUnitType === "full" || !n?.unit ? r : r.includes(n.unit) ? [n.unit] : r.slice(0, 1);
}
var Ue = /* @__PURE__ */ new Set([
	"head_only",
	"head_all",
	"head_front",
	"head_back"
]), We = (e) => !!e && Ue.has(e.toLowerCase()), Ge = (e) => e?.toLowerCase() === "head_and_hair";
function Ke(e, t) {
	let n = `live_pv/model/characterv2/${t}`;
	if (e(n)) return n;
	let r = `live_pv/model/character/${t}`;
	return e(r) ? r : null;
}
var qe = (e) => e.breastSize === "none" ? e.figure : `${e.figure}_${e.breastSize}`, Je = [
	"head_all",
	"head_front",
	"head_back"
];
function Ye(e, t, n) {
	let r = (t.includes("0000") || t.includes("0001")) && n && Je.includes(n.toLowerCase()) ? `${t}_${n.toLowerCase()}` : t, i = "live_pv/model/character/face/21/0001";
	return Ke(e, `face/${r}`) ?? Ke(e, `face/${r.replace("0000", "0001")}`) ?? (e(i) ? i : null);
}
function Xe(e, t) {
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
}
var Ze = (e) => e ?? "default";
function Qe(e, t) {
	let n = new Map(e.gameCharacters.map((e) => [e.id, e])), r = new Map(e.costume3ds.map((e) => [e.id, e])), i = /* @__PURE__ */ new Map();
	for (let t of e.costume3dModels) {
		let e = i.get(t.costume3dId) ?? [];
		e.push(t), i.set(t.costume3dId, e);
	}
	let a = [];
	for (let r of [...e.costume3ds].sort((e, t) => e.id - t.id)) {
		let e = i.get(r.id) ?? [];
		for (let i of [...e].sort((e, t) => (e.unit ?? "").localeCompare(t.unit ?? ""))) a.push($e(r, i, r.characterId, n, t));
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
			let o = $e(r.get(e.costume3dId), (i.get(e.costume3dId) ?? []).find((t) => (t.unit ?? null) === (e.unit ?? null)), c.characterId, n, t);
			o.unit = e.unit ?? c.unit, o.presetAlias = !0;
			let l = `${o.characterId}|${o.unit ?? ""}|${o.partType}|${o.costume3dId}`;
			s.has(l) || (s.add(l), a.push(o));
		}
	}
	return a;
}
function $e(e, t, n, r, i) {
	let a = [], o = We(t.headCostume3dAssetbundleType) ? "head_optional" : e.partType, s = r.get(n), c = null, l = null, u = null, d = "missing";
	if (o === "body") s ? t.assetbundleName ? (c = Ke(i, `body/${t.assetbundleName}/${qe(s)}`), c || a.push(`body bundle not found: ${t.assetbundleName}/${qe(s)}`), t.colorAssetbundleName && (l = Ke(i, `color_variation/body/${t.assetbundleName}/${qe(s)}/${t.colorAssetbundleName}`), l || a.push(`body color variation not found: ${t.colorAssetbundleName}`))) : a.push("missing model assetbundleName") : a.push(`missing gameCharacters row ${n}`);
	else if (o === "head_optional") {
		let n = Xe(e, t);
		u = n.attachNode, n.empty ? d = "empty" : !n.accessoryId || !n.attachNode ? a.push("head_only row has no accessory id or attach node") : (c = Ke(i, `head_optional/${n.accessoryId}/${n.attachNode}`), c || a.push(`head_optional bundle not found: ${n.accessoryId}/${n.attachNode}`), t.colorAssetbundleName && (l = Ke(i, `color_variation/head_optional/${n.accessoryId}/${n.attachNode}/${t.colorAssetbundleName}`), l || a.push(`head_optional color variation not found: ${n.accessoryId}/${n.attachNode}/${t.colorAssetbundleName}`)));
	} else (o === "head" || o === "hair") && (t.assetbundleName ? (c = Ye(i, t.assetbundleName), c || a.push(`face bundle not found: ${t.assetbundleName}`)) : a.push("missing model assetbundleName"));
	c && (d = "ready");
	let f = (e) => `original/${o}/${e.replace(/^live_pv\/model\//, "")}${l ? `/+${l.split("/").pop()}` : ""}`, p = c ? f(c) : `parts/${o}/${e.id}/${Ze(t.unit)}`, m = null;
	if (o === "hair" && c && t.assetbundleName) for (let e of Je) {
		let n = Ye(i, t.assetbundleName, e);
		n && n !== c && ((m ??= {})[e] = {
			bundlePath: n,
			packagePath: f(n)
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
		colorVariationBundlePath: l,
		packagePath: p,
		attachNode: u,
		...m ? { headTypeVariants: m } : {},
		status: d,
		warnings: a
	};
}
function et(e) {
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
			let t = n.get(e) ?? r.get(e), i = a(t.headCostume3dId, t.unit), o = i && Ge(i.headCostume3dAssetbundleType) ? {
				kind: "complete_head",
				active: ["head"]
			} : i && We(i.headCostume3dAssetbundleType) ? {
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
}
function tt(e) {
	return {
		version: e.version,
		gameCharacters: e.gameCharacters ?? [],
		gameCharacterUnits: e.gameCharacterUnits ?? [],
		gameCharacterUnit3dMotions: e.gameCharacterUnit3dMotions ?? []
	};
}
function nt(e, t) {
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
function rt(e, t, n, r) {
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
}
function it(e, t, n, r, i) {
	let a = (e) => e.filter((e) => !e.unit || e.unit === r), o = {
		...e,
		...t,
		costume3dModels: a(t.costume3dModels),
		costume3dModelNotAvailablePatterns: a(t.costume3dModelNotAvailablePatterns),
		costume3dModelDefaultHairs: a(t.costume3dModelDefaultHairs)
	}, s = et(o);
	return {
		masterVersion: e.version ?? "",
		role: rt(e, t, n, r),
		units: He(e, n),
		motions: Ve(e, i),
		registry: Qe(o, i).filter((e) => e.characterId === n && (e.unit ?? null) === r),
		compatibility: s
	};
}
//#endregion
//#region src/original/originalContent.ts
async function at(e, t) {
	if (e instanceof ArrayBuffer) return e;
	if (ArrayBuffer.isView(e)) return e.buffer.slice(e.byteOffset, e.byteOffset + e.byteLength);
	if (typeof Blob < "u" && e instanceof Blob) return e.arrayBuffer();
	let n = typeof Response < "u" && e instanceof Response ? e : await fetch(new URL(String(e), globalThis.location?.href), { signal: t });
	if (!n.ok) throw Error(`${n.url || String(e)}: HTTP ${n.status}`);
	return n.arrayBuffer();
}
//#endregion
//#region src/original/originalPartProvider.ts
var ot = 1, st = 128 * 1024 * 1024, ct = 8, lt = 8, ut = 4, dt = class {
	content;
	id = ot++;
	worker = null;
	nextId = 1;
	abort = new AbortController();
	pending = /* @__PURE__ */ new Map();
	workerLoadFailures = 0;
	parts;
	partBytes = /* @__PURE__ */ new WeakMap();
	clipBundles = new _(ct);
	roleIndexes = new _(lt);
	masters = new _(ut);
	inPlace = null;
	constructor(e) {
		this.content = e, this.parts = new _(e.cache?.partBytes ?? st, (e) => this.partBytes.get(e) ?? 0);
	}
	host = {
		catalog: async () => {
			let e = this.abort.signal, t = this.content.assetBundleInfo;
			return new Uint8Array(await at(typeof t == "function" ? await t({ signal: e }) : t, e));
		},
		bundle: async (e, t) => {
			let n = this.abort.signal, r = await this.content.provideBundle(e, {
				version: t,
				signal: n
			});
			return new Uint8Array(await at(r, n));
		}
	};
	build(e) {
		let t = e.bundlePath;
		if (!t) return Promise.reject(/* @__PURE__ */ Error(`registry entry ${e.costume3dId} has no bundle`));
		let n = e.partType, r = `${n}|${t}|${e.colorVariationBundlePath ?? ""}|${e.costume3dId}|${e.unit ?? ""}|${e.characterId}`;
		return this.parts.get(r, async () => {
			let r = await this.post({
				kind: "part",
				entry: e,
				partType: n,
				bundleName: t,
				colorBundleName: e.colorVariationBundlePath ?? null,
				attachNode: e.attachNode ?? null
			});
			if (r.error) throw Error(`original part ${t}: ${r.error}`);
			let a = i().register(r.textures ?? {}), o = {
				...r.runtime,
				textures: Object.values(a)
			};
			return this.partBytes.set(o, r.bytes ?? 0), o;
		});
	}
	derive(t, n) {
		return this.parts.get(`derived|${t}`, async () => {
			let t = await n(), r = (t.textures ?? []).reduce((e, t) => e + (t?.bytes ?? 0), 0);
			return this.partBytes.set(t, e(t) + r), t;
		});
	}
	clips(e) {
		let t = e.filter((e) => !this.clipBundles.has(e));
		if (t.length) {
			let e = this.post({
				kind: "clips",
				bundleNames: t
			}).then((e) => {
				if (e.error) throw Error(`original motion ${t.join(", ")}: ${e.error}`);
				return e.clips;
			});
			for (let n of t) this.clipBundles.get(n, () => e.then((e) => e[n] ?? null));
		}
		return Promise.all(e.map(async (e) => [e, await this.clipBundles.get(e, async () => null)])).then((e) => Object.fromEntries(e));
	}
	master(e) {
		return this.masters.get(String(e), async () => this.content.provideMasterData(e));
	}
	async costumeSources(e) {
		let t = await this.master(e);
		return Array.isArray(t.costume3dSources) ? t.costume3dSources : [];
	}
	async characterUnit(e) {
		return (await this.master(e)).gameCharacters?.find((t) => t.id === e)?.unit ?? null;
	}
	roleIndex(e, t) {
		let n = `${e}:${t ?? ""}`;
		return this.roleIndexes.get(n, async () => {
			let r = await this.master(e), i = await this.post({
				kind: "roleIndex",
				characterId: e,
				unit: t,
				common: tt(r),
				character: nt(r, e)
			});
			if (i.error) throw Error(`role ${n}: ${i.error}`);
			return i.roleIndex;
		});
	}
	async model3DMotionBundleName(e, t, n) {
		let r = tt(await this.master(e)), i = await this.post({
			kind: "motionName",
			gameCharacterId: e,
			unit: t,
			motionType: n,
			common: r
		});
		if (i.error) throw Error(`motion of ${e}:${t ?? "default"} (${n}): ${i.error}`);
		return i.bundleName;
	}
	async post(e) {
		if (this.abort.signal.aborted) throw Error("the content was released");
		let t = {
			...e,
			contentId: this.id,
			cacheBytes: this.content.cache?.bundleBytes
		};
		if (typeof Worker > "u") {
			this.inPlace ??= import("./originalPartWorker-BHG6-tOZ.js").then((e) => (e.registerOriginalHost(this.id, this.host), e));
			try {
				return {
					id: 0,
					...await (await this.inPlace).runOriginalWorkerRequest(t)
				};
			} catch (e) {
				return {
					id: 0,
					error: e instanceof Error ? e.message : String(e)
				};
			}
		}
		this.worker ??= this.createWorker();
		let n = this.nextId++;
		return new Promise((e, r) => {
			this.pending.set(n, {
				message: t,
				resolve: e,
				reject: r
			}), this.worker.postMessage({
				id: n,
				...t
			});
		});
	}
	async answer(e, t) {
		try {
			let n = t.what === "catalog" ? await this.host.catalog() : await this.host.bundle(t.element, t.version ?? ""), r = n.byteOffset === 0 && n.byteLength === n.buffer.byteLength ? n.buffer : n.slice().buffer;
			e.postMessage({
				hostResponse: t.hostRequest,
				bytes: r
			}, [r]);
		} catch (n) {
			e.postMessage({
				hostResponse: t.hostRequest,
				error: n instanceof Error ? n.message : String(n)
			});
		}
	}
	createWorker() {
		let e = new Worker(new URL(
			/* @vite-ignore */
			"" + new URL("assets/originalPartWorker-C7kew6wT.js", import.meta.url).href,
			"" + import.meta.url
		), { type: "module" }), t = !1;
		return e.onmessage = (n) => {
			t = !0, this.workerLoadFailures = 0;
			let r = n.data;
			if ("hostRequest" in r) {
				this.answer(e, r);
				return;
			}
			let i = this.pending.get(r.id);
			i && (this.pending.delete(r.id), i.resolve(r));
		}, e.onerror = (n) => {
			if (n.preventDefault(), e.terminate(), this.worker === e && (this.worker = null), !t && !n.message && this.workerLoadFailures < 3 && !this.abort.signal.aborted) {
				let e = ++this.workerLoadFailures;
				console.warn(`original part worker failed to load, retry ${e}/3`), setTimeout(() => {
					if (!(this.abort.signal.aborted || this.pending.size === 0)) {
						this.worker ??= this.createWorker();
						for (let [e, t] of this.pending) this.worker.postMessage({
							id: e,
							...t.message
						});
					}
				}, 500 * e);
				return;
			}
			this.workerLoadFailures = 0;
			let r = n.message || "worker script failed to load (network dropped a module request)";
			this.rejectPending(`original part worker: ${r}`);
		}, e;
	}
	rejectPending(e) {
		for (let t of this.pending.values()) t.reject(Error(e));
		this.pending.clear();
	}
	dispose() {
		this.abort.abort(), this.worker?.terminate(), this.worker = null, this.rejectPending("the content was released"), this.inPlace?.then((e) => e.releaseOriginalContent(this.id)), this.inPlace = null, this.parts.clear(), this.clipBundles.clear(), this.roleIndexes.clear(), this.masters.clear();
	}
}, ft = /* @__PURE__ */ new WeakMap();
function pt(e) {
	let t = ft.get(e);
	return t || (t = new dt(e), ft.set(e, t)), t;
}
function mt(e) {
	ft.get(e)?.dispose(), ft.delete(e);
}
//#endregion
//#region src/engine/sekaiExtraBoneRuntime.ts
var ht = Math.PI / 180, gt = [
	"XYZ",
	"XZY",
	"YXZ",
	"YZX",
	"ZXY",
	"ZYX"
], _t = class e {
	entries;
	sourceUnityQuaternion = new T.Quaternion();
	sourceUnityEuler = new T.Euler();
	targetUnityEuler = new T.Euler();
	targetUnityQuaternion = new T.Quaternion();
	targetQuaternion = new T.Quaternion();
	constructor(e) {
		this.entries = e;
	}
	static fromPjskRuntimeExtension(t, n) {
		let r = yt(t);
		if (!r.length) return null;
		n.updateMatrixWorld(!0);
		let i = Ct(n), a = [];
		for (let e of r) {
			let t = e.GameObject ?? e.gameObject ?? null, n = e.ReferenceBone ?? e.referenceBone ?? null, r = Et(i, Mt(t?.TransformPath ?? t?.transformPath), Mt(t?.Name ?? t?.name)), o = Et(i, Mt(n?.TransformPath ?? n?.transformPath), Mt(n?.Name ?? n?.name));
			if (!r || !o) continue;
			let s = gt[jt(e.RotationOrder ?? e.rotationOrder, 4)] ?? "ZXY";
			a.push({
				node: r,
				referenceNode: o,
				coefficient: jt(e.Coefficient ?? e.coefficient, 1),
				defaultQuaternion: bt(e),
				axisX: Nt(e.AxisX ?? e.axisX, !0),
				axisY: Nt(e.AxisY ?? e.axisY, !0),
				axisZ: Nt(e.AxisZ ?? e.axisZ, !0),
				order: s
			});
		}
		return a.sort((e, t) => Ot(e.referenceNode) - Ot(t.referenceNode)), a.length ? new e(a) : null;
	}
	update() {
		for (let e of this.entries) {
			this.sourceUnityQuaternion.set(e.referenceNode.quaternion.x, -e.referenceNode.quaternion.y, -e.referenceNode.quaternion.z, e.referenceNode.quaternion.w).normalize(), this.sourceUnityEuler.setFromQuaternion(this.sourceUnityQuaternion, "YXZ"), xt(this.sourceUnityEuler);
			let t = e.coefficient > 0 ? -1 : +(e.coefficient < 0);
			this.targetUnityEuler.set(0, 0, 0, e.order), e.axisX && (this.targetUnityEuler.x = this.sourceUnityEuler.x * t), e.axisY && (this.targetUnityEuler.y = this.sourceUnityEuler.y * t), e.axisZ && (this.targetUnityEuler.z = this.sourceUnityEuler.z * t), this.targetUnityQuaternion.setFromEuler(this.targetUnityEuler).invert(), this.targetQuaternion.copy(f(this.targetUnityQuaternion)), vt(e.node.quaternion, e.defaultQuaternion, this.targetQuaternion, Math.abs(e.coefficient)), e.node.updateMatrix(), e.node.updateMatrixWorld(!0);
		}
	}
	getControlledTrackNodeNames() {
		return new Set(this.entries.map((e) => e.node.name).filter(Boolean));
	}
};
function vt(e, t, n, r) {
	let i = T.MathUtils.clamp(r, 0, 1), a = t.dot(n) < 0 ? -1 : 1;
	return e.set(T.MathUtils.lerp(t.x, n.x * a, i), T.MathUtils.lerp(t.y, n.y * a, i), T.MathUtils.lerp(t.z, n.z * a, i), T.MathUtils.lerp(t.w, n.w * a, i)).normalize();
}
function yt(e) {
	let t = kt(kt(kt(e)?.pjskSpringBone)?.raw), n = [];
	for (let e of [t?.body, t?.head]) {
		let t = kt(e)?.extraBones;
		Array.isArray(t) && n.push(...t.filter(At));
	}
	return n;
}
function bt(e) {
	let t = kt(e.DefaultEulerAngles ?? e.defaultEulerAngles) ?? {}, n = jt(t.X ?? t.x, 0), r = jt(t.Y ?? t.y, 0), i = jt(t.Z ?? t.z, 0);
	return f(new T.Quaternion().setFromEuler(new T.Euler(n * ht, r * ht, i * ht, "YXZ")));
}
function xt(e) {
	return e.x = St(e.x), e.y = St(e.y), e.z = St(e.z), e;
}
function St(e) {
	let t = Math.PI * 2;
	return (e % t + t) % t;
}
function Ct(e) {
	let t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map();
	return e.traverse((r) => {
		if (r !== e) {
			let e = n.get(r.name) ?? [];
			e.push(r), n.set(r.name, e);
		}
		for (let n of wt(e, r)) t.set(n, r);
	}), {
		nodeByPath: t,
		nodeByName: n
	};
}
function wt(e, t) {
	let n = Tt(t, e);
	if (!n) return [];
	let r = [n];
	return n.startsWith("body/") && r.push(`sit_body/${n.slice(5)}`), r;
}
function Tt(e, t) {
	let n = [], r = e;
	for (; r && r !== t;) r.name && !r.name.startsWith("Loaded:") && n.unshift(r.name), r = r.parent;
	return n.join("/");
}
function Et(e, t, n) {
	for (let n of Dt(t)) {
		let t = e.nodeByPath.get(n);
		if (t) return t;
	}
	return n ? e.nodeByName.get(n)?.[0] ?? null : null;
}
function Dt(e) {
	if (!e) return [];
	let t = [e];
	return e.startsWith("sit_body/") && t.push(`body/${e.slice(9)}`), t;
}
function Ot(e) {
	let t = 0, n = e.parent;
	for (; n;) t += 1, n = n.parent;
	return t;
}
function kt(e) {
	return e && typeof e == "object" ? e : null;
}
function At(e) {
	return !!kt(e);
}
function jt(e, t) {
	return typeof e == "number" && Number.isFinite(e) ? e : t;
}
function Mt(e) {
	return typeof e == "string" ? e : null;
}
function Nt(e, t) {
	return typeof e == "boolean" ? e : typeof e == "number" ? e !== 0 : t;
}
//#endregion
//#region src/costume_shop/modelRenderStudio.ts
var O = Math.fround;
function Pt(e, t) {
	return Number.isNaN(e) ? t : Number.isNaN(t) ? e : Math.min(e, t);
}
function Ft(e, t) {
	return Number.isNaN(e) ? t : Number.isNaN(t) ? e : Math.max(e, t);
}
function It(e) {
	return e < 0 ? 0 : Pt(e, 1);
}
var k = {
	zoomDuration: O(.35),
	bottomLowerLimitPosition: O(.4),
	bottomUpperLimitPosition: O(.85),
	topLowerLimitPosition: O(1.25),
	topUpperLimitPosition: O(.85),
	nearZ: O(2.3),
	farZ: O(4.5),
	fov: 25
}, A = {
	localPosition: [
		0,
		O(1.35),
		O(1.17)
	],
	localRotation: [
		0,
		1,
		0,
		O(-1.8725350514614547e-7)
	],
	nearClipPlane: O(.01),
	farClipPlane: 100,
	textureWidth: 1024,
	textureHeight: 1024
};
function Lt(e, t) {
	let [n, r, i, a] = e, [o, s, c, l] = t;
	return [
		O(O(O(O(a * o) + O(n * l)) + O(r * c)) - O(i * s)),
		O(O(O(O(a * s) + O(r * l)) + O(i * o)) - O(n * c)),
		O(O(O(O(a * c) + O(i * l)) + O(n * s)) - O(r * o)),
		O(O(O(O(a * l) - O(n * o)) - O(r * s)) - O(i * c))
	];
}
function Rt(e, t) {
	let [n, r, i, a] = e, o = O(2 * O(O(r * t[2]) - O(i * t[1]))), s = O(2 * O(O(i * t[0]) - O(n * t[2]))), c = O(2 * O(O(n * t[1]) - O(r * t[0])));
	return [
		O(O(t[0] + O(a * o)) + O(O(r * c) - O(i * s))),
		O(O(t[1] + O(a * s)) + O(O(i * o) - O(n * c))),
		O(O(t[2] + O(a * c)) + O(O(n * s) - O(r * o)))
	];
}
var zt = O(Math.PI / 180), Bt = class {
	zoomValue = 0;
	zoomMoveValue = 1;
	moveValue = 0;
	zoomDurationRatio = 0;
	cameraSetting = null;
	fieldOfView = 50;
	cameraLocalPosition = [...A.localPosition];
	cameraLocalRotation = [...A.localRotation];
	cameraRootRotation = [
		0,
		0,
		0,
		1
	];
	initialize(e) {
		this.cameraSetting = e, this.fieldOfView = e.fov, this.cameraLocalPosition[1] = e.topLowerLimitPosition, this.zoom(0, this.zoomMoveValue, !0);
	}
	zoom(e, t, n) {
		let r = this.requireSetting(), i = O(this.zoomValue + e);
		this.zoomValue = i;
		let a = O(r.zoomDuration * It(O(i / r.zoomDuration)));
		if (this.zoomValue = a, !(a >= 0 || n)) return;
		this.zoomMoveValue = t, this.calculateCameraZoom(t, a);
		let o = It(O(this.zoomValue / r.zoomDuration));
		this.cameraLocalPosition[2] = O(r.nearZ + O(O(r.farZ - r.nearZ) * Ft(o, 0)));
	}
	calculateCameraZoom(e, t) {
		let n = this.requireSetting(), r = It(O(t / n.zoomDuration));
		this.zoomDurationRatio = r;
		let i = Ft(r, 0), a = O(n.bottomLowerLimitPosition + O(O(n.bottomUpperLimitPosition - n.bottomLowerLimitPosition) * i)), o = O(O(n.topLowerLimitPosition + O(O(n.topUpperLimitPosition - n.topLowerLimitPosition) * i)) - a), s = e >= 0 ? Pt(e, 1) : 0;
		this.cameraLocalPosition[1] = O(a + O(s * o));
	}
	moveVertical(e) {
		this.zoomDurationRatio < 1 && this.calculateCameraMovePosition(e);
	}
	calculateCameraMovePosition(e) {
		let t = this.cameraLocalPosition[1];
		this.moveValue = t;
		let n = this.requireSetting(), r = this.zoomDurationRatio < 0 ? 0 : Pt(this.zoomDurationRatio, 1), i = O(n.bottomLowerLimitPosition + O(O(n.bottomUpperLimitPosition - n.bottomLowerLimitPosition) * r)), a = O(n.topLowerLimitPosition + O(O(n.topUpperLimitPosition - n.topLowerLimitPosition) * r)), o = O(t + e), s = o < i ? i : o, c = s <= a ? s : a;
		this.moveValue = c;
		let l = 0;
		if (i !== a) {
			let e = O(O(c - i) / O(a - i));
			e >= 0 && (l = Pt(e, 1));
		}
		this.zoomMoveValue = l, this.cameraLocalPosition[1] = c;
	}
	rotate(e, t, n) {
		if (!n) return;
		let r = O(O(O(-e) * zt) * .5);
		this.cameraRootRotation = Lt(this.cameraRootRotation, [
			0,
			O(Math.sin(r)),
			0,
			O(Math.cos(r))
		]);
	}
	cameraWorldPosition() {
		return Rt(this.cameraRootRotation, this.cameraLocalPosition);
	}
	cameraWorldRotation() {
		return Lt(this.cameraRootRotation, this.cameraLocalRotation);
	}
	requireSetting() {
		if (!this.cameraSetting) throw Error("ModelRenderStudio camera is not initialized");
		return this.cameraSetting;
	}
}, Vt = .46, Ht = 2.74, Ut = -.0245, Wt = .765;
function Gt(e) {
	switch (e) {
		case "studio":
		case "default":
		case "costume-viewer": return {
			preset: "studio",
			layout: "archive"
		};
		case "costume-shop": return {
			preset: "studio",
			layout: "costume-shop"
		};
		case "capture": return {
			preset: "capture",
			layout: "archive"
		};
		default: return null;
	}
}
function Kt(e) {
	let t = e >= 1 ? 0 : Math.min(1, 1 / e - 1), n = T.MathUtils.lerp(k.bottomLowerLimitPosition, k.bottomUpperLimitPosition, t), r = T.MathUtils.lerp(k.topLowerLimitPosition, k.topUpperLimitPosition, t), i = k.nearZ * Math.tan(T.MathUtils.degToRad(k.fov / 2)), a = e > 1 ? i * (1 - 1 / e) : 0;
	return {
		min: n - a - r,
		max: a
	};
}
function qt(e) {
	let t = e >= 1 ? 0 : Math.min(1, 1 / e - 1);
	return 2 * (T.MathUtils.lerp(k.nearZ, k.farZ, t) / Math.max(1, e)) * Math.tan(T.MathUtils.degToRad(k.fov / 2));
}
function Jt(e, t = 0, n = 1.6) {
	let r = Number.isFinite(t) ? t : 0;
	if (e === "legacy-cloud") {
		let e = new T.Vector3(0, Vt, 0), t = new T.Vector3(0, 0, Ht).applyAxisAngle(new T.Vector3(0, 1, 0), T.MathUtils.degToRad(r));
		return {
			target: e,
			position: e.clone().add(t),
			fov: k.fov,
			costumeShopState: null
		};
	}
	let i = e === "official-default" ? {
		cameraRootYawDegrees: r,
		zoomValue: 0,
		zoomMoveValue: 1
	} : {
		cameraRootYawDegrees: r,
		zoomValue: k.zoomDuration,
		zoomMoveValue: 0
	}, a = T.MathUtils.clamp(i.zoomValue, 0, k.zoomDuration), o = k.zoomDuration > 0 ? a / k.zoomDuration : 0, s = T.MathUtils.lerp(k.bottomLowerLimitPosition, k.bottomUpperLimitPosition, o), c = T.MathUtils.lerp(k.topLowerLimitPosition, k.topUpperLimitPosition, o), l = T.MathUtils.clamp(i.zoomMoveValue, 0, 1), u = e === "full-body" ? Wt : T.MathUtils.lerp(s, c, l), d = T.MathUtils.lerp(k.nearZ, k.farZ, o), f = T.MathUtils.degToRad(i.cameraRootYawDegrees), p = new T.Vector3(0, u, d);
	return {
		target: new T.Vector3(0, u, 0),
		position: p.clone().applyAxisAngle(new T.Vector3(0, 1, 0), f),
		fov: k.fov,
		costumeShopState: {
			cameraRootYawDegrees: i.cameraRootYawDegrees,
			zoomValue: a,
			zoomMoveValue: l,
			zoomRatio: o,
			localCameraPosition: p,
			localCameraRotationYDegrees: 180
		}
	};
}
function Yt(e, t, n, r) {
	let i = t.clone().sub(e).normalize(), a = new T.Vector3().crossVectors(i, new T.Vector3(0, 1, 0)).normalize().multiplyScalar(Ut * n * r);
	return {
		target: t.clone().add(a),
		position: e.clone().add(a)
	};
}
//#endregion
//#region src/materials/official/unityGlesProgram.ts
var Xt = "#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1", Zt = "#define UNITY_SUPPORTS_UNIFORM_LOCATION 1";
function Qt(e) {
	let t = /^#version 300 es\n/;
	if (!t.test(e)) throw Error("official program does not start with #version 300 es");
	return e.replace(t, "").split(Xt).join("#define HLSLCC_ENABLE_UNIFORM_BUFFERS 0").split(Zt).join("#define UNITY_SUPPORTS_UNIFORM_LOCATION 0");
}
var $t = /^in\s+(lowp|mediump|highp)\s+(float|vec2|vec3|vec4|uvec4|ivec4)\s+(in_\w+)\s*;\s*$/gm;
function en(e) {
	return [...e.matchAll($t)].map((e) => ({
		precision: e[1],
		type: e[2],
		name: e[3]
	}));
}
function tn(e) {
	switch (e.name) {
		case "in_POSITION0": return "harukiUnityObjectFromMesh * vec4(transformed, 1.0)";
		case "in_NORMAL0": return "mat3(harukiUnityObjectFromMesh) * objectNormal";
		case "in_TANGENT0": return "vec4(mat3(harukiUnityObjectFromMesh) * objectTangent, tangent.w * harukiUnityTangentSign)";
		case "in_COLOR0": return "harukiVertexColor()";
		case "in_TEXCOORD0": return e.type === "vec2" ? "uv" : "vec4(uv, 0.0, 0.0)";
		case "in_TEXCOORD1": return e.type === "vec2" ? "uv1" : "vec4(uv1, 0.0, 0.0)";
		case "in_TEXCOORD2": return e.type === "vec2" ? "uv2" : "vec4(uv2, 0.0, 0.0)";
		default: throw Error(`unmapped official vertex input ${e.name}`);
	}
}
function nn(e, t) {
	let n = Qt(e), r = en(n);
	if (!r.some((e) => e.name === "in_POSITION0")) throw Error("official vertex stage without in_POSITION0");
	let i = n.match(/^void main\(\)$/gm) ?? [];
	if (i.length !== 1) throw Error(`official vertex stage has ${i.length} main()`);
	let a = n.replace($t, (e, t, n, r) => `${t} ${n} ${r};`).replace(/^void main\(\)$/m, "void harukiOfficialMain()"), o = (e) => r.some((t) => t.name === e), s = t.morphTargets, c = [
		t.skinning ? "#define USE_SKINNING" : "",
		s ? "#define USE_MORPHTARGETS" : "",
		s && s.normals ? "#define USE_MORPHNORMALS" : "",
		o("in_TANGENT0") ? "#define USE_TANGENT" : "",
		s ? `#define MORPHTARGETS_COUNT ${s.count}` : "",
		s ? `#define MORPHTARGETS_TEXTURE_STRIDE ${s.stride}` : ""
	].filter(Boolean), l = T.ShaderChunk;
	return `${a}\n${[
		"",
		"// ---- Haruki skinning pre-pass (Three chunks) ----",
		...c,
		s ? "precision highp sampler2DArray;" : "",
		s?.tangents && o("in_TANGENT0") ? "uniform highp sampler2DArray harukiMorphTangentTexture;\nuniform ivec2 harukiMorphTangentTextureSize;" : "",
		"uniform highp mat4 harukiUnityObjectFromMesh;",
		"uniform highp float harukiUnityTangentSign;",
		"uniform highp float harukiHasVertexColor;",
		"in highp vec3 position;",
		o("in_NORMAL0") || o("in_TANGENT0") ? "in highp vec3 normal;" : "",
		o("in_TANGENT0") ? "in highp vec4 tangent;" : "",
		o("in_TEXCOORD0") ? "in highp vec2 uv;" : "",
		o("in_TEXCOORD1") ? "in highp vec2 uv1;" : "",
		o("in_TEXCOORD2") ? "in highp vec2 uv2;" : "",
		o("in_COLOR0") ? "in highp vec4 color;" : "",
		t.skinning ? "in highp vec4 skinIndex;\nin highp vec4 skinWeight;" : "",
		l.morphtarget_pars_vertex,
		l.skinning_pars_vertex,
		o("in_COLOR0") ? "highp vec4 harukiVertexColor() { return harukiHasVertexColor > 0.5 ? color : vec4(1.0); }" : "",
		"void main()",
		"{",
		"  vec3 transformed = vec3(position);",
		"  vec3 objectNormal = vec3(0.0, 1.0, 0.0);",
		o("in_NORMAL0") || o("in_TANGENT0") ? "  objectNormal = vec3(normal);" : "",
		o("in_TANGENT0") ? "  vec3 objectTangent = vec3(tangent.xyz);" : "",
		s ? l.morphnormal_vertex : "",
		s?.tangents && o("in_TANGENT0") ? [
			"  for (int i = 0; i < MORPHTARGETS_COUNT; i++) {",
			"    if (morphTargetInfluences[i] != 0.0) {",
			"      int y = gl_VertexID / harukiMorphTangentTextureSize.x;",
			"      int x = gl_VertexID - y * harukiMorphTangentTextureSize.x;",
			"      objectTangent += texelFetch(harukiMorphTangentTexture, ivec3(x, y, i), 0).xyz * morphTargetInfluences[i];",
			"    }",
			"  }"
		].join("\n") : "",
		s ? l.morphtarget_vertex : "",
		t.skinning ? l.skinbase_vertex : "",
		t.skinning ? l.skinnormal_vertex : "",
		t.skinning ? l.skinning_vertex : "",
		...r.map((e) => `  ${e.name} = ${tn(e)};`),
		"  harukiOfficialMain();",
		"}",
		""
	].filter((e) => e !== "").join("\n")}\n`;
}
function rn(e) {
	return Qt(e);
}
//#endregion
//#region src/materials/official/officialUnityMaterial.ts
function an(e, t) {
	let n = e.subShaders.find((e) => e.lod <= t);
	if (!n) throw Error(`${e.shader}: no SubShader within LOD ${t}`);
	return n;
}
function on(e, t) {
	let n = e.passes.filter((e) => e.name.toUpperCase() === t.toUpperCase());
	if (n.length !== 1) throw Error(`SubShader LOD ${e.lod}: ${n.length} passes named ${t}`);
	return n[0];
}
function sn(e, t) {
	let n = new Set(e.keywordSpace), r = [...new Set(t)].filter((e) => n.has(e)).sort().join(" "), i = e.variants.find((e) => e.keywords.join(" ") === r);
	if (!i) throw Error(`${e.owner}/${e.name}: no official variant for [${r}]`);
	return i;
}
var cn = /^\s*(?:UNITY_LOCATION\(\d+\)\s+)?(?:uniform|UNITY_UNIFORM)\s+(?:(?:lowp|mediump|highp)\s+)?(\w+)\s+(\w+)(?:\[(\d+)\])?\s*;/gm;
function ln(...e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) for (let e of n.matchAll(cn)) {
		let n = e[2];
		if (n.startsWith("Xhlslcc_Unused") || n.startsWith("harukiUnity") || n === "harukiHasVertexColor" || /^(bindMatrix|bindMatrixInverse|boneTexture|morphTarget\w*)$/.test(n)) continue;
		let r = {
			type: e[1],
			name: n,
			arraySize: e[3] ? Number(e[3]) : null
		}, i = t.get(n);
		if (i && (i.type !== r.type || i.arraySize !== r.arraySize)) throw Error(`uniform ${n} declared differently in the two stages`);
		t.set(n, r);
	}
	return [...t.values()];
}
var un = {
	float: 1,
	int: 1,
	vec2: 2,
	vec3: 3,
	vec4: 4,
	ivec2: 2,
	ivec3: 3,
	ivec4: 4
};
function dn(e) {
	if (e.type.startsWith("sampler")) return null;
	let t = un[e.type];
	if (t === void 0) throw Error(`unsupported official uniform type ${e.type} ${e.name}`);
	if (e.arraySize !== null) return e.type.startsWith("i") ? new Int32Array(e.arraySize * t) : new Float32Array(e.arraySize * t);
	switch (e.type) {
		case "float":
		case "int": return 0;
		case "vec2": return new T.Vector2();
		case "vec3": return new T.Vector3();
		case "vec4": return new T.Vector4();
		default: return new Int32Array(t);
	}
}
var fn = [
	T.ZeroFactor,
	T.OneFactor,
	T.DstColorFactor,
	T.SrcColorFactor,
	T.OneMinusDstColorFactor,
	T.SrcAlphaFactor,
	T.OneMinusSrcColorFactor,
	T.DstAlphaFactor,
	T.OneMinusDstAlphaFactor,
	T.SrcAlphaSaturateFactor,
	T.OneMinusSrcAlphaFactor
], pn = [
	T.AddEquation,
	T.SubtractEquation,
	T.ReverseSubtractEquation,
	T.MinEquation,
	T.MaxEquation
], mn = [
	T.AlwaysDepth,
	T.NeverDepth,
	T.LessDepth,
	T.EqualDepth,
	T.LessEqualDepth,
	T.GreaterDepth,
	T.NotEqualDepth,
	T.GreaterEqualDepth,
	T.AlwaysDepth
], hn = [
	T.AlwaysStencilFunc,
	T.NeverStencilFunc,
	T.LessStencilFunc,
	T.EqualStencilFunc,
	T.LessEqualStencilFunc,
	T.GreaterStencilFunc,
	T.NotEqualStencilFunc,
	T.GreaterEqualStencilFunc,
	T.AlwaysStencilFunc
], gn = [
	T.KeepStencilOp,
	T.ZeroStencilOp,
	T.ReplaceStencilOp,
	T.IncrementStencilOp,
	T.DecrementStencilOp,
	T.InvertStencilOp,
	T.IncrementWrapStencilOp,
	T.DecrementWrapStencilOp
];
function _n(e, t, n) {
	if (!e.property) return e.value;
	let r = n.float(e.property);
	if (r !== null) return r;
	let i = t.properties.find((t) => t.name === e.property);
	if (i && typeof i.default == "number") return i.default;
	throw Error(`${t.shader}: state property ${e.property} has no value`);
}
function j(e, t, n) {
	let r = e[Math.trunc(t)];
	if (r === void 0) throw Error(`unsupported ${n} ${t}`);
	return r;
}
function vn(e, t, n, r) {
	let i = n.state, a = (e) => _n(e, t, r), o = a(i.culling);
	e.side = o === 0 ? T.DoubleSide : o === 1 ? T.BackSide : T.FrontSide;
	let s = a(i.zTest);
	e.depthTest = s !== 0, e.depthFunc = j(mn, s, "ZTest"), e.depthWrite = a(i.zWrite) !== 0;
	let c = a(i.offsetFactor), l = a(i.offsetUnits);
	e.polygonOffset = c !== 0 || l !== 0, e.polygonOffsetFactor = c, e.polygonOffsetUnits = l, e.alphaToCoverage = a(i.alphaToMask) !== 0;
	let u = i.blend[0], d = a(u.srcBlend), f = a(u.destBlend), p = a(u.srcBlendAlpha), m = a(u.destBlendAlpha), h = a(u.blendOp), g = a(u.blendOpAlpha);
	d === 1 && f === 0 && p === 1 && m === 0 && h === 0 && g === 0 ? e.blending = T.NoBlending : (e.blending = T.CustomBlending, e.blendSrc = j(fn, d, "blend factor"), e.blendDst = j(fn, f, "blend factor"), e.blendSrcAlpha = j(fn, p, "blend factor"), e.blendDstAlpha = j(fn, m, "blend factor"), e.blendEquation = j(pn, h, "BlendOp"), e.blendEquationAlpha = j(pn, g, "BlendOp")), e.premultipliedAlpha = !1;
	let _ = a(u.colMask);
	if (e.colorWrite = _ !== 0, _ === 14) e.blending === T.NoBlending && (e.blending = T.CustomBlending, e.blendSrc = T.OneFactor, e.blendDst = T.ZeroFactor, e.blendEquation = T.AddEquation), e.blendSrcAlpha = T.ZeroFactor, e.blendDstAlpha = T.OneFactor, e.blendEquationAlpha = T.AddEquation;
	else if (_ !== 0 && _ !== 15) throw Error(`${n.owner}/${n.name}: partial ColorMask ${_} needs a per-channel mask`);
	let v = a(i.stencilOp.comp), y = a(i.stencilRef), b = a(i.stencilReadMask), x = a(i.stencilWriteMask), S = a(i.stencilOp.pass), C = a(i.stencilOp.fail), w = a(i.stencilOp.zFail);
	e.stencilWrite = !(v === 8 && S === 0 && C === 0 && w === 0) && v !== 0, e.stencilFunc = j(hn, v, "stencil Comp"), e.stencilRef = y, e.stencilFuncMask = b, e.stencilWriteMask = x, e.stencilZPass = j(gn, S, "stencil Pass"), e.stencilFail = j(gn, C, "stencil Fail"), e.stencilZFail = j(gn, w, "stencil ZFail");
}
function yn(e, t, n, r, i) {
	let a = sn(t, n), o = e.programs[a.program];
	if (!o) throw Error(`${t.owner}/${t.name}: program ${a.program} missing from the table`);
	let s = nn(o.vertex, r), c = rn(o.fragment), l = ln(s, c), u = {
		harukiUnityObjectFromMesh: { value: new T.Matrix4() },
		harukiUnityTangentSign: { value: -1 },
		harukiHasVertexColor: { value: 0 }
	};
	for (let e of l) u[e.name] = { value: dn(e) };
	let d = new T.RawShaderMaterial({
		name: `${t.owner}/${t.name}`,
		glslVersion: T.GLSL3,
		vertexShader: s,
		fragmentShader: c,
		uniforms: u
	});
	return vn(d, e, t, i), {
		material: d,
		pass: t,
		variant: a,
		uniforms: l
	};
}
var bn = {
	programs: /* @__PURE__ */ JSON.parse("{\"23e56577679923d4e76434da22277eddd1ef0dc40daa89682ca6fb0cac2be9de\":{\"fragment\":\"#version 300 es\\n\\nprecision highp float;\\nprecision highp int;\\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\\n#define UNITY_UNIFORM\\n#else\\n#define UNITY_UNIFORM uniform\\n#endif\\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\\n#define UNITY_LOCATION(x) layout(location = x)\\n#define UNITY_BINDING(x) layout(binding = x, std140)\\n#else\\n#define UNITY_LOCATION(x)\\n#define UNITY_BINDING(x) layout(std140)\\n#endif\\nuniform \\tmediump vec4 _TextureSampleAdd;\\nUNITY_LOCATION(0) uniform mediump sampler2D _MainTex;\\nin mediump vec4 vs_COLOR0;\\nin highp vec2 vs_TEXCOORD0;\\nlayout(location = 0) out mediump vec4 SV_Target0;\\nvec4 u_xlat0;\\nmediump vec4 u_xlat16_0;\\nvec4 u_xlat1;\\nmediump vec4 u_xlat16_1;\\nvoid main()\\n{\\n    u_xlat16_0.x = vs_COLOR0.w * 255.0;\\n    u_xlat16_0.x = roundEven(u_xlat16_0.x);\\n    u_xlat16_0.w = u_xlat16_0.x * 0.00392156886;\\n    u_xlat16_1 = texture(_MainTex, vs_TEXCOORD0.xy);\\n    u_xlat1 = u_xlat16_1 + _TextureSampleAdd;\\n    u_xlat16_0.xyz = vs_COLOR0.xyz;\\n    u_xlat0 = u_xlat16_0 * u_xlat1;\\n    SV_Target0.xyz = u_xlat0.www * u_xlat0.xyz;\\n    SV_Target0.w = u_xlat0.w;\\n    return;\\n}\\n\\n\",\"vertex\":\"#version 300 es\\n\\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\\n#define UNITY_UNIFORM\\n#else\\n#define UNITY_UNIFORM uniform\\n#endif\\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\\n#define UNITY_LOCATION(x) layout(location = x)\\n#define UNITY_BINDING(x) layout(binding = x, std140)\\n#else\\n#define UNITY_LOCATION(x)\\n#define UNITY_BINDING(x) layout(std140)\\n#endif\\nuniform \\tvec4 _ScreenParams;\\nuniform \\tvec4 hlslcc_mtx4x4unity_ObjectToWorld[4];\\nuniform \\tvec4 hlslcc_mtx4x4glstate_matrix_projection[4];\\nuniform \\tvec4 hlslcc_mtx4x4unity_MatrixVP[4];\\nuniform \\tmediump vec4 _Color;\\nuniform \\tvec4 _ClipRect;\\nuniform \\tvec4 _MainTex_ST;\\nuniform \\tfloat _UIMaskSoftnessX;\\nuniform \\tfloat _UIMaskSoftnessY;\\nin highp vec4 in_POSITION0;\\nin highp vec4 in_COLOR0;\\nin highp vec2 in_TEXCOORD0;\\nout mediump vec4 vs_COLOR0;\\nout highp vec2 vs_TEXCOORD0;\\nout highp vec4 vs_TEXCOORD1;\\nout highp vec4 vs_TEXCOORD2;\\nvec4 u_xlat0;\\nvec4 u_xlat1;\\nvoid main()\\n{\\n    u_xlat0 = in_POSITION0.yyyy * hlslcc_mtx4x4unity_ObjectToWorld[1];\\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[0] * in_POSITION0.xxxx + u_xlat0;\\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[2] * in_POSITION0.zzzz + u_xlat0;\\n    u_xlat0 = u_xlat0 + hlslcc_mtx4x4unity_ObjectToWorld[3];\\n    u_xlat1 = u_xlat0.yyyy * hlslcc_mtx4x4unity_MatrixVP[1];\\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[0] * u_xlat0.xxxx + u_xlat1;\\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[2] * u_xlat0.zzzz + u_xlat1;\\n    u_xlat0 = hlslcc_mtx4x4unity_MatrixVP[3] * u_xlat0.wwww + u_xlat1;\\n    gl_Position = u_xlat0;\\n    u_xlat1 = in_COLOR0 * _Color;\\n    vs_COLOR0 = u_xlat1;\\n    vs_TEXCOORD0.xy = in_TEXCOORD0.xy * _MainTex_ST.xy + _MainTex_ST.zw;\\n    vs_TEXCOORD1 = in_POSITION0;\\n    u_xlat0.xy = _ScreenParams.yy * hlslcc_mtx4x4glstate_matrix_projection[1].xy;\\n    u_xlat0.xy = hlslcc_mtx4x4glstate_matrix_projection[0].xy * _ScreenParams.xx + u_xlat0.xy;\\n    u_xlat0.xy = u_xlat0.ww / abs(u_xlat0.xy);\\n    u_xlat0.xy = vec2(_UIMaskSoftnessX, _UIMaskSoftnessY) * vec2(0.25, 0.25) + abs(u_xlat0.xy);\\n    vs_TEXCOORD2.zw = vec2(0.25, 0.25) / u_xlat0.xy;\\n    u_xlat0 = max(_ClipRect, vec4(-2e+10, -2e+10, -2e+10, -2e+10));\\n    u_xlat0 = min(u_xlat0, vec4(2e+10, 2e+10, 2e+10, 2e+10));\\n    u_xlat0.xy = in_POSITION0.xy * vec2(2.0, 2.0) + (-u_xlat0.xy);\\n    vs_TEXCOORD2.xy = (-u_xlat0.zw) + u_xlat0.xy;\\n    return;\\n}\\n\\n\"},\"874129697aab9aee5f3170bf13bfcacc070925db72e936742eb9b01238095908\":{\"fragment\":\"#version 300 es\\n\\nprecision highp float;\\nprecision highp int;\\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\\n#define UNITY_UNIFORM\\n#else\\n#define UNITY_UNIFORM uniform\\n#endif\\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\\n#define UNITY_LOCATION(x) layout(location = x)\\n#define UNITY_BINDING(x) layout(binding = x, std140)\\n#else\\n#define UNITY_LOCATION(x)\\n#define UNITY_BINDING(x) layout(std140)\\n#endif\\nuniform \\tmediump vec4 _TextureSampleAdd;\\nUNITY_LOCATION(0) uniform mediump sampler2D _MainTex;\\nin mediump vec4 vs_COLOR0;\\nin highp vec2 vs_TEXCOORD0;\\nlayout(location = 0) out mediump vec4 SV_Target0;\\nvec4 u_xlat0;\\nmediump vec4 u_xlat16_0;\\nvec4 u_xlat1;\\nmediump vec4 u_xlat16_1;\\nmediump float u_xlat16_2;\\nbool u_xlatb3;\\nvoid main()\\n{\\n    u_xlat16_0.x = vs_COLOR0.w * 255.0;\\n    u_xlat16_0.x = roundEven(u_xlat16_0.x);\\n    u_xlat16_0.w = u_xlat16_0.x * 0.00392156886;\\n    u_xlat16_1 = texture(_MainTex, vs_TEXCOORD0.xy);\\n    u_xlat1 = u_xlat16_1 + _TextureSampleAdd;\\n    u_xlat16_2 = u_xlat16_0.w * u_xlat1.w + -0.00100000005;\\n    u_xlatb3 = u_xlat16_2<0.0;\\n    if(u_xlatb3){discard;}\\n    u_xlat16_0.xyz = vs_COLOR0.xyz;\\n    u_xlat0 = u_xlat16_0 * u_xlat1;\\n    SV_Target0.xyz = u_xlat0.www * u_xlat0.xyz;\\n    SV_Target0.w = u_xlat0.w;\\n    return;\\n}\\n\\n\",\"vertex\":\"#version 300 es\\n\\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\\n#define UNITY_UNIFORM\\n#else\\n#define UNITY_UNIFORM uniform\\n#endif\\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\\n#define UNITY_LOCATION(x) layout(location = x)\\n#define UNITY_BINDING(x) layout(binding = x, std140)\\n#else\\n#define UNITY_LOCATION(x)\\n#define UNITY_BINDING(x) layout(std140)\\n#endif\\nuniform \\tvec4 _ScreenParams;\\nuniform \\tvec4 hlslcc_mtx4x4unity_ObjectToWorld[4];\\nuniform \\tvec4 hlslcc_mtx4x4glstate_matrix_projection[4];\\nuniform \\tvec4 hlslcc_mtx4x4unity_MatrixVP[4];\\nuniform \\tmediump vec4 _Color;\\nuniform \\tvec4 _ClipRect;\\nuniform \\tvec4 _MainTex_ST;\\nuniform \\tfloat _UIMaskSoftnessX;\\nuniform \\tfloat _UIMaskSoftnessY;\\nin highp vec4 in_POSITION0;\\nin highp vec4 in_COLOR0;\\nin highp vec2 in_TEXCOORD0;\\nout mediump vec4 vs_COLOR0;\\nout highp vec2 vs_TEXCOORD0;\\nout highp vec4 vs_TEXCOORD1;\\nout highp vec4 vs_TEXCOORD2;\\nvec4 u_xlat0;\\nvec4 u_xlat1;\\nvoid main()\\n{\\n    u_xlat0 = in_POSITION0.yyyy * hlslcc_mtx4x4unity_ObjectToWorld[1];\\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[0] * in_POSITION0.xxxx + u_xlat0;\\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[2] * in_POSITION0.zzzz + u_xlat0;\\n    u_xlat0 = u_xlat0 + hlslcc_mtx4x4unity_ObjectToWorld[3];\\n    u_xlat1 = u_xlat0.yyyy * hlslcc_mtx4x4unity_MatrixVP[1];\\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[0] * u_xlat0.xxxx + u_xlat1;\\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[2] * u_xlat0.zzzz + u_xlat1;\\n    u_xlat0 = hlslcc_mtx4x4unity_MatrixVP[3] * u_xlat0.wwww + u_xlat1;\\n    gl_Position = u_xlat0;\\n    u_xlat1 = in_COLOR0 * _Color;\\n    vs_COLOR0 = u_xlat1;\\n    vs_TEXCOORD0.xy = in_TEXCOORD0.xy * _MainTex_ST.xy + _MainTex_ST.zw;\\n    vs_TEXCOORD1 = in_POSITION0;\\n    u_xlat0.xy = _ScreenParams.yy * hlslcc_mtx4x4glstate_matrix_projection[1].xy;\\n    u_xlat0.xy = hlslcc_mtx4x4glstate_matrix_projection[0].xy * _ScreenParams.xx + u_xlat0.xy;\\n    u_xlat0.xy = u_xlat0.ww / abs(u_xlat0.xy);\\n    u_xlat0.xy = vec2(_UIMaskSoftnessX, _UIMaskSoftnessY) * vec2(0.25, 0.25) + abs(u_xlat0.xy);\\n    vs_TEXCOORD2.zw = vec2(0.25, 0.25) / u_xlat0.xy;\\n    u_xlat0 = max(_ClipRect, vec4(-2e+10, -2e+10, -2e+10, -2e+10));\\n    u_xlat0 = min(u_xlat0, vec4(2e+10, 2e+10, 2e+10, 2e+10));\\n    u_xlat0.xy = in_POSITION0.xy * vec2(2.0, 2.0) + (-u_xlat0.xy);\\n    vs_TEXCOORD2.xy = (-u_xlat0.zw) + u_xlat0.xy;\\n    return;\\n}\\n\\n\"},\"b875c005045cb4b3732d47272a7cfc463db6bb91acdcc62f197eea11b0612e6b\":{\"fragment\":\"#version 300 es\\n\\nprecision highp float;\\nprecision highp int;\\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\\n#define UNITY_UNIFORM\\n#else\\n#define UNITY_UNIFORM uniform\\n#endif\\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\\n#define UNITY_LOCATION(x) layout(location = x)\\n#define UNITY_BINDING(x) layout(binding = x, std140)\\n#else\\n#define UNITY_LOCATION(x)\\n#define UNITY_BINDING(x) layout(std140)\\n#endif\\nuniform \\tmediump vec4 _TextureSampleAdd;\\nuniform \\tvec4 _ClipRect;\\nUNITY_LOCATION(0) uniform mediump sampler2D _MainTex;\\nin mediump vec4 vs_COLOR0;\\nin highp vec2 vs_TEXCOORD0;\\nin highp vec4 vs_TEXCOORD2;\\nlayout(location = 0) out mediump vec4 SV_Target0;\\nvec4 u_xlat0;\\nmediump vec4 u_xlat16_0;\\nvec4 u_xlat1;\\nmediump vec4 u_xlat16_1;\\nbool u_xlatb1;\\nmediump float u_xlat16_2;\\nmediump float u_xlat16_5;\\nvoid main()\\n{\\n    u_xlat16_0.x = vs_COLOR0.w * 255.0;\\n    u_xlat16_0.x = roundEven(u_xlat16_0.x);\\n    u_xlat16_0.w = u_xlat16_0.x * 0.00392156886;\\n    u_xlat16_1 = texture(_MainTex, vs_TEXCOORD0.xy);\\n    u_xlat1 = u_xlat16_1 + _TextureSampleAdd;\\n    u_xlat16_0.xyz = vs_COLOR0.xyz;\\n    u_xlat0 = u_xlat16_0 * u_xlat1;\\n    u_xlat1.xy = (-_ClipRect.xy) + _ClipRect.zw;\\n    u_xlat1.xy = u_xlat1.xy + -abs(vs_TEXCOORD2.xy);\\n    u_xlat1.xy = u_xlat1.xy * vs_TEXCOORD2.zw;\\n    u_xlat1.xy = clamp(u_xlat1.xy, 0.0, 1.0);\\n    u_xlat16_2 = u_xlat1.y * u_xlat1.x;\\n    u_xlat16_5 = u_xlat0.w * u_xlat16_2 + -0.00100000005;\\n    u_xlat16_2 = u_xlat0.w * u_xlat16_2;\\n    SV_Target0.xyz = u_xlat0.xyz * vec3(u_xlat16_2);\\n    SV_Target0.w = u_xlat16_2;\\n    u_xlatb1 = u_xlat16_5<0.0;\\n    if(u_xlatb1){discard;}\\n    return;\\n}\\n\\n\",\"vertex\":\"#version 300 es\\n\\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\\n#define UNITY_UNIFORM\\n#else\\n#define UNITY_UNIFORM uniform\\n#endif\\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\\n#define UNITY_LOCATION(x) layout(location = x)\\n#define UNITY_BINDING(x) layout(binding = x, std140)\\n#else\\n#define UNITY_LOCATION(x)\\n#define UNITY_BINDING(x) layout(std140)\\n#endif\\nuniform \\tvec4 _ScreenParams;\\nuniform \\tvec4 hlslcc_mtx4x4unity_ObjectToWorld[4];\\nuniform \\tvec4 hlslcc_mtx4x4glstate_matrix_projection[4];\\nuniform \\tvec4 hlslcc_mtx4x4unity_MatrixVP[4];\\nuniform \\tmediump vec4 _Color;\\nuniform \\tvec4 _ClipRect;\\nuniform \\tvec4 _MainTex_ST;\\nuniform \\tfloat _UIMaskSoftnessX;\\nuniform \\tfloat _UIMaskSoftnessY;\\nin highp vec4 in_POSITION0;\\nin highp vec4 in_COLOR0;\\nin highp vec2 in_TEXCOORD0;\\nout mediump vec4 vs_COLOR0;\\nout highp vec2 vs_TEXCOORD0;\\nout highp vec4 vs_TEXCOORD1;\\nout highp vec4 vs_TEXCOORD2;\\nvec4 u_xlat0;\\nvec4 u_xlat1;\\nvoid main()\\n{\\n    u_xlat0 = in_POSITION0.yyyy * hlslcc_mtx4x4unity_ObjectToWorld[1];\\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[0] * in_POSITION0.xxxx + u_xlat0;\\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[2] * in_POSITION0.zzzz + u_xlat0;\\n    u_xlat0 = u_xlat0 + hlslcc_mtx4x4unity_ObjectToWorld[3];\\n    u_xlat1 = u_xlat0.yyyy * hlslcc_mtx4x4unity_MatrixVP[1];\\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[0] * u_xlat0.xxxx + u_xlat1;\\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[2] * u_xlat0.zzzz + u_xlat1;\\n    u_xlat0 = hlslcc_mtx4x4unity_MatrixVP[3] * u_xlat0.wwww + u_xlat1;\\n    gl_Position = u_xlat0;\\n    u_xlat1 = in_COLOR0 * _Color;\\n    vs_COLOR0 = u_xlat1;\\n    vs_TEXCOORD0.xy = in_TEXCOORD0.xy * _MainTex_ST.xy + _MainTex_ST.zw;\\n    vs_TEXCOORD1 = in_POSITION0;\\n    u_xlat0.xy = _ScreenParams.yy * hlslcc_mtx4x4glstate_matrix_projection[1].xy;\\n    u_xlat0.xy = hlslcc_mtx4x4glstate_matrix_projection[0].xy * _ScreenParams.xx + u_xlat0.xy;\\n    u_xlat0.xy = u_xlat0.ww / abs(u_xlat0.xy);\\n    u_xlat0.xy = vec2(_UIMaskSoftnessX, _UIMaskSoftnessY) * vec2(0.25, 0.25) + abs(u_xlat0.xy);\\n    vs_TEXCOORD2.zw = vec2(0.25, 0.25) / u_xlat0.xy;\\n    u_xlat0 = max(_ClipRect, vec4(-2e+10, -2e+10, -2e+10, -2e+10));\\n    u_xlat0 = min(u_xlat0, vec4(2e+10, 2e+10, 2e+10, 2e+10));\\n    u_xlat0.xy = in_POSITION0.xy * vec2(2.0, 2.0) + (-u_xlat0.xy);\\n    vs_TEXCOORD2.xy = (-u_xlat0.zw) + u_xlat0.xy;\\n    return;\\n}\\n\\n\"},\"be6a8cb8eb12ea1e0ca2da97d7329ec93a4f7c3c35505846a6bf8f7ff4b96978\":{\"fragment\":\"#version 300 es\\n\\nprecision highp float;\\nprecision highp int;\\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\\n#define UNITY_UNIFORM\\n#else\\n#define UNITY_UNIFORM uniform\\n#endif\\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\\n#define UNITY_LOCATION(x) layout(location = x)\\n#define UNITY_BINDING(x) layout(binding = x, std140)\\n#else\\n#define UNITY_LOCATION(x)\\n#define UNITY_BINDING(x) layout(std140)\\n#endif\\nuniform \\tmediump vec4 _TextureSampleAdd;\\nuniform \\tvec4 _ClipRect;\\nUNITY_LOCATION(0) uniform mediump sampler2D _MainTex;\\nin mediump vec4 vs_COLOR0;\\nin highp vec2 vs_TEXCOORD0;\\nin highp vec4 vs_TEXCOORD2;\\nlayout(location = 0) out mediump vec4 SV_Target0;\\nvec4 u_xlat0;\\nmediump vec4 u_xlat16_0;\\nmediump float u_xlat16_1;\\nvec4 u_xlat2;\\nmediump vec4 u_xlat16_2;\\nmediump float u_xlat16_4;\\nvoid main()\\n{\\n    u_xlat0.xy = (-_ClipRect.xy) + _ClipRect.zw;\\n    u_xlat0.xy = u_xlat0.xy + -abs(vs_TEXCOORD2.xy);\\n    u_xlat0.xy = u_xlat0.xy * vs_TEXCOORD2.zw;\\n    u_xlat0.xy = clamp(u_xlat0.xy, 0.0, 1.0);\\n    u_xlat16_1 = u_xlat0.y * u_xlat0.x;\\n    u_xlat16_4 = vs_COLOR0.w * 255.0;\\n    u_xlat16_4 = roundEven(u_xlat16_4);\\n    u_xlat16_0.w = u_xlat16_4 * 0.00392156886;\\n    u_xlat16_2 = texture(_MainTex, vs_TEXCOORD0.xy);\\n    u_xlat2 = u_xlat16_2 + _TextureSampleAdd;\\n    u_xlat16_0.xyz = vs_COLOR0.xyz;\\n    u_xlat0 = u_xlat16_0 * u_xlat2;\\n    u_xlat16_1 = u_xlat16_1 * u_xlat0.w;\\n    SV_Target0.xyz = u_xlat0.xyz * vec3(u_xlat16_1);\\n    SV_Target0.w = u_xlat16_1;\\n    return;\\n}\\n\\n\",\"vertex\":\"#version 300 es\\n\\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\\n#define UNITY_UNIFORM\\n#else\\n#define UNITY_UNIFORM uniform\\n#endif\\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\\n#define UNITY_LOCATION(x) layout(location = x)\\n#define UNITY_BINDING(x) layout(binding = x, std140)\\n#else\\n#define UNITY_LOCATION(x)\\n#define UNITY_BINDING(x) layout(std140)\\n#endif\\nuniform \\tvec4 _ScreenParams;\\nuniform \\tvec4 hlslcc_mtx4x4unity_ObjectToWorld[4];\\nuniform \\tvec4 hlslcc_mtx4x4glstate_matrix_projection[4];\\nuniform \\tvec4 hlslcc_mtx4x4unity_MatrixVP[4];\\nuniform \\tmediump vec4 _Color;\\nuniform \\tvec4 _ClipRect;\\nuniform \\tvec4 _MainTex_ST;\\nuniform \\tfloat _UIMaskSoftnessX;\\nuniform \\tfloat _UIMaskSoftnessY;\\nin highp vec4 in_POSITION0;\\nin highp vec4 in_COLOR0;\\nin highp vec2 in_TEXCOORD0;\\nout mediump vec4 vs_COLOR0;\\nout highp vec2 vs_TEXCOORD0;\\nout highp vec4 vs_TEXCOORD1;\\nout highp vec4 vs_TEXCOORD2;\\nvec4 u_xlat0;\\nvec4 u_xlat1;\\nvoid main()\\n{\\n    u_xlat0 = in_POSITION0.yyyy * hlslcc_mtx4x4unity_ObjectToWorld[1];\\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[0] * in_POSITION0.xxxx + u_xlat0;\\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[2] * in_POSITION0.zzzz + u_xlat0;\\n    u_xlat0 = u_xlat0 + hlslcc_mtx4x4unity_ObjectToWorld[3];\\n    u_xlat1 = u_xlat0.yyyy * hlslcc_mtx4x4unity_MatrixVP[1];\\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[0] * u_xlat0.xxxx + u_xlat1;\\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[2] * u_xlat0.zzzz + u_xlat1;\\n    u_xlat0 = hlslcc_mtx4x4unity_MatrixVP[3] * u_xlat0.wwww + u_xlat1;\\n    gl_Position = u_xlat0;\\n    u_xlat1 = in_COLOR0 * _Color;\\n    vs_COLOR0 = u_xlat1;\\n    vs_TEXCOORD0.xy = in_TEXCOORD0.xy * _MainTex_ST.xy + _MainTex_ST.zw;\\n    vs_TEXCOORD1 = in_POSITION0;\\n    u_xlat0.xy = _ScreenParams.yy * hlslcc_mtx4x4glstate_matrix_projection[1].xy;\\n    u_xlat0.xy = hlslcc_mtx4x4glstate_matrix_projection[0].xy * _ScreenParams.xx + u_xlat0.xy;\\n    u_xlat0.xy = u_xlat0.ww / abs(u_xlat0.xy);\\n    u_xlat0.xy = vec2(_UIMaskSoftnessX, _UIMaskSoftnessY) * vec2(0.25, 0.25) + abs(u_xlat0.xy);\\n    vs_TEXCOORD2.zw = vec2(0.25, 0.25) / u_xlat0.xy;\\n    u_xlat0 = max(_ClipRect, vec4(-2e+10, -2e+10, -2e+10, -2e+10));\\n    u_xlat0 = min(u_xlat0, vec4(2e+10, 2e+10, 2e+10, 2e+10));\\n    u_xlat0.xy = in_POSITION0.xy * vec2(2.0, 2.0) + (-u_xlat0.xy);\\n    vs_TEXCOORD2.xy = (-u_xlat0.zw) + u_xlat0.xy;\\n    return;\\n}\\n\\n\"}}"),
	properties: [
		{
			default: {
				dimension: 2,
				name: "white"
			},
			flags: 2,
			name: "_MainTex",
			type: 4
		},
		{
			default: [
				1,
				1,
				1,
				1
			],
			flags: 0,
			name: "_Color",
			type: 0
		},
		{
			default: 8,
			flags: 0,
			name: "_StencilComp",
			type: 2
		},
		{
			default: 0,
			flags: 0,
			name: "_Stencil",
			type: 2
		},
		{
			default: 0,
			flags: 0,
			name: "_StencilOp",
			type: 2
		},
		{
			default: 255,
			flags: 0,
			name: "_StencilWriteMask",
			type: 2
		},
		{
			default: 255,
			flags: 0,
			name: "_StencilReadMask",
			type: 2
		},
		{
			default: 15,
			flags: 0,
			name: "_ColorMask",
			type: 2
		},
		{
			default: 0,
			flags: 0,
			name: "_UseUIAlphaClip",
			type: 2
		}
	],
	shader: "UI/Default",
	subShaders: [{
		lod: 0,
		passes: [{
			keywordSpace: ["UNITY_UI_ALPHACLIP", "UNITY_UI_CLIP_RECT"],
			name: "Default",
			owner: "UI/Default",
			state: {
				alphaToMask: {
					property: null,
					value: 0
				},
				blend: [
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: "_ColorMask",
							value: 0
						},
						destBlend: {
							property: null,
							value: 10
						},
						destBlendAlpha: {
							property: null,
							value: 10
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					}
				],
				conservative: {
					property: null,
					value: 0
				},
				culling: {
					property: null,
					value: 0
				},
				offsetFactor: {
					property: null,
					value: 0
				},
				offsetUnits: {
					property: null,
					value: 0
				},
				separateBlend: !1,
				stencilOp: {
					comp: {
						property: "_StencilComp",
						value: 0
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: "_StencilOp",
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilOpBack: {
					comp: {
						property: null,
						value: 8
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: null,
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilOpFront: {
					comp: {
						property: null,
						value: 8
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: null,
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilReadMask: {
					property: "_StencilReadMask",
					value: 0
				},
				stencilRef: {
					property: "_Stencil",
					value: 0
				},
				stencilWriteMask: {
					property: "_StencilWriteMask",
					value: 0
				},
				zClip: {
					property: null,
					value: 1
				},
				zTest: {
					property: "unity_GUIZTestMode",
					value: 0
				},
				zWrite: {
					property: null,
					value: 0
				}
			},
			tags: {
				CanUseSpriteAtlas: "true",
				IGNOREPROJECTOR: "true",
				PreviewType: "Plane",
				QUEUE: "Transparent",
				RenderType: "Transparent"
			},
			variants: [
				{
					keywords: [],
					program: "23e56577679923d4e76434da22277eddd1ef0dc40daa89682ca6fb0cac2be9de",
					shaderRequirements: 1
				},
				{
					keywords: ["UNITY_UI_ALPHACLIP"],
					program: "874129697aab9aee5f3170bf13bfcacc070925db72e936742eb9b01238095908",
					shaderRequirements: 1
				},
				{
					keywords: ["UNITY_UI_CLIP_RECT"],
					program: "be6a8cb8eb12ea1e0ca2da97d7329ec93a4f7c3c35505846a6bf8f7ff4b96978",
					shaderRequirements: 1
				},
				{
					keywords: ["UNITY_UI_ALPHACLIP", "UNITY_UI_CLIP_RECT"],
					program: "b875c005045cb4b3732d47272a7cfc463db6bb91acdcc62f197eea11b0612e6b",
					shaderRequirements: 1
				}
			]
		}],
		tags: {
			CanUseSpriteAtlas: "true",
			IGNOREPROJECTOR: "true",
			PreviewType: "Plane",
			QUEUE: "Transparent",
			RenderType: "Transparent"
		}
	}]
}, xn = {
	programs: { f622ed2d0f0e50c8f78bf11f593dee9c653ddf4d7fc60b41712b8ab0cf72dec2: {
		fragment: "#version 300 es\n\nprecision highp float;\nprecision highp int;\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\n#define UNITY_UNIFORM\n#else\n#define UNITY_UNIFORM uniform\n#endif\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\n#define UNITY_LOCATION(x) layout(location = x)\n#define UNITY_BINDING(x) layout(binding = x, std140)\n#else\n#define UNITY_LOCATION(x)\n#define UNITY_BINDING(x) layout(std140)\n#endif\nuniform 	vec4 _ClipRect;\nUNITY_LOCATION(0) uniform mediump sampler2D _MainTex;\nin mediump vec4 vs_COLOR0;\nin mediump vec2 vs_TEXCOORD0;\nin highp vec4 vs_TEXCOORD1;\nlayout(location = 0) out mediump vec4 SV_Target0;\nvec4 u_xlat0;\nbvec4 u_xlatb0;\nvec4 u_xlat1;\nmediump vec4 u_xlat16_1;\nvoid main()\n{\n    u_xlatb0.xy = greaterThanEqual(vs_TEXCOORD1.xyxx, _ClipRect.xyxx).xy;\n    u_xlatb0.zw = greaterThanEqual(_ClipRect.zzzw, vs_TEXCOORD1.xxxy).zw;\n    u_xlat0.x = u_xlatb0.x ? float(1.0) : 0.0;\n    u_xlat0.y = u_xlatb0.y ? float(1.0) : 0.0;\n    u_xlat0.z = u_xlatb0.z ? float(1.0) : 0.0;\n    u_xlat0.w = u_xlatb0.w ? float(1.0) : 0.0;\n;\n    u_xlat0.xy = u_xlat0.zw * u_xlat0.xy;\n    u_xlat0.x = u_xlat0.y * u_xlat0.x;\n    u_xlat16_1 = texture(_MainTex, vs_TEXCOORD0.xy);\n    u_xlat1 = u_xlat16_1 * vs_COLOR0;\n    u_xlat1.w = u_xlat0.x * u_xlat1.w;\n    SV_Target0 = u_xlat1;\n    return;\n}\n\n",
		vertex: "#version 300 es\n\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\n#define UNITY_UNIFORM\n#else\n#define UNITY_UNIFORM uniform\n#endif\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\n#define UNITY_LOCATION(x) layout(location = x)\n#define UNITY_BINDING(x) layout(binding = x, std140)\n#else\n#define UNITY_LOCATION(x)\n#define UNITY_BINDING(x) layout(std140)\n#endif\nuniform 	vec4 hlslcc_mtx4x4unity_ObjectToWorld[4];\nuniform 	vec4 hlslcc_mtx4x4unity_MatrixVP[4];\nuniform 	mediump vec4 _Color;\nuniform 	vec4 _MainTex_ST;\nin highp vec4 in_POSITION0;\nin highp vec4 in_COLOR0;\nin highp vec2 in_TEXCOORD0;\nout mediump vec4 vs_COLOR0;\nout mediump vec2 vs_TEXCOORD0;\nout highp vec4 vs_TEXCOORD1;\nvec4 u_xlat0;\nvec4 u_xlat1;\nvoid main()\n{\n    u_xlat0 = in_POSITION0.yyyy * hlslcc_mtx4x4unity_ObjectToWorld[1];\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[0] * in_POSITION0.xxxx + u_xlat0;\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[2] * in_POSITION0.zzzz + u_xlat0;\n    u_xlat0 = u_xlat0 + hlslcc_mtx4x4unity_ObjectToWorld[3];\n    u_xlat1 = u_xlat0.yyyy * hlslcc_mtx4x4unity_MatrixVP[1];\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[0] * u_xlat0.xxxx + u_xlat1;\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[2] * u_xlat0.zzzz + u_xlat1;\n    gl_Position = hlslcc_mtx4x4unity_MatrixVP[3] * u_xlat0.wwww + u_xlat1;\n    u_xlat0 = in_COLOR0 * _Color;\n    vs_COLOR0 = u_xlat0;\n    u_xlat0.xy = in_TEXCOORD0.xy * _MainTex_ST.xy + _MainTex_ST.zw;\n    vs_TEXCOORD0.xy = u_xlat0.xy;\n    vs_TEXCOORD1 = in_POSITION0;\n    return;\n}\n\n"
	} },
	properties: [
		{
			default: {
				dimension: 2,
				name: "white"
			},
			flags: 0,
			name: "_MainTex",
			type: 4
		},
		{
			default: [
				1,
				1,
				1,
				1
			],
			flags: 0,
			name: "_Color",
			type: 0
		},
		{
			default: 8,
			flags: 0,
			name: "_StencilComp",
			type: 2
		},
		{
			default: 0,
			flags: 0,
			name: "_Stencil",
			type: 2
		},
		{
			default: 0,
			flags: 0,
			name: "_StencilOp",
			type: 2
		},
		{
			default: 255,
			flags: 0,
			name: "_StencilWriteMask",
			type: 2
		},
		{
			default: 255,
			flags: 0,
			name: "_StencilReadMask",
			type: 2
		},
		{
			default: 15,
			flags: 0,
			name: "_ColorMask",
			type: 2
		},
		{
			default: [
				-32767,
				-32767,
				32767,
				32767
			],
			flags: 0,
			name: "_ClipRect",
			type: 1
		}
	],
	shader: "Sekai/Particles/UI-Default",
	subShaders: [{
		lod: 0,
		passes: [{
			keywordSpace: [],
			name: "",
			owner: "Sekai/Particles/UI-Default",
			state: {
				alphaToMask: {
					property: null,
					value: 0
				},
				blend: [
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: "_ColorMask",
							value: 0
						},
						destBlend: {
							property: null,
							value: 10
						},
						destBlendAlpha: {
							property: null,
							value: 10
						},
						srcBlend: {
							property: null,
							value: 5
						},
						srcBlendAlpha: {
							property: null,
							value: 5
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					}
				],
				conservative: {
					property: null,
					value: 0
				},
				culling: {
					property: null,
					value: 0
				},
				offsetFactor: {
					property: null,
					value: 0
				},
				offsetUnits: {
					property: null,
					value: 0
				},
				separateBlend: !1,
				stencilOp: {
					comp: {
						property: "_StencilComp",
						value: 0
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: "_StencilOp",
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilOpBack: {
					comp: {
						property: null,
						value: 8
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: null,
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilOpFront: {
					comp: {
						property: null,
						value: 8
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: null,
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilReadMask: {
					property: "_StencilReadMask",
					value: 0
				},
				stencilRef: {
					property: "_Stencil",
					value: 0
				},
				stencilWriteMask: {
					property: "_StencilWriteMask",
					value: 0
				},
				zClip: {
					property: null,
					value: 1
				},
				zTest: {
					property: "unity_GUIZTestMode",
					value: 0
				},
				zWrite: {
					property: null,
					value: 0
				}
			},
			tags: {
				CanUseSpriteAtlas: "true",
				IGNOREPROJECTOR: "true",
				PreviewType: "Plane",
				QUEUE: "Transparent",
				RenderType: "Transparent"
			},
			variants: [{
				keywords: [],
				program: "f622ed2d0f0e50c8f78bf11f593dee9c653ddf4d7fc60b41712b8ab0cf72dec2",
				shaderRequirements: 33
			}]
		}],
		tags: {
			CanUseSpriteAtlas: "true",
			IGNOREPROJECTOR: "true",
			PreviewType: "Plane",
			QUEUE: "Transparent",
			RenderType: "Transparent"
		}
	}]
}, Sn = {
	programs: {
		aeebd7e8d1a3d29033cf1a035b98a4e69ae796a719c4742a751aa4fca9786dc9: {
			fragment: "#version 300 es\n\nprecision highp float;\nprecision highp int;\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\n#define UNITY_UNIFORM\n#else\n#define UNITY_UNIFORM uniform\n#endif\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\n#define UNITY_LOCATION(x) layout(location = x)\n#define UNITY_BINDING(x) layout(binding = x, std140)\n#else\n#define UNITY_LOCATION(x)\n#define UNITY_BINDING(x) layout(std140)\n#endif\nuniform 	vec2 _GlobalMipBias;\nUNITY_LOCATION(0) uniform mediump sampler2D _MainTex;\nin mediump vec4 vs_COLOR0;\nin highp vec2 vs_TEXCOORD0;\nlayout(location = 0) out mediump vec4 SV_Target0;\nvec4 u_xlat0;\nmediump vec4 u_xlat16_0;\nvoid main()\n{\n    u_xlat16_0 = texture(_MainTex, vs_TEXCOORD0.xy, _GlobalMipBias.x);\n    u_xlat0 = u_xlat16_0 * vs_COLOR0;\n    SV_Target0 = u_xlat0;\n    return;\n}\n\n",
			vertex: "#version 300 es\n\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\n#define UNITY_UNIFORM\n#else\n#define UNITY_UNIFORM uniform\n#endif\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\n#define UNITY_LOCATION(x) layout(location = x)\n#define UNITY_BINDING(x) layout(binding = x, std140)\n#else\n#define UNITY_LOCATION(x)\n#define UNITY_BINDING(x) layout(std140)\n#endif\nuniform 	vec4 hlslcc_mtx4x4unity_MatrixVP[4];\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\nUNITY_BINDING(0) uniform UnityPerDraw {\n#endif\n	UNITY_UNIFORM vec4                hlslcc_mtx4x4unity_ObjectToWorld[4];\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXhlslcc_mtx4x4unity_WorldToObject[4];\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_LODFade;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_WorldTransformParams;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_RenderingLayer;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_LightData;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_LightIndices[2];\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_ProbesOcclusion;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SpecCube0_HDR;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SpecCube1_HDR;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube0_BoxMax;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube0_BoxMin;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube0_ProbePosition;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube1_BoxMax;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube1_BoxMin;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube1_ProbePosition;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_LightmapST;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_DynamicLightmapST;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHAr;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHAg;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHAb;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHBr;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHBg;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHBb;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHC;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_RendererBounds_Min;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_RendererBounds_Max;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXhlslcc_mtx4x4unity_MatrixPreviousM[4];\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXhlslcc_mtx4x4unity_MatrixPreviousMI[4];\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_MotionVectorsParams;\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\n};\n#endif\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\nUNITY_BINDING(1) uniform UnityPerMaterial {\n#endif\n	UNITY_UNIFORM vec4                _MainTex_ST;\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\n};\n#endif\nin highp vec4 in_POSITION0;\nin mediump vec4 in_COLOR0;\nin highp vec3 in_TEXCOORD0;\nout mediump vec4 vs_COLOR0;\nout highp vec2 vs_TEXCOORD0;\nvec4 u_xlat0;\nvec4 u_xlat1;\nvoid main()\n{\n    u_xlat0 = in_POSITION0.yyyy * hlslcc_mtx4x4unity_ObjectToWorld[1];\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[0] * in_POSITION0.xxxx + u_xlat0;\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[2] * in_POSITION0.zzzz + u_xlat0;\n    u_xlat0 = u_xlat0 + hlslcc_mtx4x4unity_ObjectToWorld[3];\n    u_xlat1 = u_xlat0.yyyy * hlslcc_mtx4x4unity_MatrixVP[1];\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[0] * u_xlat0.xxxx + u_xlat1;\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[2] * u_xlat0.zzzz + u_xlat1;\n    gl_Position = hlslcc_mtx4x4unity_MatrixVP[3] * u_xlat0.wwww + u_xlat1;\n    vs_COLOR0 = in_COLOR0;\n    vs_TEXCOORD0.xy = in_TEXCOORD0.xy * _MainTex_ST.xy + _MainTex_ST.zw;\n    return;\n}\n\n"
		},
		f2f13b8dd42b2304de7febd2acae6a76f4a651d5d0c4f7cc21b77a3704c5a07a: {
			fragment: "#version 300 es\n\nprecision highp float;\nprecision highp int;\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\n#define UNITY_UNIFORM\n#else\n#define UNITY_UNIFORM uniform\n#endif\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\n#define UNITY_LOCATION(x) layout(location = x)\n#define UNITY_BINDING(x) layout(binding = x, std140)\n#else\n#define UNITY_LOCATION(x)\n#define UNITY_BINDING(x) layout(std140)\n#endif\nuniform 	vec2 _GlobalMipBias;\nUNITY_LOCATION(0) uniform mediump sampler2D _MainTex;\nin mediump vec4 vs_COLOR0;\nin highp vec2 vs_TEXCOORD0;\nlayout(location = 0) out mediump vec4 SV_Target0;\nlayout(location = 1) out mediump vec4 SV_Target1;\nlayout(location = 2) out mediump vec4 SV_Target2;\nvec4 u_xlat0;\nmediump vec4 u_xlat16_0;\nvoid main()\n{\n    u_xlat16_0 = texture(_MainTex, vs_TEXCOORD0.xy, _GlobalMipBias.x);\n    u_xlat0 = u_xlat16_0 * vs_COLOR0;\n    SV_Target0 = u_xlat0;\n    SV_Target1 = vec4(0.0, 0.0, 0.0, 1.0);\n    SV_Target2 = vec4(0.0, 0.0, 0.0, 1.0);\n    return;\n}\n\n",
			vertex: "#version 300 es\n\n#define HLSLCC_ENABLE_UNIFORM_BUFFERS 1\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\n#define UNITY_UNIFORM\n#else\n#define UNITY_UNIFORM uniform\n#endif\n#define UNITY_SUPPORTS_UNIFORM_LOCATION 1\n#if UNITY_SUPPORTS_UNIFORM_LOCATION\n#define UNITY_LOCATION(x) layout(location = x)\n#define UNITY_BINDING(x) layout(binding = x, std140)\n#else\n#define UNITY_LOCATION(x)\n#define UNITY_BINDING(x) layout(std140)\n#endif\nuniform 	vec4 hlslcc_mtx4x4unity_MatrixVP[4];\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\nUNITY_BINDING(0) uniform UnityPerDraw {\n#endif\n	UNITY_UNIFORM vec4                hlslcc_mtx4x4unity_ObjectToWorld[4];\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXhlslcc_mtx4x4unity_WorldToObject[4];\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_LODFade;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_WorldTransformParams;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_RenderingLayer;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_LightData;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_LightIndices[2];\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_ProbesOcclusion;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SpecCube0_HDR;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SpecCube1_HDR;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube0_BoxMax;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube0_BoxMin;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube0_ProbePosition;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube1_BoxMax;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube1_BoxMin;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_SpecCube1_ProbePosition;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_LightmapST;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_DynamicLightmapST;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHAr;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHAg;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHAb;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHBr;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHBg;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHBb;\n	UNITY_UNIFORM mediump vec4 Xhlslcc_UnusedXunity_SHC;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_RendererBounds_Min;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_RendererBounds_Max;\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXhlslcc_mtx4x4unity_MatrixPreviousM[4];\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXhlslcc_mtx4x4unity_MatrixPreviousMI[4];\n	UNITY_UNIFORM vec4 Xhlslcc_UnusedXunity_MotionVectorsParams;\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\n};\n#endif\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\nUNITY_BINDING(1) uniform UnityPerMaterial {\n#endif\n	UNITY_UNIFORM vec4                _MainTex_ST;\n#if HLSLCC_ENABLE_UNIFORM_BUFFERS\n};\n#endif\nin highp vec4 in_POSITION0;\nin mediump vec4 in_COLOR0;\nin highp vec3 in_TEXCOORD0;\nout mediump vec4 vs_COLOR0;\nout highp vec2 vs_TEXCOORD0;\nvec4 u_xlat0;\nvec4 u_xlat1;\nvoid main()\n{\n    u_xlat0 = in_POSITION0.yyyy * hlslcc_mtx4x4unity_ObjectToWorld[1];\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[0] * in_POSITION0.xxxx + u_xlat0;\n    u_xlat0 = hlslcc_mtx4x4unity_ObjectToWorld[2] * in_POSITION0.zzzz + u_xlat0;\n    u_xlat0 = u_xlat0 + hlslcc_mtx4x4unity_ObjectToWorld[3];\n    u_xlat1 = u_xlat0.yyyy * hlslcc_mtx4x4unity_MatrixVP[1];\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[0] * u_xlat0.xxxx + u_xlat1;\n    u_xlat1 = hlslcc_mtx4x4unity_MatrixVP[2] * u_xlat0.zzzz + u_xlat1;\n    gl_Position = hlslcc_mtx4x4unity_MatrixVP[3] * u_xlat0.wwww + u_xlat1;\n    vs_COLOR0 = in_COLOR0;\n    vs_TEXCOORD0.xy = in_TEXCOORD0.xy * _MainTex_ST.xy + _MainTex_ST.zw;\n    return;\n}\n\n"
		}
	},
	properties: [
		{
			default: {
				dimension: 2,
				name: "white"
			},
			flags: 0,
			name: "_MainTex",
			type: 4
		},
		{
			default: 8,
			flags: 0,
			name: "_StencilComp",
			type: 2
		},
		{
			default: 0,
			flags: 0,
			name: "_Stencil",
			type: 2
		},
		{
			default: 0,
			flags: 0,
			name: "_StencilOp",
			type: 2
		},
		{
			default: 255,
			flags: 0,
			name: "_StencilWriteMask",
			type: 2
		},
		{
			default: 255,
			flags: 0,
			name: "_StencilReadMask",
			type: 2
		}
	],
	shader: "Sekai/Particles/UI/Additive",
	subShaders: [{
		lod: 0,
		passes: [{
			keywordSpace: [],
			name: "",
			owner: "Sekai/Particles/UI/Additive",
			state: {
				alphaToMask: {
					property: null,
					value: 0
				},
				blend: [
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 14
						},
						destBlend: {
							property: null,
							value: 1
						},
						destBlendAlpha: {
							property: null,
							value: 1
						},
						srcBlend: {
							property: null,
							value: 5
						},
						srcBlendAlpha: {
							property: null,
							value: 5
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					}
				],
				conservative: {
					property: null,
					value: 0
				},
				culling: {
					property: null,
					value: 0
				},
				offsetFactor: {
					property: null,
					value: 0
				},
				offsetUnits: {
					property: null,
					value: 0
				},
				separateBlend: !1,
				stencilOp: {
					comp: {
						property: "_StencilComp",
						value: 0
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: "_StencilOp",
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilOpBack: {
					comp: {
						property: null,
						value: 8
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: null,
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilOpFront: {
					comp: {
						property: null,
						value: 8
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: null,
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilReadMask: {
					property: "_StencilReadMask",
					value: 0
				},
				stencilRef: {
					property: "_Stencil",
					value: 0
				},
				stencilWriteMask: {
					property: "_StencilWriteMask",
					value: 0
				},
				zClip: {
					property: null,
					value: 1
				},
				zTest: {
					property: null,
					value: 8
				},
				zWrite: {
					property: null,
					value: 0
				}
			},
			tags: {
				IGNOREPROJECTOR: "true",
				PreviewType: "Plane",
				QUEUE: "Transparent",
				RenderType: "Transparent"
			},
			variants: [{
				keywords: [],
				program: "f2f13b8dd42b2304de7febd2acae6a76f4a651d5d0c4f7cc21b77a3704c5a07a",
				shaderRequirements: 227
			}]
		}, {
			keywordSpace: [],
			name: "",
			owner: "Sekai/Particles/UI/Additive",
			state: {
				alphaToMask: {
					property: null,
					value: 0
				},
				blend: [
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 14
						},
						destBlend: {
							property: null,
							value: 1
						},
						destBlendAlpha: {
							property: null,
							value: 1
						},
						srcBlend: {
							property: null,
							value: 5
						},
						srcBlendAlpha: {
							property: null,
							value: 5
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					},
					{
						blendOp: {
							property: null,
							value: 0
						},
						blendOpAlpha: {
							property: null,
							value: 0
						},
						colMask: {
							property: null,
							value: 15
						},
						destBlend: {
							property: null,
							value: 0
						},
						destBlendAlpha: {
							property: null,
							value: 0
						},
						srcBlend: {
							property: null,
							value: 1
						},
						srcBlendAlpha: {
							property: null,
							value: 1
						}
					}
				],
				conservative: {
					property: null,
					value: 0
				},
				culling: {
					property: null,
					value: 0
				},
				offsetFactor: {
					property: null,
					value: 0
				},
				offsetUnits: {
					property: null,
					value: 0
				},
				separateBlend: !1,
				stencilOp: {
					comp: {
						property: "_StencilComp",
						value: 0
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: "_StencilOp",
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilOpBack: {
					comp: {
						property: null,
						value: 8
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: null,
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilOpFront: {
					comp: {
						property: null,
						value: 8
					},
					fail: {
						property: null,
						value: 0
					},
					pass: {
						property: null,
						value: 0
					},
					zFail: {
						property: null,
						value: 0
					}
				},
				stencilReadMask: {
					property: "_StencilReadMask",
					value: 0
				},
				stencilRef: {
					property: "_Stencil",
					value: 0
				},
				stencilWriteMask: {
					property: "_StencilWriteMask",
					value: 0
				},
				zClip: {
					property: null,
					value: 1
				},
				zTest: {
					property: null,
					value: 8
				},
				zWrite: {
					property: null,
					value: 0
				}
			},
			tags: {
				IGNOREPROJECTOR: "true",
				LIGHTMODE: "SekaiUI",
				PreviewType: "Plane",
				QUEUE: "Transparent",
				RenderType: "Transparent"
			},
			variants: [{
				keywords: [],
				program: "aeebd7e8d1a3d29033cf1a035b98a4e69ae796a719c4742a751aa4fca9786dc9",
				shaderRequirements: 227
			}]
		}],
		tags: {
			IGNOREPROJECTOR: "true",
			PreviewType: "Plane",
			QUEUE: "Transparent",
			RenderType: "Transparent"
		}
	}]
}, Cn = 1 / 65535, wn = {
	panelSize: [759.5499877929688, 647.280029296875],
	backgroundSize: [2338, 1440],
	particleScale: 100,
	tri: {
		duration: 6,
		rate: 8,
		lifetime: [6, 7],
		speed: [.5, 2.200000047683716],
		size: [1, 5],
		startRotation: [-6.283185005187988, 6.283185005187988],
		angularVelocityXY: [-.6108652353286743, .6108652353286743],
		angularVelocityZ: [-1.570796251296997, 1.570796251296997],
		radius: 2.0999999046325684,
		radiusThickness: .7599999904632568,
		sizeCurve: [[
			0,
			.1817779541015625,
			0,
			0
		], [
			1,
			1,
			.3526337146759033,
			.3526337146759033
		]],
		alphaKeys: [
			[0, 0],
			[6168 * Cn, 1],
			[54548 * Cn, 1],
			[1, 0]
		],
		frameRange: [0, .9998999834060669],
		tiles: [2, 2]
	},
	flare: {
		duration: 5,
		lifetime: 5,
		size: 15,
		sizeMultiplier: 2,
		offset: [0, -3.4200000762939453],
		sizeCurve: [
			[
				0,
				.6434060335159302,
				0,
				0
			],
			[
				.617828369140625,
				.8837184906005859,
				.7115257382392883,
				.7115257382392883
			],
			[
				1,
				1,
				0,
				0
			]
		],
		color: [
			.16078431904315948,
			.22817322611808777,
			.9137254953384399
		],
		alphaKeys: [
			[0, 0],
			[11565 * Cn, 1],
			[23708 * Cn, 1],
			[1, 0]
		],
		startFrame: .5,
		tiles: [2, 2]
	}
}, Tn = 1 / 60;
function En(e, t) {
	let n = e[0], r = e[e.length - 1];
	if (t <= n[0]) return n[1];
	if (t >= r[0]) return r[1];
	let i = 0;
	for (; t > e[i + 1][0];) i++;
	let [a, o, , s] = e[i], [c, l, u] = e[i + 1], d = c - a, f = (t - a) / d, p = f * f, m = p * f;
	return (2 * m - 3 * p + 1) * o + (m - 2 * p + f) * d * s + (-2 * m + 3 * p) * l + (m - p) * d * u;
}
function Dn(e, t) {
	if (t <= e[0][0]) return e[0][1];
	for (let n = 1; n < e.length; n++) {
		let [r, i] = e[n];
		if (t <= r) {
			let [a, o] = e[n - 1];
			return o + (i - o) * (t - a) / (r - a);
		}
	}
	return e[e.length - 1][1];
}
function On(e, t) {
	return Math.min(Math.floor(e * t[0] * t[1]), t[0] * t[1] - 1);
}
function kn(e) {
	let t = e >>> 0;
	return () => {
		t = t + 1831565813 >>> 0;
		let e = t;
		return e = Math.imul(e ^ e >>> 15, e | 1), e ^= e + Math.imul(e ^ e >>> 7, e | 61), ((e ^ e >>> 14) >>> 0) / 4294967296;
	};
}
var An = class {
	tri = [];
	flareAge = 0;
	emission = 0;
	random;
	constructor(e = 1) {
		this.random = kn(e);
	}
	between(e) {
		return e[0] + (e[1] - e[0]) * this.random();
	}
	step(e) {
		let t = wn.tri;
		for (let t = 0; t < this.tri.length;) {
			let n = this.tri[t];
			if (n.age += e, n.age >= n.lifetime) {
				this.tri[t] = this.tri[this.tri.length - 1], this.tri.pop();
				continue;
			}
			n.x += n.vx * e, n.y += n.vy * e;
			for (let t = 0; t < 3; t++) n.rotation[t] += n.angularVelocity[t] * e;
			t++;
		}
		for (this.emission += t.rate * e; this.emission >= 1;) {
			--this.emission;
			let e = this.emission / t.rate, n = 1 - t.radiusThickness, r = t.radius * Math.sqrt(n * n + (1 - n * n) * this.random()), i = this.random() * Math.PI * 2, a = Math.cos(i), o = -Math.sin(i), s = this.between(t.speed);
			this.tri.push({
				x: a * (r + s * e),
				y: o * (r + s * e),
				vx: a * s,
				vy: o * s,
				startSize: this.between(t.size),
				lifetime: this.between(t.lifetime),
				age: e,
				rotation: [
					this.between(t.startRotation),
					this.between(t.startRotation),
					this.between(t.startRotation)
				],
				angularVelocity: [
					this.between(t.angularVelocityXY),
					this.between(t.angularVelocityXY),
					this.between(t.angularVelocityZ)
				],
				frame: On(this.between(t.frameRange), t.tiles)
			});
		}
		this.flareAge = (this.flareAge + e) % wn.flare.duration;
	}
	prewarm() {
		for (let e = 0; e < wn.tri.duration; e += Tn) this.step(Tn);
		this.flareAge = 0;
	}
};
function jn(e, t, n) {
	let r = e.programs[sn(t, []).program];
	if (!r) throw Error(`${e.shader}: program missing from the table`);
	let i = new T.RawShaderMaterial({
		name: e.shader,
		glslVersion: T.GLSL3,
		vertexShader: Qt(r.vertex),
		fragmentShader: Qt(r.fragment),
		uniforms: n
	});
	return vn(i, e, t, {
		float: (e) => e === "unity_GUIZTestMode" ? 8 : e === "_ColorMask" ? 15 : null,
		color: () => null
	}), i;
}
function Mn(e, t = 0) {
	return an(e, 300).passes[t];
}
function Nn(e) {
	let t = [];
	for (let n = 0; n < e; n++) t.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4 + 2, n * 4 + 3, n * 4);
	return t;
}
function Pn(e, t) {
	return [e % t[0] / t[0], 1 - (Math.floor(e / t[0]) + 1) / t[1]];
}
var Fn = [
	[-.5, -.5],
	[-.5, .5],
	[.5, .5],
	[.5, -.5]
];
async function In(e) {
	let t = new T.TextureLoader(), n = async (n, r, i) => {
		let a = await t.loadAsync(new URL(`ui/archive-background/${n}`, e).toString());
		return a.colorSpace = T.NoColorSpace, a.generateMipmaps = i, a.minFilter = i ? T.LinearMipmapNearestFilter : T.LinearFilter, a.magFilter = T.LinearFilter, a.wrapS = a.wrapT = r, a.needsUpdate = !0, a;
	}, [r, i, a] = await Promise.all([
		n("bg_sekai.png", T.ClampToEdgeWrapping, !1),
		n("tex_sekai_v2_02.png", T.RepeatWrapping, !0),
		n("tex_transition_01.png", T.ClampToEdgeWrapping, !1)
	]);
	return {
		background: r,
		triangles: i,
		flare: a
	};
}
var Ln = class {
	textures;
	simulation;
	scene = new T.Scene();
	camera = new T.OrthographicCamera(0, 1, 1, 0, -1, 1);
	matrixVP = new T.Matrix4();
	screenParams = new T.Vector4();
	backgroundMesh;
	backgroundPositions;
	triMesh;
	triPositions;
	triColors;
	triUVs;
	flareMesh;
	flarePositions;
	flareColors;
	opaqueMesh;
	capacity;
	underlayColor = new T.Color(1, 1, 1);
	constructor(e, t = 1) {
		this.textures = e, this.simulation = new An(t), this.simulation.prewarm();
		let n = () => ({ value: new T.Matrix4().elements }), r = () => ({ value: new T.Vector4(-32767, -32767, 32767, 32767) }), i = new T.BufferGeometry();
		this.backgroundPositions = new T.BufferAttribute(/* @__PURE__ */ new Float32Array(12), 3), i.setAttribute("in_POSITION0", this.backgroundPositions), i.setAttribute("in_COLOR0", new T.BufferAttribute((/* @__PURE__ */ new Uint8Array(16)).fill(255), 4, !0)), i.setAttribute("in_TEXCOORD0", new T.BufferAttribute(new Float32Array([
			0,
			0,
			0,
			1,
			1,
			1,
			1,
			0
		]), 2)), i.setIndex(Nn(1)), this.backgroundMesh = new T.Mesh(i, jn(bn, Mn(bn), {
			hlslcc_mtx4x4unity_ObjectToWorld: n(),
			hlslcc_mtx4x4unity_MatrixVP: { value: this.matrixVP.elements },
			hlslcc_mtx4x4glstate_matrix_projection: { value: this.matrixVP.elements },
			_ScreenParams: { value: this.screenParams },
			_UIMaskSoftnessX: { value: 0 },
			_UIMaskSoftnessY: { value: 0 },
			_Color: { value: new T.Vector4(1, 1, 1, 1) },
			_TextureSampleAdd: { value: new T.Vector4(0, 0, 0, 0) },
			_MainTex_ST: { value: new T.Vector4(1, 1, 0, 0) },
			_ClipRect: r(),
			_MainTex: { value: e.background }
		})), this.capacity = 64;
		let a = new T.BufferGeometry();
		this.triPositions = new T.BufferAttribute(new Float32Array(this.capacity * 12), 3), this.triColors = new T.BufferAttribute(new Uint8Array(this.capacity * 16), 4, !0), this.triUVs = new T.BufferAttribute(new Float32Array(this.capacity * 8), 2), this.triMesh = new T.Mesh(a, jn(xn, Mn(xn), {
			hlslcc_mtx4x4unity_ObjectToWorld: n(),
			hlslcc_mtx4x4unity_MatrixVP: { value: this.matrixVP.elements },
			_Color: { value: new T.Vector4(1, 1, 1, 1) },
			_MainTex_ST: { value: new T.Vector4(1, 1, 0, 0) },
			_ClipRect: r(),
			_MainTex: { value: e.triangles }
		})), this.setTriAttributes();
		let o = new T.BufferGeometry();
		this.flarePositions = new T.BufferAttribute(/* @__PURE__ */ new Float32Array(12), 3), this.flareColors = new T.BufferAttribute(/* @__PURE__ */ new Uint8Array(16), 4, !0);
		let [s, c] = Pn(On(wn.flare.startFrame, wn.flare.tiles), wn.flare.tiles), [l, u] = wn.flare.tiles;
		o.setAttribute("in_POSITION0", this.flarePositions), o.setAttribute("in_COLOR0", this.flareColors), o.setAttribute("in_TEXCOORD0", new T.BufferAttribute(new Float32Array(Fn.flatMap(([e, t]) => [
			s + (e + .5) / l,
			c + (t + .5) / u,
			0
		])), 3)), o.setIndex(Nn(1));
		let d = Sn;
		this.flareMesh = new T.Mesh(o, jn(d, Mn(d, 1), {
			hlslcc_mtx4x4unity_ObjectToWorld: n(),
			hlslcc_mtx4x4unity_MatrixVP: { value: this.matrixVP.elements },
			_MainTex_ST: { value: new T.Vector4(1, 1, 0, 0) },
			_GlobalMipBias: { value: new T.Vector2(0, 0) },
			_MainTex: { value: e.flare }
		})), this.opaqueMesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.RawShaderMaterial({
			glslVersion: T.GLSL3,
			vertexShader: "in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
			fragmentShader: "precision mediump float; out vec4 color; void main() { color = vec4(0.0, 0.0, 0.0, 1.0); }",
			blending: T.CustomBlending,
			blendSrc: T.ZeroFactor,
			blendDst: T.OneFactor,
			blendSrcAlpha: T.OneFactor,
			blendDstAlpha: T.ZeroFactor,
			depthTest: !1,
			depthWrite: !1
		})), [
			this.backgroundMesh,
			this.triMesh,
			this.flareMesh,
			this.opaqueMesh
		].forEach((e, t) => {
			e.renderOrder = t, e.frustumCulled = !1, this.scene.add(e);
		});
	}
	setTriAttributes() {
		let e = this.triMesh.geometry;
		e.setAttribute("in_POSITION0", this.triPositions), e.setAttribute("in_COLOR0", this.triColors), e.setAttribute("in_TEXCOORD0", this.triUVs), e.setIndex(Nn(this.capacity));
	}
	ensureCapacity(e) {
		if (!(e <= this.capacity)) {
			for (; this.capacity < e;) this.capacity *= 2;
			this.triMesh.geometry.dispose(), this.triPositions = new T.BufferAttribute(new Float32Array(this.capacity * 12), 3), this.triColors = new T.BufferAttribute(new Uint8Array(this.capacity * 16), 4, !0), this.triUVs = new T.BufferAttribute(new Float32Array(this.capacity * 8), 2), this.setTriAttributes();
		}
	}
	step(e) {
		e > 0 && this.simulation.step(e);
	}
	layout(e, t) {
		let n = wn, r = e.screenHeight / n.panelSize[1], i = e.screenHeight * .5, a = n.backgroundSize[0] * .5 * r, o = n.backgroundSize[1] * .5 * r;
		this.backgroundPositions.array.set(Fn.flatMap(([e, n]) => [
			t + e * 2 * a,
			i + n * 2 * o,
			0
		])), this.backgroundPositions.needsUpdate = !0;
		let s = n.particleScale * r, c = this.simulation.tri;
		this.ensureCapacity(c.length);
		let l = this.triPositions.array, u = this.triColors.array, d = this.triUVs.array, [f, p] = n.tri.tiles;
		for (let e = 0; e < c.length; e++) {
			let r = c[e], a = r.age / r.lifetime, o = r.startSize * En(n.tri.sizeCurve, a) * s, m = t + r.x * s, h = i + r.y * s, [g, _, v] = r.rotation, y = Math.cos(-v), b = Math.sin(-v), x = Math.cos(g), S = Math.sin(g), C = Math.cos(_), w = Math.sin(_), ee = Math.round(Dn(n.tri.alphaKeys, a) * 255), [T, te] = Pn(r.frame, n.tri.tiles);
			for (let t = 0; t < 4; t++) {
				let [n, r] = Fn[t], i = n * y - r * b, a = n * b + r * y, s = a * x, c = a * S, g = i * C + c * w, _ = e * 4 + t;
				l[_ * 3] = m + g * o, l[_ * 3 + 1] = h + s * o, l[_ * 3 + 2] = 0, u.set([
					255,
					255,
					255,
					ee
				], _ * 4), d[_ * 2] = T + (n + .5) / f, d[_ * 2 + 1] = te + (r + .5) / p;
			}
		}
		this.triMesh.geometry.setDrawRange(0, c.length * 6), this.triPositions.needsUpdate = !0, this.triColors.needsUpdate = !0, this.triUVs.needsUpdate = !0;
		let m = n.flare, h = this.simulation.flareAge / m.lifetime, g = m.size * m.sizeMultiplier * En(m.sizeCurve, h) * s, _ = t + m.offset[0] * s, v = i + m.offset[1] * s;
		this.flarePositions.array.set(Fn.flatMap(([e, t]) => [
			_ + e * g,
			v + t * g,
			0
		])), this.flarePositions.needsUpdate = !0;
		let y = [...m.color.map((e) => Math.round(e * 255)), Math.round(Dn(m.alphaKeys, h) * 255)];
		for (let e = 0; e < 4; e++) this.flareColors.array.set(y, e * 4);
		this.flareColors.needsUpdate = !0;
	}
	render(e, t, n = t.screenWidth * .5, r = null) {
		this.matrixVP.makeOrthographic(0, t.screenWidth, t.screenHeight, 0, -1, 1), this.screenParams.set(t.screenWidth, t.screenHeight, 1 + 1 / t.screenWidth, 1 + 1 / t.screenHeight), this.layout(t, n);
		let i = e.getClearColor(new T.Color()), a = e.getClearAlpha();
		e.setRenderTarget(r), e.setClearColor(this.underlayColor, 1), e.clear(!0, !0, !0);
		let o = e.autoClear;
		e.autoClear = !1, e.render(this.scene, this.camera), e.autoClear = o, e.setClearColor(i, a);
	}
	dispose() {
		for (let e of [
			this.backgroundMesh,
			this.triMesh,
			this.flareMesh,
			this.opaqueMesh
		]) e.geometry.dispose(), e.material.dispose();
		for (let e of Object.values(this.textures)) e.dispose();
	}
}, Rn = Math.fround, zn = 1.6;
function Bn(e) {
	return Rn((Number.isFinite(e) && e > 0 ? e : zn) * 100);
}
function Vn(e) {
	let t = Bn(e);
	return Rn(Rn(Rn(Rn(t - 160) * .5) + 160) / t);
}
function Hn(e) {
	return Rn(Rn(Bn(e) * Vn(e)) * .01);
}
//#endregion
//#region src/engine/official/sekaiLightComponents.ts
var Un = Math.PI / 180;
function Wn(e, t, n) {
	let r = e * Un * .5, i = t * Un * .5, a = n * Un * .5, o = [
		Math.sin(r),
		0,
		0,
		Math.cos(r)
	], s = [
		0,
		Math.sin(i),
		0,
		Math.cos(i)
	], c = [
		0,
		0,
		Math.sin(a),
		Math.cos(a)
	];
	return Gn(Gn(s, o), c);
}
function Gn(e, t) {
	return [
		e[3] * t[0] + e[0] * t[3] + e[1] * t[2] - e[2] * t[1],
		e[3] * t[1] + e[1] * t[3] + e[2] * t[0] - e[0] * t[2],
		e[3] * t[2] + e[2] * t[3] + e[0] * t[1] - e[1] * t[0],
		e[3] * t[3] - e[0] * t[0] - e[1] * t[1] - e[2] * t[2]
	];
}
function Kn(e, t) {
	let [n, r, i, a] = e, o = n * 2, s = r * 2, c = i * 2, l = n * o, u = r * s, d = i * c, f = n * s, p = n * c, m = r * c, h = a * o, g = a * s, _ = a * c;
	return [
		(1 - (u + d)) * t[0] + (f - _) * t[1] + (p + g) * t[2],
		(f + _) * t[0] + (1 - (l + d)) * t[1] + (m - h) * t[2],
		(p - g) * t[0] + (m + h) * t[1] + (1 - (l + u)) * t[2]
	];
}
function qn(e) {
	return Kn(e, [
		0,
		0,
		1
	]);
}
function Jn(e) {
	return e <= .04045 ? e / 12.92 : e < 1 ? ((e + .055) / 1.055) ** 2.4 : e ** 2.2;
}
var Yn = class {
	localRotation = [
		0,
		0,
		0,
		1
	];
	parentRotation = [
		0,
		0,
		0,
		1
	];
	position = [
		0,
		0,
		0
	];
	get rotation() {
		return Gn(this.parentRotation, this.localRotation);
	}
	get forward() {
		return qn(this.rotation);
	}
	setLocalEulerAngles(e, t, n) {
		this.localRotation = Wn(e, t, n);
	}
}, Xn = class {
	fogColor = {
		r: 1,
		g: 1,
		b: 1,
		a: 1
	};
	fogStart = 1;
	fogEnd = 300;
	intensity = 1;
	quality = 500;
	update(e) {
		e.maximumLOD = this.quality, this.fogStart >= this.fogEnd ? e.setVector("_SekaiFogFactor", 1, 0, 0, 0) : e.setVector("_SekaiFogFactor", Math.fround(this.fogEnd / (this.fogEnd - this.fogStart)), Math.fround(1 / (this.fogEnd - this.fogStart)), 0, 0), e.setColor("_SekaiFogColor", this.fogColor), e.setFloat("_SekaiAllLightIntensity", this.intensity);
	}
}, Zn = class {
	useFaceShadowLimiter = !0;
	faceShadowLimitRange = 0;
	shadowTexWeight = 0;
	useShadowFade = !1;
	fade = 1;
	shadowWidth = 0;
	useHsvControl = !1;
	hue = 0;
	saturation = .5;
	value = .5;
	contrast = .5;
	initialize() {
		this.useShadowFade = !1, this.shadowWidth = 0, this.useHsvControl = !1, this.useFaceShadowLimiter = !0, this.faceShadowLimitRange = 0, this.shadowTexWeight = 1, this.hue = 0, this.saturation = .5, this.value = .5, this.contrast = .5;
	}
}, Qn = class {
	transform = new Yn();
	characterDirectionalLightData = new Zn();
	shadowColor = {
		r: 1,
		g: 1,
		b: 1,
		a: 1
	};
	shadowThreshold = .40625;
	start() {
		this.characterDirectionalLightData.initialize();
	}
	update(e) {
		let t = this.transform.forward;
		e.setVector("_WorldSpaceLightPos0", t[0], t[1], t[2], 0), e.setVector("_SekaiDirectionalLight", t[0], t[1], t[2], 0), e.setColor("_SekaiShadowColor", this.shadowColor), e.setFloat("_SekaiShadowThreshold", this.shadowThreshold);
	}
}, M = 12, $n = (e) => [
	e.r,
	e.g,
	e.b,
	e.a
], er = class e {
	static intensityArray = Array(M).fill(0);
	static colorArray = Array.from({ length: M }, () => [
		0,
		0,
		0,
		0
	]);
	static specularColorArray = Array.from({ length: M }, () => [
		0,
		0,
		0,
		0
	]);
	static outlineColorArray = Array.from({ length: M }, () => [
		0,
		0,
		0,
		0
	]);
	static outlineBlendingArray = Array(M).fill(0);
	ambientColor = {
		r: .5,
		g: .5,
		b: .5,
		a: 1
	};
	intensity = 1;
	specularColor = {
		r: 1,
		g: 1,
		b: 1,
		a: 1
	};
	outlineColor = {
		r: 0,
		g: 0,
		b: 0,
		a: 1
	};
	outlineBlending = .5;
	formationId = 0;
	update(t) {
		let n = e;
		n.intensityArray[this.formationId] = this.intensity, n.colorArray[this.formationId] = $n(this.ambientColor), n.specularColorArray[this.formationId] = $n(this.specularColor), n.outlineColorArray[this.formationId] = $n(this.outlineColor), n.outlineBlendingArray[this.formationId] = this.outlineBlending, t.setFloatArray("_SekaiCharacterAmbientLightIntensityArray", n.intensityArray), t.setVectorArray("_SekaiCharacterAmbientLightColorArray", n.colorArray), t.setVectorArray("_SekaiCharacterSpecularColorArray", n.specularColorArray), t.setVectorArray("_SekaiCharacterOutlineColorArray", n.outlineColorArray), t.setFloatArray("_SekaiCharacterOutlineBlendingArray", n.outlineBlendingArray);
	}
}, tr = class e {
	static lightArray = Array.from({ length: M }, () => [
		0,
		0,
		0,
		0
	]);
	static colorArray = Array.from({ length: M }, () => [
		0,
		0,
		0,
		0
	]);
	static shadowColorArray = Array.from({ length: M }, () => [
		0,
		0,
		0,
		0
	]);
	static factorArray = Array.from({ length: M }, () => [
		0,
		0,
		0,
		0
	]);
	static shadowSharpnessArray = Array(M).fill(0);
	transform = new Yn();
	rimColor = {
		r: 1,
		g: 1,
		b: 1,
		a: 1
	};
	range = 1;
	edgeSmoothness = .0010000000474974513;
	emission = 0;
	directionMode = 0;
	rimDirectionVector = [
		-1,
		0,
		0
	];
	lightInfluence = 1;
	isUseShadowColor = !1;
	shadowRimColor = {
		r: 0,
		g: 0,
		b: 0,
		a: 1
	};
	shadowSharpness = .5;
	formationId = 0;
	mainCameraLocalToWorld = null;
	setup(e, t, n) {
		this.mainCameraLocalToWorld = t, this.formationId = e, this.range = n;
	}
	getRimLightDirection() {
		let e;
		if (this.directionMode === 1) {
			let t = this.mainCameraLocalToWorld;
			if (!t) throw Error("SekaiCharacterRimLight ScreenVector needs the main camera");
			let [n, r, i] = [
				-this.rimDirectionVector[0],
				-this.rimDirectionVector[1],
				-this.rimDirectionVector[2]
			], a = t[0] * n + t[4] * r + t[8] * i, o = t[1] * n + t[5] * r + t[9] * i, s = t[2] * n + t[6] * r + t[10] * i, c = Math.sqrt(s * s + (a * a + o * o));
			e = c <= 1e-5 ? [
				0,
				0,
				0
			] : [
				a / c,
				o / c,
				s / c
			];
		} else e = this.transform.forward;
		let t = Math.sqrt(e[2] * e[2] + (e[0] * e[0] + e[1] * e[1]));
		return t <= 1e-5 ? [
			0,
			0,
			0
		] : [
			e[0] / t,
			e[1] / t,
			e[2] / t
		];
	}
	update(t) {
		let n = e, r = this.getRimLightDirection();
		n.lightArray[this.formationId] = [
			r[0],
			r[1],
			r[2],
			0
		], n.colorArray[this.formationId] = $n(this.rimColor), n.shadowColorArray[this.formationId] = $n(this.isUseShadowColor ? this.shadowRimColor : this.rimColor), n.factorArray[this.formationId] = [
			this.range,
			this.emission,
			this.edgeSmoothness,
			Jn(this.lightInfluence)
		], n.shadowSharpnessArray[this.formationId] = this.shadowSharpness, t.setVectorArray("_SekaiRimLightArray", n.lightArray), t.setVectorArray("_SekaiRimLightColorArray", n.colorArray), t.setVectorArray("_SekaiShadowRimLightColorArray", n.shadowColorArray), t.setVectorArray("_SekaiRimLightFactor", n.factorArray), t.setFloatArray("_SekaiRimLightShadowSharpnessArray", n.shadowSharpnessArray);
	}
}, nr = class {
	transform = new Yn();
	outerColor = {
		r: 1,
		g: 1,
		b: 1,
		a: 1
	};
	radiusNear = 999;
	radiusFar = 1e3;
	update(e) {
		let t = this.transform.position;
		e.setVector("_SekaiGlobalSpotLightPos", t[0], t[1], t[2], 0), e.setColor("_SekaiGlobalSpotLightColor", this.outerColor), e.setFloat("_SekaiGlobalSpotLightRadiusNear", this.radiusNear * this.radiusNear), e.setFloat("_SekaiGlobalSpotLightRadiusFar", this.radiusFar * this.radiusFar);
	}
}, rr = class {
	maximumLOD = 2147483647;
	values = /* @__PURE__ */ new Map();
	version = 0;
	get revision() {
		return this.version;
	}
	setFloat(e, t) {
		this.set(e, t);
	}
	setInt(e, t) {
		this.set(e, Math.trunc(t));
	}
	setVector(e, t, n, r, i) {
		this.set(e, [
			t,
			n,
			r,
			i
		]);
	}
	setColor(e, t) {
		this.set(e, [
			t.r,
			t.g,
			t.b,
			t.a
		]);
	}
	setFloatArray(e, t) {
		this.set(e, Float32Array.from(t));
	}
	setVectorArray(e, t) {
		let n = new Float32Array(t.length * 4);
		t.forEach((e, t) => n.set(e, t * 4)), this.set(e, n);
	}
	setTexture(e, t) {
		this.set(e, t);
	}
	get(e) {
		return this.values.get(e);
	}
	set(e, t) {
		this.values.set(e, t), this.version++;
	}
}, ir = {
	DIRECTIONAL_LIGHT_ROTATION: [
		-15,
		50,
		0
	],
	CHARACTER_RIM_LIGHT_ROTATION: [
		20,
		-60,
		0
	],
	CHARACTER_RIM_LIGHT_COLOR: {
		r: .5,
		g: .5,
		b: .5,
		a: 1
	},
	CHARACTER_RIM_LIGHT_RANGE: 7,
	CHARACTER_AMBIENT_LIGHT_COLOR: {
		r: .5,
		g: .5,
		b: .5,
		a: 1
	}
}, ar = class {
	globals;
	settings = new Xn();
	directional = new Qn();
	ambient = new er();
	rim = new tr();
	spot = new nr();
	constructor(e = new rr()) {
		this.globals = e;
		let t = ir;
		this.settings.quality = 300, this.ambient.formationId = 0, this.rim.setup(0, null, t.CHARACTER_RIM_LIGHT_RANGE), this.rim.rimColor = { ...t.CHARACTER_RIM_LIGHT_COLOR }, this.rim.transform.setLocalEulerAngles(...t.CHARACTER_RIM_LIGHT_ROTATION), this.directional.transform.setLocalEulerAngles(...t.DIRECTIONAL_LIGHT_ROTATION), this.ambient.ambientColor = { ...t.CHARACTER_AMBIENT_LIGHT_COLOR }, this.directional.start();
	}
	setCameraRoot(e, t) {
		for (let n of [
			this.directional.transform,
			this.rim.transform,
			this.spot.transform
		]) n.parentRotation = e, n.position = t;
	}
	setRenderCamera(e) {
		this.rim.mainCameraLocalToWorld = e;
	}
	update() {
		this.settings.update(this.globals), this.directional.update(this.globals), this.ambient.update(this.globals), this.rim.update(this.globals), this.spot.update(this.globals);
	}
}, N = Math.fround;
function or(e, t) {
	return Number.isNaN(e) ? t : Number.isNaN(t) ? e : Math.min(e, t);
}
function sr(e) {
	return e < 0 ? 0 : or(e, 1);
}
var cr = [1920, 1080], lr = {
	viewerAnchoredX: -583,
	shadowAnchoredX: 35,
	shadowColor: [
		.26666668,
		.26666668,
		.4,
		.10196079
	],
	modelColor: [
		1,
		1,
		1,
		1
	]
}, ur = 10, dr = N(.001);
function fr(e, t) {
	let [n, r] = cr, i = N(t / e) >= N(r / n) ? 0 : 1, a = N(Math.log2(N(e / n))), o = N(2 ** N(a + N(N(N(Math.log2(N(t / r))) - a) * i))), s = N(e / o), c = N(t / o), l = c, u = N(N(s * .5) + lr.viewerAnchoredX), d = (e) => ({
		x: N(N(N(u + e) - N(l * .5)) * o),
		y: 0,
		width: N(l * o),
		height: N(l * o)
	});
	return {
		screenWidth: e,
		screenHeight: t,
		scaleFactor: o,
		contentWidth: s,
		contentHeight: c,
		modelTexture: d(0),
		shadowTexture: d(lr.shadowAnchoredX)
	};
}
var pr = {
	viewerSize: [759.55, 647.28],
	shadowAnchoredX: 35
};
function mr(e, t) {
	let n = t, r = n / pr.viewerSize[1], i = Math.round((e - n) * .5), a = (e) => ({
		x: i + e * r,
		y: 0,
		width: n,
		height: n
	});
	return {
		screenWidth: e,
		screenHeight: t,
		scaleFactor: r,
		contentWidth: e / r,
		contentHeight: pr.viewerSize[1],
		modelTexture: a(0),
		shadowTexture: a(pr.shadowAnchoredX)
	};
}
var hr = class {
	studio;
	pointerList = [];
	gestureData = {
		pointerCount: 0,
		prevPointerCount: 0,
		distance: 0,
		prevDistance: 0,
		deltaScale: 0,
		screenPosition: [[0, 0], [0, 0]],
		dragDelta: [[0, 0], [0, 0]]
	};
	currentPinchCenter = 0;
	prevTouchCount = 0;
	isZoomIncontinuous = !1;
	colliderState = "model";
	touches = /* @__PURE__ */ new Map();
	pointerData = /* @__PURE__ */ new Map();
	constructor(e) {
		this.studio = e;
	}
	touchBegan(e, t, n) {
		this.touches.set(e, {
			id: e,
			x: t,
			y: n,
			began: !0,
			ended: !1
		});
	}
	touchMoved(e, t, n) {
		let r = this.touches.get(e);
		!r || r.ended || (r.x = t, r.y = n);
	}
	touchEnded(e, t, n) {
		let r = this.touches.get(e);
		!r || r.ended || (r.x = t, r.y = n, r.ended = !0);
	}
	update(e, t) {
		for (let t of [...this.touches.values()]) {
			let n = !this.pointerData.has(t.id), r = this.pointerData.get(t.id) ?? {
				pointerId: t.id,
				position: [t.x, t.y],
				delta: [0, 0],
				pressPosition: [0, 0],
				pressedCollider: !1
			};
			this.pointerData.set(t.id, r);
			let i = n || t.began;
			r.delta = i ? [0, 0] : [N(t.x - r.position[0]), N(t.y - r.position[1])], r.position = [t.x, t.y], i && (r.pressPosition = [t.x, t.y], this.colliderContains(e, t.x, t.y) && (r.pressedCollider = !0, this.onPointerDown(), this.listenerPointerDown(r))), t.began = !1, t.ended && (r.pressedCollider && (this.onPointerUp(), this.listenerPointerUp(r)), this.pointerData.delete(t.id), this.touches.delete(t.id));
		}
		this.listenerUpdate(t, e.screenHeight);
	}
	get snapshot() {
		return {
			touchCount: this.pointerList.length,
			collider: this.colliderState,
			isZoomIncontinuous: this.isZoomIncontinuous,
			currentPinchCenter: this.currentPinchCenter
		};
	}
	colliderContains(e, t, n) {
		if (this.colliderState === "extended") return !0;
		let r = e.modelTexture, i = this.colliderState === "released" ? N(r.width * .5) : 0;
		return t >= r.x - i && t <= r.x + r.width + i && n >= r.y && n <= r.y + r.height;
	}
	onPointerDown() {
		this.colliderState = "extended";
	}
	onPointerUp() {
		this.colliderState = "released";
	}
	listenerPointerDown(e) {
		this.pointerList.length <= 1 && !this.pointerList.includes(e) && this.pointerList.push(e);
	}
	listenerPointerUp(e) {
		let t = this.pointerList.indexOf(e);
		t >= 0 && this.pointerList.splice(t, 1), this.pointerList.length <= 1 && this.onPinchScaleEnd();
	}
	listenerUpdate(e, t) {
		let n = this.gestureData;
		n.prevDistance = n.distance, n.prevPointerCount = n.pointerCount, n.pointerCount = Math.min(this.pointerList.length, 2);
		for (let e = 0; e < n.pointerCount; e++) n.screenPosition[e] = [...this.pointerList[e].position], n.dragDelta[e] = [...this.pointerList[e].delta];
		let r = this.pointerList.length;
		if (r >= 2) {
			let e = this.pointerList[0].position, r = this.pointerList[1].position, i = N(e[0] - r[0]), a = N(e[1] - r[1]), o = N(Math.sqrt(N(N(i * i) + N(a * a))));
			n.distance = o, n.prevPointerCount < 2 && (n.prevDistance = o), n.deltaScale = N(o - n.prevDistance), this.onPinchScale(t);
		} else if (r === 1) {
			n.deltaScale = 0, n.distance = 0;
			let t = this.pointerList[0], r = N(Math.sqrt(N(N(t.pressPosition[0] * t.pressPosition[0]) + N(t.pressPosition[1] * t.pressPosition[1])))), i = N(Math.sqrt(N(N(t.position[0] * t.position[0]) + N(t.position[1] * t.position[1]))));
			Math.abs(N(r - i)) > ur && this.onDrag(e);
		}
	}
	onDrag(e) {
		let t = this.gestureData;
		if (t.pointerCount > 1) return;
		let [n, r] = t.dragDelta[0];
		this.studio.rotate(N(n * N(-.33)), 0, e), this.studio.moveVertical(N(r * N(-.001)));
	}
	onPinchScale(e) {
		let t = this.gestureData.deltaScale;
		Math.abs(t) > .1 && this.updatePinch(-t, e);
	}
	updatePinch(e, t) {
		let n = this.pointerList.length;
		e < 0 && n !== this.prevTouchCount && this.studio.zoomDurationRatio > 0 ? (this.isZoomIncontinuous = !0, this.updatePinchCenter()) : e > 0 && this.studio.zoomDurationRatio < 1 && (this.isZoomIncontinuous = !1);
		let r = this.isZoomIncontinuous ? this.calculatePinchCenterY(t) : this.studio.zoomMoveValue;
		this.studio.zoom(N(dr * e), r, !1), this.prevTouchCount = this.pointerList.length;
	}
	updatePinchCenter() {
		let [e, t] = this.gestureData.screenPosition;
		this.currentPinchCenter = N(e[1] + N(N(t[1] - e[1]) * .5));
	}
	calculatePinchCenterY(e) {
		let t = this.studio.zoomMoveValue, n = sr(N(this.currentPinchCenter / e)), r = sr(N(this.studio.zoomDurationRatio * .5));
		return sr(N(t + N(N(n - t) * r)));
	}
	onPinchScaleEnd() {
		this.prevTouchCount = 0;
	}
}, gr = 2, _r = 2048;
function vr(e, t = _r) {
	let n = Math.max(1, Math.round(e)), r = Math.max(1, Math.min(t, n * gr));
	return {
		side: n,
		targetSide: r,
		footprint: r / n
	};
}
var yr = "\nin vec2 position;\nout vec2 vUv;\nvoid main() {\n  vUv = position * 0.5 + 0.5;\n  gl_Position = vec4(position, 0.0, 1.0);\n}", br = "\nprecision highp float;\nuniform sampler2D source;\nuniform vec2 texel;\nuniform float footprint;\nin vec2 vUv;\nout vec4 outColor;\nvoid main() {\n  vec2 d = texel * footprint * 0.25;\n  outColor = 0.25 * (\n    texture(source, vUv + vec2(-d.x, -d.y)) +\n    texture(source, vUv + vec2(d.x, -d.y)) +\n    texture(source, vUv + vec2(-d.x, d.y)) +\n    texture(source, vUv + vec2(d.x, d.y)));\n}";
function xr(e) {
	return new T.WebGLRenderTarget(1, 1, {
		format: T.RGBAFormat,
		type: T.UnsignedByteType,
		depthBuffer: e,
		stencilBuffer: e,
		generateMipmaps: !1,
		minFilter: T.LinearFilter,
		magFilter: T.LinearFilter,
		wrapS: T.ClampToEdgeWrapping,
		wrapT: T.ClampToEdgeWrapping,
		colorSpace: T.NoColorSpace
	});
}
var Sr = class {
	studioTarget = xr(!0);
	output = xr(!1);
	plan = null;
	material;
	scene = new T.Scene();
	camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	constructor() {
		this.material = new T.RawShaderMaterial({
			glslVersion: T.GLSL3,
			vertexShader: yr,
			fragmentShader: br,
			uniforms: {
				source: { value: this.studioTarget.texture },
				texel: { value: new T.Vector2(1, 1) },
				footprint: { value: 1 }
			},
			depthTest: !1,
			depthWrite: !1,
			blending: T.NoBlending
		});
		let e = new T.BufferGeometry();
		e.setAttribute("position", new T.Float32BufferAttribute([
			-1,
			-1,
			3,
			-1,
			-1,
			3
		], 2));
		let t = new T.Mesh(e, this.material);
		t.frustumCulled = !1, this.scene.add(t);
	}
	resize(e, t) {
		let n = vr(e, t);
		return this.plan?.targetSide !== n.targetSide && this.studioTarget.setSize(n.targetSide, n.targetSide), this.plan?.side !== n.side && this.output.setSize(n.side, n.side), this.plan = n, this.material.uniforms.texel.value.set(1 / n.targetSide, 1 / n.targetSide), this.material.uniforms.footprint.value = n.footprint, n;
	}
	downsample(e) {
		let t = e.autoClear;
		e.setRenderTarget(this.output), e.autoClear = !0, e.render(this.scene, this.camera), e.autoClear = t;
	}
	dispose() {
		this.studioTarget.dispose(), this.output.dispose(), this.material.dispose();
		for (let e of this.scene.children) e.geometry.dispose();
	}
}, Cr = ["all", "head_optional"];
function wr(e) {
	if (!Cr.includes(e)) throw Error(`part display must be one of ${Cr.map((e) => `"${e}"`).join(", ")}.`);
}
function Tr(e) {
	return !!e.userData?.pjskNativeUnityMesh && e.userData?.pjskPartKind === "Accessory";
}
function Er(e) {
	let t = [];
	return e.traverse((e) => {
		e.isMesh && Tr(e) && t.push(e);
	}), t;
}
function Dr(e) {
	let t = null;
	for (let n = e[0] ?? null; n; n = n.parent) if (n.userData?.pjskTransformPath === "optional") {
		t = n;
		break;
	}
	if (!t) return null;
	let n = (e) => {
		for (let n = e; n; n = n.parent) if (n === t) return !0;
		return !1;
	};
	for (let t of e) {
		if (!n(t)) return null;
		for (let e of t.skeleton?.bones ?? []) if (!n(e)) return null;
	}
	return t;
}
function Or(e) {
	let t = new T.Box3(), n = new T.Vector3();
	for (let r of e) {
		r.updateWorldMatrix(!0, !1);
		let e = r.geometry.getAttribute("position");
		if (e) for (let i = 0; i < e.count; i++) t.expandByPoint(r.getVertexPosition(i, n).applyMatrix4(r.matrixWorld));
	}
	if (t.isEmpty()) return null;
	let r = t.getBoundingSphere(new T.Sphere());
	return r.radius = Math.max(r.radius, .005), r;
}
var kr = 1.2;
function Ar(e, t, n, r, i, a = new T.Vector3()) {
	let o = T.MathUtils.degToRad(r) / 2, s = Math.atan(Math.tan(o) * (i > 0 ? i : 1)), c = t * kr / Math.sin(Math.min(o, s));
	return a.set(0, 0, c).applyAxisAngle(T.Object3D.DEFAULT_UP, T.MathUtils.degToRad(Number.isFinite(n) ? n : 0)).add(e), {
		target: e,
		position: a,
		distance: c
	};
}
var jr = class {
	group = new T.Group();
	detached = null;
	radius = 0;
	constructor() {
		this.group.name = "HeadOptionalStage";
	}
	get root() {
		return this.detached?.root ?? null;
	}
	detach(e) {
		this.reattach(), e.updateMatrixWorld(!0);
		let t = Er(e), n = Dr(t);
		if (!n?.parent) return !1;
		this.detached = {
			root: n,
			parent: n.parent,
			position: n.position.clone(),
			quaternion: n.quaternion.clone(),
			scale: n.scale.clone()
		}, this.group.position.set(0, 0, 0), this.group.quaternion.identity(), this.group.scale.set(1, 1, 1), this.group.updateMatrixWorld(!0), this.group.attach(n), this.group.updateMatrixWorld(!0);
		let r = Or(t);
		return r && (this.group.position.copy(r.center).negate(), this.group.updateMatrixWorld(!0)), this.radius = r?.radius ?? .1, !0;
	}
	reattach() {
		let e = this.detached;
		e && (this.detached = null, e.parent.add(e.root), e.root.position.copy(e.position), e.root.quaternion.copy(e.quaternion), e.root.scale.copy(e.scale), e.root.updateMatrixWorld(!0), this.group.position.set(0, 0, 0), this.radius = 0);
	}
};
//#endregion
//#region src/costume_shop/costumeShopViewerComposite.ts
function Mr(e) {
	return e.map((e) => Math.round(Math.min(Math.max(e, 0), 1) * 255));
}
function Nr() {
	return new T.WebGLRenderTarget(A.textureWidth, A.textureHeight, {
		format: T.RGBAFormat,
		type: T.UnsignedByteType,
		depthBuffer: !0,
		stencilBuffer: !0,
		generateMipmaps: !1,
		minFilter: T.LinearFilter,
		magFilter: T.LinearFilter,
		wrapS: T.RepeatWrapping,
		wrapT: T.RepeatWrapping,
		colorSpace: T.NoColorSpace
	});
}
var Pr = class {
	scene = new T.Scene();
	camera = new T.OrthographicCamera(0, 1, 1, 0, -1, 1);
	shadow;
	model;
	matrixVP = new T.Matrix4();
	constructor(e, t = !0) {
		let n = bn, r = on(an(n, 300), "Default"), i = n.programs[sn(r, []).program];
		if (!i) throw Error("UI/Default: program missing from the table");
		let a = (t, a) => {
			let o = new T.RawShaderMaterial({
				name: "UI/Default",
				glslVersion: T.GLSL3,
				vertexShader: Qt(i.vertex),
				fragmentShader: Qt(i.fragment),
				uniforms: {
					_ScreenParams: { value: new T.Vector4() },
					hlslcc_mtx4x4unity_ObjectToWorld: { value: new T.Matrix4().elements },
					hlslcc_mtx4x4glstate_matrix_projection: { value: this.matrixVP.elements },
					hlslcc_mtx4x4unity_MatrixVP: { value: this.matrixVP.elements },
					_Color: { value: new T.Vector4(1, 1, 1, 1) },
					_ClipRect: { value: new T.Vector4(-32767, -32767, 32767, 32767) },
					_MainTex_ST: { value: new T.Vector4(1, 1, 0, 0) },
					_UIMaskSoftnessX: { value: 0 },
					_UIMaskSoftnessY: { value: 0 },
					_TextureSampleAdd: { value: new T.Vector4(0, 0, 0, 0) },
					_MainTex: { value: e }
				}
			});
			vn(o, n, r, {
				float: (e) => e === "unity_GUIZTestMode" ? 8 : null,
				color: () => null
			});
			let s = new T.BufferGeometry(), c = new T.BufferAttribute(/* @__PURE__ */ new Float32Array(12), 3);
			s.setAttribute("in_POSITION0", c);
			let l = Mr(t);
			s.setAttribute("in_COLOR0", new T.BufferAttribute(new Uint8Array([
				...l,
				...l,
				...l,
				...l
			]), 4, !0)), s.setAttribute("in_TEXCOORD0", new T.BufferAttribute(new Float32Array([
				0,
				0,
				0,
				1,
				1,
				1,
				1,
				0
			]), 2)), s.setIndex([
				0,
				1,
				2,
				2,
				3,
				0
			]);
			let u = new T.Mesh(s, o);
			return u.frustumCulled = !1, u.renderOrder = a, this.scene.add(u), {
				mesh: u,
				positions: c,
				material: o
			};
		};
		this.shadow = a(lr.shadowColor, 0), this.shadow.mesh.visible = t, this.model = a(lr.modelColor, 1);
	}
	render(e, t, n, r = !0, i = null) {
		let { screenWidth: a, screenHeight: o } = t;
		this.matrixVP.makeOrthographic(0, a, o, 0, -1, 1);
		for (let [e, n] of [[this.shadow, t.shadowTexture], [this.model, t.modelTexture]]) Fr(e.positions, n), e.material.uniforms._ScreenParams.value.set(a, o, 1 + 1 / a, 1 + 1 / o), e.material.uniformsNeedUpdate = !0;
		this.scene.background = n, e.setRenderTarget(i);
		let s = e.autoClear;
		e.autoClear = r, e.render(this.scene, this.camera), e.autoClear = s;
	}
	dispose() {
		for (let e of [this.shadow, this.model]) e.mesh.geometry.dispose(), e.material.dispose();
	}
};
function Fr(e, t) {
	let n = t.x, r = t.y, i = t.x + t.width, a = t.y + t.height;
	e.array.set([
		n,
		r,
		0,
		n,
		a,
		0,
		i,
		a,
		0,
		i,
		r,
		0
	]), e.needsUpdate = !0;
}
//#endregion
//#region src/engine/official/characterModelMaterials.ts
function Ir(e) {
	let t = e.toLowerCase();
	return t === "mtl_chr_00" ? 0 : t === "mtl_chr_eye_00" ? 1 : t === "mtl_chr_eyebrow_00" ? 2 : t === "mtl_chr_eyelash_00" ? 3 : t === "mtl_chr_ehl_00" ? 4 : t === "mtl_chr_hair_00" ? 5 : /mtl_bdy_[0-9]+/.test(t) ? 6 : /mtl_chr_acc_[0-9]+/.test(t) ? 7 : 8;
}
function Lr(e, t) {
	let n = {
		renderQueue: 2e3,
		baseStencil: {
			stencilRef: 0,
			readMask: 255,
			writeMask: 255,
			comp: 8,
			pass: 2,
			fail: 0,
			zFail: 0
		},
		overlayStencil: {
			stencilRef: 0,
			readMask: 255,
			writeMask: 255,
			comp: 0,
			pass: 0,
			fail: 0,
			zFail: 0
		}
	};
	switch (e) {
		case 1:
		case 2:
		case 3: {
			let r = 1 << t >>> 0;
			n.renderQueue = e === 1 ? 2002 : 2001, n.baseStencil.stencilRef = 255, n.baseStencil.writeMask = r, n.overlayStencil = {
				stencilRef: r,
				readMask: r,
				writeMask: r,
				comp: 3,
				pass: 1,
				fail: 0,
				zFail: 0
			};
			break;
		}
		case 5:
			n.renderQueue = 2451, n.baseStencil.writeMask = ~(1 << t) & 255;
			break;
	}
	return n;
}
var Rr = (e) => e | 0;
function zr(e) {
	let [t, n, r, i] = e, a = 2 * (i * t - n * r), o = Math.max(-1, Math.min(1, a)), s = Math.asin(o), c, l;
	Math.abs(o) < .9999999 ? (c = Math.atan2(2 * (i * n + t * r), 1 - 2 * (t * t + n * n)), l = Math.atan2(2 * (i * r + t * n), 1 - 2 * (t * t + r * r))) : (c = Math.atan2(-2 * (t * r - i * n), 1 - 2 * (n * n + r * r)), l = 0);
	let u = (e) => {
		let t = e * 180 / Math.PI;
		return t < 0 ? t + 360 : t >= 360 ? t - 360 : t;
	};
	return [
		u(s),
		u(c),
		u(l)
	];
}
function Br(e, t) {
	let n = Math.sqrt(e * e + t * t);
	return n > 1e-5 ? [e / n, t / n] : [0, 0];
}
var Vr = class {
	head;
	renderers;
	face;
	acc;
	rendererFormationId = 0;
	stencilFormationId = -1;
	directionalLightRotation = null;
	characterDirectionalLightData = null;
	characterAction = [];
	skin = null;
	constructor(e, t) {
		this.head = t, this.renderers = e, this.face = [...e].reverse().find((e) => e.gameObjectName === "Face"), this.acc = [...e].reverse().find((e) => e.gameObjectName === "Acc");
	}
	*allMaterials() {
		for (let e of this.renderers) for (let t of e.materials) yield t;
	}
	setupRenderQueueAndStencil() {
		for (let { state: e, type: t } of this.allMaterials()) {
			let n = Lr(t, this.stencilFormationId >= 0 ? this.stencilFormationId : this.rendererFormationId);
			e.renderQueue = Rr(n.renderQueue);
			let r = n.baseStencil;
			e.setInt("_Stencil", Rr(r.stencilRef)), e.setInt("_ReadMask", Rr(r.readMask)), e.setInt("_WriteMask", Rr(r.writeMask)), e.setInt("_StencilComp", r.comp), e.setInt("_StencilOp", r.pass), e.setInt("_StencilFail", r.fail), e.setInt("_StencilZFail", r.zFail);
			let i = n.overlayStencil;
			e.setInt("_EyelashStencil", Rr(i.stencilRef)), e.setInt("_EyelashReadMask", Rr(i.readMask)), e.setInt("_EyelashWriteMask", Rr(i.writeMask)), e.setInt("_EyelashStencilComp", i.comp), e.setInt("_EyelashStencilOp", i.pass), e.setInt("_EyelashStencilFail", i.fail), e.setInt("_EyelashStencilZFail", i.zFail);
		}
	}
	setupFormation(e) {
		this.rendererFormationId = e;
		for (let { state: e } of this.allMaterials()) e.setInt("_CharacterId", this.rendererFormationId);
		this.setupRenderQueueAndStencil();
	}
	setupDirectionalLight(e, t) {
		this.directionalLightRotation = e, this.characterDirectionalLightData = t, this.characterAction.length === 0 && this.characterAction.push(() => this.setupFaceShadowAction());
	}
	addCharacterAction(e) {
		this.characterAction.push(e);
	}
	updateReflection() {
		for (let { state: e } of this.allMaterials()) e.setInt("_CharacterReflectionOff", 0);
	}
	setupDitherTexture(e) {
		for (let { state: t } of this.allMaterials()) t.setTexture("_DitherTex", e);
	}
	setupAccessoryMaterial() {
		if (!(!this.acc || this.acc.materials.length === 0)) for (let { state: e } of this.acc.materials) e.hasFloat("_IsAccessory") && e.setFloat("_IsAccessory", 1);
	}
	setupSkin(e, t, n) {
		this.skin = [
			e,
			t,
			n
		];
		for (let { state: r } of this.allMaterials()) r.setColor("_DefaultSkinColor", e), r.setColor("_Shadow1SkinColor", t), r.setColor("_Shadow2SkinColor", n);
	}
	update() {
		this.updateEyelashData(), this.updateCharacterMaterialParameters();
		for (let e of this.characterAction) e();
	}
	updateEyelashData() {
		let e = this.head();
		if (!e || !this.face) return;
		let t = qn(e.rotation);
		for (let { state: e } of this.face.materials) e.setVector("_FaceFront", t[0], t[1], t[2], 0);
	}
	updateCharacterMaterialParameters() {
		let e = this.characterDirectionalLightData;
		if (e) for (let { state: t } of this.allMaterials()) if (t.setFloat("_ShadowTexWeight", e.shadowTexWeight), e.useShadowFade ? (t.setInt("_FadeMode", e.fade), t.setFloat("_ShadowWidth", e.shadowWidth)) : t.setFloat("_ShadowWidth", 0), e.useHsvControl) {
			let n = Math.fround(e.hue * Math.fround(Math.PI)), r = Math.fround(n + n);
			t.setFloat("_HueSinAngle", Math.sin(r)), t.setFloat("_HueCosAngle", Math.cos(r)), t.setFloat("_Saturation", e.saturation), t.setFloat("_Value", e.value), t.setFloat("_Contrast", e.contrast);
		} else t.setFloat("_HueSinAngle", 0), t.setFloat("_HueCosAngle", 1), t.setFloat("_Saturation", .5), t.setFloat("_Value", .5), t.setFloat("_Contrast", .5);
	}
	setupFaceShadowAction() {
		let e = this.head(), t = this.characterDirectionalLightData;
		if (!e || !t || !this.directionalLightRotation || !this.face) return;
		let n = Kn(e.rotation, [
			0,
			1,
			0
		]), r = Br(-n[0], -n[2]), i = zr(e.rotation)[1], a = this.directionalLightRotation(), o = qn(a), s = Br(o[0], o[2]), c = zr(a)[1], l = Math.fround(Math.abs(Math.abs(c - i) - 180) / -180 + 1), u = r[0] * s[0] + r[1] * s[1];
		for (let { state: e } of this.face.materials) t.useFaceShadowLimiter ? e.enableKeyword("_FACE_SHADOW_RANGE_LIMIT") : e.disableKeyword("_FACE_SHADOW_RANGE_LIMIT"), e.setFloat("_RangeLimit", t.faceShadowLimitRange), e.setVector("_HeadDotDirectionalLightValues", u, l, 0, 0);
	}
	get skinColors() {
		return this.skin;
	}
}, Hr = new Uint8Array([
	165,
	105,
	150,
	90,
	45,
	225,
	30,
	210,
	135,
	75,
	180,
	120,
	15,
	195,
	60,
	240
]), Ur = null;
function Wr() {
	if (!Ur) {
		let e = new T.DataTexture(Hr, 4, 4, T.RedFormat, T.UnsignedByteType);
		e.name = "BayerMatrix", e.magFilter = T.NearestFilter, e.minFilter = T.NearestFilter, e.wrapS = T.RepeatWrapping, e.wrapT = T.RepeatWrapping, e.generateMipmaps = !1, e.flipY = !1, e.unpackAlignment = 1, e.colorSpace = T.NoColorSpace, e.needsUpdate = !0, Ur = e;
	}
	return Ur;
}
var Gr = {
	white: [
		255,
		255,
		255,
		255
	],
	black: [
		0,
		0,
		0,
		0
	],
	gray: [
		128,
		128,
		128,
		128
	],
	grey: [
		128,
		128,
		128,
		128
	],
	bump: [
		128,
		128,
		255,
		128
	],
	red: [
		255,
		0,
		0,
		0
	]
}, Kr = /* @__PURE__ */ new Map();
function qr(e) {
	let t = (e || "gray").toLowerCase(), n = Gr[t];
	if (!n) throw Error(`unknown Unity default texture "${e}"`);
	let r = Kr.get(t);
	return r || (r = new T.DataTexture(new Uint8Array(n), 1, 1, T.RGBAFormat, T.UnsignedByteType), r.name = `unity_default_${t}`, r.magFilter = T.NearestFilter, r.minFilter = T.NearestFilter, r.generateMipmaps = !1, r.colorSpace = T.NoColorSpace, r.needsUpdate = !0, Kr.set(t, r)), r;
}
//#endregion
//#region src/engine/official/officialCharacterRenderer.ts
var Jr = [
	{
		name: "OpaqueForward",
		lightMode: "SRPDEFAULTUNLIT",
		queue: [0, 2500],
		opaqueSort: !0
	},
	{
		name: "OpaqueOutline",
		lightMode: "SEKAIOUTLINE",
		queue: [0, 2500],
		opaqueSort: !0
	},
	{
		name: "TransparentForward",
		lightMode: "SRPDEFAULTUNLIT",
		queue: [2501, 5e3],
		opaqueSort: !1
	},
	{
		name: "Eyelash",
		lightMode: "SEKAIEYELASH",
		queue: [2001, 2450],
		opaqueSort: !0
	}
], Yr = new T.Matrix4().makeScale(-1, 1, 1);
function Xr(e) {
	return (e.tags.LIGHTMODE ?? e.tags.LightMode ?? "SRPDefaultUnlit").toUpperCase();
}
var Zr = new T.MeshBasicMaterial({ visible: !1 }), Qr = /* @__PURE__ */ new WeakMap();
function $r(e, t) {
	let n = Qr.get(e);
	if (!n) {
		let r = e.getAttribute("position").count, i = Math.min(r, 4096), a = Math.ceil(r / i), o = new Float32Array(i * a * t.length * 4);
		t.forEach((e, t) => {
			for (let n = 0; n < r; n++) {
				let r = (t * i * a + n) * 4;
				o[r] = e.getX(n), o[r + 1] = e.getY(n), o[r + 2] = e.getZ(n);
			}
		}), n = new T.DataArrayTexture(o, i, a, t.length), n.format = T.RGBAFormat, n.type = T.FloatType, n.magFilter = T.NearestFilter, n.minFilter = T.NearestFilter, n.needsUpdate = !0, Qr.set(e, n);
	}
	return n;
}
var ei = class {
	sources;
	globals;
	root = new T.Group();
	items = [];
	sourceFilter = null;
	scratch = {
		objectToWorld: new T.Matrix4(),
		worldToObject: new T.Matrix4(),
		objectFromMesh: new T.Matrix4(),
		view: new T.Matrix4(),
		viewProjection: new T.Matrix4(),
		camera: new T.Vector3(),
		center: new T.Vector3(),
		box: new T.Box3(),
		viewport: new T.Vector4()
	};
	constructor(e, t) {
		this.sources = e, this.globals = t;
		let n = 0;
		for (let r of e) {
			for (let e of r.slots) {
				let i = an(e.state.table, t.maximumLOD);
				for (let t of i.passes) {
					let i = Xr(t);
					Jr.forEach((a, o) => {
						if (a.lightMode !== i || t.variants.length === 0) return;
						let s = this.createItem(r, e.slotIndex, e.state, t, o, n++);
						this.items.push(s);
					});
				}
			}
			let e = r.mesh.material;
			r.mesh.material = Array.isArray(e) ? e.map(() => Zr) : Zr;
		}
	}
	createItem(e, t, n, r, i, a) {
		let o = this.buildPassMaterial(e, n, r), s = e.mesh.geometry, c = s.groups.length ? s.groups.map((e) => e.materialIndex === t ? o.material : Zr) : [o.material], l;
		if (e.mesh.isSkinnedMesh) {
			let t = e.mesh, n = new T.SkinnedMesh(s, c);
			n.bindMode = t.bindMode, n.bind(t.skeleton, t.bindMatrix), l = n;
		} else l = new T.Mesh(s, c);
		l.name = `${e.mesh.name}#${t}:${r.name}`, l.matrixAutoUpdate = !1, l.frustumCulled = !1, l.morphTargetInfluences = e.mesh.morphTargetInfluences, l.morphTargetDictionary = e.mesh.morphTargetDictionary, e.mesh.add(l);
		let u = {
			object: l,
			feature: i,
			state: n,
			pass: r,
			passMaterial: o,
			keywordKey: [...n.enabledKeywords].sort().join(" "),
			source: e,
			slotIndex: t,
			creation: a
		};
		return l.onBeforeRender = (e, t, n) => this.feedUniforms(e, n, u), u;
	}
	buildPassMaterial(e, t, n) {
		let r = e.mesh.geometry, i = r.morphAttributes.tangent, a = r.morphAttributes.position?.length ? {
			count: r.morphAttributes.position.length,
			stride: 1 + +!!r.morphAttributes.normal + +!!r.morphAttributes.color,
			normals: !!r.morphAttributes.normal,
			tangents: !!i?.length
		} : null;
		if (r.morphAttributes.color) throw Error(`${e.mesh.name}: blend-shape vertex colors are not supported`);
		let o = yn(t.table, n, t.enabledKeywords, {
			skinning: !!e.mesh.isSkinnedMesh,
			morphTargets: a
		}, {
			float: (e) => t.getFloat(e),
			color: (e) => t.getColor(e)
		}), s = o.material.uniforms;
		if (i?.length && o.material.vertexShader.includes("harukiMorphTangentTexture")) {
			let e = $r(r, i);
			s.harukiMorphTangentTexture = { value: e }, s.harukiMorphTangentTextureSize = { value: new T.Vector2(e.image.width, e.image.height) };
		}
		return o;
	}
	setSourceFilter(e) {
		this.sourceFilter = e;
	}
	prepare(e) {
		e.getWorldPosition(this.scratch.camera);
		for (let e of this.items) {
			let t = [...e.state.enabledKeywords].sort().join(" ");
			if (t !== e.keywordKey) {
				let n = e.passMaterial.material;
				e.passMaterial = this.buildPassMaterial(e.source, e.state, e.pass);
				let r = e.object.material;
				for (let t = 0; t < r.length; t++) r[t] === n && (r[t] = e.passMaterial.material);
				n.dispose(), e.keywordKey = t;
			}
		}
		let t = /* @__PURE__ */ new Map();
		for (let e of this.items) {
			let n = e.source.mesh.geometry;
			n.boundingBox || n.computeBoundingBox(), this.scratch.box.copy(n.boundingBox).applyMatrix4(e.source.mesh.matrixWorld), this.scratch.box.getCenter(this.scratch.center), t.set(e, this.scratch.center.distanceToSquared(this.scratch.camera));
		}
		let n = [...this.items].sort((e, n) => {
			if (e.feature !== n.feature) return e.feature - n.feature;
			if (e.state.renderQueue !== n.state.renderQueue) return e.state.renderQueue - n.state.renderQueue;
			let r = Jr[e.feature].opaqueSort, i = (t.get(e) ?? 0) - (t.get(n) ?? 0);
			return i === 0 ? e.creation - n.creation : r ? i : -i;
		}), r = this.sourceFilter;
		n.forEach((e, t) => {
			let n = Jr[e.feature], i = e.state.renderQueue;
			e.object.visible = i >= n.queue[0] && i <= n.queue[1] && (r === null || r(e.source)), e.object.renderOrder = t;
		});
	}
	feedUniforms(e, t, n) {
		let r = this.scratch, i = n.passMaterial.material, a = i.uniforms, o = n.source, s = (o.rootBone ?? o.mesh).matrixWorld;
		r.objectToWorld.multiplyMatrices(Yr, s).multiply(Yr), r.worldToObject.copy(r.objectToWorld).invert(), r.objectFromMesh.copy(s).invert().premultiply(Yr).multiply(o.mesh.matrixWorld), a.harukiUnityObjectFromMesh.value.copy(r.objectFromMesh), a.harukiHasVertexColor.value = +!!o.mesh.geometry.getAttribute("color"), r.view.multiplyMatrices(t.matrixWorldInverse, Yr), r.viewProjection.multiplyMatrices(t.projectionMatrix, r.view), t.getWorldPosition(r.camera), e.getViewport(r.viewport);
		let c = t, l = c.near ?? .1, u = c.far ?? 1e3, d = r.viewport.z, f = r.viewport.w;
		for (let e of n.passMaterial.uniforms) this.assign(a[e.name], e, n.state, {
			hlslcc_mtx4x4unity_ObjectToWorld: r.objectToWorld.elements,
			hlslcc_mtx4x4unity_WorldToObject: r.worldToObject.elements,
			hlslcc_mtx4x4unity_MatrixV: r.view.elements,
			hlslcc_mtx4x4unity_MatrixVP: r.viewProjection.elements,
			_WorldSpaceCameraPos: [
				-r.camera.x,
				r.camera.y,
				r.camera.z
			],
			_ProjectionParams: [
				1,
				l,
				u,
				1 / u
			],
			_ScreenParams: [
				d,
				f,
				1 + 1 / d,
				1 + 1 / f
			],
			_ZBufferParams: [
				1 - u / l,
				u / l,
				(1 - u / l) / u,
				u / l / u
			],
			unity_OrthoParams: [
				0,
				0,
				0,
				+!!t.isOrthographicCamera
			],
			_GlobalMipBias: [0, 1]
		});
		i.uniformsNeedUpdate = !0;
	}
	assign(e, t, n, r) {
		if (!e) return;
		let i = t.name, a = r[i];
		if (a) {
			ti(e, t, a);
			return;
		}
		if (t.type.startsWith("sampler")) {
			let t = n.getTexture(i), r = this.globals.get(i);
			e.value = t ? t.texture ?? qr(t.defaultName) : r instanceof T.Texture ? r : qr("gray");
			return;
		}
		if (i.endsWith("_ST")) {
			let r = n.getTexture(i.slice(0, -3));
			if (r) {
				ti(e, t, r.scaleOffset);
				return;
			}
		}
		let o = n.getFloat(i);
		if (o !== null && !t.arraySize) {
			ti(e, t, [o]);
			return;
		}
		let s = n.getColor(i);
		if (s && !t.arraySize) {
			ti(e, t, s);
			return;
		}
		let c = this.globals.get(i);
		c !== void 0 && !(c instanceof T.Texture) && ti(e, t, typeof c == "number" ? [c] : c);
	}
	collectTextures(e) {
		for (let t of this.items) t.state.collectTextures(e);
	}
	dispose() {
		for (let e of this.items) e.object.removeFromParent(), e.passMaterial.material.dispose();
		this.items.length = 0;
	}
};
function ti(e, t, n) {
	let r = e.value;
	if (typeof r == "number") {
		e.value = t.type === "int" ? Math.trunc(n[0] ?? 0) : n[0] ?? 0;
		return;
	}
	if (r instanceof Float32Array || r instanceof Int32Array) {
		let e = Math.min(r.length, n.length);
		for (let i = 0; i < e; i++) r[i] = t.type.startsWith("i") ? Math.trunc(n[i]) : n[i];
		return;
	}
	r instanceof T.Vector4 ? r.set(n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n[3] ?? 0) : r instanceof T.Vector3 ? r.set(n[0] ?? 0, n[1] ?? 0, n[2] ?? 0) : r instanceof T.Vector2 && r.set(n[0] ?? 0, n[1] ?? 0);
}
//#endregion
//#region src/engine/official/officialMaterialState.ts
var ni = class {
	table;
	name;
	renderQueue;
	floats = /* @__PURE__ */ new Map();
	colors = /* @__PURE__ */ new Map();
	textures = /* @__PURE__ */ new Map();
	keywords = /* @__PURE__ */ new Set();
	version = 0;
	constructor(e, t, n, r) {
		this.table = e, this.name = t, this.renderQueue = n && n.customRenderQueue >= 0 ? n.customRenderQueue : ri(e);
		for (let t of e.properties) Array.isArray(t.default) ? this.colors.set(t.name, t.default.slice(0, 4)) : typeof t.default == "number" ? this.floats.set(t.name, t.default) : this.textures.set(t.name, {
			texture: null,
			scaleOffset: [
				1,
				1,
				0,
				0
			],
			defaultName: t.default.name
		});
		for (let e of n?.floatProperties ?? []) this.floats.set(e.name, e.value);
		for (let e of n?.intProperties ?? []) this.floats.set(e.name, e.value);
		for (let e of n?.colorProperties ?? []) this.colors.set(e.name, [
			e.r,
			e.g,
			e.b,
			e.a
		]);
		for (let e of n?.textureProperties ?? []) this.textures.set(e.name, {
			texture: r(e.name),
			scaleOffset: [
				e.scaleX,
				e.scaleY,
				e.offsetX,
				e.offsetY
			],
			defaultName: this.textures.get(e.name)?.defaultName ?? "gray"
		});
		for (let e of [...n?.validKeywords ?? [], ...n?.invalidKeywords ?? []]) this.keywords.add(e);
	}
	get revision() {
		return this.version;
	}
	get enabledKeywords() {
		return this.keywords;
	}
	hasFloat(e) {
		return this.floats.has(e);
	}
	getFloat(e) {
		return this.floats.get(e) ?? null;
	}
	getColor(e) {
		return this.colors.get(e) ?? null;
	}
	getTexture(e) {
		return this.textures.get(e) ?? null;
	}
	collectTextures(e) {
		for (let { texture: t } of this.textures.values()) t && e.add(t);
	}
	setFloat(e, t) {
		this.floats.set(e, Math.fround(t)), this.version++;
	}
	setInt(e, t) {
		this.setFloat(e, Math.trunc(t));
	}
	setColor(e, t) {
		this.colors.set(e, [
			t.r,
			t.g,
			t.b,
			t.a
		]), this.version++;
	}
	setVector(e, t, n, r, i) {
		this.colors.set(e, [
			t,
			n,
			r,
			i
		]), this.version++;
	}
	setTexture(e, t) {
		let n = this.textures.get(e);
		this.textures.set(e, {
			texture: t,
			scaleOffset: n ? n.scaleOffset : [
				1,
				1,
				0,
				0
			],
			defaultName: n?.defaultName ?? "gray"
		}), this.version++;
	}
	setTextureOffset(e, t, n) {
		let r = this.textures.get(e);
		if (!r) throw Error(`${this.name}: no texture property ${e}`);
		r.scaleOffset = [
			r.scaleOffset[0],
			r.scaleOffset[1],
			t,
			n
		], this.version++;
	}
	enableKeyword(e) {
		this.keywords.has(e) || (this.keywords.add(e), this.version++);
	}
	disableKeyword(e) {
		this.keywords.delete(e) && this.version++;
	}
};
function ri(e) {
	let t = e.subShaders[0]?.tags.QUEUE ?? e.subShaders[0]?.tags.Queue;
	if (!t) return 2e3;
	let n = /^(Background|Geometry|AlphaTest|Transparent|Overlay)([+-]\d+)?$/i.exec(t);
	if (!n) throw Error(`${e.shader}: unknown Queue tag ${t}`);
	return {
		background: 1e3,
		geometry: 2e3,
		alphatest: 2450,
		transparent: 3e3,
		overlay: 4e3
	}[n[1].toLowerCase()] + (n[2] ? Number(n[2]) : 0);
}
//#endregion
//#region src/engine/official/sekaiCharacterEye.ts
function ii(e) {
	if (e.tileX !== 0 && e.tileY !== 0) {
		let t = Math.trunc(e.sample % e.tileX), n = Math.trunc(e.sample / e.tileY);
		return [Math.fround(t / e.tileX), Math.fround(1 - Math.fround(n / e.tileY))];
	}
	return [0, 0];
}
var ai = ["BS_eye.eye_close", "BS_eye.eye_wink_L"], oi = ["BS_eye.eye_close", "BS_eye.eye_wink_R"];
function si(e) {
	return !Number.isInteger(e) || e < 1 || e > 31 ? null : e === 14 ? {
		left: [],
		right: []
	} : e === 22 ? {
		left: ["BS_eye.eye_close"],
		right: ["BS_eye.eye_close"]
	} : {
		left: [...ai],
		right: [...oi]
	};
}
var ci = "Sekai/Live/Character/Eye-Base", li = "Sekai/Live/Character/Eye-Highlight", ui = class {
	lightInfluence;
	lightInfluenceForEyeHighlight;
	lightInfluenceShaderParam = 1;
	lightInfluenceForEyeHighlightShaderParam = 1;
	tintColor;
	emissionColor;
	baseTiling;
	highlightTiling;
	leftEyeCloseBlendShapeValue = 0;
	rightEyeCloseBlendShapeValue = 0;
	baseMaterial = null;
	highlightMaterial = null;
	eyelashMaterial = null;
	blendShapeIndexTable = null;
	eyeRenderer = null;
	characterEyeActions = [];
	updateError = null;
	constructor(e) {
		this.lightInfluence = e.lightInfluence, this.lightInfluenceForEyeHighlight = e.lightInfluenceForEyeHighlight, this.tintColor = e.tintColor, this.emissionColor = e.emissionColor, this.baseTiling = e.baseTiling, this.highlightTiling = e.highlightTiling;
	}
	setup(e, t, n) {
		let r = si(t);
		r && (this.blendShapeIndexTable = {
			leftEyeClose: r.left.map((t) => e.blendShapeIndex(t)),
			rightEyeClose: r.right.map((t) => e.blendShapeIndex(t))
		}, this.eyeRenderer = e, this.getMaterials(e), this.lightInfluence = 1, this.lightInfluenceForEyeHighlight = 1, (n === "MusicVideo" || n === "Gacha") && this.characterEyeActions.push(() => this.updateLightInfluenceShaderParams()));
	}
	getMaterials(e) {
		for (let t of e.materials) t && (this.eyelashMaterial === null && t.name.includes("Eyelash") && (this.eyelashMaterial = t.state), t.shader === ci ? this.baseMaterial = t.state : t.shader === li && (this.highlightMaterial = t.state));
	}
	update() {
		this.updateError = null, this.getBlendShapeValue();
		let e = this.require(this.baseMaterial, "baseMaterial");
		if (!e) return;
		e.setTextureOffset("_MainTex", ...ii(this.baseTiling));
		let t = this.require(this.highlightMaterial, "highlightMaterial");
		if (!t) return;
		t.setTextureOffset("_MainTex", ...ii(this.highlightTiling)), e.setColor("_TintColor", this.tintColor), t.setColor("_TintColor", this.tintColor), t.setColor("_EmissionColor", this.emissionColor);
		let n = +(this.leftEyeCloseBlendShapeValue >= Math.fround(99.9)), r = +(this.rightEyeCloseBlendShapeValue >= Math.fround(99.9));
		e.setInt("_IsLeftEyeClose", n), t.setInt("_IsLeftEyeClose", n);
		let i = this.require(this.eyelashMaterial, "eyelashMaterial");
		if (i) {
			i.setInt("_IsLeftEyeClose", n), e.setInt("_IsRightEyeClose", r), t.setInt("_IsRightEyeClose", r), i.setInt("_IsRightEyeClose", r);
			for (let e of this.characterEyeActions) e();
			e.setFloat("_LightInfluence", this.lightInfluenceShaderParam), t.setFloat("_LightInfluenceForEyeHighlight", this.lightInfluenceForEyeHighlightShaderParam);
		}
	}
	require(e, t) {
		return e || (this.updateError = `SekaiCharacterEye.Update: ${t} is null (NullReferenceException)`), e;
	}
	getBlendShapeValue() {
		let e = this.blendShapeIndexTable, t = this.eyeRenderer;
		if (!(!e || !t)) {
			this.leftEyeCloseBlendShapeValue = 0, this.rightEyeCloseBlendShapeValue = 0;
			for (let n of e.leftEyeClose) {
				let e = t.blendShapeWeight(n);
				this.leftEyeCloseBlendShapeValue < e && (this.leftEyeCloseBlendShapeValue = e);
			}
			for (let n of e.rightEyeClose) {
				let e = t.blendShapeWeight(n);
				this.rightEyeCloseBlendShapeValue < e && (this.rightEyeCloseBlendShapeValue = e);
			}
		}
	}
	updateLightInfluenceShaderParams() {
		this.lightInfluenceShaderParam = this.lightInfluence, this.lightInfluenceForEyeHighlightShaderParam = this.lightInfluenceForEyeHighlight;
	}
}, di = class {
	serialized;
	rendererMaterials;
	headTransform = null;
	materials = [];
	point = new T.Vector3();
	constructor(e, t) {
		this.serialized = e, this.rendererMaterials = t;
	}
	setup(e, t) {
		this.headTransform = e, this.materials = this.rendererMaterials();
		for (let e of this.materials) t ? (e.enableKeyword("_HAIR_SHADOW"), e.enableKeyword("_LAMBERT")) : (e.disableKeyword("_HAIR_SHADOW"), e.disableKeyword("_LAMBERT"));
	}
	onUpdate() {
		let e = this.headTransform?.();
		if (!e) return;
		let [t, n, r] = this.serialized.offset;
		e.updateWorldMatrix(!0, !1);
		let i = this.point.set(-t, n, r).applyMatrix4(e.matrixWorld);
		for (let e of this.materials) e.setVector("_HeadPosition", -i.x, i.y, i.z, 0);
	}
};
function fi(e) {
	let t = ((e ?? {}).characterControllers ?? {}).hair;
	if (!t) return null;
	let n = t.offset, r = t.gameObject?.transformPathId;
	if (!n || typeof r != "number") throw Error("characterControllers.hair has no offset / GameObject transform");
	return {
		offset: [
			n.x,
			n.y,
			n.z
		],
		rendererTransformPathId: r
	};
}
//#endregion
//#region src/engine/official/installOfficialCharacter.ts
var pi = {
	"-1686991803859250934": "Sekai/Live/Character/Toon-v3",
	"7767892853644477195": "Sekai/Live/Character/Toon",
	"-6807573587472322990": "Sekai/Live/Accessory/Toon",
	"8569198743089531179": "Sekai/Live/Character/Eye-Base",
	"9183286861755933747": "Sekai/Live/Character/Eye-Highlight",
	"386020542970438533": "Sekai/Live/Character/Toon-v3",
	"-6530960266454228934": "Sekai/Live/Character/Toon-v3"
}, mi = {
	"Sekai/Live/Character/Toon-v3": () => import("./Sekai_Live_Character_Toon-v3-XGZIb5UQ.js"),
	"Sekai/Live/Character/Toon": () => import("./Sekai_Live_Character_Toon-Dm8eHoZX.js"),
	"Sekai/Live/Accessory/Toon": () => import("./Sekai_Live_Accessory_Toon-LzVE9cS0.js"),
	"Sekai/Live/Character/Eye-Base": () => import("./Sekai_Live_Character_Eye-Base-DLHDyaOn.js"),
	"Sekai/Live/Character/Eye-Highlight": () => import("./Sekai_Live_Character_Eye-Highlight-B3sbvzqR.js")
}, hi = /* @__PURE__ */ new Map();
function gi(e) {
	let t = hi.get(e);
	if (!t) {
		let n = mi[e];
		if (!n) throw Error(`no official table for shader ${e}`);
		t = n().then((e) => e.default), hi.set(e, t);
	}
	return t;
}
function _i(e) {
	if (e.shaderName) return e.shaderName;
	let t = pi[e.shaderKey?.match(/^ref:-?\d+:(-?\d+)$/)?.[1] ?? String(e.shaderPathId)];
	if (!t) throw Error(`unknown character shader reference ${e.shaderKey ?? e.shaderPathId}`);
	return t;
}
function vi(e, t) {
	let n = (e) => {
		switch (e) {
			case 0: return T.RepeatWrapping;
			case 1: return T.ClampToEdgeWrapping;
			case 2: return T.MirroredRepeatWrapping;
			default: throw Error(`texture ${t.name}: Unity wrap mode ${e} has no WebGL sampler`);
		}
	};
	e.wrapS = n(t.wrapU), e.wrapT = n(t.wrapV);
	let r = (e.mipmaps?.length ?? 0) > 1;
	t.filterMode === 0 ? (e.magFilter = T.NearestFilter, e.minFilter = r ? T.NearestMipmapNearestFilter : T.NearestFilter) : (e.magFilter = T.LinearFilter, e.minFilter = r ? t.filterMode === 2 ? T.LinearMipmapLinearFilter : T.LinearMipmapNearestFilter : T.LinearFilter), e.anisotropy = Math.max(1, t.anisoLevel || 1);
}
var yi = /* @__PURE__ */ new WeakMap(), bi = /* @__PURE__ */ new WeakMap();
async function xi(e, t) {
	if (!t.uri) return null;
	let n = yi.get(e);
	n || (n = {
		drawn: /* @__PURE__ */ new Map(),
		loading: /* @__PURE__ */ new Map()
	}, yi.set(e, n));
	let { drawn: r, loading: i } = n, a = JSON.stringify([
		t.uri,
		t.wrapU,
		t.wrapV,
		t.filterMode,
		t.anisoLevel
	]), o = r.get(a)?.deref();
	if (o) return o;
	let s = i.get(a);
	return s || (s = e.loadAsync(t.uri).then((e) => {
		let n = e.clone();
		return bi.set(n, e), n.colorSpace = T.NoColorSpace, n.flipY = !1, vi(n, t), n.needsUpdate = !0, r.set(a, new WeakRef(n)), n;
	}).finally(() => i.delete(a)), i.set(a, s)), s;
}
function Si(e, t) {
	let n = e?.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
	return n ? {
		r: parseInt(n[1], 16) / 255,
		g: parseInt(n[2], 16) / 255,
		b: parseInt(n[3], 16) / 255,
		a: 1
	} : t;
}
function Ci(e) {
	let t = e?.characterControllers;
	return !!(t?.eye ?? t?.Eye);
}
function wi(e) {
	let t = (e, t) => {
		if (!e || typeof e != "object") throw Error(`runtime extension has no ${t}`);
		return e;
	}, n = (e, t) => e[t] ?? e[t.charAt(0).toUpperCase() + t.slice(1)], r = (e, t, r) => {
		let i = n(e, t);
		if (typeof i != "number" || !Number.isFinite(i)) throw Error(`${r}.${t} is not a number`);
		return i;
	}, i = t(n(t(n(t(e, "runtime extension"), "characterControllers"), "characterControllers"), "eye"), "characterControllers.eye (SekaiCharacterEye)"), a = (e) => {
		let a = t(n(i, e), `SekaiCharacterEye.${e}`), o = `SekaiCharacterEye.${e}`;
		return {
			r: r(a, "r", o),
			g: r(a, "g", o),
			b: r(a, "b", o),
			a: r(a, "a", o)
		};
	}, o = (e) => {
		let a = t(n(i, e), `SekaiCharacterEye.${e}`), o = `SekaiCharacterEye.${e}`;
		return {
			tileX: r(a, "tileX", o),
			tileY: r(a, "tileY", o),
			sample: r(a, "sample", o)
		};
	};
	return {
		lightInfluence: r(i, "lightInfluence", "SekaiCharacterEye"),
		lightInfluenceForEyeHighlight: r(i, "lightInfluenceForEyeHighlight", "SekaiCharacterEye"),
		tintColor: a("tintColor"),
		emissionColor: a("emissionColor"),
		baseTiling: o("baseTiling"),
		highlightTiling: o("highlightTiling")
	};
}
async function Ti(e) {
	let { root: t, textureLoader: n, globals: r } = e, i = e.materialSlots, a = /* @__PURE__ */ new Map(), o = [];
	await Promise.all(i.map(async (e) => {
		let t = e.rawMaterial;
		if (!t) throw Error(`material slot ${e.materialKey} has no raw material`);
		let i = await gi(_i(t));
		an(i, r.maximumLOD);
		let s = /* @__PURE__ */ new Map();
		await Promise.all(t.textureProperties.map(async (e) => {
			s.set(e.name, await xi(n, e));
		}));
		let c = new ni(i, e.materialName ?? "", t, (e) => s.get(e) ?? null);
		a.set(e.materialKey, c), o.push(c);
	}));
	let s = [], c = [], l = /* @__PURE__ */ new Map();
	for (let e of i) {
		let t = a.get(e.materialKey);
		t && e.rawMaterial && l.set(t, _i(e.rawMaterial));
	}
	let u = null;
	t.updateMatrixWorld(!0), t.traverse((e) => {
		let t = e;
		if (!t.isMesh || !t.userData.pjskNativeUnityMesh) return;
		let n = Array.isArray(t.material) ? t.material : [t.material], r = [], i = [];
		n.forEach((e, n) => {
			let o = e.userData.pjskMaterialKey, s = typeof o == "string" ? a.get(o) : void 0;
			if (!s) throw Error(`mesh ${t.name} slot ${n}: material ${o} has no exported slot`);
			r.push({
				slotIndex: n,
				state: s
			}), i.push({
				state: s,
				type: Ir(s.name)
			});
		}), s.push({
			mesh: t,
			rootBone: t.userData.pjskUnityRootBone ?? null,
			slots: r
		}), !u && t.name.replace(/^.*:/, "") === "Face" && (u = {
			mesh: t,
			slots: r
		}), c.push({
			gameObjectName: t.name,
			materials: i
		});
	});
	let d = (e) => {
		let t = e.getWorldQuaternion(new T.Quaternion());
		return [
			t.x,
			-t.y,
			-t.z,
			t.w
		];
	}, f = new Vr(c, () => {
		let t = e.headBone();
		return t ? { rotation: d(t) } : null;
	});
	f.setupFormation(0), f.setupDirectionalLight(() => e.directionalLight.transform.rotation, e.directionalLight.characterDirectionalLightData);
	let p = null, m = u;
	if (m && Ci(e.runtimeExtension)) {
		p = new ui(wi(e.runtimeExtension));
		let t = m.mesh;
		p.setup({
			materials: m.slots.map(({ state: e }) => ({
				name: e.name,
				shader: l.get(e) ?? "",
				state: e
			})),
			blendShapeIndex: (e) => t.morphTargetDictionary?.[e] ?? -1,
			blendShapeWeight: (e) => {
				let n = t.morphTargetInfluences;
				return n && e >= 0 && e < n.length ? Math.fround(n[e] * 100) : 0;
			}
		}, e.characterId, "None");
	}
	f.updateReflection(), f.setupDitherTexture(Wr()), f.setupAccessoryMaterial();
	let h = e.skinColors;
	if (!h) throw Error("installOfficialCharacter: the role's skin colors (gameCharacterUnits) are required");
	let g = {
		r: 1,
		g: 1,
		b: 1,
		a: 1
	};
	f.setupSkin(Si(h.default, g), Si(h.shadow1, g), Si(h.shadow2, g)), f.setupFormation(0);
	let _ = fi(e.runtimeExtension);
	if (_) {
		let t = e.transformByPathId(_.rendererTransformPathId);
		if (!t) throw Error("SekaiCharacterHair renderer transform is not in the character");
		let n = new di(_, () => s.filter((e) => e.mesh.parent === t).flatMap((e) => e.slots.map(({ state: e }) => e)));
		e.headBone() && n.setup(e.headBone, !0), f.addCharacterAction(() => n.onUpdate());
	}
	return {
		renderer: new ei(s, r),
		model: f,
		eye: p,
		states: o
	};
}
//#endregion
//#region src/engine/official/sekaiCharacterOutlinePass.ts
var Ei = {
	outlineWidthMin: .03999999910593033,
	outlineWidthMax: .949999988079071,
	outlineDistanceNear: .44999998807907104,
	outlineDistanceFar: 20,
	fovCurve: [{
		time: -.013763427734375,
		value: 27.81246566772461,
		outTangent: -.13214513659477234
	}, {
		time: 100.92341613769531,
		value: -.03620624542236328,
		inTangent: -.5713597536087036
	}]
};
function Di(e) {
	let [t, n] = Ei.fovCurve;
	if (e <= t.time) return t.value;
	if (e >= n.time) return n.value;
	let r = n.time - t.time, i = (e - t.time) / r, a = i * i, o = a * i;
	return (2 * o - 3 * a + 1) * t.value + (o - 2 * a + i) * r * t.outTangent + (-2 * o + 3 * a) * n.value + (o - a) * r * n.inTangent;
}
function Oi(e, t) {
	let n = Di(t);
	e.setVector("_SekaiOutlineWidth", Math.fround(Ei.outlineWidthMin * .01), Math.fround(Ei.outlineWidthMax * .01), 0, 0), e.setVector("_SekaiOutlineFactor", Ei.outlineDistanceNear, Math.fround(1 / (Ei.outlineDistanceFar - Ei.outlineDistanceNear)), Math.fround(t / n), 0);
}
//#endregion
//#region ../Prsk-3D/node_modules/three/examples/jsm/utils/WorkerPool.js
var ki = class {
	constructor(e = 4) {
		this.pool = e, this.queue = [], this.workers = [], this.workersResolve = [], this.workerStatus = 0, this.workerCreator = null;
	}
	_initWorker(e) {
		if (!this.workers[e]) {
			let t = this.workerCreator();
			t.addEventListener("message", this._onMessage.bind(this, e)), this.workers[e] = t;
		}
	}
	_getIdleWorker() {
		for (let e = 0; e < this.pool; e++) if (!(this.workerStatus & 1 << e)) return e;
		return -1;
	}
	_onMessage(e, t) {
		let n = this.workersResolve[e];
		if (n && n(t), this.queue.length) {
			let { resolve: t, msg: n, transfer: r } = this.queue.shift();
			this.workersResolve[e] = t, this.workers[e].postMessage(n, r);
		} else this.workerStatus ^= 1 << e;
	}
	setWorkerCreator(e) {
		this.workerCreator = e;
	}
	setWorkerLimit(e) {
		this.pool = e;
	}
	postMessage(e, t) {
		return new Promise((n) => {
			let r = this._getIdleWorker();
			r === -1 ? this.queue.push({
				resolve: n,
				msg: e,
				transfer: t
			}) : (this._initWorker(r), this.workerStatus |= 1 << r, this.workersResolve[r] = n, this.workers[r].postMessage(e, t));
		});
	}
	dispose() {
		this.workers.forEach((e) => e.terminate()), this.workersResolve.length = 0, this.workers.length = 0, this.queue.length = 0, this.workerStatus = 0;
	}
}, Ai = 1000066e3, ji = class {
	constructor() {
		this.vkFormat = 0, this.typeSize = 1, this.pixelWidth = 0, this.pixelHeight = 0, this.pixelDepth = 0, this.layerCount = 0, this.faceCount = 1, this.supercompressionScheme = 0, this.levels = [], this.dataFormatDescriptor = [{
			vendorId: 0,
			descriptorType: 0,
			descriptorBlockSize: 0,
			versionNumber: 2,
			colorModel: 0,
			colorPrimaries: 1,
			transferFunction: 2,
			flags: 0,
			texelBlockDimension: [
				0,
				0,
				0,
				0
			],
			bytesPlane: [
				0,
				0,
				0,
				0,
				0,
				0,
				0,
				0
			],
			samples: []
		}], this.keyValue = {}, this.globalData = null;
	}
}, Mi = class {
	constructor(e, t, n, r) {
		this._dataView = void 0, this._littleEndian = void 0, this._offset = void 0, this._dataView = new DataView(e.buffer, e.byteOffset + t, n), this._littleEndian = r, this._offset = 0;
	}
	_nextUint8() {
		let e = this._dataView.getUint8(this._offset);
		return this._offset += 1, e;
	}
	_nextUint16() {
		let e = this._dataView.getUint16(this._offset, this._littleEndian);
		return this._offset += 2, e;
	}
	_nextUint32() {
		let e = this._dataView.getUint32(this._offset, this._littleEndian);
		return this._offset += 4, e;
	}
	_nextUint64() {
		let e = this._dataView.getUint32(this._offset, this._littleEndian) + 2 ** 32 * this._dataView.getUint32(this._offset + 4, this._littleEndian);
		return this._offset += 8, e;
	}
	_nextInt32() {
		let e = this._dataView.getInt32(this._offset, this._littleEndian);
		return this._offset += 4, e;
	}
	_nextUint8Array(e) {
		let t = new Uint8Array(this._dataView.buffer, this._dataView.byteOffset + this._offset, e);
		return this._offset += e, t;
	}
	_skip(e) {
		return this._offset += e, this;
	}
	_scan(e, t) {
		t === void 0 && (t = 0);
		let n = this._offset, r = 0;
		for (; this._dataView.getUint8(this._offset) !== t && r < e;) r++, this._offset++;
		return r < e && this._offset++, new Uint8Array(this._dataView.buffer, this._dataView.byteOffset + n, r);
	}
};
new Uint8Array([0]);
var P = [
	171,
	75,
	84,
	88,
	32,
	50,
	48,
	187,
	13,
	10,
	26,
	10
];
function Ni(e) {
	return new TextDecoder().decode(e);
}
function Pi(e) {
	let t = new Uint8Array(e.buffer, e.byteOffset, P.length);
	if (t[0] !== P[0] || t[1] !== P[1] || t[2] !== P[2] || t[3] !== P[3] || t[4] !== P[4] || t[5] !== P[5] || t[6] !== P[6] || t[7] !== P[7] || t[8] !== P[8] || t[9] !== P[9] || t[10] !== P[10] || t[11] !== P[11]) throw Error("Missing KTX 2.0 identifier.");
	let n = new ji(), r = 17 * Uint32Array.BYTES_PER_ELEMENT, i = new Mi(e, P.length, r, !0);
	n.vkFormat = i._nextUint32(), n.typeSize = i._nextUint32(), n.pixelWidth = i._nextUint32(), n.pixelHeight = i._nextUint32(), n.pixelDepth = i._nextUint32(), n.layerCount = i._nextUint32(), n.faceCount = i._nextUint32();
	let a = i._nextUint32();
	n.supercompressionScheme = i._nextUint32();
	let o = i._nextUint32(), s = i._nextUint32(), c = i._nextUint32(), l = i._nextUint32(), u = i._nextUint64(), d = i._nextUint64(), f = new Mi(e, P.length + r, 3 * a * 8, !0);
	for (let t = 0; t < a; t++) n.levels.push({
		levelData: new Uint8Array(e.buffer, e.byteOffset + f._nextUint64(), f._nextUint64()),
		uncompressedByteLength: f._nextUint64()
	});
	let p = new Mi(e, o, s, !0), m = {
		vendorId: p._skip(4)._nextUint16(),
		descriptorType: p._nextUint16(),
		versionNumber: p._nextUint16(),
		descriptorBlockSize: p._nextUint16(),
		colorModel: p._nextUint8(),
		colorPrimaries: p._nextUint8(),
		transferFunction: p._nextUint8(),
		flags: p._nextUint8(),
		texelBlockDimension: [
			p._nextUint8(),
			p._nextUint8(),
			p._nextUint8(),
			p._nextUint8()
		],
		bytesPlane: [
			p._nextUint8(),
			p._nextUint8(),
			p._nextUint8(),
			p._nextUint8(),
			p._nextUint8(),
			p._nextUint8(),
			p._nextUint8(),
			p._nextUint8()
		],
		samples: []
	}, h = (m.descriptorBlockSize / 4 - 6) / 4;
	for (let e = 0; e < h; e++) {
		let t = {
			bitOffset: p._nextUint16(),
			bitLength: p._nextUint8(),
			channelType: p._nextUint8(),
			samplePosition: [
				p._nextUint8(),
				p._nextUint8(),
				p._nextUint8(),
				p._nextUint8()
			],
			sampleLower: -Infinity,
			sampleUpper: Infinity
		};
		64 & t.channelType ? (t.sampleLower = p._nextInt32(), t.sampleUpper = p._nextInt32()) : (t.sampleLower = p._nextUint32(), t.sampleUpper = p._nextUint32()), m.samples[e] = t;
	}
	n.dataFormatDescriptor.length = 0, n.dataFormatDescriptor.push(m);
	let g = new Mi(e, c, l, !0);
	for (; g._offset < l;) {
		let e = g._nextUint32(), t = g._scan(e), r = Ni(t);
		if (n.keyValue[r] = g._nextUint8Array(e - t.byteLength - 1), r.match(/^ktx/i)) {
			let e = Ni(n.keyValue[r]);
			n.keyValue[r] = e.substring(0, e.lastIndexOf("\0"));
		}
		g._skip(e % 4 ? 4 - e % 4 : 0);
	}
	if (d <= 0) return n;
	let _ = new Mi(e, u, d, !0), v = _._nextUint16(), y = _._nextUint16(), b = _._nextUint32(), x = _._nextUint32(), S = _._nextUint32(), C = _._nextUint32(), w = [];
	for (let e = 0; e < a; e++) w.push({
		imageFlags: _._nextUint32(),
		rgbSliceByteOffset: _._nextUint32(),
		rgbSliceByteLength: _._nextUint32(),
		alphaSliceByteOffset: _._nextUint32(),
		alphaSliceByteLength: _._nextUint32()
	});
	let ee = u + _._offset, T = ee + b, te = T + x, ne = te + S;
	return n.globalData = {
		endpointCount: v,
		selectorCount: y,
		imageDescs: w,
		endpointsData: new Uint8Array(e.buffer, e.byteOffset + ee, b),
		selectorsData: new Uint8Array(e.buffer, e.byteOffset + T, x),
		tablesData: new Uint8Array(e.buffer, e.byteOffset + te, S),
		extendedData: new Uint8Array(e.buffer, e.byteOffset + ne, C)
	}, n;
}
//#endregion
//#region ../Prsk-3D/node_modules/three/examples/jsm/libs/zstddec.module.js
var Fi, F, Ii, Li = { env: { emscripten_notify_memory_growth: function(e) {
	Ii = new Uint8Array(F.exports.memory.buffer);
} } }, Ri = class {
	init() {
		return Fi || (Fi = typeof fetch < "u" ? fetch("data:application/wasm;base64," + zi).then((e) => e.arrayBuffer()).then((e) => WebAssembly.instantiate(e, Li)).then(this._init) : WebAssembly.instantiate(Buffer.from(zi, "base64"), Li).then(this._init), Fi);
	}
	_init(e) {
		F = e.instance, Li.env.emscripten_notify_memory_growth(0);
	}
	decode(e, t = 0) {
		if (!F) throw Error("ZSTDDecoder: Await .init() before decoding.");
		let n = e.byteLength, r = F.exports.malloc(n);
		Ii.set(e, r), t ||= Number(F.exports.ZSTD_findDecompressedSize(r, n));
		let i = F.exports.malloc(t), a = F.exports.ZSTD_decompress(i, t, r, n), o = Ii.slice(i, i + a);
		return F.exports.free(r), F.exports.free(i), o;
	}
}, zi = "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IAMNACAEQQNxBEADQCACRQ0FIAAgAkF/aiICaiIDIAEgAmotAAA6AAAgA0EDcQ0ACwsgAkEDTQ0AA0AgACACQXxqIgJqIAEgAmooAgA2AgAgAkEDSw0ACwsgAkUNAgNAIAAgAkF/aiICaiABIAJqLQAAOgAAIAINAAsMAgsgAkEDTQ0AIAIhBANAIAMgASgCADYCACABQQRqIQEgA0EEaiEDIARBfGoiBEEDSw0ACyACQQNxIQILIAJFDQADQCADIAEtAAA6AAAgA0EBaiEDIAFBAWohASACQX9qIgINAAsLIAAL8wICAn8BfgJAIAJFDQAgACACaiIDQX9qIAE6AAAgACABOgAAIAJBA0kNACADQX5qIAE6AAAgACABOgABIANBfWogAToAACAAIAE6AAIgAkEHSQ0AIANBfGogAToAACAAIAE6AAMgAkEJSQ0AIABBACAAa0EDcSIEaiIDIAFB/wFxQYGChAhsIgE2AgAgAyACIARrQXxxIgRqIgJBfGogATYCACAEQQlJDQAgAyABNgIIIAMgATYCBCACQXhqIAE2AgAgAkF0aiABNgIAIARBGUkNACADIAE2AhggAyABNgIUIAMgATYCECADIAE2AgwgAkFwaiABNgIAIAJBbGogATYCACACQWhqIAE2AgAgAkFkaiABNgIAIAQgA0EEcUEYciIEayICQSBJDQAgAa0iBUIghiAFhCEFIAMgBGohAQNAIAEgBTcDGCABIAU3AxAgASAFNwMIIAEgBTcDACABQSBqIQEgAkFgaiICQR9LDQALCyAACy8BAn8gACgCBCAAKAIAQQJ0aiICLQACIQMgACACLwEAIAEgAi0AAxAIajYCACADCy8BAn8gACgCBCAAKAIAQQJ0aiICLQACIQMgACACLwEAIAEgAi0AAxAFajYCACADCx8AIAAgASACKAIEEAg2AgAgARAEGiAAIAJBCGo2AgQLCAAgAGdBH3MLugUBDX8jAEEQayIKJAACfyAEQQNNBEAgCkEANgIMIApBDGogAyAEEAsaIAAgASACIApBDGpBBBAVIgBBbCAAEAMbIAAgACAESxsMAQsgAEEAIAEoAgBBAXRBAmoQECENQVQgAygAACIGQQ9xIgBBCksNABogAiAAQQVqNgIAIAMgBGoiAkF8aiEMIAJBeWohDiACQXtqIRAgAEEGaiELQQQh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ASIDNgLE4AEgACgCvOABIQQgACABNgK84AEgACABIAJqNgK44AEgACABIAQgA2tqNgLA4AELpgEBAX8gACAAKALs4QEQFjYCyOABIABCADcD+OABIABCADcDuOABIABBwOABakIANwMAIABBqNAAaiIBQYyAgOAANgIAIABBADYCmOIBIABCADcDiOEBIABCAzcDgOEBIABBrNABakHgEikCADcCACAAQbTQAWpB6BIoAgA2AgAgACABNgIMIAAgAEGYIGo2AgggACAAQaAwajYCBCAAIABBEGo2AgALYQEBf0G4fyEDAkAgAUEDSQ0AIAIgABAhIgFBA3YiADYCCCACIAFBAXE2AgQgAiABQQF2QQNxIgM2AgACQCADQX9qIgFBAksNAAJAIAFBAWsOAgEAAgtBbA8LIAAhAwsgAwsMACAAIAEgAkEAEC4LiAQCA38CfiADEBYhBCAAQQBBKBAQIQAgBCACSwRAIAQPCyABRQRAQX8PCwJAAkAgA0EBRg0AIAEoAAAiBkGo6r5pRg0AQXYhAyAGQXBxQdDUtMIBRw0BQQghAyACQQhJDQEgAEEAQSgQECEAIAEoAAQhASAAQQE2AhQgACABrTcDAEEADwsgASACIAMQLyIDIAJLDQAgACADNgIYQXIhAyABIARqIgVBf2otAAAiAkEIcQ0AIAJBIHEiBkUEQEFwIQMgBS0AACIFQacBSw0BIAVBB3GtQgEgBUEDdkEKaq2GIgdCA4h+IAd8IQggBEEBaiEECyACQQZ2IQMgAkECdiEFAkAgAkEDcUF/aiICQQJLBEBBACECDAELAkACQAJAIAJBAWsOAgECAAsgASAEai0AACECIARBAWohBAwCCyABIARqLwAAIQIgBEECaiEEDAELIAEgBGooAAAhAiAEQQRqIQQLIAVBAXEhBQJ+AkACQAJAIANBf2oiA0ECTQRAIANBAWsOAgIDAQtCfyAGRQ0DGiABIARqMQAADAMLIAEgBGovAACtQoACfAwCCyABIARqKAAArQwBCyABIARqKQAACyEHIAAgBTYCICAAIAI2AhwgACAHNwMAQQAhAyAAQQA2AhQgACAHIAggBhsiBzcDCCAAIAdCgIAIIAdCgIAIVBs+AhALIAMLWwEBf0G4fyEDIAIQFiICIAFNBH8gACACakF/ai0AACIAQQNxQQJ0QaAeaigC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C0Egak8NAQsgByAHKQNoNwMQIAcgBykDYDcDCCAEIA0gB0EIaiAHQdwAaiAPIA4gESAQEB4hCwwBCyACIARqIQggBCAKEAcgAkERTwRAIARBEGohAgNAIAIgCkEQaiIKEAcgAkEQaiICIAhJDQALCyAIIAlrIQIgByATNgJcIAkgCCAOa0sEQCAJIAggEWtLBEBBbCELDAILIBAgAiAOayICaiIKIANqIBBNBEAgCCAKIAMQDxoMAgsgCCAKQQAgAmsQDyEIIAcgAiADaiIDNgJkIAggAmshCCAOIQILIAlBEE8EQCADIAhqIQMDQCAIIAIQByACQRBqIQIgCEEQaiIIIANJDQALDAELAkAgCUEHTQRAIAggAi0AADoAACAIIAItAAE6AAEgCCACLQACOgACIAggAi0AAzoAAyAIQQRqIAIgCUECdCIDQcAeaigCAGoiAhAXIAIgA0HgHmooAgBrIQIgBygCZCEDDAELIAggAhAMCyADQQlJDQAgAyAIaiEDIAhBCGoiCCACQQhqIgJrQQ9MBEADQCAIIAIQDCACQQhqIQIgCEEIaiIIIANJDQAMAgALAAsDQCAIIAIQByACQRBqIQIgCEEQaiIIIANJDQALCyAHQRhqEAQaIAsgDCALEAMiAhshDCAEIAQgC2ogAhshBCAFQX9qIgUNAAsgDBADDQFBbCEMIAdBGGoQBEECSQ0BQQAhCANAIAhBA0cEQCAAIAhBAnQiAmpBrNABaiACIAdqKAJENgIAIAhBAWohCAwBCwsgBygCXCEIC0G6fyEMIA8gCGsiACANIARrSw0AIAQEfyAEIAggABALIABqBUEACyABayEMCyAHQfAAaiQAIAwLkRcCFn8FfiMAQdABayIHJAAgByAAKALw4QEiCDYCvAEgASACaiESIAggACgCgOIBaiETAkACQCAFRQRAIAEhAwwBCyAAKALE4AEhESAAKALA4AEhFSAAKAK84AEhDyAAQQE2AozhAUEAIQgDQCAIQQNHBEAgByAIQQJ0IgJqIAAgAmpBrNABaigCADYCVCAIQQFqIQgMAQsLIAcgETYCZCAHIA82AmAgByABIA9rNgJoQWwhECAHQShqIAMgBBAGEAMNASAFQQQgBUEESBshFyAHQTxqIAdBKGogACgCABATIAdBxABqIAdBKGogACgCCBATIAdBzABqIAdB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IAdB0AFqJAAgEAslACAAQgA3AgAgAEEAOwEIIABBADoACyAAIAE2AgwgACACOgAKC7QFAQN/IwBBMGsiBCQAIABB/wFqIgVBfWohBgJAIAMvAQIEQCAEQRhqIAEgAhAGIgIQAw0BIARBEGogBEEYaiADEBwgBEEIaiAEQRhqIAMQHCAAIQMDQAJAIARBGGoQBCADIAZPckUEQCADIARBEGogBEEYahASOgAAIAMgBEEIaiAEQRhqEBI6AAEgBEEYahAERQ0BIANBAmohAwsgBUF+aiEFAn8DQEG6fyECIAMiASAFSw0FIAEgBEEQaiAEQRhqEBI6AAAgAUEBaiEDIARBGGoQBEEDRgRAQQIhAiAEQQhqDAILIAMgBUsNBSABIARBCGogBEEYahASOgABIAFBAmohA0EDIQIgBEEYahAEQQNHDQALIARBEGoLIQUgAyAFIARBGGoQEjoAACABIAJqIABrIQIMAwsgAyAEQRBqIARBGGoQEjoAAiADIARBCGogBEEYahASOgADIANBBGohAwwAAAsACyAEQRhqIAEgAhAGIgIQAw0AIARBEGogBEEYaiADEBwgBEEIaiAEQRhqIAMQHCAAIQMDQAJAIARBGGoQBCADIAZPckUEQCADIARBEGogBEEYahAROgAAIAMgBEEIaiAEQRhqEBE6AAEgBEEYahAERQ0BIANBAmohAwsgBUF+aiEFAn8DQEG6fyECIAMiASAFSw0EIAEgBEEQaiAEQRhqEBE6AAAgAUEBaiEDIARBGGoQBEEDRgRAQQIhAiAEQQhqDAILIAMgBUsNBCABIARBCGogBEEYahAROgABIAFBAmohA0EDIQIgBEEYahAEQQNHDQALIARBEGoLIQUgAyAFIARBGGoQEToAACABIAJqIABrIQIMAgsgAyAEQRBqIARBGGoQEToAAiADIARBCGogBEEYahAROgADIANBBGohAwwAAAsACyAEQTBqJAAgAgtpAQF/An8CQAJAIAJBB00NACABKAAAQbfIwuF+Rw0AIAAgASgABDYCmOIBQWIgAEEQaiABIAIQPiIDEAMNAhogAEKBgICAEDcDiOEBIAAgASADaiACIANrECoMAQsgACABIAIQKgtBAAsLrQMBBn8jAEGAAWsiAyQAQWIhCAJAIAJBCUkNACAAQZjQAGogAUEIaiIEIAJBeGogAEGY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wOABCwutAgIEfwF+IwBBQGoiBCQAAkACQCACQQhJDQAgASgAAEFwcUHQ1LTCAUcNACABIAIQIiEBIABCADcDCCAAQQA2AgQgACABNgIADAELIARBGGogASACEC0iAxADBEAgACADEBoMAQsgAwRAIABBuH8QGgwBCyACIAQoAjAiA2shAiABIANqIQMDQAJAIAAgAyACIARBCGoQLCIFEAMEfyAFBSACIAVBA2oiBU8NAUG4fwsQGgwCCyAGQQFqIQYgAiAFayECIAMgBWohAyAEKAIMRQ0ACyAEKAI4BEAgAkEDTQRAIABBuH8QGgwCCyADQQRqIQMLIAQoAighAiAEKQMYIQcgAEEANgIEIAAgAyABazYCACAAIAIgBmytIAcgB0J/URs3AwgLIARBQGskAAslAQF/IwBBEGsiAiQAIAIgACABEFEgAigCACEAIAJBEGokACAAC30BBH8jAEGQBGsiBCQAIARB/wE2AggCQCAEQRBqIARBCGogBEEMaiABIAIQFSIGEAMEQCAGIQUMAQtBVCEFIAQoAgwiB0EGSw0AIAMgBEEQaiAEKAIIIAcQQSIFEAMNACAAIAEgBmogAiAGayADEDwhBQsgBEGQBGokACAFC4cBAgJ/An5BABAWIQMCQANAIAEgA08EQAJAIAAoAABBcHFB0NS0wgFGBEAgACABECIiAhADRQ0BQn4PCyAAIAEQVSIEQn1WDQMgBCAFfCIFIARUIQJCfiEEIAINAyAAIAEQUiICEAMNAwsgASACayEBIAAgAmohAAwBCwtCfiAFIAEbIQQLIAQLPwIBfwF+IwBBMGsiAiQAAn5CfiACQQhqIAAgARAtDQAaQgAgAigCHEEBRg0AGiACKQMICyEDIAJBMGokACADC40BAQJ/IwBBMGsiASQAAkAgAEUNACAAKAKI4gENACABIABB/OEBaigCADYCKCABIAApAvThATcDICAAEDAgACgCqOIBIQIgASABKAIoNgIYIAEgASkDIDcDECACIAFBEGoQGyAAQQA2AqjiASABIAEoAig2AgggASABKQMgNwMAIAAgARAbCyABQTBqJAALKgECfyMAQRBrIgAkACAAQQA2AgggAEIANwMAIAAQWCEBIABBEGokACABC4cBAQN/IwBBEGsiAiQAAkAgACgCAEUgACgCBEVzDQAgAiAAKAIINgIIIAIgACkCADcDAAJ/IAIoAgAiAQRAIAIoAghBqOMJIAERBQAMAQtBqOMJECgLIgFFDQAgASAAKQIANwL04QEgAUH84QFqIAAoAgg2AgAgARBZIAEhAwsgAkEQaiQAIAMLywEBAn8jAEEgayIBJAAgAEGBgIDAADYCtOIBIABBADYCiOIBIABBADYC7OEBIABCADcDkOIBIABBADYCpOMJIABBADYC3OIBIABCADcCzOIBIABBADYCvOIBIABBADYCxOABIABCADcCnOIBIABBpOIBakIANwIAIABBrOIBakEANgIAIAFCADcCECABQgA3AhggASABKQMYNwMIIAEgASkDEDcDACABKAIIQQh2QQFxIQIgAEEANgLg4gEgACACNgKM4gEgAUEgaiQAC3YBA38jAEEwayIBJAAgAARAIAEgAEHE0AFqIgIoAgA2AiggASAAKQK80AE3AyAgACgCACEDIAEgAigCADYCGCABIAApArzQATcDECADIAFBEGoQGyABIAEoAig2AgggASABKQMgNwMAIAAgARAbCyABQTBqJAALzAEBAX8gACABKAK00AE2ApjiASAAIAEoAgQiAjYCwOABIAAgAjYCvOABIAAgAiABKAIIaiICNgK44AEgACACNgLE4AEgASgCuNABBEAgAEKBgICAEDcDiOEBIAAgAUGk0ABqNgIMIAAgAUGUIGo2AgggACABQZwwajYCBCAAIAFBDGo2AgAgAEGs0AFqIAFBqNABaigCADYCACAAQbDQAWogAUGs0AFqKAIANgIAIABBtNABaiABQbDQAWooAgA2AgAPCyAAQgA3A4jhAQs7ACACRQRAQbp/DwsgBEUEQEFsDwsgAiAEEGAEQCAAIAEgAiADIAQgBRBhDwsgACABIAIgAyAEIAUQZQtGAQF/IwBBEGsiBSQAIAVBCGogBBAOAn8gBS0ACQRAIAAgASACIAMgBBAyDAELIAAgASACIAMgBBA0CyEAIAVBEGokACAACzQAIAAgAyAEIAUQNiIFEAMEQCAFDwsgBSAESQR/IAEgAiADIAVqIAQgBWsgABA1BUG4fwsLRgEBfyMAQRBrIgUkACAFQQhqIAQQDgJ/IAUtAAkEQCAAIAEgAiADIAQQYgwBCyAAIAEgAiADIAQQNQshACAFQRBqJAAgAAtZAQF/QQ8hAiABIABJBEAgAUEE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", Bi = "display-p3", Vi = "display-p3-linear", Hi = /* @__PURE__ */ new WeakMap(), Ui = 0, Wi, Gi = class e extends de {
	constructor(e) {
		super(e), this.transcoderPath = "", this.transcoderBinary = null, this.transcoderPending = null, this.workerPool = new ki(), this.workerSourceURL = "", this.workerConfig = null, typeof MSC_TRANSCODER < "u" && console.warn("THREE.KTX2Loader: Please update to latest \"basis_transcoder\". \"msc_basis_transcoder\" is no longer supported in three.js r125+.");
	}
	setTranscoderPath(e) {
		return this.transcoderPath = e, this;
	}
	setWorkerLimit(e) {
		return this.workerPool.setWorkerLimit(e), this;
	}
	async detectSupportAsync(e) {
		return this.workerConfig = {
			astcSupported: await e.hasFeatureAsync("texture-compression-astc"),
			astcHDRSupported: !1,
			etc1Supported: await e.hasFeatureAsync("texture-compression-etc1"),
			etc2Supported: await e.hasFeatureAsync("texture-compression-etc2"),
			dxtSupported: await e.hasFeatureAsync("texture-compression-bc"),
			bptcSupported: await e.hasFeatureAsync("texture-compression-bptc"),
			pvrtcSupported: await e.hasFeatureAsync("texture-compression-pvrtc")
		}, this;
	}
	detectSupport(e) {
		return e.isWebGPURenderer === !0 ? this.workerConfig = {
			astcSupported: e.hasFeature("texture-compression-astc"),
			astcHDRSupported: !1,
			etc1Supported: e.hasFeature("texture-compression-etc1"),
			etc2Supported: e.hasFeature("texture-compression-etc2"),
			dxtSupported: e.hasFeature("texture-compression-bc"),
			bptcSupported: e.hasFeature("texture-compression-bptc"),
			pvrtcSupported: e.hasFeature("texture-compression-pvrtc")
		} : this.workerConfig = {
			astcSupported: e.extensions.has("WEBGL_compressed_texture_astc"),
			astcHDRSupported: e.extensions.has("WEBGL_compressed_texture_astc") && e.extensions.get("WEBGL_compressed_texture_astc").getSupportedProfiles().includes("hdr"),
			etc1Supported: e.extensions.has("WEBGL_compressed_texture_etc1"),
			etc2Supported: e.extensions.has("WEBGL_compressed_texture_etc"),
			dxtSupported: e.extensions.has("WEBGL_compressed_texture_s3tc"),
			bptcSupported: e.extensions.has("EXT_texture_compression_bptc"),
			pvrtcSupported: e.extensions.has("WEBGL_compressed_texture_pvrtc") || e.extensions.has("WEBKIT_WEBGL_compressed_texture_pvrtc")
		}, this;
	}
	init() {
		if (!this.transcoderPending) {
			let t = new ae(this.manager);
			t.setPath(this.transcoderPath), t.setWithCredentials(this.withCredentials);
			let n = t.loadAsync("basis_transcoder.js"), r = new ae(this.manager);
			r.setPath(this.transcoderPath), r.setResponseType("arraybuffer"), r.setWithCredentials(this.withCredentials);
			let i = r.loadAsync("basis_transcoder.wasm");
			this.transcoderPending = Promise.all([n, i]).then(([t, n]) => {
				let r = e.BasisWorker.toString(), i = [
					"/* constants */",
					"let _EngineFormat = " + JSON.stringify(e.EngineFormat),
					"let _EngineType = " + JSON.stringify(e.EngineType),
					"let _TranscoderFormat = " + JSON.stringify(e.TranscoderFormat),
					"let _BasisFormat = " + JSON.stringify(e.BasisFormat),
					"/* basis_transcoder.js */",
					t,
					"/* worker */",
					r.substring(r.indexOf("{") + 1, r.lastIndexOf("}"))
				].join("\n");
				this.workerSourceURL = URL.createObjectURL(new Blob([i])), this.transcoderBinary = n, this.workerPool.setWorkerCreator(() => {
					let e = new Worker(this.workerSourceURL), t = this.transcoderBinary.slice(0);
					return e.postMessage({
						type: "init",
						config: this.workerConfig,
						transcoderBinary: t
					}, [t]), e;
				});
			}), Ui > 0 && console.warn("THREE.KTX2Loader: Multiple active KTX2 loaders may cause performance issues. Use a single KTX2Loader instance, or call .dispose() on old instances."), Ui++;
		}
		return this.transcoderPending;
	}
	load(e, t, n, r) {
		if (this.workerConfig === null) throw Error("THREE.KTX2Loader: Missing initialization with `.detectSupport( renderer )`.");
		let i = new ae(this.manager);
		i.setPath(this.path), i.setCrossOrigin(this.crossOrigin), i.setWithCredentials(this.withCredentials), i.setResponseType("arraybuffer"), i.load(e, (e) => {
			this.parse(e, t, r);
		}, n, r);
	}
	parse(e, t, n) {
		if (this.workerConfig === null) throw Error("THREE.KTX2Loader: Missing initialization with `.detectSupport( renderer )`.");
		if (Hi.has(e)) return Hi.get(e).promise.then(t).catch(n);
		this._createTexture(e).then((e) => t ? t(e) : null).catch(n);
	}
	_createTextureFrom(e, t) {
		let { type: n, error: r, data: { faces: i, width: a, height: o, format: s, type: c, dfdFlags: l } } = e;
		if (n === "error") return Promise.reject(r);
		let u;
		if (t.faceCount === 6) u = new ne(i, s, c);
		else {
			let e = i[0].mipmaps;
			u = t.layerCount > 1 ? new te(e, a, o, t.layerCount, s, c) : new re(e, a, o, s, c);
		}
		return u.minFilter = i[0].mipmaps.length === 1 ? ce : le, u.magFilter = ce, u.generateMipmaps = !1, u.needsUpdate = !0, u.colorSpace = Xi(t), u.premultiplyAlpha = !!(l & 1), u;
	}
	async _createTexture(e, t = {}) {
		let n = Pi(new Uint8Array(e)), r = n.vkFormat === 1000066e3 && n.dataFormatDescriptor[0].colorModel === 167;
		if (!(n.vkFormat === 0 || r && !this.workerConfig.astcHDRSupported)) return Yi(n);
		let i = t, a = this.init().then(() => this.workerPool.postMessage({
			type: "transcode",
			buffer: e,
			taskConfig: i
		}, [e])).then((e) => this._createTextureFrom(e.data, n));
		return Hi.set(e, { promise: a }), a;
	}
	dispose() {
		this.workerPool.dispose(), this.workerSourceURL && URL.revokeObjectURL(this.workerSourceURL), Ui--;
	}
};
Gi.BasisFormat = {
	ETC1S: 0,
	UASTC: 1,
	UASTC_HDR: 2
}, Gi.TranscoderFormat = {
	ETC1: 0,
	ETC2: 1,
	BC1: 2,
	BC3: 3,
	BC4: 4,
	BC5: 5,
	BC7_M6_OPAQUE_ONLY: 6,
	BC7_M5: 7,
	PVRTC1_4_RGB: 8,
	PVRTC1_4_RGBA: 9,
	ASTC_4x4: 10,
	ATC_RGB: 11,
	ATC_RGBA_INTERPOLATED_ALPHA: 12,
	RGBA32: 13,
	RGB565: 14,
	BGR565: 15,
	RGBA4444: 16,
	BC6H: 22,
	RGB_HALF: 24,
	RGBA_HALF: 25
}, Gi.EngineFormat = {
	RGBAFormat: pe,
	RGBA_ASTC_4x4_Format: me,
	RGB_BPTC_UNSIGNED_Format: Se,
	RGBA_BPTC_Format: ge,
	RGBA_ETC2_EAC_Format: _e,
	RGBA_PVRTC_4BPPV1_Format: ve,
	RGBA_S3TC_DXT5_Format: xe,
	RGB_ETC1_Format: Ce,
	RGB_ETC2_Format: we,
	RGB_PVRTC_4BPPV1_Format: Te,
	RGBA_S3TC_DXT1_Format: ye
}, Gi.EngineType = {
	UnsignedByteType: D,
	HalfFloatType: se,
	FloatType: oe
}, Gi.BasisWorker = function() {
	let e, t, n, r = _EngineFormat, i = _EngineType, a = _TranscoderFormat, o = _BasisFormat;
	self.addEventListener("message", function(n) {
		let r = n.data;
		switch (r.type) {
			case "init":
				e = r.config, s(r.transcoderBinary);
				break;
			case "transcode":
				t.then(() => {
					try {
						let { faces: e, buffers: t, width: n, height: i, hasAlpha: a, format: o, type: s, dfdFlags: l } = c(r.buffer);
						self.postMessage({
							type: "transcode",
							id: r.id,
							data: {
								faces: e,
								width: n,
								height: i,
								hasAlpha: a,
								format: o,
								type: s,
								dfdFlags: l
							}
						}, t);
					} catch (e) {
						console.error(e), self.postMessage({
							type: "error",
							id: r.id,
							error: e.message
						});
					}
				});
				break;
		}
	});
	function s(e) {
		t = new Promise((t) => {
			n = {
				wasmBinary: e,
				onRuntimeInitialized: t
			}, BASIS(n);
		}).then(() => {
			n.initializeBasis(), n.KTX2File === void 0 && console.warn("THREE.KTX2Loader: Please update Basis Universal transcoder.");
		});
	}
	function c(e) {
		let t = new n.KTX2File(new Uint8Array(e));
		function r() {
			t.close(), t.delete();
		}
		if (!t.isValid()) throw r(), Error("THREE.KTX2Loader:	Invalid or unsupported .ktx2 file");
		let a;
		if (t.isUASTC()) a = o.UASTC;
		else if (t.isETC1S()) a = o.ETC1S;
		else if (t.isHDR()) a = o.UASTC_HDR;
		else throw Error("THREE.KTX2Loader: Unknown Basis encoding");
		let s = t.getWidth(), c = t.getHeight(), l = t.getLayers() || 1, u = t.getLevels(), f = t.getFaces(), m = t.getHasAlpha(), h = t.getDFDFlags(), { transcoderFormat: g, engineFormat: _, engineType: v } = d(a, s, c, m);
		if (!s || !c || !u) throw r(), Error("THREE.KTX2Loader:	Invalid texture");
		if (!t.startTranscoding()) throw r(), Error("THREE.KTX2Loader: .startTranscoding failed");
		let y = [], b = [];
		for (let e = 0; e < f; e++) {
			let n = [];
			for (let a = 0; a < u; a++) {
				let o = [], s, c;
				for (let n = 0; n < l; n++) {
					let l = t.getImageLevelInfo(a, n, e);
					e === 0 && a === 0 && n === 0 && (l.origWidth % 4 != 0 || l.origHeight % 4 != 0) && console.warn("THREE.KTX2Loader: ETC1S and UASTC textures should use multiple-of-four dimensions."), u > 1 ? (s = l.origWidth, c = l.origHeight) : (s = l.width, c = l.height);
					let d = new Uint8Array(t.getImageTranscodedSizeInBytes(a, n, 0, g)), f = t.transcodeImage(d, a, n, e, g, 0, -1, -1);
					if (v === i.HalfFloatType && (d = new Uint16Array(d.buffer, d.byteOffset, d.byteLength / Uint16Array.BYTES_PER_ELEMENT)), !f) throw r(), Error("THREE.KTX2Loader: .transcodeImage failed.");
					o.push(d);
				}
				let d = p(o);
				n.push({
					data: d,
					width: s,
					height: c
				}), b.push(d.buffer);
			}
			y.push({
				mipmaps: n,
				width: s,
				height: c,
				format: _,
				type: v
			});
		}
		return r(), {
			faces: y,
			buffers: b,
			width: s,
			height: c,
			hasAlpha: m,
			dfdFlags: h,
			format: _,
			type: v
		};
	}
	let l = [
		{
			if: "astcSupported",
			basisFormat: [o.UASTC],
			transcoderFormat: [a.ASTC_4x4, a.ASTC_4x4],
			engineFormat: [r.RGBA_ASTC_4x4_Format, r.RGBA_ASTC_4x4_Format],
			engineType: [i.UnsignedByteType],
			priorityETC1S: Infinity,
			priorityUASTC: 1,
			needsPowerOfTwo: !1
		},
		{
			if: "bptcSupported",
			basisFormat: [o.ETC1S, o.UASTC],
			transcoderFormat: [a.BC7_M5, a.BC7_M5],
			engineFormat: [r.RGBA_BPTC_Format, r.RGBA_BPTC_Format],
			engineType: [i.UnsignedByteType],
			priorityETC1S: 3,
			priorityUASTC: 2,
			needsPowerOfTwo: !1
		},
		{
			if: "dxtSupported",
			basisFormat: [o.ETC1S, o.UASTC],
			transcoderFormat: [a.BC1, a.BC3],
			engineFormat: [r.RGBA_S3TC_DXT1_Format, r.RGBA_S3TC_DXT5_Format],
			engineType: [i.UnsignedByteType],
			priorityETC1S: 4,
			priorityUASTC: 5,
			needsPowerOfTwo: !1
		},
		{
			if: "etc2Supported",
			basisFormat: [o.ETC1S, o.UASTC],
			transcoderFormat: [a.ETC1, a.ETC2],
			engineFormat: [r.RGB_ETC2_Format, r.RGBA_ETC2_EAC_Format],
			engineType: [i.UnsignedByteType],
			priorityETC1S: 1,
			priorityUASTC: 3,
			needsPowerOfTwo: !1
		},
		{
			if: "etc1Supported",
			basisFormat: [o.ETC1S, o.UASTC],
			transcoderFormat: [a.ETC1],
			engineFormat: [r.RGB_ETC1_Format],
			engineType: [i.UnsignedByteType],
			priorityETC1S: 2,
			priorityUASTC: 4,
			needsPowerOfTwo: !1
		},
		{
			if: "pvrtcSupported",
			basisFormat: [o.ETC1S, o.UASTC],
			transcoderFormat: [a.PVRTC1_4_RGB, a.PVRTC1_4_RGBA],
			engineFormat: [r.RGB_PVRTC_4BPPV1_Format, r.RGBA_PVRTC_4BPPV1_Format],
			engineType: [i.UnsignedByteType],
			priorityETC1S: 5,
			priorityUASTC: 6,
			needsPowerOfTwo: !0
		},
		{
			if: "bptcSupported",
			basisFormat: [o.UASTC_HDR],
			transcoderFormat: [a.BC6H],
			engineFormat: [r.RGB_BPTC_UNSIGNED_Format],
			engineType: [i.HalfFloatType],
			priorityHDR: 1,
			needsPowerOfTwo: !1
		},
		{
			basisFormat: [o.ETC1S, o.UASTC],
			transcoderFormat: [a.RGBA32, a.RGBA32],
			engineFormat: [r.RGBAFormat, r.RGBAFormat],
			engineType: [i.UnsignedByteType, i.UnsignedByteType],
			priorityETC1S: 100,
			priorityUASTC: 100,
			needsPowerOfTwo: !1
		},
		{
			basisFormat: [o.UASTC_HDR],
			transcoderFormat: [a.RGBA_HALF],
			engineFormat: [r.RGBAFormat],
			engineType: [i.HalfFloatType],
			priorityHDR: 100,
			needsPowerOfTwo: !1
		}
	], u = {
		[o.ETC1S]: l.filter((e) => e.basisFormat.includes(o.ETC1S)).sort((e, t) => e.priorityUASTC - t.priorityUASTC),
		[o.UASTC]: l.filter((e) => e.basisFormat.includes(o.UASTC)).sort((e, t) => e.priorityUASTC - t.priorityUASTC),
		[o.UASTC_HDR]: l.filter((e) => e.basisFormat.includes(o.UASTC_HDR)).sort((e, t) => e.priorityHDR - t.priorityHDR)
	};
	function d(t, n, r, i) {
		let a = u[t];
		for (let o = 0; o < a.length; o++) {
			let s = a[o];
			if (!(s.if && !e[s.if]) && s.basisFormat.includes(t) && !(i && s.transcoderFormat.length < 2) && !(s.needsPowerOfTwo && !(f(n) && f(r)))) return {
				transcoderFormat: s.transcoderFormat[+!!i],
				engineFormat: s.engineFormat[+!!i],
				engineType: s.engineType[0]
			};
		}
		throw Error("THREE.KTX2Loader: Failed to identify transcoding target.");
	}
	function f(e) {
		return e <= 2 || (e & e - 1) == 0 && e !== 0;
	}
	function p(e) {
		if (e.length === 1) return e[0];
		let t = 0;
		for (let n = 0; n < e.length; n++) {
			let r = e[n];
			t += r.byteLength;
		}
		let n = new Uint8Array(t), r = 0;
		for (let t = 0; t < e.length; t++) {
			let i = e[t];
			n.set(i, r), r += i.byteLength;
		}
		return n;
	}
};
var Ki = /* @__PURE__ */ new Set([
	pe,
	De,
	Oe
]), qi = {
	109: pe,
	97: pe,
	37: pe,
	43: pe,
	103: De,
	83: De,
	16: De,
	22: De,
	100: Oe,
	76: Oe,
	15: Oe,
	9: Oe,
	148: we,
	152: _e,
	[Ai]: me,
	158: me,
	157: me,
	166: he,
	165: he,
	133: ye,
	134: ye,
	131: Ee,
	132: Ee,
	138: be,
	137: be,
	142: xe,
	141: xe,
	146: ge,
	145: ge
}, Ji = {
	109: oe,
	97: se,
	37: D,
	43: D,
	103: oe,
	83: se,
	16: D,
	22: D,
	100: oe,
	76: se,
	15: D,
	9: D,
	148: D,
	152: D,
	[Ai]: se,
	166: D,
	165: D
};
async function Yi(e) {
	let { vkFormat: t } = e;
	if (qi[t] === void 0) throw Error("THREE.KTX2Loader: Unsupported vkFormat.");
	let n;
	e.supercompressionScheme === 2 && (Wi ||= new Promise(async (e) => {
		let t = new Ri();
		await t.init(), e(t);
	}), n = await Wi);
	let r = [];
	for (let i = 0; i < e.levels.length; i++) {
		let a = Math.max(1, e.pixelWidth >> i), o = Math.max(1, e.pixelHeight >> i), s = e.pixelDepth ? Math.max(1, e.pixelDepth >> i) : 0, c = e.levels[i], l;
		if (e.supercompressionScheme === 0) l = c.levelData;
		else if (e.supercompressionScheme === 2) l = n.decode(c.levelData, c.uncompressedByteLength);
		else throw Error("THREE.KTX2Loader: Unsupported supercompressionScheme.");
		let u;
		u = Ji[t] === oe ? new Float32Array(l.buffer, l.byteOffset, l.byteLength / Float32Array.BYTES_PER_ELEMENT) : Ji[t] === se ? new Uint16Array(l.buffer, l.byteOffset, l.byteLength / Uint16Array.BYTES_PER_ELEMENT) : l, r.push({
			data: u,
			width: a,
			height: o,
			depth: s
		});
	}
	let i;
	if (Ki.has(qi[t])) i = e.pixelDepth === 0 ? new ie(r[0].data, e.pixelWidth, e.pixelHeight) : new E(r[0].data, e.pixelWidth, e.pixelHeight, e.pixelDepth);
	else {
		if (e.pixelDepth > 0) throw Error("THREE.KTX2Loader: Unsupported pixelDepth.");
		i = new re(r, e.pixelWidth, e.pixelHeight), i.minFilter = r.length === 1 ? ce : le, i.magFilter = ce;
	}
	return i.mipmaps = r, i.type = Ji[t], i.format = qi[t], i.colorSpace = Xi(e), i.needsUpdate = !0, Promise.resolve(i);
}
function Xi(e) {
	let t = e.dataFormatDescriptor[0];
	return t.colorPrimaries === 1 ? t.transferFunction === 2 ? ke : ue : t.colorPrimaries === 10 ? t.transferFunction === 2 ? Bi : Vi : (t.colorPrimaries === 0 || console.warn(`THREE.KTX2Loader: Unsupported color primaries, "${t.colorPrimaries}"`), fe);
}
//#endregion
//#region src/engine/runtimeTextureLoader.ts
var Zi = class {
	imageLoader = new T.TextureLoader();
	ktx2Loader;
	constructor(e, t = "/basis/") {
		this.ktx2Loader = new Gi().setTranscoderPath(t).detectSupport(e), i(d(e));
	}
	loadAsync(e) {
		return e.startsWith("original:") ? i().loadAsync(e) : /\.ktx2(?:[?#]|$)/i.test(e) ? this.ktx2Loader.loadAsync(e) : this.imageLoader.loadAsync(e);
	}
	dispose() {
		this.ktx2Loader.dispose();
	}
}, Qi = {
	maxOutputSize: 1024,
	enabled: !1
}, $i = 2048;
function ea(e, t, n) {
	let r = Math.max(1, Number.isFinite(e) ? e : 1), i = Math.max(1, Number.isFinite(t) ? t : 1);
	return Math.min(Qi.maxOutputSize / i, $i / Math.max(r, i));
}
//#endregion
//#region src/original/unityAnimationClip.ts
function I(e, t) {
	if (!e) throw Error(t);
}
var L = Math.fround, ta = /* @__PURE__ */ function(e) {
	return e[e.Transform = 4] = "Transform", e[e.SkinnedMeshRenderer = 137] = "SkinnedMeshRenderer", e;
}({}), na = /* @__PURE__ */ function(e) {
	return e[e.Position = 1] = "Position", e[e.Rotation = 2] = "Rotation", e[e.Scale = 3] = "Scale", e[e.EulerAngles = 4] = "EulerAngles", e;
}({});
function ra(e, t) {
	return e === 4 ? t === 2 ? 4 : t === 1 || t === 3 || t === 4 ? 3 : 1 : 1;
}
function ia(e) {
	let t = e.m_Name, n = e.m_MuscleClip;
	I(!e.m_Legacy && !e.m_Compressed, `${t}: legacy / compressed clips are not built clips`), I(e.m_Events.length === 0, `${t}: animation events are not supported`), I(e.m_ClipBindingConstant.pptrCurveMapping.length === 0, `${t}: object reference curves are not supported`), I(!n.m_LoopBlend && !n.m_Mirror && n.m_CycleOffset === 0, `${t}: loop pose / mirror / cycle offset are not supported`);
	let r = n.m_Clip.data, i = r.m_StreamedClip, a = r.m_DenseClip, o = r.m_ConstantClip.data;
	I(i.discreteCurveCount === 0, `${t}: discrete streamed curves are not supported`), I(a.m_SampleArray.length === a.m_FrameCount * a.m_CurveCount, `${t}: truncated dense clip`);
	let s = [], c = 0;
	for (let n of e.m_ClipBindingConstant.genericBindings) {
		I(!n.isPPtrCurve && !n.isIntCurve && !n.isSerializeReferenceCurve, `${t}: object / integer curves are not supported`), I(n.typeID === 4 && n.customType === 0 && n.attribute >= 1 && n.attribute <= 3 || n.typeID === 4 && n.attribute === 4 && n.customType >= 0 && n.customType <= 5 || n.typeID === 137 && n.customType === 20, `${t}: unsupported binding type ${n.typeID} / custom ${n.customType} / attribute ${n.attribute}`);
		let e = ra(n.typeID, n.attribute);
		s.push({
			path: n.path >>> 0,
			attribute: n.attribute >>> 0,
			typeID: n.typeID,
			customType: n.customType,
			offset: c,
			dimension: e
		}), c += e;
	}
	let l = i.curveCount + a.m_CurveCount + o.length;
	I(c === l, `${t}: bindings cover ${c} curves, the clip has ${l}`);
	let u = i.data, d = new DataView(u.buffer, u.byteOffset, u.byteLength), f = Array.from({ length: i.curveCount }, () => []), p = 0, m = -Infinity;
	for (; p < d.byteLength;) {
		let e = d.getFloat32(p, !0), n = d.getUint32(p + 4, !0);
		p += 8, I(e >= m, `${t}: streamed frames out of order`), m = e;
		for (let r = 0; r < n; r++, p += 20) {
			let n = d.getInt32(p, !0);
			I(n >= 0 && n < i.curveCount, `${t}: streamed key for curve ${n}`), f[n].push({
				time: e,
				at: p + 4
			});
		}
	}
	I(p === d.byteLength, `${t}: truncated streamed clip`);
	let h = new Uint32Array(i.curveCount + 1), g = 0;
	for (let e = 0; e < i.curveCount; e++) h[e] = g, I(f[e].length > 0, `${t}: streamed curve ${e} has no keys`), g += f[e].length;
	h[i.curveCount] = g;
	let _ = new Float32Array(g), v = new Float32Array(g * 4);
	for (let e = 0, t = 0; e < i.curveCount; e++) for (let n of f[e]) {
		_[t] = n.time;
		for (let e = 0; e < 4; e++) v[t * 4 + e] = d.getFloat32(n.at + e * 4, !0);
		t++;
	}
	return {
		name: t,
		startTime: n.m_StartTime,
		stopTime: n.m_StopTime,
		isLooping: n.m_LoopTime,
		bindings: s,
		curveCount: l,
		streamed: {
			curveCount: i.curveCount,
			keyStart: h,
			keyTimes: _,
			keyCoefficients: v
		},
		dense: {
			curveCount: a.m_CurveCount,
			frameCount: a.m_FrameCount,
			sampleRate: a.m_SampleRate,
			beginTime: a.m_BeginTime,
			samples: Float32Array.from(a.m_SampleArray)
		},
		constants: Float32Array.from(o)
	};
}
function aa(e) {
	return L(e.stopTime - e.startTime);
}
function oa(e, t, n) {
	let r = L(t), { streamed: i, dense: a, constants: o } = e, { keyStart: s, keyTimes: c, keyCoefficients: l } = i;
	for (let e = 0; e < i.curveCount; e++) {
		let t = s[e], i = s[e + 1] - 1;
		for (; t < i;) {
			let e = t + i + 1 >> 1;
			c[e] <= r ? t = e : i = e - 1;
		}
		let a = t * 4, o = L(r - c[t]);
		n[e] = L(L(L(L(L(L(l[a] * o) + l[a + 1]) * o) + l[a + 2]) * o) + l[a + 3]);
	}
	let u = i.curveCount;
	if (a.curveCount > 0) {
		let e = L(L(r - a.beginTime) * a.sampleRate), t = Math.floor(e), i = L(e - t), o = a.frameCount - 1, s = Math.min(Math.max(t, 0), o) * a.curveCount, c = Math.min(Math.max(t + 1, 0), o) * a.curveCount;
		for (let e = 0; e < a.curveCount; e++) {
			let t = a.samples[s + e];
			n[u + e] = L(t + L(L(a.samples[c + e] - t) * i));
		}
	}
	return n.set(o, u + a.curveCount), n;
}
//#endregion
//#region src/original/partSpring.ts
function sa(e) {
	if (typeof e == "bigint") return Number(e);
	if (e instanceof Uint8Array || ArrayBuffer.isView(e)) return Array.from(e);
	if (Array.isArray(e)) return e.map(sa);
	if (e && typeof e == "object") {
		let t = {};
		for (let [n, r] of Object.entries(e)) t[n] = sa(r);
		return t;
	}
	return e;
}
function R(e, t) {
	if (!e || typeof e != "object" || Array.isArray(e)) return;
	let n = e;
	if (t in n) return n[t];
	let r = t.toLowerCase();
	for (let e of Object.keys(n)) if (e.toLowerCase() === r) return n[e];
}
function z(e) {
	return !!e && typeof e == "object" && !Array.isArray(e);
}
var B = (e, t) => {
	let n = R(e, t);
	return typeof n == "number" ? Math.fround(n) : null;
}, V = (e, t) => {
	let n = R(e, t);
	return typeof n == "number" && n >= -2147483648 && n <= 2147483647 ? Math.trunc(n) : null;
}, ca = (e, t) => {
	let n = R(e, t);
	return typeof n == "number" && Number.isInteger(n) ? n : null;
}, H = (e, t) => {
	let n = R(e, t);
	return typeof n == "boolean" ? n : typeof n == "number" ? Number.isInteger(n) ? n !== 0 : Math.abs(n) > 1e-5 : null;
}, la = (e, t) => {
	let n = R(e, t);
	return typeof n == "string" && n.trim() ? n : null;
}, U = (e, t) => {
	let n = R(e, t);
	return z(n) ? ua(n) : null;
};
function ua(e) {
	let t = B(e, "x") ?? B(e, "X"), n = B(e, "y") ?? B(e, "Y"), r = B(e, "z") ?? B(e, "Z");
	return t !== null && n !== null && r !== null ? {
		x: t,
		y: n,
		z: r
	} : null;
}
var W = (e, t) => {
	let n = R(e, t);
	return Array.isArray(n) ? n : null;
};
function da(e) {
	if (e == null) return null;
	if (typeof e == "boolean") return e;
	if (typeof e == "number" || typeof e == "bigint") return Number(e) === 1 || Number(e) !== 0 && null;
	let t = String(e).trim().toLowerCase();
	return t === "true" || t !== "false" && null;
}
var G = (e, t, n) => da(e[t]) ?? n, K = (e, t, n) => {
	let r = e[t];
	return typeof r == "number" ? Math.fround(r) : n;
}, fa = (e, t) => {
	let n = e[t];
	return typeof n == "number" ? Math.fround(n) : null;
}, pa = (e, t) => {
	let n = e[t];
	return z(n) ? {
		x: K(n, "x", K(n, "X", 0)),
		y: K(n, "y", K(n, "Y", 0)),
		z: K(n, "z", K(n, "Z", 0))
	} : null;
};
function ma(e, t) {
	return e === t ? 0 : e == null ? -1 : t == null ? 1 : e < t ? -1 : 1;
}
function q(e, ...t) {
	return [...e].sort((e, n) => {
		for (let r of t) {
			let t = r(e), i = r(n), a = typeof t == "string" || typeof i == "string" || t === null || i === null || t === void 0 || i === void 0 ? ma(t, i) : t < i ? -1 : +(t > i);
			if (a) return a;
		}
		return 0;
	});
}
var J = (e) => {
	if (!e || !e.trim()) return null;
	let t = e.indexOf("/");
	return t < 0 ? e : e.slice(0, t);
};
function Y(e) {
	for (let t of Object.keys(e)) (e[t] === null || e[t] === void 0) && delete e[t];
	return e;
}
var ha = {
	1818360609: "RotationConstraint",
	1773428102: "ParentConstraint",
	895512359: "AimConstraint",
	1818360608: "PositionConstraint"
}, ga = [
	"RotationConstraint",
	"ParentConstraint",
	"AimConstraint",
	"PositionConstraint"
], _a = {
	[r.MeshRenderer]: "MeshRenderer",
	[r.SkinnedMeshRenderer]: "SkinnedMeshRenderer"
}, va = new Set([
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
].map((e) => e.toLowerCase())), ya = class {
	bundle;
	objects;
	refs = /* @__PURE__ */ new Map();
	activeSelf = /* @__PURE__ */ new Map();
	constructor(e, t) {
		this.bundle = e, this.objects = t;
		for (let n of t) {
			if (n.classId !== r.GameObject) continue;
			let t = n.read(), i = e.gameObjectTransform(t), a = i === null ? null : e.transformPath(i), o = this.goActiveSelf(n.pathId), s = this.goActiveInHierarchy(n.pathId, /* @__PURE__ */ new Set());
			this.refs.set(Number(n.pathId), {
				fileId: 0,
				pathId: Number(n.pathId),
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
		for (let n of t) if (n.classId === r.MonoBehaviour) {
			let t = n.read(), r = this.gameObjectRef(t.m_GameObject);
			this.refs.set(Number(n.pathId), {
				fileId: 0,
				pathId: Number(n.pathId),
				name: r?.name ?? e.script(t).name,
				transformPath: r?.transformPath,
				activeSelf: r?.activeSelf,
				activeInHierarchy: r?.activeInHierarchy
			});
		} else if (_a[n.classId]) {
			let e = n.read(), t = this.gameObjectRef(e.m_GameObject);
			this.refs.set(Number(n.pathId), {
				fileId: 0,
				pathId: Number(n.pathId),
				name: t?.name ?? _a[n.classId],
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
		if (!z(e)) return null;
		let t = V(e, "m_FileID") ?? 0, n = ca(e, "m_PathID") ?? 0;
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
}, ba = (e) => e ? Y({ ...e }) : null;
function xa(e) {
	let t = [], n = (e, t) => {
		if (Array.isArray(e)) for (let r of e) n(r, t);
		else if (z(e)) {
			let r = V(e, "m_FileID"), i = ca(e, "m_PathID");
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
function Sa(e, t, n, i) {
	let a = new ya(e, t), o = t.filter((e) => _a[e.classId]), s = new Map(o.map((e) => [Number(e.pathId), sa(e.read())])), c = new Map(o.map((e) => [Number(e.pathId), H(s.get(Number(e.pathId)), "m_Enabled")])), l = t.filter((e) => e.classId === r.MonoBehaviour).map((t) => {
		let n = t.read(), r = e.script(n);
		return {
			object: t,
			pathId: Number(t.pathId),
			scriptName: r.name,
			scriptNamespace: r.namespace,
			raw: sa(n)
		};
	}), u = (e, t) => e.scriptName.toLowerCase() === t.toLowerCase(), d = /* @__PURE__ */ new Set();
	for (let e of l.filter((e) => u(e, "SpringManager"))) for (let t of W(e.raw, "springBones") ?? []) {
		let e = a.objectRef(t);
		e && d.add(e.pathId);
	}
	let f = l.filter((e) => va.has(e.scriptName.toLowerCase())), p = new Map(l.map((e) => [e.pathId, e])), m = [];
	for (let e of f) Object.keys(e.raw).length || m.push(`MonoBehaviour ${e.scriptName}:${e.pathId} has no readable typetree payload.`);
	let h = (e) => a.gameObjectRef(e.object.read().m_GameObject), g = (e) => ({
		pathId: e.pathId,
		scriptName: e.scriptName,
		gameObject: h(e),
		raw: e.raw
	}), _ = f.filter((e) => u(e, "SpringManager")).map(g), v = [...d].map((e) => p.get(e)).filter((e) => !!e).map((e) => ({
		pathId: e.pathId,
		scriptName: e.scriptName,
		gameObject: h(e),
		pivotNode: a.objectRef(R(e.raw, "pivotNode")),
		radius: B(e.raw, "radius"),
		stiffnessForce: B(e.raw, "stiffnessForce"),
		dragForce: B(e.raw, "dragForce"),
		windInfluence: B(e.raw, "windInfluence"),
		springForce: U(e.raw, "springForce"),
		lengthLimitTargets: (W(e.raw, "lengthLimitTargets") ?? []).map((e) => a.objectRef(e)).filter((e) => !!e),
		colliders: [
			"colliders",
			"sphereColliders",
			"capsuleColliders",
			"panelColliders"
		].flatMap((t) => W(e.raw, t) ?? []).map((e) => a.objectRef(e)).filter((e) => !!e),
		raw: e.raw
	}));
	for (let e of d) p.has(e) || m.push(`SpringManager referenced missing spring bone MonoBehaviour PathID ${e}.`);
	let y = (e) => {
		let t = R(e.raw, "linkedRenderer"), n = z(t) ? ca(t, "m_PathID") : null, r = n !== null && c.has(n) ? c.get(n) : null;
		return {
			pathId: e.pathId,
			scriptName: e.scriptName,
			gameObject: h(e),
			linkedRenderer: a.objectRef(t),
			linkedRendererEnabled: r,
			radius: B(e.raw, "radius"),
			height: B(e.raw, "height") ?? B(e.raw, "length"),
			center: U(e.raw, "center") ?? U(e.raw, "offset"),
			direction: U(e.raw, "direction"),
			raw: e.raw
		};
	}, b = f.filter((e) => u(e, "SpringSphereCollider")).map(y), x = f.filter((e) => u(e, "SpringCapsuleCollider")).map(y), S = f.filter((e) => u(e, "SpringPanelCollider")).map(y), C = l.filter((e) => u(e, "ForceVolume") || u(e, "WindVolume") || u(e, "WindVolumeOneSelf")).map(g), w = f.filter((e) => u(e, "SpringBonePivot")).map(g), ee = f.filter((e) => u(e, "ExtraBone")).map((e) => ({
		pathId: e.pathId,
		scriptName: e.scriptName,
		gameObject: h(e),
		referenceBone: a.objectRef(R(e.raw, "referenceBone")),
		rotationOrder: V(e.raw, "rotationOrder"),
		coefficient: B(e.raw, "coefficient"),
		defaultEulerAngles: U(e.raw, "defaultEulerAngles"),
		axisX: V(e.raw, "axisX"),
		axisY: V(e.raw, "axisY"),
		axisZ: V(e.raw, "axisZ"),
		raw: e.raw
	})), T = Da(l), te = Ea(l), ne = f.find((e) => u(e, "SekaiCharacterHair")), re = ne ? {
		pathId: ne.pathId,
		scriptName: ne.scriptName,
		gameObject: h(ne),
		headTransform: a.objectRef(R(ne.raw, "headTransform")),
		offset: U(ne.raw, "offset"),
		raw: ne.raw
	} : null, E = f.find((e) => u(e, "SekaiCharacterEye")), ie = (e, t) => {
		let n = R(e, t);
		if (!z(n)) return null;
		let r = V(n, "TileX"), i = V(n, "TileY"), a = V(n, "Sample");
		return r !== null && i !== null && a !== null ? {
			tileX: r,
			tileY: i,
			sample: a
		} : null;
	}, ae = (e, t) => {
		let n = R(e, t);
		if (!z(n)) return null;
		let r = B(n, "r") ?? B(n, "R"), i = B(n, "g") ?? B(n, "G"), a = B(n, "b") ?? B(n, "B"), o = B(n, "a") ?? B(n, "A");
		return r !== null && i !== null && a !== null && o !== null ? {
			r,
			g: i,
			b: a,
			a: o
		} : null;
	}, oe = E ? {
		pathId: E.pathId,
		scriptName: E.scriptName,
		gameObject: h(E),
		lightInfluence: B(E.raw, "lightInfluence"),
		lightInfluenceForEyeHighlight: B(E.raw, "lightInfluenceForEyeHighlight"),
		tintColor: ae(E.raw, "tintColor"),
		emissionColor: ae(E.raw, "emissionColor"),
		baseTiling: ie(E.raw, "baseTiling"),
		highlightTiling: ie(E.raw, "highlightTiling"),
		leftEyeCloseBlendShapeValue: B(E.raw, "leftEyeCloseBlendShapeValue"),
		rightEyeCloseBlendShapeValue: B(E.raw, "rightEyeCloseBlendShapeValue"),
		raw: E.raw
	} : null;
	return f.length || m.push("No SpringManager/SpringBone/Spring*Collider MonoBehaviours found."), !_.length && v.length && m.push("SpringBone entries were found, but SpringManager was not found."), {
		version: 1,
		bundlePath: i,
		partKind: n,
		prefabGraph: Ca(a, n, i, l, s),
		managers: _,
		bones: v,
		sphereColliders: b,
		capsuleColliders: x,
		panelColliders: S,
		forceProviders: C,
		springBonePivots: w,
		extraBones: ee,
		accessoryTransformAdjustments: T,
		funit: te,
		characterHair: re,
		characterEye: oe,
		warnings: m
	};
}
function Ca(e, t, n, i, a) {
	let { bundle: o, objects: s } = e, c = q(s.filter((e) => e.classId === r.GameObject).map((e) => {
		let t = e.read(), n = o.gameObjectTransform(t);
		return {
			o: e,
			go: t,
			t: n,
			path: n === null ? t.m_Name : o.transformPath(n)
		};
	}), (e) => e.path, (e) => e.o.pathId).map((t) => Y({
		pathId: Number(t.o.pathId),
		name: t.go.m_Name,
		activeSelf: e.goActiveSelf(t.o.pathId),
		activeInHierarchy: e.goActiveInHierarchy(t.o.pathId, /* @__PURE__ */ new Set()),
		transformPathId: t.t === null ? null : Number(t.t),
		transformPath: t.t === null ? null : o.transformPath(t.t),
		componentPathIds: t.go.m_Component.map((e) => Number(e.component.m_PathID)).filter((e) => e !== 0)
	})), l = q(s.filter((e) => e.classId === r.Transform).map((e) => ({
		o: e,
		t: e.read(),
		path: o.transformPath(e.pathId)
	})), (e) => e.path, (e) => e.o.pathId).map((e) => {
		let t = o.read(e.t.m_GameObject);
		return Y({
			pathId: Number(e.o.pathId),
			gameObjectPathId: e.t.m_GameObject.m_PathID === 0n ? null : Number(e.t.m_GameObject.m_PathID),
			name: t?.m_Name ?? null,
			transformPath: e.path,
			poseRoot: J(e.path),
			parentPathId: e.t.m_Father.m_PathID === 0n ? null : Number(e.t.m_Father.m_PathID),
			childPathIds: e.t.m_Children.map((e) => Number(e.m_PathID)).filter((e) => e !== 0),
			localPosition: { ...e.t.m_LocalPosition },
			localRotation: { ...e.t.m_LocalRotation },
			localScale: { ...e.t.m_LocalScale }
		});
	}), u = q(s.filter((e) => _a[e.classId]).map((t) => {
		let n = t.read();
		return {
			o: t,
			r: n,
			go: e.gameObjectRef(n.m_GameObject)
		};
	}), (e) => e.go?.transformPath, (e) => e.o.pathId).map((t) => {
		let n = t.o.classId === r.SkinnedMeshRenderer, i = null;
		if (n) i = t.r.m_Mesh ?? null;
		else {
			let n = e.bundle.read(t.r.m_GameObject)?.m_Component.map((t) => e.bundle.local(t.component)).find((e) => e?.classId === r.MeshFilter);
			i = n ? n.read().m_Mesh : null;
		}
		let o = i ? e.bundle.read(i) : null, s = a.get(Number(t.o.pathId));
		return Y({
			pathId: Number(t.o.pathId),
			typeName: _a[t.o.classId],
			gameObjectPathId: t.r.m_GameObject.m_PathID === 0n ? null : Number(t.r.m_GameObject.m_PathID),
			transformPathId: t.go?.transformPathId ?? null,
			name: t.go?.name ?? null,
			transformPath: t.go?.transformPath ?? null,
			poseRoot: J(t.go?.transformPath),
			activeSelf: t.go?.activeSelf ?? null,
			activeInHierarchy: t.go?.activeInHierarchy ?? null,
			enabled: H(s, "m_Enabled") ?? !1,
			meshPathId: i && i.m_PathID !== 0n ? Number(i.m_PathID) : null,
			meshName: o?.m_Name ?? null,
			skinnedMeshBones: n ? (t.r.m_Bones ?? []).map((e) => Number(e.m_PathID)).filter((e) => e !== 0) : [],
			rootBonePathId: s ? e.objectRef(R(s, "m_RootBone"))?.pathId ?? null : null,
			materialFileIds: t.r.m_Materials.map((e) => e.m_FileID),
			materialPathIds: t.r.m_Materials.map((e) => Number(e.m_PathID))
		});
	}), d = q(s.filter((e) => e.classId === r.Animator).map((t) => {
		let n = t.read();
		return {
			o: t,
			a: n,
			go: e.gameObjectRef(n.m_GameObject)
		};
	}), (e) => e.go?.transformPath, (e) => e.o.pathId).map((e) => Y({
		pathId: Number(e.o.pathId),
		gameObjectPathId: e.a.m_GameObject.m_PathID === 0n ? null : Number(e.a.m_GameObject.m_PathID),
		name: e.go?.name ?? null,
		transformPath: e.go?.transformPath ?? null,
		poseRoot: J(e.go?.transformPath),
		enabled: Number(e.a.m_Enabled) !== 0,
		hasTransformHierarchy: !!e.a.m_HasTransformHierarchy,
		avatarPathId: e.a.m_Avatar.m_PathID === 0n ? null : Number(e.a.m_Avatar.m_PathID),
		controllerPathId: e.a.m_Controller.m_PathID === 0n ? null : Number(e.a.m_Controller.m_PathID)
	})), f = q(i.map((t) => ({
		m: t,
		go: e.gameObjectRef(t.object.read().m_GameObject)
	})), (e) => e.go?.transformPath, (e) => e.m.scriptName, (e) => e.m.object.pathId).map((e) => {
		let t = e.m.object.read().m_GameObject;
		return Y({
			pathId: e.m.pathId,
			scriptName: e.m.scriptName,
			gameObjectPathId: t.m_PathID === 0n ? null : Number(t.m_PathID),
			name: e.go?.name ?? null,
			transformPath: e.go?.transformPath ?? null,
			poseRoot: J(e.go?.transformPath),
			enabled: H(e.m.raw, "m_Enabled"),
			objectReferenceFields: xa(e.m.raw)
		});
	}), p = q(s.filter((e) => ha[e.classId]).map((t) => {
		let n = sa(t.read());
		return {
			o: t,
			raw: n,
			owner: e.objectRef(R(n, "m_GameObject")),
			typeName: ha[t.classId]
		};
	}), (e) => e.owner?.transformPath, (e) => e.typeName, (e) => e.o.pathId).map((t) => Ta(e, t.o, t.raw, t.owner, t.typeName)), m = l.filter((e) => e.parentPathId === void 0).map((e) => e.pathId);
	return {
		version: 1,
		partKind: t,
		bundlePath: n,
		gameObjects: c,
		transforms: l,
		renderers: u,
		animators: d,
		monoBehaviours: f,
		constraints: p,
		constraintCapability: {
			requestedTypes: ga,
			supportedTypes: ga,
			missingTypes: []
		},
		rootTransformPathIds: m
	};
}
function wa(e, t) {
	let n = H(e, `${t}X`), r = H(e, `${t}Y`), i = H(e, `${t}Z`);
	return n === null && r === null && i === null ? null : !!n | (r ? 2 : 0) | (i ? 4 : 0);
}
function Ta(e, t, n, r, i) {
	let a = e.objectRef(R(n, "m_WorldUpObject") ?? R(n, "worldUpObject") ?? R(n, "WorldUpObject")), o = (e) => {
		if (Array.isArray(e)) return e;
		if (!z(e)) return null;
		for (let t of [
			"data",
			"Array",
			"items"
		]) if (R(e, t) !== void 0) return o(R(e, t));
		return null;
	}, s = (...e) => {
		for (let t of e) {
			let e = R(n, t);
			if (e === void 0) continue;
			let r = o(e);
			if (r) return r;
		}
		return null;
	}, c = s("m_Sources", "sources", "Sources") ?? [], l = s("m_TranslationOffsets", "translationOffsets", "TranslationOffsets"), u = s("m_RotationOffsets", "rotationOffsets", "RotationOffsets"), d = (e, t) => e && z(e[t]) ? ua(e[t]) : null, f = c.flatMap((t, n) => {
		if (!z(t)) return [];
		let r = e.objectRef(R(t, "sourceTransform") ?? R(t, "m_SourceTransform") ?? R(t, "transform") ?? R(t, "Transform"));
		return [Y({
			sourcePathId: r?.pathId ?? null,
			sourceName: r?.name ?? null,
			sourcePath: r?.transformPath ?? null,
			weight: B(t, "weight") ?? B(t, "m_Weight") ?? 1,
			translationOffset: U(t, "translationOffset") ?? U(t, "m_TranslationOffset") ?? U(t, "offset") ?? U(t, "m_Offset") ?? d(l, n),
			rotationOffset: U(t, "rotationOffset") ?? U(t, "m_RotationOffset") ?? d(u, n)
		})];
	}), p = i === "RotationConstraint" ? "rotation" : i === "ParentConstraint" ? "parent" : i === "PositionConstraint" ? "position" : "aim";
	return Y({
		pathId: Number(t.pathId),
		type: p,
		typeName: i,
		gameObjectPathId: r?.pathId ?? null,
		ownerName: r?.name ?? null,
		ownerPath: r?.transformPath ?? null,
		poseRoot: J(r?.transformPath),
		enabled: H(n, "m_Enabled"),
		active: H(n, "m_ConstraintActive") ?? H(n, "constraintActive") ?? H(n, "m_Active"),
		weight: B(n, "m_Weight") ?? B(n, "weight") ?? 1,
		locked: H(n, "m_Locked") ?? H(n, "locked"),
		translationAxis: wa(n, "m_AffectTranslation") ?? V(n, "m_TranslationAxes") ?? V(n, "m_TranslationAxis") ?? V(n, "translationAxis"),
		rotationAxis: wa(n, "m_AffectRotation") ?? V(n, "m_RotationAxes") ?? V(n, "m_RotationAxis") ?? V(n, "m_Axes") ?? V(n, "rotationAxis"),
		translationAtRest: U(n, "m_TranslationAtRest") ?? U(n, "translationAtRest"),
		rotationAtRest: U(n, "m_RotationAtRest") ?? U(n, "rotationAtRest"),
		translationOffset: U(n, "m_TranslationOffset") ?? U(n, "translationOffset"),
		rotationOffset: U(n, "m_RotationOffset") ?? U(n, "rotationOffset"),
		aimVector: U(n, "m_AimVector") ?? U(n, "aimVector"),
		upVector: U(n, "m_UpVector") ?? U(n, "upVector"),
		worldUpVector: U(n, "m_WorldUpVector") ?? U(n, "worldUpVector"),
		worldUpType: V(n, "m_UpType") ?? V(n, "m_WorldUpType") ?? V(n, "worldUpType"),
		worldUpObjectPathId: a?.pathId ?? null,
		worldUpObjectName: a?.name ?? null,
		worldUpObjectPath: a?.transformPath ?? null,
		sources: f,
		objectReferenceFields: xa(n)
	});
}
function Ea(e) {
	let t = e.filter((e) => e.scriptNamespace === "FUnit" || e.scriptNamespace.startsWith("FUnit.")), n = [...new Set(t.map((e) => e.scriptNamespace.trim() ? `${e.scriptNamespace}.${e.scriptName}` : e.scriptName))].sort(ma), r = (e) => t.filter((t) => t.scriptName.toLowerCase() === e.toLowerCase()).length;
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
}
function Da(e) {
	let t = /* @__PURE__ */ new Set();
	for (let n of e.filter((e) => e.scriptName.toLowerCase() === "characteraccessorytransformcontroller")) {
		let e = R(n.raw, "_characterAccessoryTransformData") ?? R(n.raw, "characterAccessoryTransformData"), r = z(e) ? ca(e, "m_PathID") : null;
		r !== null && t.add(r);
	}
	let n = e.filter((e) => e.scriptName.toLowerCase() === "characteraccessorytransformdata" && (!t.size || t.has(e.pathId))), r = /* @__PURE__ */ new Map();
	for (let e of n) {
		let t = R(e.raw, "_faceIdAccessoryTransformDict") ?? R(e.raw, "faceIdAccessoryTransformDict") ?? R(e.raw, "FaceIdAccessoryTransformDict") ?? e.raw, n = [];
		ja(t, null, n);
		for (let e of n) r.has(e.faceId) || r.set(e.faceId, e);
	}
	return [...r.values()].sort((e, t) => ma(e.faceId, t.faceId));
}
function Oa(e, t) {
	return z(R(e, t));
}
function ka(e, t) {
	return !t || !t.trim() || !z(e) || ![
		"pos",
		"position",
		"rot",
		"rotation",
		"rotationEulerDegrees",
		"scale"
	].some((t) => Oa(e, t)) ? null : {
		faceId: t,
		position: U(e, "pos") ?? U(e, "position") ?? {
			x: 0,
			y: 0,
			z: 0
		},
		rotationEulerDegrees: U(e, "rot") ?? U(e, "rotation") ?? U(e, "rotationEulerDegrees") ?? {
			x: 0,
			y: 0,
			z: 0
		},
		scale: U(e, "scale") ?? {
			x: 1,
			y: 1,
			z: 1
		}
	};
}
function Aa(e) {
	let t = e.split("/");
	return t.length === 2 && t.every((e) => e.trim());
}
function ja(e, t, n) {
	if (Array.isArray(e)) {
		for (let r of e) ja(r, t, n);
		return;
	}
	if (!z(e)) return;
	let r = la(e, "key") ?? la(e, "Key") ?? la(e, "faceId") ?? la(e, "FaceId") ?? t, i = R(e, "value") ?? R(e, "Value");
	if (i != null) {
		let e = ka(i, r);
		e && n.push(e), ja(i, r, n);
		return;
	}
	let a = ka(e, r);
	if (a) {
		n.push(a);
		return;
	}
	let o = W(e, "keys") ?? W(e, "Keys") ?? W(e, "_keys") ?? W(e, "m_keys"), s = W(e, "values") ?? W(e, "Values") ?? W(e, "_values") ?? W(e, "m_values");
	if (o && s) {
		for (let e = 0; e < Math.min(o.length, s.length); e++) {
			let t = typeof o[e] == "string" && o[e].trim() ? o[e] : null, r = ka(s[e], t);
			r && n.push(r);
		}
		return;
	}
	for (let [t, i] of Object.entries(e)) {
		let e = Aa(t) ? t : r, a = ka(i, e);
		if (a) {
			n.push(a);
			continue;
		}
		ja(i, e, n);
	}
}
var Ma = .01, Na = .05, Pa = [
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
], Fa = (e, t, n) => e?.name && e.name.trim() ? e.name : `${t}:${n}`, Ia = (e) => e ? [
	e.x,
	e.y,
	e.z
] : [
	0,
	0,
	0
], La = (e, t) => !!e && e.trim() !== "" && (e === t || e.startsWith(`${t}/`)), Ra = (e) => !e || !e.trim() ? 2 ** 53 - 1 : e.split("/").length - 1, za = (e) => {
	let t = e.lastIndexOf("/");
	return t <= 0 ? null : e.slice(0, t);
};
function Ba(e) {
	let t = [], n = [], r = /* @__PURE__ */ new Map(), i = (t, i) => {
		if (r.has(t.pathId)) return;
		let a = n.length;
		n.push(Y({
			index: a,
			partKind: e.partKind,
			name: `${e.partKind}:${Fa(t.gameObject, t.scriptName, t.pathId)}`,
			sourcePathId: t.pathId,
			scriptName: t.scriptName,
			enabled: (H(t.raw, "m_Enabled") ?? !0) && t.linkedRendererEnabled !== !1,
			linkedRenderer: t.linkedRenderer ? Y({
				pathId: t.linkedRenderer.pathId,
				name: t.linkedRenderer.name,
				path: t.linkedRenderer.transformPath
			}) : null,
			linkedRendererEnabled: t.linkedRendererEnabled,
			nodeName: t.gameObject?.name ?? null,
			nodePath: t.gameObject?.transformPath ?? null,
			poseRoot: J(t.gameObject?.transformPath),
			shape: i
		})), r.set(t.pathId, a);
	};
	for (let t of e.sphereColliders) i(t, { sphere: {
		offset: Ia(t.center),
		radius: Math.max(0, t.radius ?? Ma)
	} });
	for (let t of e.capsuleColliders) {
		let e = Math.max(0, t.height ?? Na);
		i(t, { capsule: {
			offset: Ia(t.center),
			radius: Math.max(0, t.radius ?? Ma),
			tail: [
				0,
				Math.fround(e),
				0
			]
		} });
	}
	for (let n of e.panelColliders) i(n, { panel: {
		width: Math.max(0, B(n.raw, "width") ?? n.radius ?? 0),
		height: Math.max(0, B(n.raw, "height") ?? n.height ?? 0)
	} }), t.push(`${e.partKind}: SpringPanelCollider ${Fa(n.gameObject, n.scriptName, n.pathId)} was preserved for PJSK runtime; VRMC_springBone has no direct panel collider shape.`);
	let a = [], o = new Map(e.bones.map((e) => [e.pathId, e])), s = (e) => [
		"colliders",
		"sphereColliders",
		"capsuleColliders",
		"panelColliders"
	].flatMap((t) => (W(e, t) ?? []).flatMap((e) => {
		if (!z(e)) return [];
		let t = ca(e, "m_PathID") ?? 0;
		return t === 0 ? [] : [t];
	}));
	for (let n of e.managers) {
		let i = n.gameObject?.transformPath, c;
		i && i.trim() ? (c = q(e.bones.filter((e) => La(e.gameObject?.transformPath, i)), (e) => Ra(e.gameObject?.transformPath), (e) => e.gameObject?.transformPath), c.length || t.push(`${e.partKind}: SpringManager ${n.pathId} has no SpringBone under ${i}; runtime FindSpringBones(true) would return none.`)) : (t.push(`${e.partKind}: SpringManager ${n.pathId} has no transform path; falling back to serialized springBones.`), c = (W(n.raw, "springBones") ?? []).flatMap((r) => {
			let i = z(r) ? ca(r, "m_PathID") ?? 0 : 0;
			if (i === 0) return [];
			let a = o.get(i);
			return a || t.push(`${e.partKind}: SpringManager ${n.pathId} references missing SpringBone PathID ${i}.`), a ? [a] : [];
		}));
		for (let n of Va(c)) {
			for (let i of n.bones) {
				let n = s(i.raw), o = [];
				for (let a of n) {
					let n = r.get(a);
					n === void 0 ? t.push(`${e.partKind}: SpringBone ${Fa(i.gameObject, i.scriptName, i.pathId)} references unsupported or missing collider PathID ${a}.`) : o.push(n);
				}
				o.length && a.push(Y({
					index: a.length,
					name: `${e.partKind}:${Fa(i.gameObject, i.scriptName, i.pathId)}:colliders`,
					partKind: e.partKind,
					sourceSpringBonePathId: i.pathId,
					colliders: o,
					sourceColliderPathIds: n,
					sourceKind: "direct",
					defaultRoot: J(i.gameObject?.transformPath)
				}));
			}
			if (n.bones.length) for (let i of n.bones) {
				let o = V(i.raw, "colliderFlag") ?? 0;
				if (o === 0) continue;
				let s = e.partKind.toLowerCase() === "head" ? null : e, c = Pa.filter((e) => (o & e.mask) !== 0), l = s ? [...s.capsuleColliders, ...s.sphereColliders].filter((e) => e.gameObject?.activeInHierarchy !== !1).filter((e) => c.some((t) => (e.gameObject?.name ?? "").toLowerCase().startsWith(t.prefix.toLowerCase()))) : [], u = l.map((e) => ({
					c: e,
					index: r.get(e.pathId)
				})).filter((e) => e.index !== void 0), d = /* @__PURE__ */ new Map();
				for (let e of u) {
					let t = J(e.c.gameObject?.transformPath) ?? "unknown", n = d.get(t) ?? [];
					n.includes(e.index) || n.push(e.index), d.set(t, n);
				}
				let f = J(i.gameObject?.transformPath), p = f === "body" || f === "sit_body" || f === "guitar_body" ? f : e.partKind.toLowerCase() === "head" || f === "face" ? "body" : null, m = p && d.get(p)?.length ? [...d.get(p)] : [...new Set(u.map((e) => e.index))];
				if (!m.length) {
					t.push(`${e.partKind}: Spring chain ${n.rootName} has colliderFlag ${o}, but no body colliders matched runtime CL_* prefixes [${c.map((e) => e.prefix).join(", ")}].`);
					continue;
				}
				a.push(Y({
					index: a.length,
					name: `${e.partKind}:${n.rootName}:${Fa(i.gameObject, i.scriptName, i.pathId)}:colliderFlag:${o}:runtime_body`,
					partKind: (s ?? e).partKind,
					sourceSpringBonePathId: i.pathId,
					colliders: m,
					sourceColliderPathIds: l.map((e) => e.pathId),
					sourceKind: "colliderFlag",
					colliderFlag: o,
					matchedPrefixes: c.map((e) => e.prefix),
					collidersByRoot: d.size ? Object.fromEntries(d) : null,
					defaultRoot: p
				}));
			}
		}
	}
	return {
		colliders: n,
		groups: a,
		warnings: t
	};
}
function Va(e) {
	if (!e.length) return [];
	let t = new Map(e.map((e, t) => [e.pathId, t])), n = (e) => q(e, (e) => Ra(e.gameObject?.transformPath), (e) => t.get(e.pathId) ?? 2 ** 53 - 1), r = new Set(e.flatMap((e) => [e.pivotNode?.transformPath, e.gameObject?.transformPath]).filter((e) => !!e && !!e.trim())), i = q([...r].filter((e) => {
		let t = za(e);
		return t === null || !r.has(t);
	}), (e) => Ra(e), (e) => e);
	if (!i.length) return [{
		rootName: "unresolved",
		bones: n(e)
	}];
	let a = /* @__PURE__ */ new Set(), o = [];
	for (let t of i) {
		let r = e.filter((e) => !a.has(e.pathId) && (La(e.gameObject?.transformPath, t) || La(e.pivotNode?.transformPath, t)));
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
function Ha(e, t) {
	let n = e[t];
	if (!z(n)) return null;
	let r = (e) => da(n[e]);
	return Y({
		active: r("active") ?? r("enabled") ?? r("Active") ?? r("Enabled") ?? r("m_Enabled") ?? !0,
		min: fa(n, "min"),
		max: fa(n, "max")
	});
}
function Ua(e, t) {
	let n = (e, t) => (W(e, t) ?? []).flatMap((e) => {
		let t = z(e) ? ca(e, "m_PathID") : null;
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
		return r === t.pathId || r === 0 && J(e.gameObject?.transformPath) === J(t.gameObject?.transformPath);
	}).map((e) => Y({
		sourcePathId: e.pathId,
		scriptName: e.scriptName,
		nodeName: e.gameObject?.name ?? null,
		nodePath: e.gameObject?.transformPath ?? null,
		activeSelf: e.gameObject?.activeSelf ?? null,
		activeInHierarchy: e.gameObject?.activeInHierarchy ?? null,
		springManagerPathId: t.pathId,
		raw: e.raw
	}));
}
var Wa = [
	"CL_Hip",
	"CL_Chest",
	"CL_Left_Arm",
	"CL_Right_Arm",
	"CL_Left_Elbow",
	"CL_Right_Elbow"
];
function Ga(e, t) {
	let n = e === "body" ? "Body" : "Head", r = Ba(t), i = t.managers.map((e) => Y({
		partKind: n,
		pathId: e.pathId,
		nodeName: e.gameObject?.name ?? null,
		nodePath: e.gameObject?.transformPath ?? null,
		poseRoot: J(e.gameObject?.transformPath),
		activeSelf: e.gameObject?.activeSelf ?? null,
		activeInHierarchy: e.gameObject?.activeInHierarchy ?? null,
		enabled: G(e.raw, "m_Enabled", !0),
		automaticUpdates: G(e.raw, "automaticUpdates", !0),
		enableLengthLimits: G(e.raw, "enableLengthLimits", !0),
		enableAngleLimits: G(e.raw, "enableAngleLimits", !0),
		enableCollision: G(e.raw, "enableCollision", !0),
		collideWithGround: G(e.raw, "collideWithGround", !1),
		groundHeight: K(e.raw, "groundHeight", 0),
		isSumOfForcesOnBone: G(e.raw, "isSumOfForcesOnBone", !0),
		isPaused: G(e.raw, "isPaused", !1),
		dynamicRatio: K(e.raw, "dynamicRatio", 1),
		simulationFrameRate: Math.trunc(K(e.raw, "simulationFrameRate", 60)),
		slowMotionScale: K(e.raw, "slowMotionScale", 1),
		bounce: K(e.raw, "bounce", 0),
		friction: K(e.raw, "friction", 0),
		animatedBoneNames: [],
		rawGravity: pa(e.raw, "gravity"),
		forceProviders: Ua(t, e),
		bonePathIds: t.bones.filter((t) => {
			let n = t.raw.m_manager, r = z(n) ? Number(String(n.m_PathID)) : NaN;
			return Number.isFinite(r) && r === e.pathId;
		}).map((e) => e.pathId)
	})), a = t.bones.map((e) => {
		let t = pa(e.raw, "gravityDir");
		return Y({
			partKind: n,
			pathId: e.pathId,
			nodeName: e.gameObject?.name ?? null,
			nodePath: e.gameObject?.transformPath ?? null,
			poseRoot: J(e.gameObject?.transformPath),
			activeSelf: e.gameObject?.activeSelf ?? null,
			activeInHierarchy: e.gameObject?.activeInHierarchy ?? null,
			enabled: G(e.raw, "m_Enabled", !0),
			pivotNodePath: e.pivotNode?.transformPath ?? null,
			pivotNodeName: e.pivotNode?.name ?? null,
			pivotSourcePathId: e.pivotNode?.pathId ?? null,
			hitRadius: e.radius ?? 0,
			stiffness: e.stiffnessForce ?? 0,
			dragForce: e.dragForce ?? 0,
			gravityPower: K(e.raw, "gravityPower", 0),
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
			rawAngularStiffness: fa(e.raw, "angularStiffness"),
			rawSpringConstant: fa(e.raw, "SpringConstant") ?? fa(e.raw, "springConstant"),
			lengthLimitTargets: e.lengthLimitTargets.map((e) => Y({
				name: e.name ?? null,
				path: e.transformPath ?? null,
				pathId: e.pathId
			})),
			rawAngleLimits: Y({
				y: Ha(e.raw, "yAngleLimits"),
				z: Ha(e.raw, "zAngleLimits")
			}),
			directColliderPathIds: e.colliders.map((e) => e.pathId),
			colliderFlag: Math.trunc(K(e.raw, "colliderFlag", 0))
		});
	}), o = r.colliders.filter((e) => String(e.partKind).toLowerCase() === n.toLowerCase()).map((e) => Y({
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
		let t = e.colliderFlag, r = Wa.filter((e, n) => (t & 1 << n) != 0);
		return Y({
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
	}) : [], c = [...r.groups.filter((e) => String(e.partKind).toLowerCase() === n.toLowerCase()).map((e) => Y({
		sourceKind: e.sourceKind ?? "direct",
		partKind: e.partKind,
		sourceSpringBonePathId: e.sourceSpringBonePathId,
		colliderFlag: e.colliderFlag ?? null,
		matchedPrefixes: e.matchedPrefixes ?? null,
		collidersByRoot: e.collidersByRoot ?? null,
		defaultRoot: e.defaultRoot ?? null,
		sourceColliderPathIds: e.sourceColliderPathIds,
		colliders: e.colliders
	})), ...s], l = [...new Set(t.prefabGraph.transforms.map((e) => J(e.transformPath)).filter((e) => !!e))].sort(ma), u = l[0] ?? (e === "body" ? "body" : "face"), d = t.prefabGraph.constraints.map((e) => Ka(t.prefabGraph.partKind, e)), f = d.length ? [...new Set(d.filter((e) => e.status !== "resolved").map((e) => `Constraint ${e.type} at ${e.ownerPath ?? e.ownerName ?? String(e.pathId)} is ${e.status}: ${e.reason}`))] : [`No Unity constraint components were found in this package. AssetStudio supports [${[...ga].sort(ma).join(", ")}]; missing [].`];
	return {
		partKind: n,
		prefabGraph: t.prefabGraph,
		managers: i,
		bones: a,
		extraBones: t.extraBones.map((e) => Y({
			...e,
			gameObject: ba(e.gameObject),
			referenceBone: ba(e.referenceBone)
		})),
		colliders: o,
		colliderBindings: c,
		managerColliderCaches: i.map((e) => Y({
			managerPathId: e.pathId,
			partKind: e.partKind,
			sourcePoseRoot: e.poseRoot ?? null,
			runtimeRoot: e.poseRoot ?? "unknown",
			managerNodeName: e.nodeName ?? null,
			managerNodePath: e.nodePath ?? null,
			springBonePathIds: e.bonePathIds,
			sphereColliderIndexes: o.filter((e) => z(e.shape) && "sphere" in e.shape).map((e) => e.index),
			capsuleColliderIndexes: o.filter((e) => z(e.shape) && "capsule" in e.shape).map((e) => e.index),
			panelColliderIndexes: o.filter((e) => z(e.shape) && "panel" in e.shape).map((e) => e.index),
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
}
function Ka(e, t) {
	let n = t.sources.map((e) => Y({
		sourcePathId: e.sourcePathId,
		sourceName: e.sourceName,
		sourcePath: e.sourcePath,
		weight: e.weight,
		translationOffset: e.translationOffset,
		rotationOffset: e.rotationOffset
	})), r = n.length > 0 && n.every((e) => typeof e.sourcePath == "string" && e.sourcePath.trim() || typeof e.sourceName == "string" && e.sourceName.trim()), i = (typeof t.ownerPath == "string" && t.ownerPath.trim() || typeof t.ownerName == "string" && t.ownerName.trim()) && r ? "resolved" : "unresolved_source";
	return Y({
		partKind: e,
		type: t.type,
		pathId: t.pathId,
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
}
function qa(e) {
	let t = {};
	if (e.characterHair) {
		let n = e.characterHair;
		t.hair = Y({
			pathId: n.pathId,
			scriptName: n.scriptName,
			gameObject: ba(n.gameObject),
			headTransform: ba(n.headTransform),
			offset: n.offset,
			raw: n.raw
		});
	}
	if (e.characterEye) {
		let n = e.characterEye;
		t.eye = Y({
			...n,
			gameObject: ba(n.gameObject)
		});
	}
	return t;
}
//#endregion
//#region src/original/unityMesh.ts
function X(e, t) {
	if (!e) throw Error(t);
}
var Ja = [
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
function Ya(e) {
	let t = (e & 32768) >> 15, n = (e & 31744) >> 10, r = e & 1023;
	return n === 0 ? (t ? -1 : 1) * 2 ** -14 * (r / 1024) : n === 31 ? r ? NaN : (t ? -1 : 1) * Infinity : (t ? -1 : 1) * 2 ** (n - 15) * (1 + r / 1024);
}
function Xa(e, t) {
	let n = e.m_VertexCount, r = e.m_Channels, i = t ?? e.m_DataSize, a = [];
	for (let e of r) {
		let t = e.dimension & 15;
		t && (X(Ja[e.format] !== void 0, `vertex format ${e.format}`), a[e.stream] = Math.max(a[e.stream] ?? 0, e.offset + t * Ja[e.format]));
	}
	let o = [], s = 0;
	for (let e = 0; e < a.length; e++) o[e] = s, s += (a[e] ?? 0) * n, s = Math.ceil(s / 16) * 16;
	X(i.length >= s - 15, `vertex data ${i.length} bytes, layout needs ${s}`);
	let c = new DataView(i.buffer, i.byteOffset, i.byteLength);
	return {
		vertexCount: n,
		channel(e) {
			let t = r[e], s = t ? t.dimension & 15 : 0;
			if (!t || !s) return null;
			let l = Ja[t.format], u = a[t.stream], d = o[t.stream] + t.offset;
			X(d + u * (n - 1) + s * l <= i.length, `channel ${e} exceeds vertex data`);
			let f = t.format >= 6 ? new Uint32Array(n * s) : new Float32Array(n * s);
			for (let e = 0; e < n; e++) for (let n = 0; n < s; n++) {
				let r = d + e * u + n * l, i;
				switch (t.format) {
					case 0:
						i = c.getFloat32(r, !0);
						break;
					case 1:
						i = Ya(c.getUint16(r, !0));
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
					default:
						i = c.getInt32(r, !0);
						break;
				}
				f[e * s + n] = i;
			}
			return {
				dimension: s,
				values: f
			};
		}
	};
}
function Za(e, t, n) {
	let r = (t, n) => e[`e${t}${n}`], i = (e, t) => e === 0 == (t === 0) ? 1 : -1;
	for (let e = 0; e < 4; e++) for (let a = 0; a < 4; a++) t[n + e * 4 + a] = i(a, e) * r(a, e);
}
function Qa(e, t) {
	X(e.m_MeshCompression === 0, `${e.m_Name}: compressed meshes are not supported`), X(e.m_VariableBoneCountWeights.m_Data.length === 0, `${e.m_Name}: variable bone count weights`);
	let n = e.m_StreamData.path ? t(e.m_StreamData.path, Number(e.m_StreamData.offset), e.m_StreamData.size) : null, r = Xa(e.m_VertexData, n), i = r.vertexCount, a = (e, t = !1) => {
		if (!e) return null;
		let n = e.dimension, r = new Float32Array(i * (t ? 4 : 3));
		for (let a = 0; a < i; a++) r[a * (t ? 4 : 3)] = -e.values[a * n], r[a * (t ? 4 : 3) + 1] = e.values[a * n + 1], r[a * (t ? 4 : 3) + 2] = e.values[a * n + 2], t && (r[a * 4 + 3] = -e.values[a * n + 3]);
		return r;
	}, o = r.channel(0);
	X(o && o.dimension >= 3, `${e.m_Name}: no position channel`);
	let s = a(o), c = a(r.channel(1)), l = r.channel(2), u = l && l.dimension === 4 ? a(l, !0) : null, d = r.channel(3), f = null;
	if (d) {
		f = new Float32Array(i * 4);
		for (let e = 0; e < i; e++) for (let t = 0; t < 4; t++) f[e * 4 + t] = t < d.dimension ? d.values[e * d.dimension + t] : 1;
	}
	let p = [
		4,
		5,
		6
	].map((e) => {
		let t = r.channel(e);
		if (!t) return null;
		let n = new Float32Array(i * 2);
		for (let e = 0; e < i; e++) n[e * 2] = t.values[e * t.dimension], n[e * 2 + 1] = t.dimension > 1 ? t.values[e * t.dimension + 1] : 0;
		return n;
	}), m = r.channel(13), h = r.channel(12), g = null, _ = null;
	if (m) {
		g = new Uint16Array(i * 4), _ = new Float32Array(i * 4);
		let t = m.dimension, n = h?.dimension ?? 0;
		X(!h || n === t || t === 1 && !h, `${e.m_Name}: bone index / weight dimensions ${t} / ${n}`);
		for (let e = 0; e < i; e++) for (let r = 0; r < t; r++) g[e * 4 + r] = m.values[e * t + r], _[e * 4 + r] = h ? h.values[e * n + r] : 1;
	}
	let v = e.m_IndexFormat === 0 ? 2 : 4, y = e.m_IndexBuffer, b = new DataView(y.buffer, y.byteOffset, y.byteLength), x = [], S = 0;
	for (let t of e.m_SubMeshes) {
		X(t.topology === 0, `${e.m_Name}: sub-mesh topology ${t.topology} (only triangles)`), X(t.indexCount % 3 == 0, `${e.m_Name}: index count ${t.indexCount}`);
		let n = new Uint32Array(t.indexCount), r = t.firstByte;
		X(r + t.indexCount * v <= y.length, `${e.m_Name}: sub-mesh exceeds index buffer`);
		let a = (e) => (v === 2 ? b.getUint16(r + e * 2, !0) : b.getUint32(r + e * 4, !0)) + t.baseVertex;
		for (let e = 0; e < t.indexCount; e += 3) n[e] = a(e + 2), n[e + 1] = a(e + 1), n[e + 2] = a(e);
		for (let t of n) X(t < i, `${e.m_Name}: vertex index ${t} out of range`);
		x.push({
			start: S,
			count: n.length,
			indices: n
		}), S += n.length;
	}
	let C = new Float32Array(e.m_BindPose.length * 16);
	e.m_BindPose.forEach((e, t) => Za(e, C, t * 16));
	let w = e.m_Shapes, ee = w.channels.map((t) => {
		X(t.frameCount === 1, `${e.m_Name}: blend shape ${t.name} has ${t.frameCount} frames`), X(w.fullWeights[t.frameIndex] === 100, `${e.m_Name}: blend shape ${t.name} full weight ${w.fullWeights[t.frameIndex]}`);
		let n = w.shapes[t.frameIndex], r = n.vertexCount, a = new Uint32Array(r), o = new Float32Array(r * 3), s = n.hasNormals ? new Float32Array(r * 3) : null, c = n.hasTangents ? new Float32Array(r * 3) : null;
		for (let l = 0; l < r; l++) {
			let r = w.vertices[n.firstVertex + l];
			X(r.index < i, `${e.m_Name}: blend shape vertex ${r.index}`), X(l === 0 || r.index > a[l - 1], `${e.m_Name}: blend shape ${t.name} vertices not ascending`), a[l] = r.index, o[l * 3] = -r.vertex.x, o[l * 3 + 1] = r.vertex.y, o[l * 3 + 2] = r.vertex.z, s && (s[l * 3] = -r.normal.x, s[l * 3 + 1] = r.normal.y, s[l * 3 + 2] = r.normal.z), c && (c[l * 3] = -r.tangent.x, c[l * 3 + 1] = r.tangent.y, c[l * 3 + 2] = r.tangent.z);
		}
		return {
			name: t.name,
			indices: a,
			positionDeltas: o,
			normalDeltas: s,
			tangentDeltas: c
		};
	});
	return {
		name: e.m_Name,
		vertexCount: i,
		positions: s,
		normals: c,
		tangents: u,
		colors: f,
		uv: p,
		skinIndices: g,
		skinWeights: _,
		submeshes: x,
		bindPoses: C,
		morphs: ee
	};
}
//#endregion
//#region src/original/partBuilder.ts
function Z(e, t) {
	if (!e) throw Error(t);
}
var $a = (e, t) => `original:${e}:${t}`, eo = (() => {
	let e = /* @__PURE__ */ new Uint32Array(256);
	for (let t = 0; t < 256; t++) {
		let n = t;
		for (let e = 0; e < 8; e++) n = n & 1 ? 3988292384 ^ n >>> 1 : n >>> 1;
		e[t] = n >>> 0;
	}
	return e;
})();
function to(e) {
	let t = new TextEncoder().encode(e), n = 4294967295;
	for (let e of t) n = eo[(n ^ e) & 255] ^ n >>> 8;
	return (n ^ 4294967295) >>> 0;
}
function no(e, t, n) {
	if (t.m_PathID === 0n) return null;
	let i = t.m_FileID === 0 ? e : (() => {
		let r = e.externalCab(t.m_FileID);
		return r ? n(r) : null;
	})();
	Z(i, `${e.name}: texture ${t.m_FileID}:${t.m_PathID} is in a bundle that is not loaded`);
	let a = i.object(t.m_PathID);
	return Z(a && a.classId === r.Texture2D, `${i.name}: ${t.m_PathID} is not a Texture2D`), {
		bundle: i,
		object: a
	};
}
function ro(e, t, n) {
	if (!t || t.m_PathID === 0n) return null;
	if (t.m_FileID === 0) return e;
	let r = e.externalCab(t.m_FileID);
	return r ? n(r) : null;
}
function io(e, t, n, r) {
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
		uri: r ? $a(r.bundle.cabName, r.object.pathId) : null,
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
function ao(e, t, n) {
	let r = t.m_SavedProperties;
	return {
		shaderFileId: t.m_Shader.m_FileID,
		shaderPathId: Number(t.m_Shader.m_PathID),
		shaderKey: `ref:${t.m_Shader.m_FileID}:${t.m_Shader.m_PathID}`,
		textureProperties: r.m_TexEnvs.map((t) => io(t.first, t.second.m_Texture, t.second, no(e, t.second.m_Texture, n))),
		colorProperties: r.m_Colors.map((e) => ({
			name: e.first,
			...e.second
		})),
		floatProperties: r.m_Floats.map((e) => ({
			name: e.first,
			value: e.second
		})),
		intProperties: r.m_Ints.map((e) => ({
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
function oo(e, t, n) {
	let r = t.toLowerCase();
	return e === "body" ? r.includes("skin") ? "skin" : "body" : e === "head_optional" ? "accessory" : r.includes("eyelash") ? "eyelash" : r.includes("eyebrow") ? "eyebrow" : r.includes("eye_highlight") || r.includes("_ehl_") ? "eyelight" : r.includes("_eye") ? "eye" : r.includes("_hair_") ? "hair" : r.includes("_acc_") ? "accessory" : n ? "face_sdf" : "face";
}
function so(e, t) {
	let n = e.assetBundle.m_Container.filter((n) => {
		let i = n.first.split("/").pop().replace(/\.[^.]+$/, "").trim();
		return e.local(n.second.asset)?.classId === r.Texture2D && i.toLowerCase() === t.toLowerCase();
	});
	return Z(n.length > 0, `${e.name}: no texture named ${t}`), e.local(n[0].second.asset);
}
var co = {
	body: "body",
	head: "face",
	hair: "face",
	head_optional: "optional"
};
function lo(e) {
	let { entry: t, partType: n, bundle: i } = e, a = co[n], o = i.resource(a, `/${i.name}/${a}.prefab`), s = n === "body" ? "Body" : "Head", c = Sa(i, o.objects, s, i.name), l = Ga(n, c), u = n === "body" ? "Body" : n === "head_optional" ? "Accessory" : "Head", d = c.prefabGraph, f = new Map(d.transforms.map((e) => [e.pathId, e.transformPath])), p = [], m = [], h = [], g = /* @__PURE__ */ new Set();
	for (let t of d.renderers) {
		if (!t.enabled) continue;
		let a = o.objects.find((e) => Number(e.pathId) === t.pathId), s = a.read(), c = null;
		if (a.classId === r.SkinnedMeshRenderer) c = s.m_Mesh ?? null;
		else {
			let e = i.read(s.m_GameObject).m_Component.map((e) => i.local(e.component)).find((e) => e?.classId === r.MeshFilter);
			c = e ? e.read().m_Mesh : null;
		}
		let l = ro(i, c, e.resolveBundle), d = l?.object(c.m_PathID);
		if (!l || !d) {
			p.push(`${u} renderer '${t.transformPath}' has no mesh.`);
			continue;
		}
		let _ = Qa(d.read(), (e, t, n) => l.stream(e, t, n)), v = _.bindPoses.length / 16, y = s.m_Bones ?? [];
		Z(y.length === 0 || y.length >= v, `${t.transformPath}: ${y.length} bones for ${v} bind poses`);
		let b = y.slice(0, v), x = /* @__PURE__ */ new Set();
		if (_.skinIndices && _.skinWeights) for (let e = 0; e < _.skinIndices.length; e++) _.skinWeights[e] !== 0 && (Z(_.skinIndices[e] < b.length, `${t.transformPath}: vertex bone index ${_.skinIndices[e]} >= ${b.length}`), x.add(_.skinIndices[e]));
		let S = b.map((e, n) => {
			if (Number(e.m_PathID) === 0) return Z(!x.has(n), `${t.transformPath}: vertices weigh on the empty bone slot ${n}`), "";
			let r = f.get(Number(e.m_PathID));
			return Z(r, `${t.transformPath}: bone ${e.m_PathID} is not in the prefab`), r;
		});
		Z(_.submeshes.length <= s.m_Materials.length, `${t.transformPath}: ${_.submeshes.length} sub-meshes, ${s.m_Materials.length} materials`);
		let C = t.transformPath.split("/").pop(), w = t.rootBonePathId === void 0 ? null : f.get(t.rootBonePathId) ?? null, ee = _.submeshes.map((r, a) => {
			let o = s.m_Materials[a], c = ro(i, o, e.resolveBundle), l = c?.object(o.m_PathID)?.read();
			Z(c && l, `${t.transformPath}: material slot ${a} is empty or in no loaded bundle`);
			let u = `${o.m_FileID}:${o.m_PathID}`, d = `${C}::${a}::${u}`;
			if (!g.has(d)) {
				g.add(d);
				let r = ao(c, l, e.resolveBundle), i = r.textureProperties.some((e) => e.name === "_FaceShadowTex" && e.texturePathId !== 0);
				h.push({
					part: n,
					meshName: C,
					slotIndex: a,
					materialKey: u,
					materialFileId: o.m_FileID,
					materialPathId: Number(o.m_PathID),
					materialName: l.m_Name,
					materialKind: oo(n, l.m_Name, i),
					isAccessory: n === "head_optional",
					rawMaterial: r,
					rendererPathId: t.pathId
				});
			}
			return {
				slotIndex: a,
				materialKey: u,
				materialFileId: o.m_FileID,
				materialPathId: Number(o.m_PathID),
				materialName: l.m_Name,
				start: r.start,
				count: r.count,
				indices: r.indices
			};
		}), T = _.vertexCount;
		m.push({
			partKind: u,
			meshPath: t.transformPath,
			meshName: C,
			rendererPathId: t.pathId,
			rendererTransformPathId: t.transformPathId,
			rendererTransformPath: t.transformPath,
			rootBonePathId: t.rootBonePathId ?? null,
			rootBonePath: w,
			bonePathIds: b.map((e) => Number(e.m_PathID)),
			bonePaths: S,
			boneInverseBindMatrices: b.length ? _.bindPoses : /* @__PURE__ */ new Float32Array(),
			submeshes: ee,
			positions: _.positions,
			normals: _.normals ?? new Float32Array(T * 3).map((e, t) => +(t % 3 == 1)),
			tangents: _.tangents ?? /* @__PURE__ */ new Float32Array(),
			uv0: _.uv[0] ?? new Float32Array(T * 2),
			uv1: _.uv[1] ?? /* @__PURE__ */ new Float32Array(),
			uv2: _.uv[2] ?? /* @__PURE__ */ new Float32Array(),
			..._.colors ? { colors: _.colors } : {},
			...b.length && _.skinIndices ? {
				skinIndices: _.skinIndices,
				skinWeights: _.skinWeights
			} : {},
			morphTargets: _.morphs.map((e) => ({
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
	if (Z(m.length > 0 || n === "head_optional", `${i.name}: ${a} has no renderers`), e.colorBundle && (n === "body" || n === "head_optional")) {
		let t = n === "body" ? "tex_body" : "tex_acc", r = n === "body" ? d.renderers.find((e) => e.typeName === "SkinnedMeshRenderer") : d.renderers.find((e) => e.typeName === "MeshRenderer");
		Z(r, `${i.name}: no renderer for the color variation`);
		let a = h.find((e) => e.rendererPathId === r.pathId && e.slotIndex === 0);
		Z(a, `${i.name}: renderer ${r.transformPath} has no material`);
		let o = e.colorBundle, s = {
			_MainTex: so(o, `${t}_C`),
			_ShadowTex: so(o, `${t}_S`),
			_ValueTex: so(o, `${t}_H`)
		}, c = a.rawMaterial;
		c.textureProperties = c.textureProperties.map((e) => {
			let t = s[e.name];
			if (!t) return e;
			let n = {
				m_FileID: 0,
				m_PathID: t.pathId
			};
			return {
				...io(e.name, n, {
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
	for (let e of h) delete e.rendererPathId;
	let _ = o.root.read().m_Name, v = n === "head_optional" && c.accessoryTransformAdjustments.length ? Object.fromEntries(c.accessoryTransformAdjustments.map((e) => [e.faceId, {
		position: e.position,
		rotationEulerDegrees: e.rotationEulerDegrees,
		scale: e.scale
	}])) : null;
	return {
		version: "original-1",
		packagePath: t.packagePath,
		part: {
			costume3dId: t.costume3dId,
			partType: n,
			characterId: t.characterId,
			unit: t.unit ?? null,
			name: t.name ?? null,
			modelAssetbundleName: t.modelAssetbundleName ?? null,
			headCostume3dAssetbundleType: t.headCostume3dAssetbundleType ?? null
		},
		source: {
			bundlePath: i.name,
			colorVariationBundlePath: e.colorBundle?.name ?? null
		},
		mount: {
			mountKind: n === "body" ? "character_root" : n === "head_optional" ? "attach_node" : "head_origin",
			rootNodeName: _,
			attachNode: e.attachNode ?? null,
			...v ? { accessoryTransformAdjustments: v } : {}
		},
		nativeMeshes: {
			version: "0414",
			coordinateSpace: "assetstudio-modelconverter-viewer-space",
			meshes: m,
			warnings: p
		},
		materialSlots: h,
		springBone: l,
		characterControllers: qa(c),
		warnings: [...l.warnings, ...p]
	};
}
//#endregion
//#region src/engine/unityPlayableAnimator.ts
var Q = Math.fround, uo = /* @__PURE__ */ function(e) {
	return e[e.FollowAnimationClip = 0] = "FollowAnimationClip", e[e.Loop = 1] = "Loop", e[e.Clamp = 2] = "Clamp", e;
}({}), fo = /* @__PURE__ */ function(e) {
	return e[e.BuildUp = 0] = "BuildUp", e[e.Recycle = 1] = "Recycle", e;
}({}), po = class {
	clip;
	time = 0;
	speed = 1;
	playState = 1;
	length;
	constructor(e) {
		this.clip = e, this.length = aa(e);
	}
	getTime() {
		return this.time;
	}
	setTime(e) {
		this.time = e, this.timeSet = !0;
	}
	timeSet = !1;
	getSpeed() {
		return this.speed;
	}
	setSpeed(e) {
		this.speed = e;
	}
	getPlayState() {
		return this.playState;
	}
	play() {
		this.playState = 1;
	}
	pause() {
		this.playState = 0;
	}
	clipTime() {
		let e = this.length, t = Q(this.time);
		return t = this.clip.isLooping ? e > 0 ? Q(t - Q(Math.floor(t / e) * e)) : 0 : Math.min(Math.max(t, 0), e), Q(this.clip.startTime + t);
	}
}, mo = class {
	normalizeWeights;
	inputs;
	weights;
	constructor(e, t) {
		this.normalizeWeights = t, this.inputs = Array.from({ length: e }, () => null), this.weights = Array.from({ length: e }, () => 0);
	}
	getInputCount() {
		return this.inputs.length;
	}
	getInput(e) {
		return this.inputs[e] ?? null;
	}
	addInput(e, t) {
		return this.inputs.push(e), this.weights.push(t), this.inputs.length - 1;
	}
	connectInput(e, t) {
		if (this.inputs[e]) throw Error(`mixer input ${e} is already connected`);
		this.inputs[e] = t;
	}
	disconnectInput(e) {
		this.inputs[e] = null;
	}
	getInputWeight(e) {
		return this.weights[e];
	}
	setInputWeight(e, t) {
		this.weights[e] = t;
	}
}, ho = class {
	inputs = [];
	weights = [];
	addInput(e, t) {
		this.inputs.push(e), this.weights.push(t);
	}
	getInputCount() {
		return this.inputs.length;
	}
	getInputWeight(e) {
		return this.weights[e];
	}
	setInputWeight(e, t) {
		this.weights[e] = t;
	}
};
function go(e, t, n) {
	return t === ta.Transform ? `t:${e}:${n === na.EulerAngles ? na.Rotation : n}` : `b:${e}:${n}`;
}
var _o = class {
	root;
	renderedMeshes;
	nodeByPathCrc = /* @__PURE__ */ new Map();
	properties = /* @__PURE__ */ new Map();
	ordered = [];
	bufferSize = 0;
	constructor(e, t) {
		this.root = e, this.renderedMeshes = t;
		let n = (e, t) => {
			let r = to(t);
			this.nodeByPathCrc.has(r) || this.nodeByPathCrc.set(r, e);
			for (let r of e.children) n(r, t ? `${t}/${r.name}` : r.name);
		};
		n(e, "");
	}
	bindClip(e) {
		for (let t of e.bindings) {
			let e = go(t.path, t.typeID, t.attribute);
			if (this.properties.has(e)) continue;
			let n = this.nodeByPathCrc.get(t.path);
			if (!n) continue;
			let r = null;
			if (t.typeID === ta.Transform) {
				let e = t.attribute === na.Position ? 0 : t.attribute === na.Scale ? 2 : 1, i = e === 1 ? 4 : 3, a = new Float64Array(i);
				e === 0 ? a.set([
					-n.position.x,
					n.position.y,
					n.position.z
				]) : e === 2 ? a.set([
					n.scale.x,
					n.scale.y,
					n.scale.z
				]) : a.set([
					n.quaternion.x,
					-n.quaternion.y,
					-n.quaternion.z,
					n.quaternion.w
				]), r = {
					kind: e,
					node: n,
					morphs: [],
					defaults: a,
					offset: 0,
					size: i
				};
			} else if (t.typeID === ta.SkinnedMeshRenderer && t.customType === 20) {
				let e = [];
				for (let r of this.renderedMeshes(n)) {
					let n = r.morphTargetDictionary;
					if (!n || !r.morphTargetInfluences) continue;
					let i = Object.keys(n).find((e) => to(e) === t.attribute);
					i !== void 0 && e.push({
						mesh: r,
						index: n[i]
					});
				}
				if (!e.length) continue;
				r = {
					kind: 3,
					node: n,
					morphs: e,
					defaults: new Float64Array([e[0].mesh.morphTargetInfluences[e[0].index] * 100]),
					offset: 0,
					size: 1
				};
			}
			r && (r.offset = this.bufferSize, this.bufferSize += r.size, this.properties.set(e, r), this.ordered.push(r));
		}
	}
	get size() {
		return this.bufferSize;
	}
	propertyFor(e, t, n) {
		return this.properties.get(go(e, t, n)) ?? null;
	}
	writeDefaults(e) {
		for (let t of this.ordered) e.set(t.defaults, t.offset);
	}
	defaultOf(e, t, n) {
		for (let r = 0; r < e.size; r++) t[n + r] = e.defaults[r];
	}
	apply(e) {
		for (let t of this.ordered) {
			let n = t.offset;
			switch (t.kind) {
				case 0:
					t.node.position.set(-e[n], e[n + 1], e[n + 2]);
					break;
				case 2:
					t.node.scale.set(e[n], e[n + 1], e[n + 2]);
					break;
				case 1:
					t.node.quaternion.set(e[n], -e[n + 1], -e[n + 2], e[n + 3]);
					break;
				case 3:
					for (let r of t.morphs) r.mesh.morphTargetInfluences[r.index] = e[n] / 100;
					break;
			}
		}
	}
	get boundProperties() {
		return this.ordered;
	}
}, vo = [
	[
		0,
		1,
		2
	],
	[
		0,
		2,
		1
	],
	[
		1,
		2,
		0
	],
	[
		1,
		0,
		2
	],
	[
		2,
		0,
		1
	],
	[
		2,
		1,
		0
	]
], yo = /* @__PURE__ */ new Float64Array(12);
function bo(e, t, n, r, i, a) {
	let o = Math.PI / 360, s = [
		e,
		t,
		n
	];
	for (let e = 0; e < 3; e++) {
		let t = e * 4;
		yo[t] = yo[t + 1] = yo[t + 2] = 0, yo[t + e] = Math.sin(s[e] * o), yo[t + 3] = Math.cos(s[e] * o);
	}
	let c = 0, l = 0, u = 0, d = 1;
	for (let e of vo[r]) {
		let t = e * 4, n = yo[t], r = yo[t + 1], i = yo[t + 2], a = yo[t + 3], o = a * c + n * d + r * u - i * l, s = a * l - n * u + r * d + i * c, f = a * u + n * l - r * c + i * d, p = a * d - n * c - r * l - i * u;
		c = o, l = s, u = f, d = p;
	}
	i[a] = Q(c), i[a + 1] = Q(l), i[a + 2] = Q(u), i[a + 3] = Q(d);
}
var xo = class {
	target;
	plans = /* @__PURE__ */ new WeakMap();
	samples = /* @__PURE__ */ new WeakMap();
	result = /* @__PURE__ */ new Float64Array();
	layerValue = /* @__PURE__ */ new Float64Array();
	layerMask = /* @__PURE__ */ new Uint8Array();
	animatedMark = /* @__PURE__ */ new Uint8Array();
	quaternion = /* @__PURE__ */ new Float64Array(4);
	constructor(e) {
		this.target = e;
	}
	plan(e) {
		let t = this.plans.get(e);
		if (t) return t;
		t = [];
		for (let n of e.bindings) {
			let r = this.target.propertyFor(n.path, n.typeID, n.attribute);
			if (r) {
				if (t.some((e) => e.property === r)) throw Error(`${e.name}: two bindings write one property (path ${n.path})`);
				if (t.push({
					property: r,
					offset: n.offset,
					euler: n.typeID === ta.Transform && n.attribute === na.EulerAngles ? n.customType : -1
				}), n.dimension !== ra(n.typeID, n.attribute)) throw Error(`${e.name}: binding dimension`);
			}
		}
		return this.plans.set(e, t), t;
	}
	sample(e) {
		let t = this.samples.get(e.clip);
		return t || (t = new Float32Array(e.clip.curveCount), this.samples.set(e.clip, t)), oa(e.clip, e.clipTime(), t);
	}
	evaluate(e) {
		let t = this.target, n = t.size;
		this.result.length !== n && (this.result = new Float64Array(n), this.layerValue = new Float64Array(n), this.layerMask = new Uint8Array(n), this.animatedMark = new Uint8Array(n));
		let r = this.result, i = this.layerValue, a = this.layerMask;
		t.writeDefaults(r);
		let o = this.quaternion;
		for (let n of e) for (let e = 0; e < n.inputs.length; e++) {
			let s = n.weights[e];
			if (!(s > 0)) continue;
			let c = n.inputs[e], l = 0;
			for (let e = 0; e < c.inputs.length; e++) c.inputs[e] && c.weights[e] > 0 && (l += c.weights[e]);
			if (l > 0) {
				a.fill(0), i.fill(0);
				for (let e = 0; e < c.inputs.length; e++) {
					let t = c.inputs[e];
					if (!(!t || !(c.weights[e] > 0))) for (let e of this.plan(t.clip)) a[e.property.offset] = 1;
				}
				for (let e = 0; e < c.inputs.length; e++) {
					let n = c.inputs[e], r = c.weights[e];
					if (!n || !(r > 0)) continue;
					let s = c.normalizeWeights ? r / l : r, u = this.sample(n), d = this.animatedMark;
					d.fill(0);
					for (let e of this.plan(n.clip)) {
						let t = e.property;
						if (d[t.offset] = 1, t.kind === 1) {
							if (e.euler >= 0) bo(u[e.offset], u[e.offset + 1], u[e.offset + 2], e.euler, o, 0);
							else for (let t = 0; t < 4; t++) o[t] = u[e.offset + t];
							So(i, t.offset, o, 0, s);
						} else for (let n = 0; n < t.size; n++) i[t.offset + n] += s * u[e.offset + n];
					}
					for (let e of t.boundProperties) if (!(!a[e.offset] || d[e.offset])) if (e.kind === 1) So(i, e.offset, e.defaults, 0, s);
					else for (let t = 0; t < e.size; t++) i[e.offset + t] += s * e.defaults[t];
				}
				if (!c.normalizeWeights && l < 1) {
					for (let e of t.boundProperties) if (a[e.offset]) if (e.kind === 1) So(i, e.offset, e.defaults, 0, 1 - l);
					else for (let t = 0; t < e.size; t++) i[e.offset + t] += (1 - l) * e.defaults[t];
				}
				for (let e of t.boundProperties) {
					let t = e.offset;
					if (a[t]) if (e.kind === 1 && Co(i, t), s >= 1) for (let n = 0; n < e.size; n++) r[t + n] = i[t + n];
					else if (e.kind === 1) {
						for (let e = 0; e < 4; e++) o[e] = r[t + e];
						for (let e = 0; e < 4; e++) r[t + e] = 0;
						So(r, t, o, 0, 1 - s), So(r, t, i, t, s), Co(r, t);
					} else for (let n = 0; n < e.size; n++) r[t + n] = r[t + n] + (i[t + n] - r[t + n]) * s;
				}
			}
		}
		t.apply(r);
	}
};
function So(e, t, n, r, i) {
	let a = e[t] * n[r] + e[t + 1] * n[r + 1] + e[t + 2] * n[r + 2] + e[t + 3] * n[r + 3] < 0 ? -i : i;
	for (let i = 0; i < 4; i++) e[t + i] += a * n[r + i];
}
function Co(e, t) {
	let n = Math.hypot(e[t], e[t + 1], e[t + 2], e[t + 3]);
	if (n > 0) for (let r = 0; r < 4; r++) e[t + r] = e[t + r] / n;
	else e.set([
		0,
		0,
		0,
		1
	], t);
}
var wo = class {
	outputs = [];
	evaluator = null;
	boundClips = /* @__PURE__ */ new Set();
	playing = !1;
	createOutput(e) {
		this.outputs.push(e);
	}
	bind(e) {
		this.evaluator = new xo(e), this.boundClips = /* @__PURE__ */ new Set();
	}
	get target() {
		return this.evaluator?.target ?? null;
	}
	connectedClips() {
		let e = [];
		for (let t of this.outputs) for (let n of t.inputs) for (let t of n.inputs) t && e.push(t);
		return e;
	}
	update(e) {
		if (!this.playing) return;
		let t = this.connectedClips();
		for (let n of t) n.timeSet ? n.timeSet = !1 : n.playState === 1 && (n.time += e * n.speed);
		let n = this.evaluator;
		if (n) {
			for (let e of t) this.boundClips.has(e.clip) || (this.boundClips.add(e.clip), n.target.bindClip(e.clip));
			n.evaluate(this.outputs);
		}
	}
}, To = class {
	mixer;
	currentIndex = -1;
	currentAnimationName = "";
	prevIndex = -1;
	prevAnimationName = null;
	blendTargetTime = 0;
	blendTime = 0;
	blendFadeOutTargetTime = 0;
	blendFadeOutTime = 0;
	blendForwardIndex = 0;
	blendForwardStartWeight = 0;
	blendBackIndexs;
	blendBackStartWeight;
	blendBackIndexCount = 0;
	blendWeight = 0;
	currentStatus = 0;
	nextUseInputIndex = 0;
	blendTimeScale = 1;
	animationLoopCount = 0;
	currentAnimationClipPlayable = null;
	speed = 1;
	loopType = 0;
	onAnimationFinished = null;
	constructor(e, t = 8) {
		this.mixer = e, this.blendBackIndexs = Array.from({ length: t }, () => 0), this.blendBackStartWeight = Array.from({ length: t }, () => 0);
	}
	setCurrentIndex(e) {
		this.currentIndex = e, this.currentAnimationClipPlayable = e >= 0 ? this.mixer.getInput(e) : null;
	}
	get currentAnimationClip() {
		return this.currentAnimationClipPlayable?.clip ?? null;
	}
	get curentAnimationName() {
		return this.currentAnimationName;
	}
	get previousAnimationName() {
		return this.prevAnimationName;
	}
	get currentTime() {
		return this.currentIndex >= 0 ? this.currentAnimationClipPlayable.getTime() : 0;
	}
	set currentTime(e) {
		this.currentIndex >= 0 && this.currentAnimationClipPlayable.setTime(e);
	}
	get currentNormalizeTime() {
		return this.currentIndex >= 0 ? Q(this.currentAnimationClipPlayable.getTime()) / this.currentAnimationClipPlayable.length : 0;
	}
	set currentNormalizeTime(e) {
		this.currentIndex >= 0 && this.currentAnimationClipPlayable.setTime(this.currentAnimationClipPlayable.length * e);
	}
	update(e) {
		switch (this.currentStatus) {
			case 0:
				this.updateCommonProcess();
				break;
			case 1:
				this.updateBlending(e);
				break;
			case 2:
				this.updateOffBlending(e);
				break;
			case 3: break;
		}
	}
	timeUpdateDeltaTime(e) {
		let t = Q(e * this.blendTimeScale);
		this.blendTime = Q(this.blendTime + t), this.blendFadeOutTime = Q(t + this.blendFadeOutTime);
	}
	setBlendTimeScale(e) {
		this.blendTimeScale = e;
	}
	updateCommonProcess() {
		if (this.currentIndex < 0) return;
		let e = this.currentAnimationClipPlayable, t = e.length, n = e.getTime();
		if (e.getPlayState() !== 1 && e.play(), n > t) switch (this.loopType) {
			case 0: {
				let r = e.clip.isLooping;
				this.animationLoopCount++, r ? (e.setTime(n - t), this.onAnimationFinished?.(this.currentAnimationName, this.animationLoopCount)) : this.animationLoopCount === 1 && (this.onAnimationFinished?.(this.currentAnimationName, 1), e.setSpeed(0));
				break;
			}
			case 1:
				this.animationLoopCount++, e.setTime(n - t), this.onAnimationFinished?.(this.currentAnimationName, this.animationLoopCount);
				break;
			case 2:
				this.animationLoopCount++, e.setTime(t), this.animationLoopCount === 1 && (this.onAnimationFinished?.(this.currentAnimationName, 1), e.setSpeed(0));
				break;
		}
	}
	updateBlending(e) {
		this.timeUpdateDeltaTime(e);
		let t = 0;
		if (this.blendTime >= this.blendTargetTime ? (this.fitForwardTarget(), t = 1) : (this.blendWeight = Eo(this.blendForwardStartWeight, 1, Q(this.blendTime / this.blendTargetTime)), this.mixer.setInputWeight(this.blendForwardIndex, this.blendWeight)), this.blendFadeOutTime >= this.blendFadeOutTargetTime) this.fitBackTarget(), t |= 2;
		else for (let e = 0; e < this.blendBackIndexCount; e++) this.mixer.setInputWeight(this.blendBackIndexs[e], Eo(this.blendBackStartWeight[e], 0, Q(this.blendFadeOutTime / this.blendFadeOutTargetTime)));
		t === 3 && (this.currentStatus = 0), this.updateCommonProcess();
	}
	updateOffBlending(e) {
		if (this.timeUpdateDeltaTime(e), this.blendTime >= this.blendTargetTime) {
			this.blendTime = this.blendTargetTime;
			for (let e = 0; e < this.blendBackIndexCount; e++) this.mixer.setInputWeight(this.blendBackIndexs[e], 0);
			this.blendBackIndexCount = 0, this.currentStatus = 3;
		} else for (let e = 0; e < this.blendBackIndexCount; e++) this.mixer.setInputWeight(this.blendBackIndexs[e], Eo(this.blendBackStartWeight[e], 0, Q(this.blendTime / this.blendTargetTime)));
	}
	fitForwardTarget() {
		this.blendWeight = 1, this.mixer.setInputWeight(this.blendForwardIndex, 1);
	}
	fitBackTarget() {
		for (let e = 0; e < this.blendBackIndexCount; e++) this.mixer.setInputWeight(this.blendBackIndexs[e], 0);
		this.blendBackIndexCount = 0;
	}
	startOffBlend(e) {
		if (!(this.currentIndex < 0)) {
			this.blendTime = 0, this.blendTargetTime = e, this.blendBackIndexCount < this.blendBackIndexs.length - 1 ? this.blendBackIndexs[this.blendBackIndexCount++] = this.currentIndex : this.blendBackIndexs[0] = this.currentIndex;
			for (let e = 0; e < this.blendBackIndexCount; e++) this.blendBackStartWeight[e] = this.mixer.getInputWeight(this.blendBackIndexs[e]);
			this.prevIndex = this.currentIndex, this.prevAnimationName = this.currentAnimationName, this.setCurrentIndex(-1), this.currentAnimationName = "", this.currentStatus = 2;
		}
	}
	setSpeed(e) {
		this.speed = e, this.currentIndex >= 0 && this.currentAnimationClipPlayable.setSpeed(e);
	}
	startBlend(e, t, n, r, i, a) {
		if (this.currentIndex === e) {
			this.animationLoopCount = 0, this.currentIndex >= 0 && (this.currentAnimationClipPlayable.setSpeed(this.speed), this.currentAnimationClipPlayable.setTime(a), this.currentAnimationClipPlayable.setTime(a));
			return;
		}
		this.blendTime = 0, this.blendTargetTime = t, this.blendFadeOutTargetTime = n, this.loopType = i, this.animationLoopCount = 0, this.blendFadeOutTime = 0, this.blendForwardIndex = e, this.blendForwardStartWeight = this.mixer.getInputWeight(e);
		for (let e = 0; e < this.blendBackIndexCount; e++) if (this.blendBackIndexs[e] === this.blendForwardIndex) {
			for (let t = e; t < this.blendBackIndexCount; t++) this.blendBackIndexs[t] = this.blendBackIndexs[t + 1];
			this.blendBackIndexCount--;
			break;
		}
		this.currentIndex >= 0 && (this.blendBackIndexCount < this.blendBackIndexs.length - 1 ? this.blendBackIndexs[this.blendBackIndexCount++] = this.currentIndex : this.blendBackIndexs[0] = this.currentIndex);
		for (let e = 0; e < this.blendBackIndexCount; e++) this.blendBackStartWeight[e] = this.mixer.getInputWeight(this.blendBackIndexs[e]);
		this.prevIndex = this.currentIndex, this.prevAnimationName = this.currentAnimationName, this.setCurrentIndex(e), this.currentAnimationName = r;
		let o = this.currentAnimationClipPlayable, s = o.length * a;
		o.setTime(s), o.setTime(s), o.setSpeed(this.speed), this.currentStatus = 1;
	}
	startBlendRecycle(e, t, n, r, i, a) {
		let o = this.mixer.getInputCount(), s = 0, c = !1;
		for (let t = 0; t < o; t++) if (this.mixer.getInput(t) === e) {
			s = t, c = !0;
			break;
		}
		if (!c) {
			for (let e = 0; e < o; e++) {
				let e = this.mixer.getInputWeight(this.nextUseInputIndex), t = this.nextUseInputIndex;
				if (this.nextUseInputIndex = (t + 1) % o, !(e > 0)) {
					s = t;
					break;
				}
			}
			this.mixer.getInputWeight(s) > 0 && (s = this.nextUseInputIndex, this.nextUseInputIndex = (s + 1) % o, this.mixer.setInputWeight(s, 0)), this.mixer.disconnectInput(s), this.mixer.connectInput(s, e);
		}
		this.startBlend(s, t, n, r, i, a);
	}
};
function Eo(e, t, n) {
	let r = Math.min(Math.max(n, 0), 1);
	return Q(e + Q(Q(t - e) * r));
}
var Do = class {
	graph = new wo();
	blenders = [];
	layer = null;
	animationDictonary = /* @__PURE__ */ new Map();
	inputPlayableUseType = 0;
	initialize(e, t = 0, n = 4) {
		this.blenders = [], this.inputPlayableUseType = t;
		for (let r = 0; r < e; r++) {
			let e = new mo(t === 1 ? n : 0, !0);
			this.blenders.push(new To(e));
		}
	}
	registerAnimationClip(e, t, n = "", r = !1) {
		let i = this.blenders[e], a = new po(t), o = {
			playable: a,
			layerIndex: e,
			inputIndex: i.mixer.getInputCount()
		};
		(this.inputPlayableUseType === 0 || r) && i.mixer.addInput(a, 0), this.animationDictonary.set(n || t.name, o);
	}
	registerAnimationFinishCallBack(e, t) {
		this.blenders[e].onAnimationFinished = t;
	}
	getAnimationTime(e) {
		return this.blenders[e].currentTime;
	}
	setAnimationTime(e, t) {
		this.blenders[e].currentTime = t;
	}
	getAnimationNormalizeTime(e) {
		return this.blenders[e].currentNormalizeTime;
	}
	setAnimationNormalizeTime(e, t) {
		this.blenders[e].currentNormalizeTime = t;
	}
	getCurrentAnimationName(e) {
		return this.blenders[e].curentAnimationName;
	}
	getCurrentAnimationClip(e) {
		return this.animationDictonary.get(this.blenders[e].curentAnimationName)?.playable.clip ?? null;
	}
	finalizeSetup(e, t = !1) {
		let n = new ho();
		if (this.layer = n, !t) for (let e of this.blenders) n.addInput(e.mixer, 1);
		this.graph.bind(e), this.graph.createOutput(n), this.graph.playing = !0;
	}
	setLayerWeight(e, t) {
		this.layer.getInputCount() <= e || this.layer.setInputWeight(e, t);
	}
	getLayerWeight(e) {
		return this.layer.getInputCount() <= e ? 0 : this.layer.getInputWeight(e);
	}
	changeAnimation(e, t, n, r = 0, i = 0, a = !0) {
		let o = this.animationDictonary.get(t);
		if (!o || this.blenders.length <= e) return null;
		let s = this.blenders[e];
		return !a && t === s.curentAnimationName || (this.inputPlayableUseType === 0 ? s.startBlend(o.inputIndex, n, n, t, r, i) : s.startBlendRecycle(o.playable, n, n, t, r, i)), s;
	}
	changeAnimationOff(e, t) {
		if (this.blenders.length <= e) return null;
		let n = this.blenders[e];
		return n.startOffBlend(t), n;
	}
	existsAnimation(e) {
		return this.animationDictonary.has(e);
	}
	setSpeed(e, t) {
		this.blenders[e]?.setSpeed(t);
	}
	update(e) {
		for (let t of this.blenders) t.update(e);
	}
	blender(e) {
		return this.blenders[e];
	}
}, $ = /* @__PURE__ */ function(e) {
	return e[e.BREATH = 0] = "BREATH", e[e.MOTION = 1] = "MOTION", e[e.MOTION_OVERRIDE = 2] = "MOTION_OVERRIDE", e[e.FACIAL = 3] = "FACIAL", e[e.LIPSYNC = 4] = "LIPSYNC", e[e.BLINK = 5] = "BLINK", e;
}({}), Oo = 6, ko = 24, Ao = "model3d/motion/common/default", jo = class {
	loadClip;
	playableAnimator = null;
	loopAnimationNameDict = /* @__PURE__ */ new Map([[1, null], [3, null]]);
	currentMotionAssetBundleNameDict = /* @__PURE__ */ new Map();
	lipsyncMotionDict = /* @__PURE__ */ new Map();
	analyzer = null;
	deltaTime = 0;
	constructor(e) {
		this.loadClip = e;
	}
	get animator() {
		return this.playableAnimator;
	}
	load(e, t) {
		return this.loadClip(e, t);
	}
	setup(e) {
		if (this.playableAnimator) this.playableAnimator.finalizeSetup(e, !0);
		else {
			let t = new Do();
			this.playableAnimator = t, t.initialize(Oo, fo.Recycle, ko), t.finalizeSetup(e, !1), t.registerAnimationFinishCallBack(1, (e, t) => this.onFinishMotion(1, e, t)), t.registerAnimationFinishCallBack(3, (e, t) => this.onFinishMotion(3, e, t)), this.setupBreath(), this.setupLipSync();
		}
	}
	setupBreath() {
		let e = this.load(Ao, "breath_loop");
		if (!e) throw Error(`${Ao}/breath_loop is missing`);
		let t = this.playableAnimator;
		t.registerAnimationClip(0, e, e.name, !0), t.changeAnimation(0, e.name, 0, uo.FollowAnimationClip, 0, !0).update(this.deltaTime);
	}
	setupLipSync() {
		let e = [
			[0, "lipsync_a_01"],
			[1, "lipsync_u_01"],
			[2, "lipsync_e_01"],
			[3, "lipsync_o_01"],
			[4, "lipsync_n_01"]
		];
		for (let [t, n] of e) {
			let e = this.load(Ao, n);
			if (!e) throw Error(`${Ao}/${n} is missing`);
			this.lipsyncMotionDict.set(t, e);
		}
		for (let [t] of e) {
			let e = this.lipsyncMotionDict.get(t);
			this.playableAnimator.registerAnimationClip(4, e, e.name, !0);
		}
	}
	changeMotionWithLoop(e, t, n, r, i = 0, a = 0) {
		this.setLoopMotion(e, t, r, i), this.changeMotion(e, t, n, i, a) === 1 && this.changeMotion(e, t, r, i, a);
	}
	setLoopMotion(e, t, n, r = 0) {
		let i = `${t}/${n}`, a = this.playableAnimator;
		if (!a.existsAnimation(i)) {
			let r = this.load(t, n);
			if (!r) return this.loopAnimationNameDict.set(e, null), !1;
			a.registerAnimationClip(e, r, i, !1);
		}
		return this.loopAnimationNameDict.set(e, i), !0;
	}
	changeMotion(e, t, n, r = 0, i = 0) {
		let a = `${t}/${n}`, o = this.playableAnimator;
		if (!o.existsAnimation(a)) {
			let r = this.load(t, n);
			if (!r) return 1;
			o.registerAnimationClip(e, r, a, !1);
		}
		return o.changeAnimation(e, a, r, uo.FollowAnimationClip, i, !0).update(this.deltaTime), this.currentMotionAssetBundleNameDict.set(e, t), 0;
	}
	getCurrentMotionBundleName(e) {
		return this.currentMotionAssetBundleNameDict.get(e) ?? "";
	}
	getCurrentMotionName(e) {
		return this.playableAnimator.getCurrentAnimationName(e);
	}
	onFinishMotion(e, t, n) {
		let r = this.playableAnimator;
		if (r.getCurrentAnimationClip(e).isLooping) return;
		let i = this.loopAnimationNameDict.get(e);
		i && r.existsAnimation(i) && r.changeAnimation(e, i, 2, uo.FollowAnimationClip, 0, !0).update(this.deltaTime);
	}
	setLipSync(e) {
		this.analyzer = e;
	}
	update(e) {
		this.deltaTime = e, this.playableAnimator?.update(e);
	}
	evaluateAnimator(e) {
		this.playableAnimator?.graph.update(e);
	}
	lateUpdate() {
		this.updateLipSync();
	}
	updateLipSync() {
		let e = this.analyzer ? this.analyzer() : null, t = e !== null && e > .3 ? 0 : e !== null && e > .24 ? 3 : e !== null && e > .17 ? 1 : e !== null && e > .1 ? 2 : 4;
		this.playableAnimator.changeAnimation(4, this.lipsyncMotionDict.get(t).name, .1, uo.FollowAnimationClip, 0, !0).update(this.deltaTime);
	}
};
//#endregion
//#region src/engine/costumeShopMotion.ts
function Mo(e, t = []) {
	let n = [];
	for (let t of e.children) {
		let e = t;
		e.isMesh && t.userData.pjskNativeUnityMesh && e.morphTargetDictionary && n.push(e);
	}
	for (let r of t) r.source === e && r.target.traverse((e) => {
		e.isMesh && e.morphTargetDictionary && n.push(e);
	});
	return n;
}
var No = 4, Po = class {
	provider;
	controller = null;
	clips = /* @__PURE__ */ new Map();
	prevCharacter = null;
	calmDownPending = !1;
	constructor(e) {
		this.provider = e;
	}
	resolve = (e, t) => this.clips.get(e)?.get(t) ?? null;
	async preload(e) {
		let t = [Ao, ...e].filter((e) => !this.clips.has(e)), n = t.length ? await this.provider.clips(t) : {};
		for (let e of t) {
			let t = n[e];
			this.clips.set(e, new Map((t ?? []).map((e) => [e.name, e])));
		}
		for (let t of [...e, Ao]) {
			let e = this.clips.get(t);
			e && (this.clips.delete(t), this.clips.set(t, e));
		}
		let r = [...this.clips.keys()];
		for (let e of r.slice(0, Math.max(0, r.length - No - 1))) this.clips.delete(e);
	}
	async loadMotion(e, t, n) {
		let r = await this.provider.model3DMotionBundleName(e, t, n);
		return await this.preload([r]), r;
	}
	setupModel(e, t) {
		let n = new _o(e, t);
		this.controller ??= new jo(this.resolve), this.controller.setup(n);
	}
	playMotion(e, t) {
		let n = this.controller;
		if (!n) return;
		let r = this.prevCharacter !== e;
		this.prevCharacter = e, !(!r && n.getCurrentMotionBundleName($.MOTION) === t) && (n.changeMotionWithLoop($.FACIAL, t, "face", "face_loop", 0, 0), n.changeMotionWithLoop($.MOTION, t, "motion", "motion_loop", 0, 0), this.calmDownPending = !0);
	}
	takeCalmDown() {
		let e = this.calmDownPending;
		return this.calmDownPending = !1, e;
	}
	get active() {
		return this.controller !== null;
	}
	update(e) {
		this.controller?.update(e);
	}
	evaluate(e) {
		this.controller?.evaluateAnimator(e);
	}
	lateUpdate() {
		this.controller?.lateUpdate();
	}
	seek(e, t) {
		let n = this.controller, r = n?.animator;
		if (!n || !r) return 0;
		let i = n.getCurrentMotionBundleName($.MOTION);
		for (let [a, o] of [[$.FACIAL, e ? "face_loop" : "face"], [$.MOTION, e ? "motion_loop" : "motion"]]) n.changeMotion(a, i, o, 0, 0), r.setAnimationNormalizeTime(a, t);
		return n.evaluateAnimator(0), r.blender($.MOTION).currentAnimationClip ? this.snapshot().motionLength : 0;
	}
	snapshot() {
		let e = this.controller?.animator;
		if (!e) return {
			motionBundle: null,
			motionClip: null,
			motionTime: 0,
			motionLength: 0,
			facialClip: null,
			facialTime: 0,
			lipSyncClip: null
		};
		let t = e.blender($.MOTION), n = e.blender($.FACIAL), r = t.currentAnimationClip;
		return {
			motionBundle: this.controller.getCurrentMotionBundleName($.MOTION) || null,
			motionClip: r?.name ?? null,
			motionTime: t.currentTime,
			motionLength: r ? r.stopTime - r.startTime : 0,
			facialClip: n.currentAnimationClip?.name ?? null,
			facialTime: n.currentTime,
			lipSyncClip: e.getCurrentAnimationName($.LIPSYNC) || null
		};
	}
}, Fo = 60, Io = new T.Vector3(0, 1, 0), Lo = new T.Vector3(0, 0, 0), Ro = {
	default: "#ffffff",
	shadow1: "#ffffff",
	shadow2: "#ffffff"
}, zo = new T.Quaternion(0, 1, 0, 0);
function Bo(e) {
	let t = null;
	return e.traverse((e) => {
		let n = e;
		!t && n.isSkinnedMesh && n.userData.pjskNativeUnityMesh && (t = n.userData.pjskUnityRootBone ?? null);
	}), t ? t.getObjectByName("Head") ?? null : null;
}
function Vo(e) {
	return e && typeof e == "object" ? e : {};
}
function Ho(e, t) {
	let n = (n) => (Array.isArray(e[n]) ? e[n] : []).filter((e) => e.partKind === t), r = (e) => n("colliders").filter((t) => t.scriptName === e).length;
	return {
		managers: n("managers").length,
		bones: n("bones").length,
		extraBones: n("extraBones").length,
		sphereColliders: r("SpringSphereCollider"),
		capsuleColliders: r("SpringCapsuleCollider"),
		panelColliders: r("SpringPanelCollider")
	};
}
function Uo(e, t) {
	let n = Vo(e), r = Vo(Vo(n.pjskSpringBone).runtimeUnitySetup), i = Vo(n.characterControllers), a = Ho(r, "Body"), o = Ho(r, "Head");
	return {
		present: r.version === "0414",
		runtimePresent: !!t,
		active: !!t?.enabled,
		bodyManagerCount: a.managers,
		bodySpringBoneCount: a.bones,
		bodyExtraBoneCount: a.extraBones,
		bodySphereColliderCount: a.sphereColliders,
		bodyCapsuleColliderCount: a.capsuleColliders,
		bodyPanelColliderCount: a.panelColliders,
		headManagerCount: o.managers,
		headSpringBoneCount: o.bones,
		headExtraBoneCount: o.extraBones,
		headSphereColliderCount: o.sphereColliders,
		headCapsuleColliderCount: o.capsuleColliders,
		headPanelColliderCount: o.panelColliders,
		characterHairPresent: !!i.hair,
		characterEyePresent: !!i.eye,
		utjRuntime: t
	};
}
function Wo(e, t, n = /* @__PURE__ */ new Set()) {
	if (!(!e || typeof e != "object" || n.has(e))) {
		if (n.add(e), e instanceof T.Texture) {
			t.add(e);
			return;
		}
		if (!(e instanceof T.Color || e instanceof T.Vector2 || e instanceof T.Vector3 || e instanceof T.Vector4 || e instanceof T.Matrix3 || e instanceof T.Matrix4 || ArrayBuffer.isView(e) || e instanceof ArrayBuffer)) {
			if (Array.isArray(e)) {
				for (let r of e) Wo(r, t, n);
				return;
			}
			for (let r of Object.values(e)) Wo(r, t, n);
		}
	}
}
function Go(e, t = !0, n = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Set()) {
	let i = Array.isArray(e) ? e : [e];
	for (let e of i) if (!n.has(e)) {
		if (t) {
			let t = /* @__PURE__ */ new Set();
			Wo(e, t);
			for (let e of t) r.has(e) || (e.dispose(), r.add(e));
		}
		e.dispose();
	}
}
function Ko(e, t = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Set()) {
	let r = /* @__PURE__ */ new Set();
	e.traverse((e) => {
		let i = e;
		i.isMesh && (i.geometry && !i.userData.pjskOutlineShell && !r.has(i.geometry) && (i.geometry.dispose(), r.add(i.geometry)), i.material && Go(i.material, !0, t, n));
	});
}
function qo(e) {
	let t = Vo(Vo(Vo(Vo(e).pjskSpringBone).runtimeUnitySetup).funit), n = (e) => Math.max(Math.trunc(Number(t[e]) || 0), 0);
	return {
		present: !!t.present,
		scriptCount: n("scriptCount"),
		springManagerCount: n("springManagerCount"),
		springBoneCount: n("springBoneCount"),
		sphereColliderCount: n("sphereColliderCount"),
		capsuleColliderCount: n("capsuleColliderCount"),
		panelColliderCount: n("panelColliderCount"),
		detectedScripts: Array.isArray(t.detectedScripts) ? t.detectedScripts.filter((e) => typeof e == "string") : [],
		policy: typeof t.policy == "string" ? t.policy : "metadata_only; do not merge with UTJ/Sekai SpringBone runtime"
	};
}
function Jo(e, t) {
	for (let n of t) {
		let t = e.get(n);
		if (t) return {
			node: t,
			path: n
		};
	}
	return null;
}
function Yo(e) {
	let [t, ...n] = e.split(":"), r = Number(t);
	if (!Number.isInteger(r) || r <= 0) throw Error(`Invalid roleId ${e}: expected "<characterId>:<unit>".`);
	return {
		characterId: r,
		unit: n.length > 0 && n.join(":").trim() || null
	};
}
function Xo() {
	let e = /* @__PURE__ */ Error("Custom part selection was superseded by a newer request.");
	return e.name = "AbortError", e;
}
var Zo = class {
	container;
	ownsCanvas;
	scene;
	camera;
	renderer;
	controls;
	cameraTarget = new T.Vector3();
	autoRender;
	manageResize;
	clock = new T.Clock();
	textureLoader;
	characterRoot;
	bodySlot;
	headSlot;
	sceneReference = new T.Group();
	capturePresentationEnabled = null;
	backgroundMode = "transparent";
	archiveBackground = null;
	archiveBackgroundBaseUrl = null;
	originalProvider = null;
	viewportWidth = 0;
	viewportHeight = 0;
	viewportPixelRatio = 0;
	animationFrame = 0;
	importRevision = 0;
	customSelectionQueue = Promise.resolve();
	customSelectionGeneration = 0;
	currentCompositionStatus = {
		mode: "pending",
		missingBodyBones: [],
		missingHeadBones: []
	};
	currentBodyAnimationRoot = null;
	costumeShopMotion = null;
	costumeShopMotionPaused = !1;
	costumeShopMotionRoleId = null;
	costumeShopMotionType = "costume";
	costumeShopPlayedMotion = null;
	onCostumeShopAnimatorEvaluated = null;
	costumeShopMotionSpeed = 1;
	currentRuntimeExtension = null;
	currentSpringRuntime = null;
	currentExtraBoneRuntime = null;
	currentConstraintRuntime = null;
	currentSpringTimelineControl = null;
	currentPrefabSourceGraph = null;
	studioLights = new ar();
	officialCharacter = null;
	officialUpdatePending = !0;
	officialUpdateDone = !1;
	partDisplay = "all";
	currentModelKind = "none";
	currentHeadOptionalAssetId = null;
	headOptionalStage = new jr();
	headOptionalStageDirty = !0;
	cameraClipBeforePartDisplay = null;
	springRuntimeMode = "unity-prefab";
	masterCharacterHeightMeters = 1.6;
	characterModelScaleMeters = 1.6;
	tempVector = new T.Vector3();
	tempVectorB = new T.Vector3();
	tempQuaternion = new T.Quaternion();
	currentCameraPreset = "studio";
	studioLayout = "archive";
	currentCameraProfile = null;
	cameraRootYawDegrees = 0;
	viewFraming = {
		zoom: 1,
		heightOffset: 0
	};
	studioCamera = new Bt();
	characterViewer = new hr(this.studioCamera);
	studioRenderTexture = null;
	viewerComposite = null;
	viewerCompositeTexture = null;
	studioSupersampler = null;
	captureOutput = null;
	detachViewerInput = null;
	drawingBufferSize = new T.Vector2();
	cameraDebugChangeCallback = null;
	currentLoadedRuntimePackage = null;
	lastNativeMeshInstallDiagnostics = null;
	lastConstraintSetupDiagnostics = null;
	runtimeDebug = {
		materialBindingMode: "manifest",
		funit: qo(null)
	};
	constructor(e, t) {
		let n = e instanceof HTMLElement ? {
			container: e,
			initialLight: t
		} : e;
		if (!n.container && !n.canvas) throw Error("Haruki 3D engine requires a container or canvas.");
		this.container = n.container ?? null, this.ownsCanvas = n.canvas === void 0, this.autoRender = n.autoRender ?? !0, this.manageResize = n.manageResize ?? n.canvas === void 0, this.scene = new T.Scene(), this.scene.fog = new T.Fog("#7f8d95", 5.5, 15);
		let r = n.canvas ?? n.container, i = this.ownsCanvas ? 320 : 1, a = Math.max(r.clientWidth, i), o = Math.max(r.clientHeight, i), s = Jt("full-body", 0, this.masterCharacterHeightMeters);
		this.camera = new T.PerspectiveCamera(s.fov, a / o, .1, 100), this.camera.position.copy(s.position), this.renderer = new T.WebGLRenderer({
			antialias: !1,
			stencil: !0,
			canvas: n.canvas,
			alpha: !0,
			premultipliedAlpha: !0
		}), this.renderer.setClearColor(0, 0), this.renderer.autoClearStencil = !0, this.backgroundMode = n.background ?? "transparent";
		let c = ea(a, o, window.devicePixelRatio);
		this.renderer.setPixelRatio(c), this.renderer.setSize(a, o, this.ownsCanvas), this.viewportWidth = a, this.viewportHeight = o, this.viewportPixelRatio = c, this.renderer.outputColorSpace = T.SRGBColorSpace, this.container && this.renderer.domElement.parentElement !== this.container && this.container.appendChild(this.renderer.domElement), this.cameraTarget.copy(s.target), n.controlsFactory ? (this.controls = n.controlsFactory({
			camera: this.camera,
			canvas: this.renderer.domElement,
			target: this.cameraTarget,
			onChange: (e) => {
				this.cameraTarget.copy(e), this.cameraDebugChangeCallback?.();
			}
		}), this.controls.update()) : (this.controls = null, this.camera.lookAt(this.cameraTarget)), this.textureLoader = new Zi(this.renderer, n.ktx2TranscoderPath), this.characterRoot = new T.Group(), this.bodySlot = new T.Group(), this.headSlot = new T.Group(), this.characterRoot.add(this.bodySlot), this.characterRoot.add(this.headSlot), this.scene.add(this.characterRoot), this.scene.add(this.headOptionalStage.group), this.setPresentationMode(n.presentationMode ?? "interactive"), this.studioCamera.initialize(k), this.applyCameraPreset(n.cameraPreset ?? "studio", n.cameraProfile, n.studioLayout), this.handleResize = this.handleResize.bind(this), this.manageResize && (window.addEventListener("resize", this.handleResize), this.handleResize()), this.autoRender && this.render();
	}
	async importCombinedCharacter(e, t = {}) {
		let n = ++this.importRevision;
		t.disposeBeforeLoad && this.releaseCurrentCharacterResources(), this.lastNativeMeshInstallDiagnostics = null, this.lastConstraintSetupDiagnostics = null, this.applyCostumeShopCharacterHeight(e.characterHeightMeters);
		let r = this.costumeShopMotionForCurrentStore(), i = this.costumeShopRequestedMotion(), [a, o] = await Promise.all([this.loadCombinedCharacterAsset(e), this.loadCostumeShopMotion(r)]);
		if (n !== this.importRevision) {
			a.official.renderer.dispose();
			return;
		}
		this.retireCharacterSlot(this.bodySlot), this.retireCharacterSlot(this.headSlot), this.resetSlotParents(), this.officialCharacter && this.retiredOfficialCharacters.push(this.officialCharacter), this.officialCharacter = a.official ?? null, this.officialUpdatePending = !0, this.currentModelKind = "character", this.currentHeadOptionalAssetId = null, this.partDisplay === "all" && this.restoreCameraAfterHeadOptionalStage(), this.currentRuntimeExtension = e.runtimeExtension, this.currentSpringRuntime = null, this.currentExtraBoneRuntime = null, this.currentConstraintRuntime = null, this.currentBodyAnimationRoot = null, this.currentPrefabSourceGraph = null, this.bodySlot.add(a.root), this.currentPrefabSourceGraph = a.prefabSourceGraph, S(a.prefabSourceGraph, this.characterModelScaleMeters), a.prefabSourceGraph.root !== a.root && this.bodySlot.add(a.prefabSourceGraph.root), this.currentBodyAnimationRoot = a.prefabSourceGraph.root, this.prepareCombinedComposition(), this.currentConstraintRuntime = g(a.prefabSourceGraph, this.currentRuntimeExtension, this.characterModelScaleMeters), this.syncUnityPrefabSourceGraph(), this.currentExtraBoneRuntime = _t.fromPjskRuntimeExtension(this.currentRuntimeExtension, a.prefabSourceGraph.root), this.currentSpringRuntime = this.createSpringRuntime(a.prefabSourceGraph.root), r.setupModel(this.costumeShopAnimatorRoot(a.prefabSourceGraph), (e) => this.costumeShopRenderedMeshes(a.prefabSourceGraph, e)), r.playMotion(this.currentLoadedRuntimePackage?.wardrobe?.getActiveRoleId() ?? e.id, o), this.costumeShopPlayedMotion = i, this.officialCharacter && (this.updateOfficialFrame(this.officialCharacter), this.officialCharacter.renderer.prepare(this.camera), this.officialUpdateDone = !0);
		let s = this.renderer.compileAsync(this.scene, this.camera);
		this.headOptionalStageDirty = !0, this.applyPartDisplayFilter(), await s, this.disposeRetiredCharacters();
	}
	setCharacterYawDegrees(e) {
		let t = T.MathUtils.degToRad(Number.isFinite(e) ? e : 0);
		this.characterRoot.rotation.y = t, this.characterRoot.updateMatrixWorld(!0), this.syncOfficialModelCombineSetup(), this.characterRoot.updateMatrixWorld(!0), this.resetCurrentSpringRuntimeState();
	}
	setViewYawDegrees(e) {
		if (this.cameraRootYawDegrees = Number.isFinite(e) ? e : 0, this.usesStudioCamera()) {
			this.studioCamera.cameraRootRotation = [...Wn(0, -this.cameraRootYawDegrees, 0)], this.isArchiveViewer() && this.setStudioZoomFromFraming(), this.applyStudioCamera(), this.cameraDebugChangeCallback?.();
			return;
		}
		this.applyCameraPose(Jt(this.currentCameraProfile ?? "full-body", 0, this.masterCharacterHeightMeters), this.cameraRootYawDegrees), this.camera.updateProjectionMatrix(), this.syncCameraTarget(), this.cameraDebugChangeCallback?.();
	}
	setViewZoom(e) {
		return this.setViewFraming({
			...this.viewFraming,
			zoom: e
		});
	}
	setViewHeightOffset(e) {
		return this.setViewFraming({
			...this.viewFraming,
			heightOffset: e
		});
	}
	viewHeightRange(e = this.viewFraming.zoom) {
		return this.isArchiveViewer() ? Kt(e) : {
			min: -.5,
			max: .8
		};
	}
	getViewFraming() {
		return { ...this.viewFraming };
	}
	setViewFraming(e) {
		let t = T.MathUtils.clamp(Number.isFinite(e.zoom) ? e.zoom : 1, .5, 3), n = this.viewHeightRange(t);
		return this.viewFraming = {
			zoom: t,
			heightOffset: T.MathUtils.clamp(Number.isFinite(e.heightOffset) ? e.heightOffset : 0, n.min, n.max)
		}, this.setViewYawDegrees(this.cameraRootYawDegrees), this.getViewFraming();
	}
	applyCameraPose(e, t) {
		let n = T.MathUtils.degToRad(t), r = e.position.clone().sub(e.target).divideScalar(this.viewFraming.zoom), i = e.target.clone();
		i.y += this.viewFraming.heightOffset;
		let a = i.clone().add(r).applyAxisAngle(Io, n);
		i.applyAxisAngle(Io, n), this.setCameraTarget(i), this.camera.position.copy(a), this.camera.fov = e.fov;
	}
	faceCharacterTowardCamera() {
		this.characterRoot.updateMatrixWorld(!0);
		let e = this.currentBodyAnimationRoot ?? this.characterRoot;
		e.updateMatrixWorld(!0);
		let t = Jo(h(e), [
			"body/Position",
			"body/Position/PositionOffset",
			"body/Position/PositionOffset/Hip",
			"body/Position/Hip",
			"face/Position"
		])?.node ?? e;
		if (t.updateMatrixWorld(!0), C(t, this.tempQuaternion), this.tempVector.set(0, 0, 1).applyQuaternion(this.tempQuaternion), this.tempVector.y = 0, this.tempVector.lengthSq() < 1e-6) {
			this.setCharacterYawDegrees(0);
			return;
		}
		this.tempVector.normalize(), t.getWorldPosition(this.tempVectorB);
		let n = this.camera.position.clone().sub(this.tempVectorB);
		if (n.y = 0, n.lengthSq() < 1e-6) {
			this.setCharacterYawDegrees(0);
			return;
		}
		n.normalize();
		let r = Math.atan2(this.tempVector.x, this.tempVector.z), i = Math.atan2(n.x, n.z);
		this.characterRoot.rotation.y += i - r, this.characterRoot.updateMatrixWorld(!0), this.syncOfficialModelCombineSetup(), this.characterRoot.updateMatrixWorld(!0), this.resetCurrentSpringRuntimeState();
	}
	getRuntimeDebugSnapshot() {
		return {
			...structuredClone(this.runtimeDebug),
			nativeMeshes: this.lastNativeMeshInstallDiagnostics,
			constraints: this.lastConstraintSetupDiagnostics,
			funit: qo(this.currentRuntimeExtension),
			camera: this.getCameraDebugSnapshot()
		};
	}
	getCameraDebugSnapshot() {
		let e = this.camera.position, t = this.controls?.target ?? this.cameraTarget, n = e.clone().sub(t), r = new T.Spherical().setFromVector3(n), i = this.currentCameraPreset === "capture" ? Jt(this.currentCameraProfile ?? "full-body", this.cameraRootYawDegrees, this.masterCharacterHeightMeters) : null, a = this.usesStudioCamera() ? this.studioCameraState() : i?.costumeShopState ?? null;
		return {
			preset: this.currentCameraPreset,
			profile: this.currentCameraProfile,
			characterRootYawDegrees: Number(T.MathUtils.radToDeg(this.characterRoot.rotation.y).toFixed(3)),
			costumeShopState: a === null ? null : {
				cameraRootYawDegrees: Number(a.cameraRootYawDegrees.toFixed(3)),
				zoomValue: Number(a.zoomValue.toFixed(4)),
				zoomMoveValue: Number(a.zoomMoveValue.toFixed(4)),
				zoomRatio: Number(a.zoomRatio.toFixed(4)),
				localCameraPosition: {
					x: Number(a.localCameraPosition.x.toFixed(4)),
					y: Number(a.localCameraPosition.y.toFixed(4)),
					z: Number(a.localCameraPosition.z.toFixed(4))
				},
				localCameraRotationYDegrees: a.localCameraRotationYDegrees
			},
			position: {
				x: Number(e.x.toFixed(4)),
				y: Number(e.y.toFixed(4)),
				z: Number(e.z.toFixed(4))
			},
			target: {
				x: Number(t.x.toFixed(4)),
				y: Number(t.y.toFixed(4)),
				z: Number(t.z.toFixed(4))
			},
			offset: {
				x: Number(n.x.toFixed(4)),
				y: Number(n.y.toFixed(4)),
				z: Number(n.z.toFixed(4))
			},
			distance: Number(r.radius.toFixed(4)),
			polarDegrees: Number(T.MathUtils.radToDeg(r.phi).toFixed(3)),
			azimuthDegrees: Number(T.MathUtils.radToDeg(r.theta).toFixed(3)),
			fovDegrees: Number(this.camera.fov.toFixed(3)),
			aspect: Number(this.camera.aspect.toFixed(4)),
			zoom: Number(this.camera.zoom.toFixed(4)),
			minPolarDegrees: Number(T.MathUtils.radToDeg(this.controls?.minPolarAngle ?? T.MathUtils.degToRad(82)).toFixed(3)),
			maxPolarDegrees: Number(T.MathUtils.radToDeg(this.controls?.maxPolarAngle ?? T.MathUtils.degToRad(100)).toFixed(3)),
			masterCharacterHeightMeters: Number(this.masterCharacterHeightMeters.toFixed(4)),
			characterModelScaleMeters: Number(this.characterModelScaleMeters.toFixed(4))
		};
	}
	onCameraDebugChange(e) {
		this.cameraDebugChangeCallback = e;
	}
	getSpringBoneSnapshot(e) {
		return Uo(this.currentRuntimeExtension, this.currentSpringRuntime?.getSnapshot(this.isSpringRuntimeEnabled(), e) ?? null);
	}
	setUtjSpringBoneTraceFilters(e, t) {
		this.currentSpringRuntime?.setTraceBoneFilters(e, t);
	}
	getUtjSpringBoneTraceSnapshot() {
		return this.currentSpringRuntime?.getTraceSnapshot() ?? null;
	}
	getAnimationSnapshot() {
		let e = this.costumeShopMotion?.snapshot() ?? {
			motionBundle: null,
			motionClip: null,
			motionTime: 0,
			motionLength: 0,
			facialClip: null,
			facialTime: 0,
			lipSyncClip: null
		};
		return {
			...e,
			activeClipName: e.motionClip,
			currentTime: e.motionTime,
			duration: e.motionLength,
			paused: this.costumeShopMotionPaused,
			speed: this.costumeShopMotionSpeed
		};
	}
	setAnimationPaused(e) {
		this.costumeShopMotionPaused = e;
	}
	setAnimationSpeed(e) {
		this.costumeShopMotionSpeed = e;
	}
	setUtjSpringBoneEnabled(e) {
		this.setSpringRuntimeMode(e ? "unity-prefab" : "off");
	}
	setSpringRuntimeMode(e) {
		this.springRuntimeMode !== e && (this.currentSpringRuntime?.resetPose(), this.springRuntimeMode = e, this.resetCurrentSpringRuntimeState());
	}
	resetCurrentSpringRuntimeState() {
		this.currentSpringRuntime?.resetStateToCurrentPose();
	}
	isSpringRuntimeEnabled() {
		return this.springRuntimeMode !== "off";
	}
	createSpringRuntime(e) {
		let t = v.fromPjskRuntimeExtension(this.currentRuntimeExtension, e);
		return t && this.currentSpringTimelineControl && t.setTimelineControl(this.currentSpringTimelineControl), t;
	}
	setSpringTimelineControl(e) {
		this.currentSpringTimelineControl = e ? { ...e } : null, this.currentSpringTimelineControl ? this.currentSpringRuntime?.setTimelineControl(this.currentSpringTimelineControl) : this.currentSpringRuntime?.clearTimelineControl();
	}
	seekAnimationPhase(e) {
		return this.prepareSpringRuntimeForAnimationSeek(), this.costumeShopMotion?.seek(!1, e), this.syncOfficialModelCombineSetup(), this.resetCurrentSpringRuntimeState(), this.getAnimationSnapshot();
	}
	seekAnimationLoopPhase(e) {
		return this.prepareSpringRuntimeForAnimationSeek(), this.costumeShopMotion?.seek(!0, e), this.syncOfficialModelCombineSetup(), this.resetCurrentSpringRuntimeState(), this.getAnimationSnapshot();
	}
	prepareSpringRuntimeForAnimationSeek() {
		this.currentSpringRuntime?.resetPose();
	}
	setPresentationMode(e) {
		this.setCapturePresentation(e === "capture");
	}
	setCapturePresentation(e) {
		if (this.capturePresentationEnabled === e) {
			e && this.handleResize();
			return;
		}
		if (this.capturePresentationEnabled = e, e) {
			this.scene.fog = null, this.sceneReference.visible = !1, this.handleResize();
			return;
		}
		this.scene.fog = new T.Fog("#7f8d95", 5.5, 15), this.sceneReference.visible = !1;
	}
	stepCharacterDynamics(e, t) {
		let n = Math.max(0, e), r = this.costumeShopMotion, i = t && !this.costumeShopMotionPaused;
		if (r && i) {
			let e = n * this.costumeShopMotionSpeed;
			r.update(e), r.evaluate(e), this.onCostumeShopAnimatorEvaluated?.();
		}
		this.syncOfficialModelCombineSetup(), this.currentExtraBoneRuntime?.update(), this.isSpringRuntimeEnabled() ? (r?.takeCalmDown() && this.currentSpringRuntime?.settleCurrentPose(Fo, n), this.currentSpringRuntime?.update(n)) : this.currentSpringRuntime?.resetPose(), r && i && r.lateUpdate();
	}
	costumeShopMotionForCurrentStore() {
		let e = this.originalProvider;
		if (!e) throw Error("Original motion needs the loaded content.");
		return this.costumeShopMotion ??= new Po(e), this.costumeShopMotion;
	}
	providerFor(e) {
		if (!e || typeof e.provideBundle != "function" || typeof e.provideMasterData != "function") throw Error("content (assetBundleInfo, provideBundle, provideMasterData) is required to load a render recipe.");
		return this.originalProvider?.content !== e && (this.originalProvider && (this.releaseCurrentCharacterResources(), this.currentLoadedRuntimePackage = null, this.costumeShopMotion = null), this.originalProvider = pt(e)), this.originalProvider;
	}
	costumeShopAnimatorRoot(e) {
		let t = e.root.children.find((e) => e.name === "body");
		if (!t) throw Error("The composed character has no body prefab root.");
		return t;
	}
	costumeShopRenderedMeshes(e, t) {
		return Mo(t, e.meshCarrierBindings);
	}
	loadCostumeShopMotion(e) {
		let t = this.costumeShopMotionRoleId ?? this.currentLoadedRuntimePackage?.wardrobe?.getActiveRoleId() ?? null;
		if (!t) throw Error("Original motion needs the loaded part store.");
		let n = Yo(t);
		return e.loadMotion(n.characterId, n.unit, this.costumeShopMotionType);
	}
	costumeShopRequestedMotion() {
		return `${this.costumeShopMotionRoleId ?? ""}|${this.costumeShopMotionType}`;
	}
	async applyCostumeShopMotionRole(e) {
		let t = this.costumeShopMotion;
		if (!t?.active) return;
		let n = this.costumeShopRequestedMotion(), r = await this.loadCostumeShopMotion(t);
		t.playMotion(this.currentLoadedRuntimePackage?.wardrobe?.getActiveRoleId() ?? e.id, r), this.costumeShopPlayedMotion = n;
	}
	getCostumeShopMotionSnapshot() {
		return this.costumeShopMotion?.snapshot() ?? null;
	}
	stepCaptureFrame(e, t) {
		this.isShopViewer() && (this.characterViewer.update(this.costumeShopViewerLayout(), this.officialCharacter !== null), this.applyStudioCamera()), this.officialCharacter && !this.officialUpdateDone && this.updateOfficialFrame(this.officialCharacter), this.officialUpdateDone = !1, this.stepCharacterDynamics(e, t), t && this.archiveBackground?.step(Math.max(0, e));
	}
	async setBackgroundMode(e, t) {
		if (this.backgroundMode = e, e !== "archive") return;
		let n = (t ?? this.originalProvider?.content)?.archiveBackgroundBaseUrl ?? null;
		if (!n) throw Error("The archive background needs content.archiveBackgroundBaseUrl.");
		if (this.archiveBackground && this.archiveBackgroundBaseUrl === n) return;
		let r = await In(new URL(n, globalThis.location?.href).toString());
		this.archiveBackground?.dispose(), this.archiveBackground = new Ln(r), this.archiveBackgroundBaseUrl = n;
	}
	getBackgroundMode() {
		return this.backgroundMode;
	}
	drawsArchiveBackground() {
		return this.backgroundMode === "archive" && this.archiveBackground !== null;
	}
	getCharacterRoot() {
		return this.characterRoot;
	}
	getCanvas() {
		return this.renderer.domElement;
	}
	waitForPostProcessorReady() {
		return Promise.resolve();
	}
	setViewportSize(e, t) {
		let n = this.ownsCanvas ? 320 : 1, r = Math.max(Math.trunc(e) || 0, n), i = Math.max(Math.trunc(t) || 0, n), a = this.resolvePixelRatio(r, i);
		this.viewportWidth === r && this.viewportHeight === i && this.viewportPixelRatio === a || (this.usesStudioCamera() || (this.camera.aspect = r / i, this.camera.updateProjectionMatrix()), this.renderer.setPixelRatio(a), this.renderer.setSize(r, i, this.ownsCanvas), this.viewportWidth = r, this.viewportHeight = i, this.viewportPixelRatio = a);
	}
	setPartDisplay(e) {
		wr(e), e !== this.partDisplay && (this.partDisplay = e, this.headOptionalStageDirty = !0, e === "all" && this.currentModelKind !== "head_optional" && (this.reattachHeadOptional(), this.restoreCameraAfterHeadOptionalStage()), this.applyPartDisplayFilter());
	}
	getPartDisplay() {
		return this.partDisplay;
	}
	getHeadOptionalStageSnapshot() {
		let e = this.headOptionalStage.root;
		if (!e) return null;
		let t = Er(e), n = Or(t);
		return {
			meshes: t.map((e) => e.name),
			center: n ? {
				x: n.center.x,
				y: n.center.y,
				z: n.center.z
			} : null,
			radius: n?.radius ?? null,
			framedRadius: this.headOptionalStage.radius,
			cameraPosition: {
				x: this.camera.position.x,
				y: this.camera.position.y,
				z: this.camera.position.z
			}
		};
	}
	applyPartDisplayFilter() {
		this.officialCharacter?.renderer.setSourceFilter(this.partDisplay === "head_optional" ? (e) => Tr(e.mesh) : null);
	}
	restoreCameraAfterHeadOptionalStage() {
		let e = this.cameraClipBeforePartDisplay;
		e && (this.cameraClipBeforePartDisplay = null, this.camera.near = e.near, this.camera.far = e.far, this.applyCameraPreset(this.currentCameraPreset, this.currentCameraProfile ?? void 0));
	}
	reattachHeadOptional() {
		this.headOptionalStage.root && (this.headOptionalStage.reattach(), this.characterRoot.updateMatrixWorld(!0), this.resetCurrentSpringRuntimeState());
	}
	stageHeadOptional() {
		if (this.cameraClipBeforePartDisplay ??= {
			near: this.camera.near,
			far: this.camera.far
		}, this.headOptionalStageDirty && (this.headOptionalStageDirty = !1, this.headOptionalStage.detach(this.characterRoot) && this.resetCurrentSpringRuntimeState()), !this.headOptionalStage.root) return;
		let e = this.headOptionalStage.radius, t = Ar(Lo, e, this.usesStudioCamera() ? this.studioCameraState().cameraRootYawDegrees : this.cameraRootYawDegrees, this.camera.fov, this.camera.aspect, this.tempVectorB), n = this.viewFraming.heightOffset * (t.distance / this.characterViewDistance()), r = t.distance / this.viewFraming.zoom, i = new T.Vector3(0, n, 0).add(t.target);
		this.camera.position.copy(t.position).sub(t.target).divideScalar(this.viewFraming.zoom).add(i), this.camera.up.set(0, 1, 0), this.camera.lookAt(i), this.camera.near = Math.max(.001, (r - e * 2) * .5), this.camera.far = r + e * 4 + 1, this.camera.updateProjectionMatrix(), this.camera.updateMatrixWorld();
	}
	renderFrame() {
		if ((this.partDisplay === "head_optional" || this.currentModelKind === "head_optional") && this.stageHeadOptional(), this.officialCharacter && (this.officialUpdatePending && this.updateOfficialFrame(this.officialCharacter), this.prepareOfficialFrame(this.officialCharacter)), this.usesStudioCamera() && this.viewerComposite) {
			this.renderStudioViewer(this.viewerComposite, this.captureOutput);
			return;
		}
		if (this.drawsArchiveBackground()) {
			this.archiveBackground.render(this.renderer, this.costumeShopViewerLayout());
			let e = this.renderer.autoClear;
			this.renderer.autoClear = !1, this.renderer.clearDepth(), this.renderer.clearStencil(), this.renderer.render(this.scene, this.camera), this.renderer.autoClear = e;
			return;
		}
		this.renderer.render(this.scene, this.camera);
	}
	renderStudioViewer(e, t = null) {
		let n = t?.layout ?? this.viewerLayout(), r = this.isArchiveViewer() ? this.studioSupersampler : null;
		r && r.resize(n.modelTexture.height, t ? this.renderer.capabilities.maxTextureSize : void 0);
		let i = r?.studioTarget ?? this.studioRenderTexture;
		if (!i) return;
		let a = this.scene.background, o = this.renderer.getClearColor(new T.Color()), s = this.renderer.getClearAlpha();
		this.scene.background = null, this.renderer.setClearColor(0, 0), this.renderer.setRenderTarget(i), this.renderer.render(this.scene, this.camera), r?.downsample(this.renderer), this.renderer.setRenderTarget(null), this.renderer.setClearColor(o, s), this.scene.background = a;
		let c = t?.target ?? null;
		this.drawsArchiveBackground() ? (this.archiveBackground.render(this.renderer, n, n.modelTexture.x + n.modelTexture.width * .5, c), e.render(this.renderer, n, null, !1, c)) : e.render(this.renderer, n, a, !0, c), c && this.renderer.setRenderTarget(null);
	}
	async captureImage(e = {}) {
		let t = this.viewerComposite;
		if (!this.isArchiveViewer() || !t) throw Error("captureImage needs the studio archive viewer");
		let n = this.renderer.capabilities.maxTextureSize, r = Number.isFinite(e.height) ? Math.round(e.height) : 2048, i = T.MathUtils.clamp(r, 256, Math.min(4096, n)), a = this.renderer.getDrawingBufferSize(this.drawingBufferSize), o = Math.min(n, Math.max(1, Math.round(i * a.x / Math.max(1, a.y)))), s = new T.WebGLRenderTarget(o, i, {
			format: T.RGBAFormat,
			type: T.UnsignedByteType,
			depthBuffer: !0,
			stencilBuffer: !0,
			generateMipmaps: !1,
			colorSpace: T.NoColorSpace
		}), c = new Uint8Array(o * i * 4);
		try {
			let e = mr(o, i);
			this.captureOutput = {
				target: s,
				layout: e
			}, this.renderFrame(), this.renderer.readRenderTargetPixels(s, 0, 0, o, i, c);
		} finally {
			this.captureOutput = null, s.dispose(), this.renderFrame();
		}
		return $o(Qo(c, o, i), o, i);
	}
	costumeShopViewerLayout() {
		let e = this.renderer.getDrawingBufferSize(this.drawingBufferSize);
		return fr(e.x, e.y);
	}
	viewerLayout() {
		if (!this.isArchiveViewer()) return this.costumeShopViewerLayout();
		let e = this.renderer.getDrawingBufferSize(this.drawingBufferSize);
		return mr(e.x, e.y);
	}
	setStudioZoomFromFraming() {
		let e = this.viewFraming.zoom, t = e >= 1 ? 0 : Math.min(1, 1 / e - 1), n = this.studioCamera;
		n.zoomValue = 0, n.zoom(t * k.zoomDuration, 1, !0);
	}
	usesStudioCamera() {
		return this.currentCameraPreset === "studio";
	}
	isArchiveViewer() {
		return this.currentCameraPreset === "studio" && this.studioLayout === "archive";
	}
	isShopViewer() {
		return this.currentCameraPreset === "studio" && this.studioLayout === "costume-shop";
	}
	characterViewDistance() {
		if (this.usesStudioCamera()) return this.studioCamera.cameraLocalPosition[2];
		let e = Jt(this.currentCameraProfile ?? "full-body", 0, this.masterCharacterHeightMeters);
		return e.position.distanceTo(e.target);
	}
	resolvePixelRatio(e, t) {
		return this.isArchiveViewer() ? Math.min(Math.max(window.devicePixelRatio || 1, 1), 3) : ea(e, t, window.devicePixelRatio);
	}
	applyPixelRatio() {
		let e = this.resolvePixelRatio(this.viewportWidth, this.viewportHeight);
		e !== this.viewportPixelRatio && (this.renderer.setPixelRatio(e), this.renderer.setSize(this.viewportWidth, this.viewportHeight, this.ownsCanvas), this.viewportPixelRatio = e);
	}
	applyStudioCamera() {
		let e = this.studioCamera, t = e.cameraWorldPosition(), n = e.cameraWorldRotation();
		if (this.camera.position.set(-t[0], t[1], t[2]), this.camera.quaternion.set(n[0], -n[1], -n[2], n[3]).multiply(zo), this.camera.fov = e.fieldOfView, this.camera.aspect = A.textureWidth / A.textureHeight, this.camera.near = A.nearClipPlane, this.camera.far = A.farClipPlane, this.cameraTarget.set(0, e.cameraLocalPosition[1], 0), this.isArchiveViewer()) {
			let { zoom: e, heightOffset: t } = this.viewFraming, n = Math.max(1, e);
			this.camera.position.x /= n, this.camera.position.z /= n, this.camera.position.y += t, this.cameraTarget.y += t;
		}
		this.camera.updateProjectionMatrix(), this.camera.updateMatrixWorld();
	}
	studioCameraState() {
		let e = this.studioCamera, [t, n, r, i] = e.cameraRootRotation;
		return {
			cameraRootYawDegrees: -T.MathUtils.radToDeg(Math.atan2(2 * (i * n + t * r), 1 - 2 * (n * n + t * t))),
			zoomValue: e.zoomValue,
			zoomMoveValue: e.zoomMoveValue,
			zoomRatio: e.zoomDurationRatio,
			localCameraPosition: new T.Vector3(...e.cameraLocalPosition),
			localCameraRotationYDegrees: 180
		};
	}
	enterStudioViewer(e) {
		let t;
		e === "archive" ? (this.studioSupersampler ??= new Sr(), t = this.studioSupersampler.output.texture) : (this.studioRenderTexture ??= Nr(), t = this.studioRenderTexture.texture), this.viewerCompositeTexture !== t && (this.viewerComposite?.dispose(), this.viewerComposite = new Pr(t, e !== "archive"), this.viewerCompositeTexture = t), this.controls && (this.controls.enabled = !1), e === "costume-shop" ? this.detachViewerInput ||= this.attachViewerInput() : (this.detachViewerInput?.(), this.detachViewerInput = null);
	}
	leaveCostumeShopViewer() {
		this.detachViewerInput?.(), this.detachViewerInput = null, this.controls && (this.controls.enabled = !0), this.camera.near = .1, this.camera.far = 100;
		let e = this.renderer.getSize(this.drawingBufferSize);
		this.camera.aspect = e.x / e.y, this.camera.updateProjectionMatrix();
	}
	attachViewerInput() {
		let e = this.renderer.domElement;
		if (typeof e.addEventListener != "function") return null;
		let t = (t) => {
			let n = e.getBoundingClientRect(), r = this.renderer.getDrawingBufferSize(this.drawingBufferSize);
			return [(t.clientX - n.left) * r.x / n.width, (n.bottom - t.clientY) * r.y / n.height];
		}, n = (e) => e.pointerType !== "mouse" || e.button === 0, r = (r) => {
			n(r) && (e.setPointerCapture?.(r.pointerId), this.costumeShopViewerTouch("began", r.pointerId, ...t(r)));
		}, i = (e) => this.costumeShopViewerTouch("moved", e.pointerId, ...t(e)), a = (e) => {
			n(e) && this.costumeShopViewerTouch("ended", e.pointerId, ...t(e));
		}, o = (e) => this.costumeShopViewerTouch("ended", e.pointerId, ...t(e)), s = e.style.touchAction;
		return e.style.touchAction = "none", e.addEventListener("pointerdown", r), e.addEventListener("pointermove", i), e.addEventListener("pointerup", a), e.addEventListener("pointercancel", o), () => {
			e.removeEventListener("pointerdown", r), e.removeEventListener("pointermove", i), e.removeEventListener("pointerup", a), e.removeEventListener("pointercancel", o), e.style.touchAction = s;
		};
	}
	costumeShopViewerTouch(e, t, n, r) {
		e === "began" ? this.characterViewer.touchBegan(t, n, r) : e === "moved" ? this.characterViewer.touchMoved(t, n, r) : this.characterViewer.touchEnded(t, n, r);
	}
	getCostumeShopViewerSnapshot() {
		let e = this.studioCamera;
		return {
			zoomValue: e.zoomValue,
			zoomMoveValue: e.zoomMoveValue,
			zoomDurationRatio: e.zoomDurationRatio,
			cameraLocalPosition: [...e.cameraLocalPosition],
			cameraRootRotation: [...e.cameraRootRotation],
			viewer: this.characterViewer.snapshot,
			layout: this.viewerLayout()
		};
	}
	updateOfficialFrame(e) {
		this.officialUpdatePending = !1, this.studioLights.setCameraRoot(this.cameraRootRotation(), [
			0,
			0,
			0
		]), this.studioLights.update(), e.model.update(), e.eye?.update();
	}
	cameraRootRotation() {
		return this.usesStudioCamera() ? this.studioCamera.cameraRootRotation : Wn(0, -this.cameraRootYawDegrees, 0);
	}
	prepareOfficialFrame(e) {
		this.camera.updateMatrixWorld(), Oi(this.studioLights.globals, this.camera.fov), e.renderer.prepare(this.camera), this.officialUpdatePending = !0;
	}
	finishCaptureFrame() {
		this.renderer.getContext().finish();
	}
	stepRuntimeFrame(e, t = {}) {
		this.stepCaptureFrame(e, t.advanceAnimation ?? !0);
	}
	async loadRuntimePackage(e) {
		let t = this.currentLoadedRuntimePackage?.wardrobe?.getActiveRoleId() ?? null, n = e.roleId ?? null;
		t && n && t !== n && (this.releaseCurrentCharacterResources(), this.currentLoadedRuntimePackage = null);
		let r = await w(this.providerFor(e.content), e);
		return this.currentLoadedRuntimePackage = r, r.combinedCharacter && await this.importCombinedCharacter(r.combinedCharacter), r;
	}
	async loadRenderRecipe(e) {
		return u(e) ? this.enqueueCustomSelectionMutation((t) => this.loadHeadOptionalRecipeInternal(e, t)) : this.enqueueCustomSelectionMutation((t) => this.loadRenderRecipeInternal(e, t));
	}
	async loadHeadOptionalRecipeInternal(e, t) {
		let n = this.providerFor(e.content), r = ee(e), i = Yo(r.roleId), s = o(i.characterId, i.unit), u = this.currentLoadedRuntimePackage;
		(!u?.wardrobe || u.partSet?.contentId !== n.id || u.wardrobe.getActiveRoleId() !== s) && await this.loadRuntimePackage({
			content: e.content,
			roleId: s,
			deferDefaultSelection: !0
		});
		let d = this.currentLoadedRuntimePackage?.wardrobe, f = d?.getPartPackageSet();
		if (!d || !f) throw Error("No custom part package is loaded.");
		d.getActiveRoleId() !== s && d.selectRole(i.characterId, i.unit);
		let p = a(f, {
			characterId: i.characterId,
			unit: i.unit,
			bodyCostume3dId: 0,
			headCostume3dId: 0,
			hairCostume3dId: 0,
			headOptionalCostume3dId: r.headOptionalCostume3dId
		}), h = await m(n, f, p);
		if (!t()) throw Xo();
		let g = f.role && o(f.role.characterId, f.role.unit) === s ? f.role : null;
		if (!g) throw Error(`The part set has no role ${s}.`);
		let _ = l({
			runtime: h,
			role: g
		});
		return (this.currentModelKind !== "head_optional" || this.currentHeadOptionalAssetId !== _.id) && await this.importHeadOptionalOnly(_), c(f, [p.packagePath]), {
			recipe: r,
			headOptional: _
		};
	}
	async importHeadOptionalOnly(e) {
		let t = ++this.importRevision;
		this.lastNativeMeshInstallDiagnostics = null, this.lastConstraintSetupDiagnostics = null, this.applyCostumeShopCharacterHeight(e.characterHeightMeters);
		let n = y(e.runtimeExtension);
		if (!n) throw Error("The head accessory has no prefab graph.");
		let r = p(n, e.runtimeExtension);
		if (this.lastNativeMeshInstallDiagnostics = r, r.error) throw Error(r.error);
		n.root.scale.setScalar(this.characterModelScaleMeters), n.root.updateMatrixWorld(!0);
		let i = await Ti({
			root: n.root,
			materialSlots: e.materialSlots,
			characterId: e.characterId,
			textureLoader: this.textureLoader,
			globals: this.studioLights.globals,
			directionalLight: this.studioLights.directional,
			headBone: () => null,
			transformByPathId: (e) => n.nodeByPathId.get(e) ?? null,
			runtimeExtension: e.runtimeExtension,
			skinColors: e.skinColors ?? Ro
		});
		if (t !== this.importRevision) {
			i.renderer.dispose();
			return;
		}
		this.retireCharacterSlot(this.bodySlot), this.retireCharacterSlot(this.headSlot), this.resetSlotParents(), this.officialCharacter && this.retiredOfficialCharacters.push(this.officialCharacter), this.officialCharacter = i, this.officialUpdatePending = !0, this.currentRuntimeExtension = e.runtimeExtension, this.currentSpringRuntime = null, this.currentExtraBoneRuntime = null, this.currentConstraintRuntime = null, this.currentBodyAnimationRoot = null, this.currentPrefabSourceGraph = null, this.costumeShopMotion = null, this.currentModelKind = "head_optional", this.currentHeadOptionalAssetId = e.id, this.bodySlot.add(n.root), this.headOptionalStageDirty = !0, this.updateOfficialFrame(i), i.renderer.prepare(this.camera), this.officialUpdateDone = !0;
		let a = this.renderer.compileAsync(this.scene, this.camera);
		this.applyPartDisplayFilter(), await a, this.disposeRetiredCharacters();
	}
	enqueueCustomSelectionMutation(e) {
		let t = ++this.customSelectionGeneration, n = () => t === this.customSelectionGeneration, r = () => {
			if (!n()) throw Xo();
			return e(n);
		}, i = this.customSelectionQueue.then(r, r);
		return this.customSelectionQueue = i.catch(() => void 0), i;
	}
	async applyCustomSelection(e, t = () => !0) {
		let n = this.currentLoadedRuntimePackage?.wardrobe;
		if (!n) throw Error("No custom part package is loaded.");
		let r = n.getCombinedCharacter()?.id ?? null, i = await n.setCustomSelection(e, t);
		if (!t()) throw Xo();
		return r !== null && r === i.id && this.currentModelKind === "character" && this.currentPrefabSourceGraph !== null || await this.importCombinedCharacter(i, { disposeBeforeLoad: !0 }), i;
	}
	async loadRenderRecipeInternal(e, r) {
		let i = this.providerFor(e.content), a = t(e), s = Yo(a.roleId), c = o(s.characterId, s.unit), l = this.currentLoadedRuntimePackage, u = l?.wardrobe?.getActiveRoleId() ?? null;
		(!l?.wardrobe || l.partSet?.contentId !== i.id || u !== c) && await this.loadRuntimePackage({
			content: e.content,
			roleId: c,
			deferDefaultSelection: !0
		});
		let d = this.currentLoadedRuntimePackage?.wardrobe;
		if (!d) throw Error("No custom part package is loaded.");
		d.getActiveRoleId() !== c && d.selectRole(s.characterId, s.unit);
		let f = a.motionRoleId ? Yo(a.motionRoleId) : null;
		this.costumeShopMotionRoleId = f ? o(f.characterId, f.unit) : null, this.costumeShopMotionType = a.motionType;
		let p = this.currentLoadedRuntimePackage?.partSet, m = a.hairFromCharacterId !== null && p ? await n(i, p, "hair", a.hairFromCharacterId, a.hairFromCostume3dId) : null, h = a.headFromCharacterId !== null && p ? await n(i, p, "head", a.headFromCharacterId, a.headCostume3dId) : null, g = a.bodyFromCharacterId !== null && p ? await n(i, p, "body", a.bodyFromCharacterId, a.bodyFromCostume3dId, a.bodyFromUnit) : null;
		if (!r()) throw Xo();
		let _ = {
			characterId: s.characterId,
			unit: s.unit,
			bodyCostume3dId: g?.costume3dId ?? a.bodyCostume3dId,
			headCostume3dId: h?.costume3dId ?? a.headCostume3dId,
			headPackagePath: h ? null : a.headPackagePath,
			hairCostume3dId: m?.costume3dId ?? a.hairCostume3dId,
			headOptionalCostume3dId: a.headOptionalCostume3dId
		}, v = this.currentModelKind === "character" ? d.getCombinedCharacter()?.id ?? null : null, y = await this.applyCustomSelection(_, r);
		return this.costumeShopRequestedMotion() !== this.costumeShopPlayedMotion && v === y.id && await this.applyCostumeShopMotionRole(y), {
			selection: _,
			combinedCharacter: y
		};
	}
	getSnapshots(e) {
		return {
			animation: this.getAnimationSnapshot(),
			springBone: this.getSpringBoneSnapshot(e),
			camera: this.getCameraDebugSnapshot(),
			runtimeDebug: this.getRuntimeDebugSnapshot(),
			utjSpringBoneTrace: this.getUtjSpringBoneTraceSnapshot()
		};
	}
	destroy() {
		cancelAnimationFrame(this.animationFrame), this.releaseCurrentCharacterResources(), this.officialCharacter && this.retiredOfficialCharacters.push(this.officialCharacter), this.officialCharacter = null, this.disposeRetiredCharacters(), this.manageResize && window.removeEventListener("resize", this.handleResize), this.controls?.dispose(), this.detachViewerInput?.(), this.viewerComposite?.dispose(), this.studioRenderTexture?.dispose(), this.studioSupersampler?.dispose(), this.textureLoader.dispose(), this.archiveBackground?.dispose(), this.originalProvider = null, this.renderer.dispose(), this.ownsCanvas && this.renderer.domElement.parentElement === this.container && this.renderer.domElement.remove();
	}
	setCameraTarget(e) {
		this.cameraTarget.copy(e), this.controls?.target.copy(e);
	}
	syncCameraTarget() {
		if (this.controls) {
			this.controls.update(), this.cameraTarget.copy(this.controls.target);
			return;
		}
		this.camera.lookAt(this.cameraTarget);
	}
	applyCostumeShopCharacterHeight(e) {
		let t = e || 1.6, n = Hn(t), r = Math.abs(n - this.characterModelScaleMeters) >= 1e-4;
		this.masterCharacterHeightMeters = t, this.characterModelScaleMeters = n, this.characterRoot.scale.setScalar(1), this.currentPrefabSourceGraph && S(this.currentPrefabSourceGraph, n), !(!r || this.currentCameraPreset !== "capture" || this.currentCameraProfile !== "legacy-cloud") && (this.applyCameraPose(Jt("legacy-cloud", 0, t), this.cameraRootYawDegrees), this.camera.updateProjectionMatrix(), this.syncCameraTarget());
	}
	applyCameraPreset(e, t = "full-body", n) {
		let r = Gt(e);
		if (!r) throw Error(`unknown camera preset ${String(e)}`);
		let i = this.usesStudioCamera();
		if (this.currentCameraPreset = r.preset, this.studioLayout = n ?? r.layout, this.applyPixelRatio(), r.preset === "studio") {
			this.currentCameraProfile = null, this.enterStudioViewer(this.studioLayout), this.isArchiveViewer() && this.setStudioZoomFromFraming(), this.applyStudioCamera(), this.cameraDebugChangeCallback?.();
			return;
		}
		i && this.leaveCostumeShopViewer(), this.currentCameraProfile = t, this.applyCameraPose(Jt(t, 0, this.masterCharacterHeightMeters), this.cameraRootYawDegrees), this.camera.updateProjectionMatrix(), this.syncCameraTarget(), this.cameraDebugChangeCallback?.();
	}
	shiftCameraRight(e = 1) {
		if (!Number.isFinite(e) || e === 0 || this.usesStudioCamera()) return;
		let t = this.controls?.target ?? this.cameraTarget, n = Yt(this.camera.position, t, e, this.characterModelScaleMeters);
		this.setCameraTarget(n.target), this.camera.position.copy(n.position), this.syncCameraTarget(), this.cameraDebugChangeCallback?.();
	}
	resetSlotParents() {
		this.bodySlot.parent?.remove(this.bodySlot), this.headSlot.parent?.remove(this.headSlot), this.characterRoot.add(this.bodySlot), this.characterRoot.add(this.headSlot);
	}
	retiredCharacterObjects = [];
	retiredOfficialCharacters = [];
	retireCharacterSlot(e) {
		this.headOptionalStage.reattach(), this.headOptionalStageDirty = !0;
		for (let t of [...e.children]) e.remove(t), this.retiredCharacterObjects.push(t);
	}
	disposeRetiredCharacters() {
		let e = /* @__PURE__ */ new Set();
		for (let t of [this.bodySlot, this.headSlot]) t.traverse((t) => {
			let n = t.material;
			for (let t of Array.isArray(n) ? n : n ? [n] : []) Wo(t, e);
		});
		this.officialCharacter?.renderer.collectTextures(e);
		let t = /* @__PURE__ */ new Set();
		for (let e of this.retiredOfficialCharacters.splice(0)) e.renderer.collectTextures(t), e.renderer.dispose();
		for (let n of t) e.has(n) || n.dispose();
		for (let t of this.retiredCharacterObjects.splice(0)) Ko(t, /* @__PURE__ */ new Set(), new Set(e));
	}
	releaseCurrentCharacterResources() {
		this.currentSpringRuntime?.resetPose(), this.currentSpringRuntime = null, this.currentExtraBoneRuntime = null, this.currentConstraintRuntime = null, this.currentRuntimeExtension = null, this.currentBodyAnimationRoot = null, this.currentPrefabSourceGraph = null, this.retireCharacterSlot(this.bodySlot), this.retireCharacterSlot(this.headSlot), this.resetSlotParents(), this.renderer.renderLists.dispose(), this.renderer.info.reset();
	}
	prepareCombinedComposition() {
		let e = this.currentPrefabSourceGraph;
		if (!e) throw Error("Official model_combine_setup graph is not loaded.");
		return this.currentCompositionStatus = {
			mode: "model_combine_setup",
			missingBodyBones: e.bodyAttach ? [] : ["Unity prefab body attach unresolved"],
			missingHeadBones: e.headRoot && e.headOrigin ? [] : ["Unity prefab head root/origin unresolved"]
		}, this.currentCompositionStatus;
	}
	async loadCombinedCharacterAsset(e) {
		let t = b(e.runtimeExtension, null);
		if (!t) throw Error("Final runtime package must provide runtimeUnitySetup version 0414.");
		this.currentPrefabSourceGraph = t, this.syncUnityPrefabSourceGraph();
		let n = p(t, e.runtimeExtension);
		if (this.lastNativeMeshInstallDiagnostics = n, n.error) throw Error(`${n.error}${n.warnings.length ? ` ${n.warnings.slice(0, 3).join(" ")}` : ""}`);
		this.syncUnityPrefabSourceGraph();
		let r = await Ti({
			root: t.root,
			materialSlots: e.materialSlots,
			characterId: e.characterId,
			textureLoader: this.textureLoader,
			globals: this.studioLights.globals,
			directionalLight: this.studioLights.directional,
			headBone: () => Bo(t.root),
			transformByPathId: (e) => t.nodeByPathId.get(e) ?? null,
			runtimeExtension: e.runtimeExtension,
			skinColors: e.skinColors ?? null
		});
		return {
			root: t.root,
			prefabSourceGraph: t,
			official: r
		};
	}
	handleResize() {
		let e = this.container ?? this.renderer.domElement, t = Math.max(e.clientWidth, 320), n = Math.max(e.clientHeight, 320);
		this.setViewportSize(t, n);
	}
	render() {
		let e = this.clock.getDelta(), t = this.clock.elapsedTime;
		this.stepRuntimeFrame(e, {
			advanceAnimation: !0,
			elapsedTime: t
		}), this.usesStudioCamera() || this.controls?.update(), this.renderFrame(), this.animationFrame = requestAnimationFrame(() => this.render());
	}
	syncUnityPrefabSourceGraph() {
		let e = this.currentPrefabSourceGraph;
		e && (this.lastConstraintSetupDiagnostics = x(e, this.currentRuntimeExtension, this.characterModelScaleMeters, this.currentConstraintRuntime));
	}
	syncOfficialModelCombineSetup() {
		this.syncUnityPrefabSourceGraph();
	}
};
function Qo(e, t, n) {
	let r = new Uint8ClampedArray(new ArrayBuffer(e.length)), i = t * 4;
	for (let t = 0; t < n; t++) {
		let a = (n - 1 - t) * i, o = t * i;
		for (let t = 0; t < i; t += 4) {
			let n = e[a + t + 3], i = n > 0 && n < 255 ? 255 / n : 1;
			r[o + t] = e[a + t] * i, r[o + t + 1] = e[a + t + 1] * i, r[o + t + 2] = e[a + t + 2] * i, r[o + t + 3] = n;
		}
	}
	return r;
}
async function $o(e, t, n) {
	let r = new ImageData(e, t, n);
	if (typeof OffscreenCanvas < "u") {
		let e = new OffscreenCanvas(t, n);
		return e.getContext("2d").putImageData(r, 0, 0), e.convertToBlob({ type: "image/png" });
	}
	let i = document.createElement("canvas");
	return i.width = t, i.height = n, i.getContext("2d").putImageData(r, 0, 0), new Promise((e, t) => i.toBlob((n) => n ? e(n) : t(/* @__PURE__ */ Error("PNG encoding failed")), "image/png"));
}
//#endregion
//#region src/costume_shop/CostumeShopKernel.ts
function es(e) {
	let t = e.content;
	if (!t || typeof t.provideBundle != "function" || typeof t.provideMasterData != "function") throw Error("content (assetBundleInfo, provideBundle, provideMasterData) is required to create the CostumeShop kernel.");
	let n = ts(new Zo({
		canvas: e.canvas,
		initialLight: { ...e.initialLight ?? Fe },
		autoRender: !1,
		manageResize: !1,
		ktx2TranscoderPath: e.ktx2TranscoderPath,
		cameraPreset: "studio",
		studioLayout: "archive"
	}), t);
	return e.background && e.background !== "transparent" && n.setBackground(e.background).catch((e) => console.error("Haruki 3D background:", e)), n;
}
function ts(e, t) {
	let n = s(e, t), r = !1, i = !1;
	return {
		...n,
		setCharacterYawDegrees: n.setViewYawDegrees,
		play() {
			n.play(), r = !0;
		},
		pause() {
			n.pause(), r = !1;
		},
		setPartDisplay(t) {
			if (i) throw Error("Haruki 3D runtime has been destroyed.");
			if (wr(t), !e.setPartDisplay) throw Error("This runtime engine cannot change the part display.");
			e.setPartDisplay(t), r || e.renderFrame();
		},
		destroy() {
			return i = !0, r = !1, n.destroy();
		}
	};
}
var ns = es, rs = ts, is = [
	"gameCharacters",
	"gameCharacterUnits",
	"gameCharacterUnit3dMotions",
	"character3ds",
	"costume3ds",
	"costume3dModels",
	"costume3dModelNotAvailablePatterns",
	"costume3dModelDefaultHairs"
], as = (e) => new URL(e.endsWith("/") ? e : `${e}/`, globalThis.location?.href);
async function os(e, t) {
	let n = await (t ? t(e.toString()) : fetch(e));
	if (!n.ok) throw Error(`${e}: HTTP ${n.status}`);
	return await n.json();
}
async function ss(e, t = {}) {
	let n = as(e), r = await os(new URL("current.json", n), t.fetch), i = r.costumeCatalog || r.catalog;
	if (!i) throw Error(`${new URL("current.json", n)} names no catalog`);
	let a = as(t.masterBaseUrl ?? new URL("master/", n).toString()), o = null;
	return {
		assetBundleInfo: new URL(i, n).toString(),
		provideBundle: (e) => new URL(`bundles/${e.bundleName.split("/").map(encodeURIComponent).join("/")}.bundle?h=${encodeURIComponent(e.hash || `crc${e.crc}-${e.fileSize}`)}`, n).toString(),
		provideMasterData: (e) => t.masterLayout === "characters" ? os(new URL(`characters/${e}.json`, a), t.fetch) : (o ??= Promise.all(is.map((e) => os(new URL(`${e}.json`, a), t.fetch))).then((e) => ({
			version: r.dataVersion ?? r.assetVersion,
			...Object.fromEntries(is.map((t, n) => [t, e[n]]))
		})), o.catch(() => {
			o = null;
		}), o),
		archiveBackgroundBaseUrl: as(t.archiveBackgroundBaseUrl ?? n.toString()).toString()
	};
}
//#endregion
export { Be as A, A as C, mt as D, pt as E, Me as F, Ne as M, je as N, it as O, Ae as P, k as S, _t as T, Jt as _, rs as a, qt as b, lo as c, Qi as d, lr as f, Hn as g, Vn as h, ns as i, Fe as j, Re as k, ia as l, fr as m, es as n, Zo as o, hr as p, ts as r, Qo as s, ss as t, ea as u, Gt as v, Bt as w, Kt as x, Yt as y };
