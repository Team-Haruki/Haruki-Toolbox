import * as e from "three";
//#region src/kernel/renderRecipe.ts
var t = /^\d+(?::[A-Za-z0-9_/-]+)?$/;
function n(e) {
	let n = String(e.roleId ?? "").trim();
	if (!t.test(n)) throw Error("roleId must be '<characterId>:<unit>' or '<characterId>'.");
	let r = e.motionRoleId == null ? null : String(e.motionRoleId).trim();
	if (r !== null && !t.test(r)) throw Error("motionRoleId must be null, '<characterId>:<unit>' or '<characterId>'.");
	let i = e.motionType ?? "costume";
	if (i !== "costume" && i !== "result" && i !== "preview") throw Error("motionType must be \"costume\", \"result\", \"preview\" or null.");
	let a = (t) => {
		let n = e[t];
		if (!Number.isInteger(n) || Number(n) <= 0) throw Error(`${t} must be a positive integer.`);
		return Number(n);
	}, o = e.headPackagePath, s = o == null ? null : String(o).trim();
	if (s !== null && (s.length === 0 || s.length > 1024 || s.includes("\0"))) throw Error("headPackagePath must be null or a non-empty string of at most 1024 characters without NUL bytes.");
	let c = e.headOptionalCostume3dId == null ? null : a("headOptionalCostume3dId"), l = e.hairFromCharacterId == null ? null : a("hairFromCharacterId"), u = l == null || e.hairFromCostume3dId == null ? null : a("hairFromCostume3dId"), d = e.headFromCharacterId == null ? null : a("headFromCharacterId"), f = e.bodyFromCharacterId == null ? null : a("bodyFromCharacterId"), p = f == null || e.bodyFromUnit == null ? null : String(e.bodyFromUnit).trim();
	if (p !== null && !/^[A-Za-z0-9_/-]+$/.test(p)) throw Error("bodyFromUnit must be a unit name.");
	return {
		roleId: n,
		hairFromCharacterId: l,
		hairFromCostume3dId: u,
		headFromCharacterId: d,
		bodyFromCharacterId: f,
		bodyFromUnit: p,
		bodyFromCostume3dId: f == null || e.bodyFromCostume3dId == null ? null : a("bodyFromCostume3dId"),
		bodyCostume3dId: a("bodyCostume3dId"),
		headCostume3dId: a("headCostume3dId"),
		headPackagePath: s,
		hairCostume3dId: a("hairCostume3dId"),
		headOptionalCostume3dId: c,
		motionRoleId: r,
		motionType: i
	};
}
function r(e) {
	return e.kind === "head_optional";
}
function i(e) {
	let n = String(e.roleId ?? "").trim();
	if (!t.test(n)) throw Error("roleId must be '<characterId>:<unit>' or '<characterId>'.");
	let r = e.headOptionalCostume3dId;
	if (!Number.isInteger(r) || Number(r) <= 0) throw Error("headOptionalCostume3dId must be a positive integer.");
	return {
		kind: "head_optional",
		roleId: n,
		headOptionalCostume3dId: Number(r)
	};
}
//#endregion
//#region src/base/browserCharacterRuntime.ts
var a = 1 / 60, o = 5;
function s(e, t) {
	let n = 0, r = !1, i = !1, s = Promise.resolve(), l = null, u = null, d = null, f = 0, p = 0, m = () => {
		if (i) throw Error("Haruki 3D runtime has been destroyed.");
	}, h = (n) => {
		m();
		let r = c(n);
		if (u?.key === r) return u.promise;
		let i = Promise.all([e.waitForPostProcessorReady?.() ?? Promise.resolve(), e.loadRenderRecipe({
			...n,
			content: t
		})]).then(() => void 0);
		return u = {
			key: r,
			promise: i
		}, s = i.then(() => void 0, () => void 0), i.catch(() => {
			u?.promise === i && (u = null);
		}), i;
	}, g = (t) => {
		if (!r || i) return;
		d === null && (d = t), f += Math.min(Math.max((t - d) / 1e3, 0), a * o), d = t;
		let s = 0;
		for (; f >= a && s < o;) p += a, e.stepRuntimeFrame(a, {
			advanceAnimation: !0,
			elapsedTime: p
		}), f -= a, s += 1;
		e.renderFrame(), n = requestAnimationFrame(g);
	};
	return {
		prepare: h,
		async load(t) {
			await h(t), !i && (e.stepRuntimeFrame(0, {
				advanceAnimation: !1,
				elapsedTime: p
			}), e.renderFrame());
		},
		play() {
			m(), !r && (r = !0, d = null, f = 0, n = requestAnimationFrame(g));
		},
		pause() {
			r && (r = !1, cancelAnimationFrame(n), n = 0, d = null, f = 0);
		},
		resize(t, n) {
			m(), e.setViewportSize(t, n), e.renderFrame();
		},
		setCharacterYawDegrees(t) {
			m(), e.setCharacterYawDegrees(t), r || e.renderFrame();
		},
		setViewYawDegrees(t) {
			m(), e.setViewYawDegrees(t), r || e.renderFrame();
		},
		setViewZoom(t) {
			m();
			let n = e.setViewZoom?.(t) ?? {
				zoom: t,
				heightOffset: 0
			};
			return r || e.renderFrame(), n;
		},
		setViewHeightOffset(t) {
			m();
			let n = e.setViewHeightOffset?.(t) ?? {
				zoom: 1,
				heightOffset: t
			};
			return r || e.renderFrame(), n;
		},
		async captureImage(t) {
			if (m(), !e.captureImage) throw Error("this engine cannot capture an image");
			return e.captureImage(t);
		},
		async setBackground(n) {
			m(), await e.setBackgroundMode?.(n, t), !r && !i && e.renderFrame();
		},
		destroy() {
			return l || (i = !0, u = null, r = !1, cancelAnimationFrame(n), n = 0, l = s.then(() => {
				e.destroy();
			}), l);
		}
	};
}
function c(e) {
	return r(e) ? [
		"head_optional",
		e.roleId,
		e.headOptionalCostume3dId
	].join("\0") : [
		"character",
		e.roleId,
		e.bodyCostume3dId,
		e.headCostume3dId,
		e.headPackagePath ?? "",
		e.hairCostume3dId,
		e.headOptionalCostume3dId ?? "",
		e.motionRoleId ?? "",
		e.motionType ?? "costume",
		e.hairFromCharacterId ?? "",
		e.hairFromCostume3dId ?? "",
		e.headFromCharacterId ?? "",
		e.bodyFromCharacterId ?? "",
		e.bodyFromUnit ?? "",
		e.bodyFromCostume3dId ?? ""
	].join("\0");
}
//#endregion
//#region src/parts/runtimePartComposer.ts
var l = /* @__PURE__ */ new WeakMap();
function u(e) {
	let t = e.toLowerCase();
	if (t === "head_optional" || t === "accessory") return "head_optional";
	if (t === "body" || t === "head" || t === "hair") return t;
	throw Error(`Unsupported runtime part type: ${e}`);
}
function d(e) {
	let t = u(e.partType);
	return (t === "head" || t === "head_optional") && p(e.headCostume3dAssetbundleType) ? "head" : t === "head" && m(e.headCostume3dAssetbundleType) ? "head_optional" : t;
}
function f(e) {
	try {
		return d(e);
	} catch {
		return null;
	}
}
function p(e) {
	return (e ?? "").trim().toLowerCase() === "head_and_hair";
}
function m(e) {
	let t = (e ?? "").trim().toLowerCase();
	return t === "head_only" || t === "head_all" || t === "head_front" || t === "head_back";
}
function h(e, t) {
	return `${e}:${ie(t)}`;
}
function g(e, t, n, r = {}) {
	return e.registry.filter((e) => e.characterId === t).filter((e) => r.unit === void 0 || A(e.unit, r.unit)).filter((e) => f(e) === n).filter(O).sort((e, t) => e.costume3dId - t.costume3dId);
}
function _(e) {
	let { partSet: t, selection: n, activeRoleId: r } = e, i = h(n.characterId, n.unit);
	if (r !== null && i !== r) throw Error(`Custom switching is limited to role ${r}. Reload/select another role before switching to ${i}.`);
	let a = v(t, n.characterId, n.unit, "body", n.bodyCostume3dId), o = x(t, n), s = y(t, b(t, n), "hair"), c = {
		...n,
		headPackagePath: o.packagePath
	}, l = S(t, c, o), u = l && d(l.part) === "head" ? l : s, f = l && d(l.part) === "head_optional" ? l : null, p = C(t, n);
	ee(n.characterId, n.unit, [
		a,
		u,
		f,
		p
	].filter(Boolean)), te(t.compatibility, c, d(o));
	let m = [
		a,
		u,
		f,
		p
	].filter(Boolean), g = ae(o), _ = oe(m, g), w = t.role && h(t.role.characterId, t.role.unit) === i ? t.role : null;
	if (!w) throw Error(`The part set has no role ${i}.`);
	let T = [a, ...oe([
		u,
		f,
		p
	].filter(Boolean), g)].flatMap((e) => e.materialSlots ?? []);
	return {
		id: `custom-${[
			`content:${t.contentId}`,
			t.masterVersion ?? "unknown-master",
			i,
			`requested:${n.bodyCostume3dId}:${n.headCostume3dId}:${n.hairCostume3dId}:${n.headOptionalCostume3dId ?? "none"}`,
			`body:${a.packagePath ?? "unknown"}`,
			`head:${o.packagePath}`,
			`hair:${s.packagePath ?? "unknown"}`,
			`accessory:${p?.packagePath ?? f?.packagePath ?? "none"}`
		].map(encodeURIComponent).join("-")}`,
		displayName: `Custom ${i}`,
		characterId: n.characterId,
		characterHeightMeters: w.characterHeightMeters,
		skinColors: w.skinColors,
		materialSlots: T,
		runtimeExtension: ce(_)
	};
}
function v(e, t, n, r, i) {
	let a = D(e, t, n, r, i);
	if (!a) throw Error(`Missing ${r} registry entry for role ${h(t, n)}, costume3dId ${i}.`);
	return y(e, a, r);
}
function y(e, t, n) {
	if (!e.packages.has(t.packagePath)) throw Error(`Missing loaded ${n} package for role ${h(t.characterId, t.unit)}, ${T(t)}.`);
	return E(e.packages.get(t.packagePath), t);
}
function b(e, t) {
	let n = D(e, t.characterId, t.unit, "hair", t.hairCostume3dId);
	if (!n) throw Error(`Missing hair registry entry for role ${h(t.characterId, t.unit)}, costume3dId ${t.hairCostume3dId}.`);
	let r = x(e, t).headCostume3dAssetbundleType?.trim().toLowerCase(), i = r ? n.headTypeVariants?.[r] : void 0;
	return i ? {
		...n,
		bundlePath: i.bundlePath,
		packagePath: i.packagePath
	} : n;
}
function x(e, t) {
	let n = t.headPackagePath?.trim() || null, r = e.registry.filter((e) => e.characterId === t.characterId && A(e.unit, t.unit) && e.costume3dId === t.headCostume3dId && ["head", "head_optional"].includes(f(e) ?? "") && O(e) && (n === null || e.packagePath === n)).sort((e, t) => {
		let n = e.packagePath.localeCompare(t.packagePath);
		return n === 0 ? d(e).localeCompare(d(t)) : n;
	});
	if (r.length === 0) {
		let e = n ? `, packagePath ${n}` : "";
		throw Error(`Missing head registry entry for role ${h(t.characterId, t.unit)}, costume3dId ${t.headCostume3dId}${e}.`);
	}
	if (new Set(r.map((e) => `${d(e)}|${e.packagePath}`)).size > 1) {
		let e = r.map((e) => `${d(e)}:${e.packagePath}`).join(", ");
		throw Error(`Ambiguous head registry entry for role ${h(t.characterId, t.unit)}, costume3dId ${t.headCostume3dId}; specify headPackagePath. Candidates: ${e}.`);
	}
	return r[0];
}
function S(e, t, n = x(e, t)) {
	if (k(n)) return null;
	if (!e.packages.has(n.packagePath)) throw Error(`Missing loaded head package for role ${h(t.characterId, t.unit)}, ${T(n)}.`);
	return E(e.packages.get(n.packagePath), n);
}
function C(e, t) {
	let n = w(e, t);
	if (!n || k(n)) return null;
	if (!e.packages.has(n.packagePath)) throw Error(`Missing loaded head_optional package for role ${h(t.characterId, t.unit)}, ${T(n)}.`);
	return E(e.packages.get(n.packagePath), n);
}
function w(e, t) {
	if (!t.headOptionalCostume3dId) return null;
	let n = e.registry.filter((e) => e.characterId === t.characterId && A(e.unit, t.unit) && e.costume3dId === t.headOptionalCostume3dId && f(e) === "head_optional" && O(e)).sort((e, t) => e.packagePath.localeCompare(t.packagePath));
	if (n.length === 0) throw Error(`Missing head_optional registry entry for role ${h(t.characterId, t.unit)}, costume3dId ${t.headOptionalCostume3dId}.`);
	let r = new Set(n.map((e) => e.packagePath));
	if (r.size > 1) throw Error(`Ambiguous head_optional registry entry for role ${h(t.characterId, t.unit)}, costume3dId ${t.headOptionalCostume3dId}; the legacy selector cannot identify one original source. Candidates: ${[...r].join(", ")}.`);
	return n[0];
}
function T(e) {
	let t = [
		`costume3dId ${e.costume3dId}`,
		`partType ${d(e)}`,
		`packagePath ${e.packagePath}`
	];
	e.bundlePath && t.push(`bundlePath ${e.bundlePath}`), e.colorVariationBundlePath && t.push(`colorVariationBundlePath ${e.colorVariationBundlePath}`);
	let n = e.warnings?.[0];
	return n && t.push(`warning ${n}`), t.join(", ");
}
function E(e, t) {
	let n = f(t) ?? e.part.partType;
	return {
		...e,
		packagePath: t.packagePath,
		part: {
			...e.part,
			costume3dId: t.costume3dId,
			partType: n,
			characterId: t.characterId,
			unit: t.unit,
			name: t.name ?? e.part.name,
			modelAssetbundleName: t.modelAssetbundleName ?? e.part.modelAssetbundleName,
			headCostume3dAssetbundleType: t.headCostume3dAssetbundleType ?? e.part.headCostume3dAssetbundleType
		}
	};
}
function D(e, t, n, r, i) {
	return e.registry.find((e) => e.characterId === t && A(e.unit, n) && e.costume3dId === i && f(e) === r && O(e));
}
function O(e) {
	return e.status !== "missing";
}
function k(e) {
	return e.status === "empty" && f(e) === "head_optional";
}
function ee(e, t, n) {
	let r = n.find((n) => n.part.characterId !== e || !A(n.part.unit, t));
	if (r) throw Error(`Part ${r.part.partType}/${r.part.costume3dId} belongs to role ${h(r.part.characterId, r.part.unit)}, not ${h(e, t)}.`);
}
function te(e, t, n) {
	if (!e || n === "head") return;
	let r = re(t.unit, t.headCostume3dId, t.hairCostume3dId);
	if (ne(e).has(r)) throw Error(`Head ${t.headCostume3dId} and hair ${t.hairCostume3dId} are not available together.`);
}
function ne(e) {
	if (!e) return /* @__PURE__ */ new Set();
	let t = l.get(e);
	if (t) return t;
	let n = new Set([...e.denied ?? [], ...(e.rules ?? []).filter((e) => e.state === "not_available")].map((e) => re(e.unit, e.headCostume3dId, e.hairCostume3dId)));
	return l.set(e, n), n;
}
function re(e, t, n) {
	return `${ie(e)}|${t}|${n}`;
}
function ie(e) {
	return e ?? "";
}
function A(e, t) {
	return ie(e) === ie(t);
}
function ae(e) {
	return d(e) === "head_optional" ? {
		kind: "resolved_head_optional_source",
		activePartTypes: /* @__PURE__ */ new Set([
			"body",
			"hair",
			"head_optional"
		])
	} : {
		kind: "resolved_complete_head_source",
		activePartTypes: /* @__PURE__ */ new Set([
			"body",
			"head",
			"head_optional"
		])
	};
}
function oe(e, t) {
	return e.filter((e) => se(e, t));
}
function se(e, t) {
	return t.activePartTypes.has(d(e.part));
}
function j(e) {
	return typeof e == "string" ? e : "";
}
function ce(e) {
	let t = ue(e);
	return {
		characterControllers: le(e),
		nativeMeshes: nt(e, t),
		pjskSpringBone: {
			raw: t.raw,
			runtimeUnitySetup: t
		}
	};
}
function le(e) {
	let t = e.findIndex((e) => {
		let t = d(e.part);
		return t === "head" || t === "hair";
	}), n = t >= 0 ? e[t].characterControllers ?? {} : {}, r = (e) => {
		if (Array.isArray(e)) return e.map(r);
		if (!N(e) || ArrayBuffer.isView(e)) return e;
		let n = {};
		for (let [i, a] of Object.entries(e)) n[i] = (i === "pathId" || i === "transformPathId") && typeof a == "number" ? M(a, t) : i === "raw" ? a : r(a);
		return n;
	};
	return r(n);
}
function ue(e) {
	let t = e.map((e, t) => Te(e, t)), n = t[0]?.setup ?? {}, r = t.map((e) => e.prefabGraph).filter((e) => e !== null), i = e.flatMap((e) => [...e.warnings ?? [], ...e.springBone?.warnings ?? []]), a = mt(t.flatMap((e) => e.activeRoots)), o = t.flatMap((e) => e.managers), s = t.flatMap((e) => e.bones), c = t.flatMap((e) => e.extraBones), l = t.flatMap((e) => e.colliders), u = t.flatMap((e) => e.constraints), d = He(t), f = de(i, d), p = qe(t, d), m = Ke(s, d), h = be(r);
	if (!h) throw Error("Composed parts do not provide the official model_combine_setup body/head paths.");
	let g = {
		...n,
		version: "0414",
		prefabGraphs: r,
		bodyHeadAssembly: h,
		rootSelectionProfile: {
			policy: "viewer_composed_active_parts",
			rootCandidates: []
		},
		setupPlan: {
			discoveryMode: "viewer_composed_part_runtime_package",
			rootPolicy: "active_custom_parts; manager ownership is rebuilt from composed hierarchy",
			orderedSteps: [
				"load active part packages",
				"merge part native meshes",
				"merge active part springbone records",
				"rebuild SpringManager ownership from composed hierarchy",
				"repair constraints after composition",
				"rebind colliderFlag springs to current body colliders",
				"reset spring runtime"
			],
			directBindingCount: d.filter((e) => e.sourceKind === "direct").length,
			colliderFlagBindingCount: d.filter((e) => e.sourceKind === "colliderFlag").length
		},
		activeRootProfile: {
			defaultBodyRoot: a[0] ?? "body",
			activeRoots: a.length ? a : ["body", "face"],
			inactiveRoots: []
		},
		funit: ve(e),
		raw: ye(t),
		managers: o,
		bones: s,
		extraBones: c,
		colliders: l,
		colliderBindings: d,
		bindingDecisions: m,
		constraintSetup: {
			version: "0414",
			sourceKind: "viewer_composed_part_runtime_package",
			constraints: u,
			warnings: mt(t.flatMap((e) => ft(e.setup.constraintSetup?.warnings)))
		},
		managerColliderCaches: p,
		warnings: f
	};
	return fe(t, g, it(e)), g;
}
function de(e, t) {
	let n = t.filter((e) => e.sourceKind === "colliderFlag");
	return n.length > 0 && n.every((e) => pt(e.colliders).length > 0) ? e.filter((e) => !/has colliderFlag .* but no body colliders matched runtime CL_\* prefixes/.test(e)) : e;
}
function fe(e, t, n) {
	for (let r of e.filter((e) => e.partType === "head_optional")) {
		let i = r.prefabGraph, a = ut(j(r.runtime.mount?.attachNode)), o = a ? pe(e, a) : null, s = (i?.transforms ?? []).find((e) => e.parentPathId == null && j(e.transformPath) === "optional");
		if (!i || !o || !s || typeof o.pathId != "number" || typeof s.pathId != "number") {
			t.warnings?.push(`Head optional prefab '${j(r.runtime.part.modelAssetbundleName) || "<unknown>"}' was not instantiated: official prefab root 'optional' or active attach node '${a || "<missing>"}' was not found.`);
			continue;
		}
		let c = (i.monoBehaviours ?? []).find((e) => j(e.scriptName) === "CharacterAccessoryTransformController" && he(j(e.transformPath), "optional"));
		if (c) {
			let e = j(c.transformPath), a = (i.transforms ?? []).find((t) => j(t.transformPath) === e);
			a ? (ge(a, ot(r.runtime, n)), i.headOptionalControllerPath = e) : t.warnings?.push(`Head optional controller target '${e || "<missing>"}' was not found in prefab 'optional'.`);
		} else s.localPosition = {
			X: 0,
			Y: 0,
			Z: 0
		}, s.localRotation = {
			x: 0,
			y: 0,
			z: 0,
			w: 1
		};
		me(i, "optional"), s.parentPathId = o.pathId, o.childPathIds = [.../* @__PURE__ */ new Set([...o.childPathIds ?? [], s.pathId])], i.headOptionalAttachPath = j(o.transformPath), i.headOptionalPrefabRootPath = "optional";
	}
}
function pe(e, t) {
	for (let n of e) {
		if (n.partType === "head_optional" || !n.prefabGraph) continue;
		let e = n.prefabGraph.transforms ?? [], r = new Map(e.filter((e) => typeof e.pathId == "number").map((e) => [e.pathId, e])), i = new Map(P(n.prefabGraph.gameObjects).map((e) => [lt(e.pathId, NaN), e.activeSelf !== !1 && e.activeInHierarchy !== !1])), a = (e) => typeof e.gameObjectPathId != "number" || i.get(e.gameObjectPathId) !== !1, o = (e) => {
			if (!a(e)) return null;
			if (j(e.name) === t || ut(j(e.transformPath)) === t) return e;
			for (let t of e.childPathIds ?? []) {
				let e = r.get(t), n = e ? o(e) : null;
				if (n) return n;
			}
			return null;
		};
		for (let t of n.activeRoots) {
			let n = e.find((e) => e.parentPathId == null && j(e.transformPath) === t), r = n ? o(n) : null;
			if (r) return r;
		}
	}
	return null;
}
function me(e, t) {
	let n = (e) => he(j(e.transformPath), t);
	e.transforms = (e.transforms ?? []).filter(n), e.gameObjects = P(e.gameObjects).filter(n), e.renderers = P(e.renderers).filter(n), e.animators = P(e.animators).filter(n), e.monoBehaviours = (e.monoBehaviours ?? []).filter(n), e.constraints = P(e.constraints).filter(n), e.rootTransformPathIds = e.transforms.filter((e) => j(e.transformPath) === t).map((e) => e.pathId).filter((e) => typeof e == "number");
}
function he(e, t) {
	return e === t || e.startsWith(`${t}/`);
}
function ge(e, t) {
	let n = ct(t?.position, 0, 0, 0), r = ct(t?.rotationEulerDegrees, 0, 0, 0), i = ct(t?.scale, 1, 1, 1);
	e.localPosition = {
		X: n.x,
		Y: n.y,
		Z: n.z
	}, e.localRotation = _e(r), e.localScale = {
		X: Math.abs(i.x),
		Y: Math.abs(i.y),
		Z: Math.abs(i.z)
	};
}
function _e(e) {
	let t = e.x * Math.PI / 180, n = e.y * Math.PI / 180, r = e.z * Math.PI / 180, i = Math.cos(t / 2), a = Math.cos(n / 2), o = Math.cos(r / 2), s = Math.sin(t / 2), c = Math.sin(n / 2), l = Math.sin(r / 2);
	return {
		x: s * a * o - i * c * l,
		y: i * c * o + s * a * l,
		z: i * a * l + s * c * o,
		w: i * a * o - s * c * l
	};
}
function ve(e) {
	let t = e.map((e) => dt(e.springBone?.funit)).filter((e) => Object.keys(e).length > 0), n = (e, t) => typeof e[t] == "number" && Number.isFinite(e[t]) ? Math.max(Math.trunc(e[t]), 0) : 0, r = mt(t.flatMap((e) => ft(e.detectedScripts))).sort((e, t) => e.localeCompare(t));
	return {
		present: t.some((e) => e.present === !0),
		scriptCount: t.reduce((e, t) => e + n(t, "scriptCount"), 0),
		springManagerCount: t.reduce((e, t) => e + n(t, "springManagerCount"), 0),
		springBoneCount: t.reduce((e, t) => e + n(t, "springBoneCount"), 0),
		sphereColliderCount: t.reduce((e, t) => e + n(t, "sphereColliderCount"), 0),
		capsuleColliderCount: t.reduce((e, t) => e + n(t, "capsuleColliderCount"), 0),
		panelColliderCount: t.reduce((e, t) => e + n(t, "panelColliderCount"), 0),
		detectedScripts: r,
		policy: "metadata_only; do not merge with UTJ/Sekai SpringBone runtime"
	};
}
function ye(e) {
	let t = e.filter((e) => e.partType === "body").flatMap((e) => e.extraBones), n = e.filter((e) => e.partType === "head" || e.partType === "hair" || e.partType === "head_optional").flatMap((e) => e.extraBones);
	return {
		body: { extraBones: t },
		head: { extraBones: n }
	};
}
function be(e) {
	let t = xe(e), n = Se(e);
	return !t || !Ce(e, "face") || !n ? null : {
		version: "0414",
		sourceKind: "viewer_composed_part_runtime_package",
		parentRootPath: "body",
		parentAttachPath: t,
		childRootPath: "face",
		childOriginPath: n,
		parentingMode: "model_combine_setup",
		coordinateSpace: "unity-left-handed",
		faceRendererName: "Face",
		combineNodeAName: "Neck",
		combineNodeBName: "Head",
		childMoveSuffix: "_target",
		parentCombineNodeAPath: t,
		parentCombineNodeBPath: `${t}/Head`,
		childCombineNodeAPath: n,
		childCombineNodeBPath: `${n}/Head`
	};
}
function xe(e) {
	return ["body/Position/PositionOffset/Hip/Waist/Spine/Chest/Neck", "body/Position/Hip/Waist/Spine/Chest/Neck"].find((t) => Ce(e, t)) ?? null;
}
function Se(e) {
	return ["face/Position/Hip/Waist/Spine/Chest/Neck", "face/Position"].find((t) => Ce(e, t)) ?? null;
}
function Ce(e, t) {
	return e.some((e) => P(e?.transforms).some((e) => j(e.transformPath) === t));
}
function we(e) {
	let t = e.springBone ?? {};
	return {
		managers: t.managers,
		bones: t.bones,
		extraBones: t.extraBones,
		colliders: t.colliders,
		colliderBindings: t.colliderBindings,
		managerColliderCaches: t.managerColliderCaches,
		activeRootProfile: t.activeRootProfile,
		funit: t.funit,
		bindingDecisions: t.bindingDecisions,
		constraintSetup: t.constraintSetup
	};
}
function Te(e, t) {
	let n = we(e), r = d(e.part), i = Ee(r, ft(n.activeRootProfile?.activeRoots)), a = De(Ie(n.managers, t, r), i), o = De(Ie(n.bones, t, r), i), s = De(Oe(n.extraBones, t, r), i), c = De(Ie(n.colliders, t, r), i), l = Ae(Ie(n.colliderBindings, t, r), o), u = je(Ie(n.managerColliderCaches, t, r), a), f = Me(n.constraintSetup, t, r, i);
	return Pe(a, o, u), {
		runtime: e,
		partIndex: t,
		partType: r,
		setup: n,
		prefabGraph: Ne(e.springBone?.prefabGraph, t),
		managers: a,
		bones: o,
		extraBones: s,
		colliders: c,
		colliderBindings: l,
		managerColliderCaches: u,
		constraints: f,
		activeRoots: i
	};
}
function Ee(e, t) {
	return e === "body" && t.includes("body") ? ["body"] : (e === "head" || e === "hair") && t.includes("face") ? ["face"] : e === "head_optional" && t.includes("optional") ? ["optional"] : t.length ? [t[0]] : [e === "body" ? "body" : "face"];
}
function De(e, t) {
	let n = new Set(t.map((e) => et(e)));
	return e.filter((e) => {
		let t = et(tt(e.nodePath) ?? e.poseRoot);
		return n.has(t);
	});
}
function Oe(e, t, n) {
	return Ie(e, t, n).map((e) => {
		let n = e, r = ke(n.gameObject ?? n.GameObject, t), i = ke(n.referenceBone ?? n.ReferenceBone, t);
		return n.gameObject = r, n.GameObject = r, n.referenceBone = i, n.ReferenceBone = i, n.nodePath = r?.transformPath ?? r?.TransformPath ?? null, n.poseRoot = tt(n.nodePath) ?? null, n;
	});
}
function ke(e, t) {
	if (!N(e)) return e;
	let n = { ...e };
	return typeof n.pathId == "number" && (n.pathId = M(n.pathId, t)), typeof n.PathId == "number" && (n.PathId = M(n.PathId, t)), n;
}
function Ae(e, t) {
	let n = new Set(t.map((e) => e.pathId).filter((e) => typeof e == "number"));
	return e.filter((e) => typeof e.sourceSpringBonePathId != "number" || n.has(e.sourceSpringBonePathId));
}
function je(e, t) {
	let n = new Set(t.map((e) => e.pathId).filter((e) => typeof e == "number"));
	return e.filter((e) => typeof e.managerPathId != "number" || n.has(e.managerPathId));
}
function Me(e, t, n, r) {
	let i = new Set(r.map((e) => et(e)));
	return Ie(e?.constraints, t, n).map((e) => {
		let n = P(e.sources).map((e) => {
			let n = { ...e };
			return typeof n.sourcePathId == "number" && (n.sourcePathId = M(n.sourcePathId, t)), n;
		});
		return typeof e.worldUpObjectPathId == "number" && (e.worldUpObjectPathId = M(e.worldUpObjectPathId, t)), {
			...e,
			sources: n
		};
	}).filter((e) => {
		let t = et(tt(e.ownerPath));
		return !t || i.has(t);
	});
}
function Ne(e, t) {
	if (!N(e)) return null;
	let n = { ...e };
	return n.runtimePartIndex = t, n.transforms = P(e.transforms).map((e) => {
		let n = {
			...e,
			runtimePartIndex: t
		};
		return typeof n.pathId == "number" && (n.pathId = M(n.pathId, t)), typeof n.PathId == "number" && (n.PathId = M(n.PathId, t)), typeof n.parentPathId == "number" && (n.parentPathId = M(n.parentPathId, t)), Array.isArray(n.childPathIds) && (n.childPathIds = n.childPathIds.map((e) => typeof e == "number" ? M(e, t) : e)), n;
	}), n.monoBehaviours = P(e.monoBehaviours).map((e) => {
		let n = {
			...e,
			runtimePartIndex: t
		};
		return typeof n.pathId == "number" && (n.pathId = M(n.pathId, t)), n;
	}), n;
}
function Pe(e, t, n) {
	let r = /* @__PURE__ */ new Map();
	for (let n of e) {
		let e = n.nodePath, i = t.filter((t) => Fe(t.nodePath, e)).map((e) => e.pathId).filter((e) => typeof e == "number");
		i.length && (n.bonePathIds = i, typeof n.pathId == "number" && r.set(n.pathId, i));
	}
	for (let e of n) {
		let t = typeof e.managerPathId == "number" ? r.get(e.managerPathId) : void 0;
		t?.length && (e.springBonePathIds = t);
	}
}
function Fe(e, t) {
	return !e || !t ? !1 : e === t || e.startsWith(`${t}/`);
}
function Ie(e, t, n) {
	return Array.isArray(e) ? e.map((e) => {
		if (!N(e)) return e;
		let r = { ...e };
		return r.runtimePartIndex = t, r.runtimePartType = n, typeof r.pathId == "number" && (r.pathId = M(r.pathId, t)), typeof r.index == "number" && (r.index = M(r.index, t)), typeof r.managerPathId == "number" && (r.managerPathId = M(r.managerPathId, t)), typeof r.pivotSourcePathId == "number" && (r.pivotSourcePathId = M(r.pivotSourcePathId, t)), typeof r.sourceSpringBonePathId == "number" && (r.sourceSpringBonePathId = M(r.sourceSpringBonePathId, t)), Array.isArray(r.bonePathIds) && (r.bonePathIds = r.bonePathIds.map((e) => typeof e == "number" ? M(e, t) : e)), Array.isArray(r.forceProviders) && (r.forceProviders = Le(r.forceProviders, t)), Array.isArray(r.directColliderPathIds) && (r.directColliderPathIds = r.directColliderPathIds.map((e) => typeof e == "number" ? M(e, t) : e)), Array.isArray(r.sourceColliderPathIds) && (r.sourceColliderPathIds = r.sourceColliderPathIds.map((e) => typeof e == "number" ? M(e, t) : e)), Array.isArray(r.colliders) && (r.colliders = r.colliders.map((e) => typeof e == "number" ? M(e, t) : e)), Array.isArray(r.selectedColliderIndexes) && (r.selectedColliderIndexes = r.selectedColliderIndexes.map((e) => typeof e == "number" ? M(e, t) : e)), Array.isArray(r.sphereColliderIndexes) && (r.sphereColliderIndexes = r.sphereColliderIndexes.map((e) => typeof e == "number" ? M(e, t) : e)), Array.isArray(r.capsuleColliderIndexes) && (r.capsuleColliderIndexes = r.capsuleColliderIndexes.map((e) => typeof e == "number" ? M(e, t) : e)), Array.isArray(r.panelColliderIndexes) && (r.panelColliderIndexes = r.panelColliderIndexes.map((e) => typeof e == "number" ? M(e, t) : e)), Array.isArray(r.springBonePathIds) && (r.springBonePathIds = r.springBonePathIds.map((e) => typeof e == "number" ? M(e, t) : e)), N(r.collidersByRoot) && (r.collidersByRoot = Re(r.collidersByRoot, t)), N(r.candidateRoots) && (r.candidateRoots = Re(r.candidateRoots, t)), r;
	}) : [];
}
function Le(e, t) {
	return e.map((e) => {
		if (!N(e)) return e;
		let n = {
			...e,
			runtimePartIndex: t
		};
		return typeof n.sourcePathId == "number" && (n.sourcePathId = M(n.sourcePathId, t)), typeof n.springManagerPathId == "number" && (n.springManagerPathId = M(n.springManagerPathId, t)), n;
	});
}
function M(e, t) {
	return (t + 1) * 1e9 + e;
}
function Re(e, t) {
	return Object.fromEntries(Object.entries(e).map(([e, n]) => [e, Array.isArray(n) ? n.map((e) => typeof e == "number" ? M(e, t) : e).filter((e) => typeof e == "number") : []]));
}
var ze = [
	[1, "CL_Hip"],
	[2, "CL_Chest"],
	[4, "CL_Left_Arm"],
	[8, "CL_Right_Arm"],
	[16, "CL_Left_Elbow"],
	[32, "CL_Right_Elbow"]
];
function Be(e) {
	return ze.filter(([t]) => (e & t) !== 0).map(([, e]) => e);
}
function Ve(e) {
	return e.flatMap((e) => e.partType === "body" ? [] : e.bones.filter((t) => (t.colliderFlag ?? 0) === 0 || typeof t.pathId != "number" ? !1 : !e.colliderBindings.some((e) => e.sourceSpringBonePathId === t.pathId && (e.sourceKind === "deferred_body_colliderFlag" || e.sourceKind === "colliderFlag"))).map((t) => ({
		sourceKind: "deferred_body_colliderFlag",
		partKind: t.partKind ?? e.partType,
		sourceSpringBonePathId: t.pathId,
		colliderFlag: t.colliderFlag,
		matchedPrefixes: Be(t.colliderFlag ?? 0),
		collidersByRoot: {},
		defaultRoot: "body",
		sourceColliderPathIds: [],
		colliders: [],
		rebindReason: "viewer_synthesized_missing_colliderFlag_binding"
	})));
}
function He(e) {
	let t = e.filter((e) => e.partType === "body").flatMap((e) => e.colliders), n = Xe(t);
	return Ve(e).map((e) => Ue(e, t)).concat(e.flatMap((e) => e.colliderBindings.map((r) => {
		if (r.sourceKind === "deferred_body_colliderFlag" && e.partType !== "body") return Ue(r, t);
		if (r.sourceKind !== "colliderFlag" || e.partType === "body" || !Ze(n)) return r;
		let i = Qe(n);
		return {
			...r,
			collidersByRoot: n,
			defaultRoot: i.root,
			colliders: i.indexes,
			sourceColliderPathIds: i.indexes.map((e) => t.find((t) => t.index === e)?.pathId).filter((e) => typeof e == "number"),
			rebindReason: "viewer_composed_current_body_colliders"
		};
	})));
}
function Ue(e, t) {
	let n = We(e, t);
	return {
		...e,
		sourceKind: "colliderFlag",
		originalSourceKind: "deferred_body_colliderFlag",
		collidersByRoot: n.byRoot,
		defaultRoot: n.defaultRoot,
		colliders: n.indexes,
		sourceColliderPathIds: n.indexes.map((e) => t.find((t) => t.index === e)?.pathId).filter((e) => typeof e == "number"),
		rebindReason: "viewer_composed_deferred_body_colliderFlag"
	};
}
function We(e, t) {
	let n = ft(e.matchedPrefixes), r = Xe(t.filter((e) => typeof e.index == "number" && Ge(e, n))), i = Ze(r) ? Qe(r).root : et(e.defaultRoot ?? "body");
	return {
		byRoot: r,
		defaultRoot: i,
		indexes: r[i] ?? []
	};
}
function Ge(e, t) {
	if (!t.length) return !1;
	let n = j(e.nodeName);
	return t.some((e) => n.startsWith(e));
}
function Ke(e, t) {
	let n = new Map(e.filter((e) => typeof e.pathId == "number").map((e) => [e.pathId, e]));
	return t.filter((e) => typeof e.sourceSpringBonePathId == "number").map((e) => {
		let t = n.get(e.sourceSpringBonePathId), r = Ze(e.collidersByRoot) ? e.collidersByRoot : { [e.defaultRoot ?? t?.poseRoot ?? "unknown"]: e.colliders ?? [] };
		return {
			sourceKind: e.sourceKind ?? "direct",
			partKind: e.partKind ?? t?.partKind ?? "Unknown",
			sourceSpringBonePathId: e.sourceSpringBonePathId,
			nodePath: t?.nodePath ?? null,
			poseRoot: t?.poseRoot ?? null,
			colliderFlag: typeof e.colliderFlag == "number" ? e.colliderFlag : null,
			directColliderPathIds: e.sourceKind === "direct" ? e.sourceColliderPathIds ?? [] : [],
			candidateRoots: r,
			defaultRoot: e.defaultRoot ?? null,
			selectedColliderIndexes: e.colliders ?? [],
			reason: e.sourceKind === "colliderFlag" ? "viewer custom composer rebound colliderFlag candidates to current body colliders" : "direct serialized collider references"
		};
	});
}
function qe(e, t) {
	let n = new Map(e.flatMap((e) => e.colliders).filter((e) => typeof e.index == "number").map((e) => [e.index, e]));
	return e.flatMap((e) => e.managerColliderCaches.map((r) => e.partType === "head" || e.partType === "hair" ? Je(r, t, n) : Ye(r, n)));
}
function Je(e, t, n) {
	let r = new Set(pt(e.springBonePathIds)), i = ht(t.filter((e) => typeof e.sourceSpringBonePathId == "number" && r.has(e.sourceSpringBonePathId) && e.sourceKind === "colliderFlag").flatMap((e) => pt(e.colliders)).filter((e) => n.has(e)));
	return i.length ? {
		...e,
		sphereColliderIndexes: i.filter((e) => j(n.get(e)?.scriptName).includes("Sphere")),
		capsuleColliderIndexes: i.filter((e) => j(n.get(e)?.scriptName).includes("Capsule")),
		panelColliderIndexes: i.filter((e) => j(n.get(e)?.scriptName).includes("Panel")),
		reason: "viewer_composed_head_body_collider_cache"
	} : Ye(e, n);
}
function Ye(e, t) {
	return {
		...e,
		sphereColliderIndexes: pt(e.sphereColliderIndexes).filter((e) => t.has(e)),
		capsuleColliderIndexes: pt(e.capsuleColliderIndexes).filter((e) => t.has(e)),
		panelColliderIndexes: pt(e.panelColliderIndexes).filter((e) => t.has(e)),
		reason: "viewer_composed_active_parts_manager_cache"
	};
}
function Xe(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) {
		if (typeof n.index != "number") continue;
		let e = et(tt(n.nodePath) ?? n.poseRoot ?? "body"), r = t.get(e) ?? [];
		r.push(n.index), t.set(e, r);
	}
	return Object.fromEntries([...t.entries()].map(([e, t]) => [e, [...new Set(t)].sort((e, t) => e - t)]));
}
function Ze(e) {
	return !!(e && Object.values(e).some((e) => e.length > 0));
}
function Qe(e) {
	let [t, n] = Object.entries(e).sort(([e], [t]) => $e(e) - $e(t) || e.localeCompare(t))[0];
	return {
		root: t,
		indexes: n
	};
}
function $e(e) {
	return e === "body" ? 0 : e === "sit_body" ? 1 : e === "guitar_body" ? 2 : 10;
}
function et(e) {
	return (e ?? "").trim() || "body";
}
function tt(e) {
	return e?.split("/").find(Boolean) ?? null;
}
function nt(e, t) {
	let n = [...t.warnings ?? []], r = [];
	for (let [i, a] of e.entries()) {
		let e = d(a.part);
		for (let o of P(a.nativeMeshes?.meshes)) {
			let a = rt(o, i);
			if (e !== "head_optional") {
				r.push(a);
				continue;
			}
			let s = j(a.rendererTransformPath), c = P(t.prefabGraphs).find((e) => lt(e.runtimePartIndex, -1) === i && !!j(e.headOptionalAttachPath)), l = j(c?.headOptionalPrefabRootPath);
			if (!c || !l) {
				n.push(`Head optional mesh '${j(o.meshPath) || j(o.meshName) || "<unnamed>"}' was skipped because the official prefab could not be mounted.`);
				continue;
			}
			s !== l && !s.startsWith(`${l}/`) || r.push({
				...a,
				sourceRendererTransformPath: s,
				rendererTransformPath: s
			});
		}
	}
	return {
		version: "0414",
		meshes: r,
		warnings: n
	};
}
function rt(e, t) {
	let n = { ...e };
	for (let e of [
		"rendererPathId",
		"rendererTransformPathId",
		"rootBonePathId"
	]) typeof n[e] == "number" && (n[e] = M(n[e], t));
	return Array.isArray(n.bonePathIds) && (n.bonePathIds = n.bonePathIds.map((e) => typeof e == "number" ? M(e, t) : e)), n;
}
function it(e) {
	let t = [
		...e.filter((e) => d(e.part) === "head"),
		...e.filter((e) => d(e.part) === "hair"),
		...e.filter((e) => d(e.part) !== "head_optional")
	];
	for (let e of t) {
		let t = at(j(e.source?.bundlePath));
		if (t) return t;
		let n = at(j(e.part.modelAssetbundleName));
		if (n) return n;
	}
	return null;
}
function at(e) {
	let t = e.replace(/\\/g, "/").replace(/\.bundle$/i, "").match(/(?:^|\/)face\/([^/]+)\/([^/]+)$/i);
	return t ? `${t[1]}/${t[2]}` : null;
}
function ot(e, t) {
	if (!t) return null;
	let n = st(e)[t];
	return N(n) ? n : null;
}
function st(e) {
	return dt(e.mount?.accessoryTransformAdjustments);
}
function ct(e, t, n, r) {
	let i = dt(e);
	return {
		x: lt(i.x ?? i.X, t),
		y: lt(i.y ?? i.Y, n),
		z: lt(i.z ?? i.Z, r)
	};
}
function lt(e, t) {
	return typeof e == "number" && Number.isFinite(e) ? e : t;
}
function ut(e) {
	return (e?.replace(/\\/g, "/").split("/").filter(Boolean).pop() ?? "") || null;
}
function N(e) {
	return !!(e && typeof e == "object" && !Array.isArray(e));
}
function dt(e) {
	return N(e) ? e : {};
}
function ft(e) {
	return Array.isArray(e) ? e.filter((e) => typeof e == "string") : [];
}
function P(e) {
	return Array.isArray(e) ? e.filter((e) => N(e)) : [];
}
function pt(e) {
	return Array.isArray(e) ? e.filter((e) => typeof e == "number") : [];
}
function mt(e) {
	return [...new Set(e)];
}
function ht(e) {
	return [...new Set(e)].sort((e, t) => e - t);
}
function gt(e) {
	let { runtime: t, role: n } = e;
	if (d(t.part) !== "head_optional") throw Error(`Part ${t.packagePath} is not a head_optional part.`);
	let r = "optional", i = Ne(t.springBone?.prefabGraph, 0), a = i?.transforms?.find((e) => e.parentPathId == null && j(e.transformPath) === r);
	if (!i || !a) throw Error(`Head optional part ${t.packagePath} has no official prefab root '${r}'.`);
	me(i, r), a.localPosition = {
		X: 0,
		Y: 0,
		Z: 0
	}, a.localRotation = {
		x: 0,
		y: 0,
		z: 0,
		w: 1
	}, i.headOptionalPrefabRootPath = r;
	let o = P(t.nativeMeshes?.meshes).map((e) => rt(e, 0)).filter((e) => he(j(e.rendererTransformPath), r));
	if (o.length === 0) throw Error(`Head optional part ${t.packagePath} has no renderer under '${r}'.`);
	let s = [...t.warnings ?? []], c = {
		version: "0414",
		prefabGraphs: [i],
		managers: [],
		bones: [],
		extraBones: [],
		colliders: [],
		colliderBindings: [],
		managerColliderCaches: [],
		bindingDecisions: [],
		constraintSetup: {
			version: "0414",
			sourceKind: "viewer_head_optional_part_runtime_package",
			constraints: [],
			warnings: []
		},
		warnings: s
	}, l = h(t.part.characterId, t.part.unit);
	return {
		id: `head_optional-${encodeURIComponent(l)}-${encodeURIComponent(t.packagePath ?? String(t.part.costume3dId))}`,
		displayName: t.part.name ?? `Head optional ${t.part.costume3dId}`,
		characterId: t.part.characterId,
		characterHeightMeters: n.characterHeightMeters,
		skinColors: n.skinColors,
		materialSlots: t.materialSlots ?? [],
		runtimeExtension: {
			characterControllers: {},
			nativeMeshes: {
				version: "0414",
				meshes: o,
				warnings: s
			},
			pjskSpringBone: {
				raw: {},
				runtimeUnitySetup: c
			}
		}
	};
}
//#endregion
//#region src/parts/customWardrobeController.ts
function _t(e, t) {
	let n = new Set(t);
	for (let t of [...e.packages.keys()]) n.has(t) || e.packages.delete(t);
}
var vt = class {
	options;
	partSet = null;
	selection = null;
	activeRoleId = null;
	combined = null;
	constructor(e) {
		this.options = e;
	}
	loadPartPackageSet(e) {
		this.partSet = e, this.selection = null, this.activeRoleId = null, this.combined = null;
	}
	getPartPackageSet() {
		return this.partSet;
	}
	getCustomSelection() {
		return this.selection ? { ...this.selection } : null;
	}
	getActiveRoleId() {
		return this.activeRoleId;
	}
	selectRole(e, t) {
		if (!this.partSet) throw Error("No custom part package set is loaded.");
		this.activeRoleId = h(e, t), this.selection && h(this.selection.characterId, this.selection.unit) !== this.activeRoleId && (this.selection = null, this.combined = null);
	}
	getCombinedCharacter() {
		return this.combined;
	}
	async setCustomSelection(e, t = () => !0) {
		if (!this.partSet) throw Error("No custom part package set is loaded.");
		let n = this.resolveHeadSource(e);
		this.assertSameActiveCharacter(n);
		let r = await this.ensureSelectionPackages(n);
		if (!t()) throw yt();
		this.activeRoleId ??= h(n.characterId, n.unit);
		let i = this.compose(n);
		return this.selection = { ...n }, this.combined = i, r && _t(this.partSet, r), i;
	}
	resolveHeadSource(e) {
		if (!this.partSet) throw Error("No custom part package set is loaded.");
		let t = x(this.partSet, e);
		return {
			...e,
			headPackagePath: t.packagePath
		};
	}
	assertSameActiveCharacter(e) {
		let t = h(e.characterId, e.unit);
		if (this.activeRoleId !== null && t !== this.activeRoleId) throw Error(`Custom switching is limited to active role ${this.activeRoleId}. Select/reload role ${t} before switching parts.`);
	}
	async ensureSelectionPackages(e) {
		if (!this.partSet || !this.options.loadPartRuntime) return null;
		let t = x(this.partSet, e), n = [
			this.findRegistryEntry(e, "body", e.bodyCostume3dId),
			t,
			b(this.partSet, e),
			w(this.partSet, e)
		].filter((e) => e !== null && e.status !== "empty");
		return await Promise.all(n.map(async (e) => {
			if (!this.partSet.packages.has(e.packagePath) && !await this.options.loadPartRuntime(e)) throw Error(`Failed to load ${e.partType} package ${e.packagePath}.`);
		})), n.map((e) => e.packagePath);
	}
	findRegistryEntry(e, t, n) {
		if (!this.partSet) throw Error("No custom part package set is loaded.");
		let r = g(this.partSet, e.characterId, t, { unit: e.unit }).find((e) => e.costume3dId === n);
		if (!r) throw Error(`No ${t} registry entry for role ${h(e.characterId, e.unit)}, costume3dId ${n}.`);
		return r;
	}
	compose(e) {
		if (!this.partSet) throw Error("No custom part package set is loaded.");
		return _({
			partSet: this.partSet,
			selection: e,
			activeRoleId: this.activeRoleId ?? h(e.characterId, e.unit)
		});
	}
};
function yt() {
	let e = /* @__PURE__ */ Error("Custom part selection was superseded by a newer request.");
	return e.name = "AbortError", e;
}
//#endregion
//#region src/original/etc.ts
var bt = [
	[2, 8],
	[5, 17],
	[9, 29],
	[13, 42],
	[18, 60],
	[24, 80],
	[33, 106],
	[47, 183]
], xt = [
	3,
	6,
	11,
	16,
	23,
	32,
	41,
	64
], St = [
	[
		-3,
		-6,
		-9,
		-15,
		2,
		5,
		8,
		14
	],
	[
		-3,
		-7,
		-10,
		-13,
		2,
		6,
		9,
		12
	],
	[
		-2,
		-5,
		-8,
		-13,
		1,
		4,
		7,
		12
	],
	[
		-2,
		-4,
		-6,
		-13,
		1,
		3,
		5,
		12
	],
	[
		-3,
		-6,
		-8,
		-12,
		2,
		5,
		7,
		11
	],
	[
		-3,
		-7,
		-9,
		-11,
		2,
		6,
		8,
		10
	],
	[
		-4,
		-7,
		-8,
		-11,
		3,
		6,
		7,
		10
	],
	[
		-3,
		-5,
		-8,
		-11,
		2,
		4,
		7,
		10
	],
	[
		-2,
		-6,
		-8,
		-10,
		1,
		5,
		7,
		9
	],
	[
		-2,
		-5,
		-8,
		-10,
		1,
		4,
		7,
		9
	],
	[
		-2,
		-4,
		-8,
		-10,
		1,
		3,
		7,
		9
	],
	[
		-2,
		-5,
		-7,
		-10,
		1,
		4,
		6,
		9
	],
	[
		-3,
		-4,
		-7,
		-10,
		2,
		3,
		6,
		9
	],
	[
		-1,
		-2,
		-3,
		-10,
		0,
		1,
		2,
		9
	],
	[
		-4,
		-6,
		-8,
		-9,
		3,
		5,
		7,
		8
	],
	[
		-3,
		-5,
		-7,
		-9,
		2,
		4,
		6,
		8
	]
], Ct = (e) => e < 0 ? 0 : e > 255 ? 255 : e, wt = (e, t) => [
	Ct(e[0] + t),
	Ct(e[1] + t),
	Ct(e[2] + t)
], Tt = (e, t, n) => [
	e * 17,
	t * 17,
	n * 17
], Et = (e, t, n) => [
	e << 3 | e >> 2,
	t << 3 | t >> 2,
	n << 3 | n >> 2
], Dt = (e, t, n) => [
	e << 2 | e >> 4,
	t << 1 | t >> 6,
	n << 2 | n >> 4
], Ot = (e) => e & 4 ? (e & 7) - 8 : e & 7;
function kt(e, t) {
	let n = (e & 1) != 0, r = (t, r) => {
		let i = [[t, e >> 5 & 7], [r, e >> 2 & 7]].map(([e, t]) => {
			let [n, r] = bt[t];
			return [
				n,
				r,
				-n,
				-r
			].map((t) => wt(e, t));
		});
		return (e, t, r) => i[(n ? t : e) >> 1][r];
	};
	if (!(e & 2)) return r(Tt(e >> 28 & 15, e >> 20 & 15, e >> 12 & 15), Tt(e >> 24 & 15, e >> 16 & 15, e >> 8 & 15));
	let i = e >> 27 & 31, a = e >> 19 & 31, o = e >> 11 & 31, s = i + Ot(e >> 24), c = a + Ot(e >> 16), l = o + Ot(e >> 8);
	if (s < 0 || s > 31) {
		let t = Tt((e >> 27 & 3) << 2 | e >> 24 & 3, e >> 20 & 15, e >> 16 & 15), n = Tt(e >> 12 & 15, e >> 8 & 15, e >> 4 & 15), r = xt[(e >> 2 & 3) << 1 | e & 1], i = [
			t,
			wt(n, r),
			n,
			wt(n, -r)
		];
		return (e, t, n) => i[n];
	}
	if (c < 0 || c > 31) {
		let t = Tt(e >> 27 & 15, (e >> 24 & 7) << 1 | e >> 20 & 1, (e >> 19 & 1) << 3 | e >> 15 & 7), n = Tt(e >> 11 & 15, e >> 7 & 15, e >> 3 & 15), r = (e) => e[0] << 16 | e[1] << 8 | e[2], i = xt[(e >> 2 & 1) << 2 | (e & 1) << 1 | r(t) >= r(n)], a = [
			wt(t, i),
			wt(t, -i),
			wt(n, i),
			wt(n, -i)
		];
		return (e, t, n) => a[n];
	}
	if (l < 0 || l > 31) {
		let n = Dt(e >> 25 & 63, (e >> 24 & 1) << 6 | e >> 17 & 63, (e >> 16 & 1) << 5 | (e >> 11 & 3) << 3 | e >> 7 & 7), r = Dt((e >> 2 & 31) << 1 | e & 1, t >> 25 & 127, t >> 19 & 63), i = Dt(t >> 13 & 63, t >> 6 & 127, t & 63), a = (e, t, a) => Ct(e * (r[a] - n[a]) + t * (i[a] - n[a]) + 4 * n[a] + 2 >> 2);
		return (e, t) => [
			a(e, t, 0),
			a(e, t, 1),
			a(e, t, 2)
		];
	}
	return r(Et(i, a, o), Et(s, c, l));
}
function At(e, t, n, r) {
	let i = new Uint8Array(t * n * 4).fill(255), a = new DataView(e.buffer, e.byteOffset, e.byteLength), o = 0;
	for (let s = 0; s < n; s += 4) for (let c = 0; c < t; c += 4) {
		let l = o;
		r && (o += 8);
		let u = a.getUint32(o + 4), d = kt(a.getUint32(o), u);
		o += 8;
		for (let a = 0; a < 16; a++) {
			let o = a >> 2, f = a & 3;
			if (c + o >= t || s + f >= n) continue;
			let p = ((s + f) * t + c + o) * 4;
			if (i.set(d(o, f, (u >> 16 + a & 1) << 1 | u >> a & 1), p), r) {
				let t = l + (a < 8 ? 2 : 5), n = e[t] << 16 | e[t + 1] << 8 | e[t + 2], r = e[l + 1];
				i[p + 3] = Ct(e[l] + St[r & 15][n >> 21 - (a & 7) * 3 & 7] * (r >> 4));
			}
		}
	}
	return i;
}
//#endregion
//#region src/original/recentCache.ts
var jt = class {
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
			t === e || n.size === null || (this.entries.delete(t), this.total -= n.size);
		}
	}
};
function Mt(e) {
	let t = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Set(), r = (e) => {
		if (!(!e || typeof e != "object" || n.has(e))) if (n.add(e), ArrayBuffer.isView(e)) t.add(e.buffer);
		else if (e instanceof ArrayBuffer) t.add(e);
		else for (let t of Array.isArray(e) ? e : Object.values(e)) r(t);
	};
	r(e);
	let i = 0;
	for (let e of t) i += e.byteLength;
	return i;
}
//#endregion
//#region src/original/unityFile.ts
var Nt = new TextDecoder("utf-8", { fatal: !0 });
function F(e, t) {
	if (!e) throw Error(t);
}
var Pt = class {
	bytes;
	little;
	view;
	offset = 0;
	constructor(e, t = !1) {
		this.bytes = e, this.little = t, this.view = new DataView(e.buffer, e.byteOffset, e.byteLength);
	}
	ensure(e) {
		F(e >= 0 && this.offset + e <= this.bytes.length, "truncated Unity data");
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
		F(e >= 0, "unterminated Unity string");
		let t = Nt.decode(this.bytes.subarray(this.offset, e));
		return this.offset = e + 1, t;
	}
	count(e = 2147483647) {
		let t = this.i32();
		return F(t >= 0 && t <= e, `invalid Unity array length ${t}`), t;
	}
};
function Ft(e, t) {
	return F(e >= 0n && e <= BigInt(2 ** 53 - 1), `${t} out of range`), Number(e);
}
function It(e, t) {
	let n = new Uint8Array(t), r = 0, i = 0, a = e.length;
	for (; r < a;) {
		let o = e[r++], s = o >>> 4;
		if (s === 15) {
			let t;
			do
				t = e[r++], s += t;
			while (t === 255);
		}
		if (F(r + s <= a && i + s <= t, "LZ4 literal run out of range"), n.set(e.subarray(r, r + s), i), r += s, i += s, r >= a) break;
		let c = e[r] | e[r + 1] << 8;
		r += 2, F(c > 0 && c <= i, "invalid LZ4 match distance");
		let l = o & 15;
		if (l === 15) {
			let t;
			do
				t = e[r++], l += t;
			while (t === 255);
		}
		l += 4, F(i + l <= t, "LZ4 match out of range");
		let u = i - c;
		if (c >= l) n.copyWithin(i, u, u + l), i += l;
		else for (let e = 0; e < l; e++) n[i++] = n[u++];
	}
	return F(i === t, "LZ4 output size mismatch"), n;
}
function Lt(e, t, n) {
	let r = n & 63;
	return r === 0 ? (F(e.length === t, "uncompressed UnityFS block size mismatch"), e) : (F(r === 2 || r === 3, `unsupported UnityFS block compression ${r}`), It(e, t));
}
function Rt(e) {
	let t = new Pt(e);
	F(t.cstring() === "UnityFS", "not a UnityFS bundle");
	let n = t.u32();
	F(n === 8, `unsupported UnityFS version ${n}`);
	let r = t.cstring(), i = t.cstring();
	F(Ft(t.i64(), "UnityFS size") === e.length, "UnityFS size mismatch");
	let a = t.u32(), o = t.u32(), s = t.u32();
	t.align(16);
	let c = t.offset, l = (s & 128) != 0, u = l ? e.length - a : c, d = new Pt(Lt(e.subarray(u, u + a), o, s));
	d.take(16);
	let f = Array.from({ length: d.count(1 << 20) }, () => ({
		size: d.u32(),
		compressed: d.u32(),
		flags: d.u16()
	})), p = Array.from({ length: d.count(65536) }, () => ({
		offset: Ft(d.i64(), "node offset"),
		size: Ft(d.i64(), "node size"),
		flags: d.u32(),
		path: d.cstring()
	})), m = l ? c : u + a;
	s & 512 && (m = Math.ceil(m / 16) * 16);
	let h = f.reduce((e, t) => e + t.size, 0), g;
	if (f.every((e) => (e.flags & 63) == 0)) g = e.subarray(m, m + h), F(g.length === h, "truncated UnityFS data");
	else {
		g = new Uint8Array(h);
		let t = 0;
		for (let n of f) g.set(Lt(e.subarray(m, m + n.compressed), n.size, n.flags), t), m += n.compressed, t += n.size;
	}
	let _ = /* @__PURE__ */ new Map();
	for (let e of p) F(e.offset + e.size <= g.length && !_.has(e.path), `invalid UnityFS node ${e.path}`), _.set(e.path, {
		path: e.path,
		flags: e.flags,
		bytes: g.subarray(e.offset, e.offset + e.size)
	});
	return {
		unityVersion: r,
		unityRevision: i,
		nodes: _
	};
}
var zt = new TextEncoder().encode((/* @__PURE__ */ "AABB.AnimationClip.AnimationCurve.AnimationState.Array.Base.BitField.bitset.bool.char.ColorRGBA.Component.data.deque.double.dynamic_array.FastPropertyName.first.float.Font.GameObject.Generic Mono.GradientNEW.GUID.GUIStyle.int.list.long long.map.Matrix4x4f.MdFour.MonoBehaviour.MonoScript.m_ByteSize.m_Curve.m_EditorClassIdentifier.m_EditorHideFlags.m_Enabled.m_ExtensionPtr.m_GameObject.m_Index.m_IsArray.m_IsStatic.m_MetaFlag.m_Name.m_ObjectHideFlags.m_PrefabInternal.m_PrefabParentObject.m_Script.m_StaticEditorFlags.m_Type.m_Version.Object.pair.PPtr<Component>.PPtr<GameObject>.PPtr<Material>.PPtr<MonoBehaviour>.PPtr<MonoScript>.PPtr<Object>.PPtr<Prefab>.PPtr<Sprite>.PPtr<TextAsset>.PPtr<Texture>.PPtr<Texture2D>.PPtr<Transform>.Prefab.Quaternionf.Rectf.RectInt.RectOffset.second.set.short.size.SInt16.SInt32.SInt64.SInt8.staticvector.string.TextAsset.TextMesh.Texture.Texture2D.Transform.TypelessData.UInt16.UInt32.UInt64.UInt8.unsigned int.unsigned long long.unsigned short.vector.Vector2f.Vector3f.Vector4f.m_ScriptingClassIdentifier.Gradient.Type*.int2_storage.int3_storage.BoundsInt.m_CorrespondingSourceObject.m_PrefabInstance.m_PrefabAsset.FileSize.Hash128.RenderingLayerMask.fixed_array.EntityId.".split(".")).join("\0")), Bt = 16384;
function Vt(e, t) {
	return (n, r, i) => {
		let a = e.BYTES_PER_ELEMENT;
		if (i) {
			let t = new ArrayBuffer(r * a);
			return new Uint8Array(t).set(n.subarray(0, r * a)), new e(t, 0, r);
		}
		let o = new DataView(n.buffer, n.byteOffset, r * a);
		return Array.from({ length: r }, (e, n) => t(o, n * a, !1));
	};
}
var Ht = (() => {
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
		array: Vt(Uint16Array, (e, t, n) => e.getUint16(t, n))
	}, i = {
		size: 2,
		read: (e) => e.i16(),
		array: Vt(Int16Array, (e, t, n) => e.getInt16(t, n))
	}, a = {
		size: 4,
		read: (e) => e.u32(),
		array: Vt(Uint32Array, (e, t, n) => e.getUint32(t, n))
	}, o = {
		size: 4,
		read: (e) => e.i32(),
		array: Vt(Int32Array, (e, t, n) => e.getInt32(t, n))
	}, s = {
		size: 4,
		read: (e) => e.f32(),
		array: Vt(Float32Array, (e, t, n) => e.getFloat32(t, n))
	}, c = {
		size: 8,
		read: (e) => e.f64(),
		array: Vt(Float64Array, (e, t, n) => e.getFloat64(t, n))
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
function Ut(e) {
	let t = (e.metaFlags & Bt) !== 0, n = (e, t) => t ? (t) => {
		let n = e(t);
		return t.align(), n;
	} : e, r = Ht[e.type];
	if (r && e.children.length === 0) return n(r.read, t);
	if (e.type === "string") return (e) => {
		let t = e.count(), n = Nt.decode(e.take(t));
		return e.align(), n;
	};
	if (e.type === "TypelessData") return n((e) => e.take(e.count()), t);
	let i = e.children[0];
	if (i && i.type === "Array") {
		F(i.children.length === 2, `invalid TypeTree array ${e.name}`);
		let r = i.children[1], a = t || (i.metaFlags & Bt) !== 0, o = Ht[r.type];
		if (o && r.children.length === 0 && (r.metaFlags & Bt) === 0) return n((e) => {
			let t = e.count(), n = e.take(t * o.size);
			return o.array(n, t, e.little);
		}, a);
		let s = Ut(r);
		return n((e) => {
			let t = e.count();
			r.byteSize > 0 && e.ensure(t * r.byteSize);
			let n = Array(t);
			for (let r = 0; r < t; r++) n[r] = s(e);
			return n;
		}, a);
	}
	F(e.children.length > 0, `unsupported TypeTree leaf ${e.type} ${e.name}`);
	let a = e.children.map((e) => [e.name, Ut(e)]);
	return n((e) => {
		let t = {};
		for (let [n, r] of a) t[n] = r(e);
		return t;
	}, t);
}
function Wt(e) {
	let t = e.count(1 << 20), n = e.count(1 << 26);
	F(t > 0, "missing embedded TypeTree");
	let r = Array(t);
	for (let n = 0; n < t; n++) {
		e.u16();
		let t = e.u8();
		e.u8();
		let i = e.u32(), a = e.u32(), o = e.i32();
		e.i32();
		let s = e.i32();
		F(e.u64() === 0n, "managed-reference TypeTrees are not supported"), r[n] = {
			level: t,
			typeOffset: i,
			nameOffset: a,
			byteSize: o,
			metaFlags: s
		};
	}
	let i = e.take(n), a = (e) => {
		let t = (e & 2147483648) == 0, n = t ? i : zt, r = t ? e : e & 2147483647, a = n.indexOf(0, r);
		return Nt.decode(n.subarray(r, a < 0 ? n.length : a));
	}, o = [], s = null;
	for (let e of r) {
		let t = {
			type: a(e.typeOffset),
			name: a(e.nameOffset),
			byteSize: e.byteSize,
			metaFlags: e.metaFlags,
			children: []
		};
		F(e.level <= o.length, "invalid TypeTree nesting"), o.length = e.level, e.level === 0 ? s = t : o[e.level - 1].children.push(t), o.push(t);
	}
	return s;
}
function Gt(e) {
	let t = new Pt(e);
	t.u32(), t.u32();
	let n = t.u32();
	t.u32(), F(n === 22, `unsupported SerializedFile version ${n}`);
	let r = t.u8();
	t.take(3);
	let i = t.u32(), a = Ft(t.i64(), "file size"), o = Ft(t.i64(), "data offset");
	t.i64(), F(a === e.length, "SerializedFile size mismatch"), t.little = r === 0;
	let s = t.cstring(), c = t.i32();
	F(t.u8() === 1, "SerializedFile without TypeTrees");
	let l = [];
	for (let e = t.count(65536); e > 0; e--) {
		let e = t.i32();
		t.u8();
		let n = t.i16();
		e === 114 && t.take(16), t.take(16);
		let r = Wt(t);
		t.take(t.count(1 << 20) * 4), l.push({
			classId: e,
			typeName: r.type,
			scriptTypeIndex: n,
			read: Ut(r)
		});
	}
	let u = /* @__PURE__ */ new Map(), d = t.little;
	for (let n = t.count(1 << 24); n > 0; n--) {
		t.align();
		let n = t.i64(), r = Ft(t.i64(), "object offset") + o, i = t.u32(), s = l[t.i32()];
		F(s && r + i <= a && !u.has(n), `invalid object entry ${n}`);
		let c;
		u.set(n, {
			pathId: n,
			classId: s.classId,
			typeName: s.typeName,
			scriptTypeIndex: s.scriptTypeIndex,
			byteStart: r,
			byteSize: i,
			read() {
				if (c === void 0) {
					let t = new Pt(e.subarray(r, r + i), d);
					c = s.read(t), F(t.offset === i, `object ${n} (class ${s.classId}): ${i - t.offset} bytes unread`);
				}
				return c;
			}
		});
	}
	for (let e = t.count(1 << 20); e > 0; e--) t.i32(), t.align(), t.i64();
	let f = [];
	for (let e = t.count(65536); e > 0; e--) {
		t.cstring(), t.take(16);
		let e = t.i32();
		f.push({
			type: e,
			path: t.cstring()
		});
	}
	return F(t.count(65536) === 0, "SerializedFile reference types are not supported"), t.cstring(), F(t.offset === 48 + i, "SerializedFile metadata size mismatch"), {
		unityVersion: s,
		targetPlatform: c,
		objects: u,
		externals: f
	};
}
//#endregion
//#region src/original/unityBundle.ts
var Kt = /* @__PURE__ */ function(e) {
	return e[e.GameObject = 1] = "GameObject", e[e.Transform = 4] = "Transform", e[e.Material = 21] = "Material", e[e.MeshRenderer = 23] = "MeshRenderer", e[e.Texture2D = 28] = "Texture2D", e[e.MeshFilter = 33] = "MeshFilter", e[e.Mesh = 43] = "Mesh", e[e.Shader = 48] = "Shader", e[e.AnimationClip = 74] = "AnimationClip", e[e.Animator = 95] = "Animator", e[e.MonoBehaviour = 114] = "MonoBehaviour", e[e.MonoScript = 115] = "MonoScript", e[e.SkinnedMeshRenderer = 137] = "SkinnedMeshRenderer", e[e.AssetBundle = 142] = "AssetBundle", e;
}({});
function qt(e, t) {
	if (!e) throw Error(t);
}
var Jt = class {
	name;
	serialized;
	streams = /* @__PURE__ */ new Map();
	pathCache = /* @__PURE__ */ new Map();
	assetBundle;
	cabName;
	size;
	constructor(e, t) {
		this.name = e;
		let n = Rt(t);
		this.size = [...n.nodes.values()].reduce((e, t) => e + t.bytes.length, 0);
		let r = null, i = "";
		for (let t of n.nodes.values()) t.flags & 4 ? (qt(!r, `${e}: more than one SerializedFile`), r = Gt(t.bytes), i = t.path) : this.streams.set(t.path, t.bytes);
		qt(r, `${e}: no SerializedFile`), this.serialized = r, this.cabName = i;
		let a = [...r.objects.values()].find((e) => e.classId === 142);
		qt(a, `${e}: no AssetBundle object`), this.assetBundle = a.read();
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
	externalCab(e) {
		let t = e > 0 ? this.serialized.externals[e - 1]?.path ?? null : null;
		return t ? t.split("/").pop() : null;
	}
	stream(e, t, n) {
		let r = e.split("/").pop(), i = this.streams.get(r);
		return qt(i, `${this.name}: stream ${e} not in bundle`), qt(t + n <= i.length, `${this.name}: stream range ${t}+${n} exceeds ${r}`), i.subarray(t, t + n);
	}
	resource(e, t) {
		let n = this.assetBundle.m_Container.filter((n) => {
			let r = this.local(n.second.asset);
			if (!r || r.classId !== 1 || r.read().m_Name.toLowerCase() !== e.toLowerCase()) return !1;
			let i = n.first.replace(/\\/g, "/"), a = /\/(fbx|sourceimages)\//i.test(i);
			return i.toLowerCase().endsWith(t.toLowerCase()) && !a;
		});
		qt(n.length === 1, `${this.name}: resource ${e} matches ${n.length} container entries ending in ${t}`);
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
			if (e && e.classId === 4) return e.pathId;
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
//#endregion
//#region src/original/originalTextures.ts
function Yt(e, t) {
	if (!e) throw Error(t);
}
var Xt = {
	48: 4,
	49: 5,
	50: 6,
	51: 8,
	52: 10,
	53: 12
}, Zt = {
	4: e.RGBA_ASTC_4x4_Format,
	5: e.RGBA_ASTC_5x5_Format,
	6: e.RGBA_ASTC_6x6_Format,
	8: e.RGBA_ASTC_8x8_Format,
	10: e.RGBA_ASTC_10x10_Format,
	12: e.RGBA_ASTC_12x12_Format
}, Qt = 3, $t = 7, en = {
	34: !1,
	45: !1,
	47: !0
}, tn = null;
async function nn(e) {
	return tn ||= (async () => {
		let t = e ?? await (await fetch("data:application/wasm;base64,AGFzbQEAAAABIgRgA39/fwF/YAd/f39/f39/AGAEf39/fwBgBX9/f39/AX8DBgUBAgAAAwQFAXABAwMFBQEBEIAgBg8CfwFBgIAIC38AQfDACAsHKAMGbWVtb3J5AgANZGVjb2RlX3JnYmExNgAEC19faGVhcF9iYXNlAwEJCAEAQQELAgIDCpuaAQWcFgILfgl/AkAgBEEATA0AAkACQAJAAkAgAkEDaw4DAAECAQsgA0EFbCISQQhqIhUgBEEEaiICIAJBBW4iF0EFbGtBAWpsQQRqQQVtIRlBfyADdEF/cyEWIBdBAWshGiASrSEPIANBAnQiGK0hECADQQNsIhOtIREgA0EBdCICrSEKIAOtIQ4gBUUNAkEAIAFrIRQgA0ECaq0hDSAYQQdqrSEJIBNBBWqtIQsgAkEEaq0hDEEAIQJBACEFA0ACfkIAIBUgGSAFIBpIGyITQQBMDQAaQn9CfyATrYZCf4UgE0HAAEYbIQcgASATayIDQcAATgRAIAApAwggA0FAaq2IIAeDDAELIANBAEwEQCAAKQMAIBMgFGqthiAHgwwBCyAAKQMAIAOtiCEIIAcgCIMgAUHAAE0NABogACkDCCATIBRqQUBrrYYgCIQgB4MLIQcCQCACIARODQAgBiACQQN0aiIDIAdCMIinQf8BcUECdEHgtwhqNQIAQgiGQoD+/weDIAdCOIinQQJ0QeC3CGo0AgAgB0IoiKdB/wFxQQJ0QeC3CGooAgBBEHStIAdCIIinQf8BcUECdEHgtwhqKAIAQRh0rSAHpyISQQZ2QfwHcUHgtwhqNQIAQjCGIBJB/wFxQQJ0QeC3CGo1AgBCOIaEIBJBDnZB/AdxQeC3CGo1AgBCKIaEIBJBFnZB/AdxQeC3CGo1AgBCIIaEhISEhEHAACATa62IIginIBZxNgIAIAMgCCAPiEKAAYMgCCAQiELgAIMgCCARiEIQgyAIIA6IQgODIAggCohCDIOEhISEp0ECdCISQYCACGooAgA2AgQgBCACQQFqIgNMBEAgAyECDAELIAYgA0EDdGoiAyASQYCICGooAgA2AgQgAyAIIA2IpyAWcTYCACAEIAJBAmoiA0wEQCADIQIMAQsgBiADQQN0aiIDIBJBgJAIaigCADYCBCADIAggDIinIBZxNgIAIAQgAkEDaiIDTARAIAMhAgwBCyAGIANBA3RqIgMgEkGAmAhqKAIANgIEIAMgCCALiKcgFnE2AgAgBCACQQRqIgNMBEAgAyECDAELIAYgA0EDdGoiAyASQYCgCGooAgA2AgQgAyAIIAmIpyAWcTYCACACQQVqIQILIBQgFWohFCABIBVrIQEgFyAFQQFqIgVHDQALDAMLQX8gA3QhAiAFBEAgASADayEBQQggA2shEiACQX9zQf8BcSEFA0AgACABQQhtaigCACECIAZBBGpBADYCACAGIAUgAiABQQdxdXFBAnRB4LcIaigCACASdUH/AXE2AgAgASADayEBIAZBCGohBiAEQQFrIgQNAAsMAwsgBEEBcSACQX9zIRhBACECIARBAUcEQCAEQf7///8HcSESIAYhBANAIAAgAUEIbWooAgAhBSAEQQRqQQA2AgAgBCAFIAFBB3F1IBhxNgIAIAAgASADaiIFQQhtaigCACEBIARBDGpBADYCACAEQQhqIAEgBUEHcXUgGHE2AgAgBEEQaiEEIAMgBWohASASIAJBAmoiAkcNAAsLRQ0CIAAgAUEIbWooAgAhAyAGIAJBA3RqIgBBADYCBCAAIAMgAUEHcXUgGHE2AgAMAgsgA0EDbCISQQdqIhcgBEECaiICIAJBA24iGUEDbGtBAWpsQQJqQQNtIRpBfyADdEF/cyEVIBlBAWshGCASrSEOIANBAXQiAq0hCCADrSENIAUEQEEAIAFrIRQgA0EDaq0hCyACQQVqrSEMQQAhAkEAIQUDQAJ+QgAgFyAaIAUgGEgbIhNBAEwNABpCf0J/IBOthkJ/hSATQcAARhshCiABIBNrIgNBwABOBEAgACkDCCADQUBqrYggCoMMAQsgA0EATARAIAApAwAgEyAUaq2GIAqDDAELIAApAwAgA62IIQkgCSAKgyABQcAATQ0AGiAAKQMIIBMgFGpBQGuthiAJhCAKgwshBwJAIAIgBE4NACAGIAJBA3RqIgMgB0IwiKdB/wFxQQJ0QeC3CGo1AgBCCIZCgP7/B4MgB0I4iKdBAnRB4LcIajQCACAHQiiIp0H/AXFBAnRB4LcIaigCAEEQdK0gB0IgiKdB/wFxQQJ0QeC3CGooAgBBGHStIAenIhJBBnZB/AdxQeC3CGo1AgBCMIYgEkH/AXFBAnRB4LcIajUCAEI4hoQgEkEOdkH8B3FB4LcIajUCAEIohoQgEkEWdkH8B3FB4LcIajUCAEIghoSEhISEQcAAIBNrrYgiCacgFXE2AgAgAyAJIA6IQuAAgyAJIA2IQgeDIAkgCIhCGIOEhKdBAnQiEkGAqAhqKAIANgIEIAQgAkEBaiIDTARAIAMhAgwBCyAGIANBA3RqIgMgEkGArAhqKAIANgIEIAMgCSALiKcgFXE2AgAgBCACQQJqIgNMBEAgAyECDAELIAYgA0EDdGoiAyASQYCwCGooAgA2AgQgAyAJIAyIpyAVcTYCACACQQNqIQILIBQgF2ohFCABIBdrIQEgGSAFQQFqIgVHDQALDAILQXkgEmshEkEAIAFrIRQgA0EDaq0hCyACQQVqrSEMQQAhBUEAIQMDQAJ+QgAgFyAaIAMgGEgbIgJBAEwNABpCf0J/IAKthkJ/hSACQcAARhshCiABQcAATgRAIAApAwggAUFAaq2IIAqDDAELIAFBAEwEQCAAKQMAIBSthiAKgwwBCyAAKQMAIAGtiCEJIAkgCoMgASACakHAAE0NABogACkDCCAUQUBrrYYgCYQgCoMLIQcCQCAEIAVMDQAgBiAFQQN0aiICIAenIBVxNgIAIAIgByAOiELgAIMgByANiEIHgyAHIAiIQhiDhISnQQJ0IhNBgKgIaigCADYCBCAEIAVBAWoiAkwEQCACIQUMAQsgBiACQQN0aiICIBNBgKwIaigCADYCBCACIAcgC4inIBVxNgIAIAQgBUECaiICTARAIAIhBQwBCyAGIAJBA3RqIgIgE0GAsAhqKAIANgIEIAIgByAMiKcgFXE2AgAgBUEDaiEFCyASIBRqIRQgASAXaiEBIBkgA0EBaiIDRw0ACwwBC0F4IBJrIRJBACABayEUIANBAmqtIQ0gGEEHaq0hCSATQQVqrSELIAJBBGqtIQxBACEFQQAhAwNAAn5CACAVIBkgAyAaSBsiAkEATA0AGkJ/Qn8gAq2GQn+FIAJBwABGGyEHIAFBwABOBEAgACkDCCABQUBqrYggB4MMAQsgAUEATARAIAApAwAgFK2GIAeDDAELIAApAwAgAa2IIQggByAIgyABIAJqQcAATQ0AGiAAKQMIIBRBQGuthiAIhCAHgwshBwJAIAQgBUwNACAGIAVBA3RqIgIgB6cgFnE2AgAgAiAHIA+IQoABgyAHIBCIQuAAgyAHIBGIQhCDIAcgDohCA4MgByAKiEIMg4SEhISnQQJ0IhNBgIAIaigCADYCBCAEIAVBAWoiAkwEQCACIQUMAQsgBiACQQN0aiICIBNBgIgIaigCADYCBCACIAcgDYinIBZxNgIAIAQgBUECaiICTARAIAIhBQwBCyAGIAJBA3RqIgIgE0GAkAhqKAIANgIEIAIgByAMiKcgFnE2AgAgBCAFQQNqIgJMBEAgAiEFDAELIAYgAkEDdGoiAiATQYCYCGooAgA2AgQgAiAHIAuIpyAWcTYCACAEIAVBBGoiAkwEQCACIQUMAQsgBiACQQN0aiICIBNBgKAIaigCADYCBCACIAcgCYinIBZxNgIAIAVBBWohBQsgEiAUaiEUIAEgFWohASAXIANBAWoiA0cNAAsLC9kLAQ9/IAEoAhQiBUEGdkECcSABKAIQIgdBB3VyIhBBA0YEQCABKAIAIQQgASgCCCEGIAEoAgQhCCABKAIMIQEgACACNgIMIAAgBUEFdEHgH3E2AhggACABQQR0NgIUIAAgCEEEdDYCECAAIAdBBXRB4B9xNgIIIAAgBkEEdDYCBCAAIARBBHQ2AgAgACADNgIcDwsgASgCBCIGQQd1IgQgASgCCCIIQQZ2QQJxIAEoAgwiCUEFdkEEcXJyIQ4gBkECdEGAAnEgASgCAAJ/IARBB0sEQEFgIQ1B4P8DIQ9BHyEMQRAMAQsgDkECdCIEQcDACGooAgAhDSAEQaDACGooAgAhDyAEQeC/CGooAgAhDCAEQYDACGooAgALIQEgBkE/cSEGIAlBP3EhCiAIQT9xIQtyIQQgBSAMcSANQQAgASAFcRtyIAcgDHEgD0EAIAEgB3EbciEMAkACQAJAAkACQAJAAkACQAJAIA4OCAABAgMEBQYHCAsgCUH/AHEhCiAIQf8AcSELDAcLIAlBwABxIAVBAXRBgAFxciAKciEKIAhBwABxIAdBAXRBgAFxciALciELDAYLIAlBwABxIAZyIQYgBCAIQQN0QYAEcXIhBAwFCyAJQf8AcSEKIAhB/wBxIQsgBiAFQcAAcXIhBiAEIAdBA3RBgARxciEEDAQLIAlBwABxIAVBAXRBgAFxciAKciEKIAhBwABxIAdBAXRBgAFxciALciELIAVBBXRBgAhxIAdBBHRBgARxciAEciEEDAMLIAVBwABxIAdBAXRBgAFxciAGciEGIAlBBHRBgAhxIAhBA3RBgARxciAEciEEDAILIAVBBXRBgAhxIAdBBXRBgBBxIAdBBHRBgARxcnIgBHIhBCAJQf8AcSEKIAhB/wBxIQsgBiAFQcAAcXIhBgwBCyAJQQR0QYAIcSAIQQN0QYAEcSAHQQV0QYAQcXJyIARyIQQgBiAFQcAAcXIhBgtB/x8gAiACQf8fThsiAUEAIAFBAEobIQUgDkEBdUEDcyIBdCEHIAwgAXQhCCAGIAF0IQIgCiABdCEGIAsgAXQhCSAEIAF0IQECQAJAAkACQCAQQQFrDgIAAQILIAAgBTYCDCAAQf8fIAEgAUH/H04bIgRBACAEQQBKGzYCFCAAQf8fIAEgBmsiBCAEQf8fThsiBUEAIAVBAEobNgIYIABB/x8gASAJayIFIAVB/x9OGyIGQQAgBkEAShs2AhAgAEH/HyABIAJrIgEgAUH/H04bIgFBACABQQBKGzYCBCAAQf8fIAQgAiAHwWprIgEgAUH/H04bIgFBACABQQBKGzYCCCAAQf8fIAUgAiAIwWprIgEgAUH/H04bIgFBACABQQBKGzYCAAwCCyAAIAU2AgwgAEH/HyABIAFB/x9OGyIEQQAgBEEAShs2AhggAEH/HyABIAlrIgQgBEH/H04bIgVBACAFQQBKGzYCFCAAQf8fIAEgBmsiBSAFQf8fThsiBkEAIAZBAEobNgIQIABB/x8gASACayIBIAFB/x9OGyIBQQAgAUEAShs2AgggAEH/HyAEIAIgCMFqayIBIAFB/x9OGyIBQQAgAUEAShs2AgQgAEH/HyAFIAIgB8FqayIBIAFB/x9OGyIBQQAgAUEAShs2AgAMAQsgACAFNgIMIABB/x8gASABQf8fThsiBEEAIARBAEobNgIQIABB/x8gASAGayIEIARB/x9OGyIFQQAgBUEAShs2AhggAEH/HyABIAlrIgUgBUH/H04bIgZBACAGQQBKGzYCFCAAQf8fIAEgAmsiASABQf8fThsiAUEAIAFBAEobNgIAIABB/x8gBCACIAfBamsiASABQf8fThsiAUEAIAFBAEobNgIIIABB/x8gBSACIAjBamsiASABQf8fThsiAUEAIAFBAEobNgIEIABB/x8gAyADQf8fThsiAEEAIABBAEobNgIcDwsgAEH/HyADIANB/x9OGyIAQQAgAEEAShs2AhwLKAAgAUEIdCABciACbEHAACACayAAQQh0IABybGpBIGpBBnZB//8DcQuMAgEBfUHgwAhBAToAAAJ/QcAAIAJrIABsIAEgAmxqQQR0QSBqIgBBBnZB/w9xIgFB/wNNBEAgAUEDbAwBCyABQQJ0QYD8A2ogAUH/C00NABogAUEFbEGA8ANqC0H/ASEBQQN2Qf8/cSAAQQd2QYD4AXFyIgBBgICA+ANyvkMAAAC/kiAAQQ10QYCAgIAHcr5DAACAB5QgAEGACEkbIgO8Qf////8HcUH////7B00Ef0H/AQJ/IANDAAB/Q5QiA0MAAAC/ko0gA0MAAAA/ko4gA0MAAAAAXRsiA4tDAAAAT10EQCADqAwBC0GAgICAeAsiAiACQf8BThsiAEEAIABBAEobBUH/AQtB//8DcQvodQIrfwF+IAAhDiAEISAjAEGAGGsiBCQAQeDACEEAOgAAIAEiKiADIhtqQQFrIANtISQCf0EBIAMgAiIrakEBayADbSIsQQBMDQAaQQEgJEEATA0AGiABQQN0IS0gA0EDdCElIAMgA2wiHUEHcSEeIB1B+P///wdxISYgASADbEEDdCEuIB1BCEkhJwNAIBsgIWwhL0EAISIgICEjQQAhKANAAkACQAJAAkACQCAOLQAAIgBB/AFHBEAgAEHDAXFBwAFGDQEgAEEPcQ0DDAQLIA4tAAEiAUEBcUUNAQJ+IAFBAnEEQEHgwAhBAToAAEIADAELIA4pAAgLITAgHUEATA0EQQAhASAnRQRAIAQhAANAIAAgMDcDACAAQThqIDA3AwAgAEEwaiAwNwMAIABBKGogMDcDACAAQSBqIDA3AwAgAEEYaiAwNwMAIABBEGogMDcDACAAQQhqIDA3AwAgAEFAayEAICYgAUEIaiIBRw0ACwsgHkUNBCAEIAFBA3RqIQAgHiEBA0AgACAwNwMAIABBCGohACABQQFrIgENAAsMBAsgDi0AASEBCyAAQQ9xRQ0BIAFBAXENAQsgBCAbNgKICSAEIBs2AoQJIARBhAlqIgogDi0AAUECdkEBcSIFNgIUIAogDi0AAUECdEEIcSAOLQAAQQR2QQFxciIBNgIcAkAgCgJ/IA4tAAAiAEEDcQRAIAogAEEBdEEGcSABciIGNgIcAkACQAJAAkAgDi0AACIAQQJ2QQNxQQFrDgMBAgMACyAKIA4vAQBBB3ZBA3FBBHIiAjYCCCAOLQAAQQV2QQNxQQJqDAQLIAogDi8BAEEHdkEDcUEIciICNgIIIA4tAABBBXZBA3FBAmoMAwsgCiAAQQV2QQNxQQJqIgI2AgggDi8BAEEHdkEDcUEIcgwCCyAOLQABQQFxBEAgCiAAQQd2QQJyIgI2AgggDi0AAEEFdkEDcUECagwCCyAKIABBBXZBA3FBAmoiAjYCCCAOLQAAQQd2QQZyDAELIAogAEEBdkEGcSABciIGNgIcAkACQAJAAkAgDi8BACIAQQd2QQNxQQFrDgMBAgMAC0EMIQIgCkEMNgIIIA4tAABBBXZBA3FBAmoMAwtBDCEHIApBDDYCDCAKIABBBXZBA3FBAmoiAjYCCAwDCyAKIABBBXZBA3FBBmoiAjYCCCAOLQABIAogBkEHcSIGNgIcQQAhBSAKQQA2AhRBAXZBA3FBBmoMAQsgCkEKQQYgAEEgcRsiAjYCCEEGQQogDi0AAEEgcRsLIgc2AgwLIA4tAAEhACAKIAIgB2wgBXQiATYCICAKIABBA3ZBA3EiA0EBaiIINgIQIAZBAnQiAEHAtAhqKAIAIAFsIQcCQAJAAkAgAEGAtAhqKAIAQQNrDgMAAgECCyAHIAFBA3RBBHJBBW5qIQcMAQsgByABQQdsQQJqQQNuaiEHCwJAAn8CQAJAAkAgA0UEQCAKIA4vAQFBBXZBD3E2AiRBESECDAELIA4vAQIiAEEHdkEDcSIBBEAgCiAOLQADQQF2QQFxIAFqQQJ0QQRrNgIkIAogDi0AA0ECdkEBcSABakECdEEEazYCKCAIQQJHDQIMAwsgCiAAQQl2QQ9xIgA2AiggCiAANgIkQR0hAiAIQQJGDQAgCiAANgIsIAhBA0YNACAKIAA2AjALIAVFDQNB/gAhBSACQQJyDAILIAogDi0AA0EDdkEBcSABakECdEEEazYCLCAIQQNGDQAgCiAOLQADQQR2QQFxIAFqQQJ0QQRrNgIwCwJAAn8CQAJAAkAgA0EBaw4DAAECBAsgCiAKKAIkIA4tAANBA3ZBA3FyNgIkQf4AIAdrIgYhAkEoDAILIAogCigCJCAOLQADQQR2QQFxciIBNgIkIAogASAOQfoAIAdrIgBBCG1qKAIAIABBB3F1QQJxcjYCJCAKIAooAiggDkH8ACAHayIAQQhtaigCACAAQQdxdUEDcXI2AihB/gAgB2siBiECQSwMAQsgCiAKKAIkIA5B+AAgB2tBCG1qKAIAQQAgB2tBB3F1QQNxcjYCJCAKIAooAiggDkH6ACAHa0EIbWooAgBBAiAHa0EHcXVBA3FyNgIoIAogCigCLCAOQfwAIAdrQQhtaigCAEEEIAdrQQdxdUEDcXI2AixB/gAgB2shBkEGIAdrIQJBMAsgCmoiACAAKAIAIA4gBkEIbWooAgAgAkEHcXVBA3FyNgIACyAIQQNsIQAgBUUEQCAAQRlqIQIMAgsgCEF9bEGCAWohBSAAQRtqCyECIAogDiAFIAdrIgBBCG1qKAIAIABBB3F1QQNxNgIYCyAKIAooAiRBAXZBBnEiAEECaiIGNgI4IAIgB2ohAQJAIANFDQAgCiAAIAooAihBAXZBBnFqQQRqIgY2AjggCEECRg0AIAogBiAKKAIsQQF2QQZxakECaiIGNgI4IAhBA0YNACAKIAYgCigCMEEBdkEGcWpBAmoiBjYCOAsgBkEDdCIAQQRyQQVuIQMgBkEHbEECakEDbiECAkACQCAAQYABIAFrIgFMBEBBACEHDAELIAEgAyAGQQZsak4EQEEBIQcMAQsgASACIAZBBWxqTgRAQQIhBwwBCyABIAZBB2xOBEBBAyEHDAELQQUhByABIAMgBkEFbGpOBEBBBCEHDAELIAIgBkECdCIAaiABTA0AQQYhByAGQQZsIAFMDQAgASAAIANqTgRAQQchBwwBCyABIAIgBkEDbGpOBEBBCCEHDAELIAEgBkEFbE4EQEEJIQcMAQsgASADIAZBA2xqTgRAQQohBwwBCyABIAIgBkEBdGpOBEBBCyEHDAELIAEgBkECdE4EQEEMIQcMAQsgASADIAZBAXRqTgRAQQ0hBwwBCyABIAIgBmpOBEBBDiEHDAELIAEgBkEDbE4EQEEPIQcMAQsgASADIAZqTgRAQRAhBwwBCyABIAZBAXROBEBBESEHDAELIAEgBkgNAUESIQcLIAogBzYCNAtBACEHIwBBgANrIgEkACAOQRFBHSAKKAIQIglBAUYbIAooAjRBAnQiAkGAtQhqKAIAIgAgAkHQtQhqKAIAIgMgCigCOCIFQQAgAUGAAWoQAAJAAkACQAJAIABBA2sOAwACAQILIAVBAEwNAiADQQJ0QaC2CGooAgAhCCABIgJBgAFqIQAgA0EBayEDA0BB/wNBACAAKAIAIg1BAXEbIQYgDUEBdSELAkACQAJAAkACQAJAAkAgAw4GAAECAwQFBgtBACEHDAULIAtBlgJsIQcMBAsgC0ECdCALQQd0ciALciEHDAMLIAtBBnQgC3IhBwwCCyALQQV0IA1BA3VyIQcMAQsgC0EEdCANQQV1ciEHCyACIAZBgAFxIABBBGooAgAgCGwgB2ogBnNBAnVyNgIAIABBCGohACACQQRqIQIgBUEBayIFDQALDAILIAVBAEwNASADQQJ0QcC2CGooAgAhCCABIgJBgAFqIQAgA0EBayEDA0BB/wNBACAAKAIAIgtBAXEbIQYgC0EBdSENAkACQAJAAkACQAJAIAMOBQABAgMEBQtBACEHDAQLIA1BjAJsIQcMAwsgC0F+cSALQQJ1ciANQQd0ciEHDAILIA1BBnQgC0ECdXIhBwwBCyANQQV0IAtBBHVyIQcLIAIgBkGAAXEgAEEEaigCACAIbCAHaiAGc0ECdXI2AgAgAEEIaiEAIAJBBGohAiAFQQFrIgUNAAsMAQsCQAJAAkACQAJAAkACQAJAIANBAWsOCAcGBQQDAgEACAsgBUEATA0HIAVBA3EhAkEAIQggBUEBa0EDTwRAIAVB/P///wdxIQMgAUGAAWohBSABIQADQCAAIAUoAgA2AgAgAEEEaiAFQQhqKAIANgIAIABBCGogBUEQaigCADYCACAAQQxqIAVBGGooAgA2AgAgAEEQaiEAIAVBIGohBSADIAhBBGoiCEcNAAsLIAJFDQcgAUGAAWogCEEDdGohBSABIAhBAnRqIQADQCAAIAUoAgA2AgAgBUEIaiEFIABBBGohACACQQFrIgINAAsMBwsgBUEATA0GIAVBAXFBACECIAVBAUcEQCAFQf7///8HcSEIIAFBgAFqIQUgASEAA0AgACAFKAIAIgNBAXQgA0EGdXI2AgAgAEEEaiAFQQhqKAIAIgNBAXQgA0EGdXI2AgAgAEEIaiEAIAVBEGohBSAIIAJBAmoiAkcNAAsLRQ0GIAEgAkECdGogAUGAAWogAkEDdGooAgAiAEEBdCAAQQZ1cjYCAAwGCyAFQQBMDQUgBUEBcUEAIQIgBUEBRwRAIAVB/v///wdxIQggAUGAAWohBSABIQADQCAAIAUoAgAiA0ECdCADQQR1cjYCACAAQQRqIAVBCGooAgAiA0ECdCADQQR1cjYCACAAQQhqIQAgBUEQaiEFIAggAkECaiICRw0ACwtFDQUgASACQQJ0aiABQYABaiACQQN0aigCACIAQQJ0IABBBHVyNgIADAULIAVBAEwNBCAFQQFxQQAhAiAFQQFHBEAgBUH+////B3EhCCABQYABaiEFIAEhAANAIAAgBSgCACIDQQN0IANBAnVyNgIAIABBBGogBUEIaigCACIDQQN0IANBAnVyNgIAIABBCGohACAFQRBqIQUgCCACQQJqIgJHDQALC0UNBCABIAJBAnRqIAFBgAFqIAJBA3RqKAIAIgBBA3QgAEECdXI2AgAMBAsgBUEATA0DIAVBA3EhAkEAIQggBUEBa0EDTwRAIAVB/P///wdxIQYgAUGAAWohBSABIQADQCAAIAUoAgAiA0EEdCADcjYCACAAQQRqIAVBCGooAgAiA0EEdCADcjYCACAAQQhqIAVBEGooAgAiA0EEdCADcjYCACAAQQxqIAVBGGooAgAiA0EEdCADcjYCACAAQRBqIQAgBUEgaiEFIAYgCEEEaiIIRw0ACwsgAkUNAyABQYABaiAIQQN0aiEFIAEgCEECdGohAANAIAAgBSgCACIDQQR0IANyNgIAIAVBCGohBSAAQQRqIQAgAkEBayICDQALDAMLIAVBAEwNAiAFQQFxQQAhCCAFQQFHBEAgBUH+////B3EhAiABQYABaiEFIAEhAANAIAAgBSgCACIGQQV0IAZBAnRyIAZBAXVyNgIAIABBBGogBUEIaigCACIGQQV0IAZBAnRyIAZBAXVyNgIAIABBCGohACAFQRBqIQUgAiAIQQJqIghHDQALC0UNAiABIAhBAnRqIAFBgAFqIAhBA3RqKAIAIgBBBXQgAEECdHIgAEEBdXI2AgAMAgsgBUEATA0BIAVBA3EhAkEAIQggBUEBa0EDTwRAIAVB/P///wdxIQMgAUGAAWohBSABIQADQCAAIAUoAgBB1QBsNgIAIABBBGogBUEIaigCAEHVAGw2AgAgAEEIaiAFQRBqKAIAQdUAbDYCACAAQQxqIAVBGGooAgBB1QBsNgIAIABBEGohACAFQSBqIQUgAyAIQQRqIghHDQALCyACRQ0BIAFBgAFqIAhBA3RqIQUgASAIQQJ0aiEAA0AgACAFKAIAQdUAbDYCACAFQQhqIQUgAEEEaiEAIAJBAWsiAg0ACwwBCyAFQQBMDQAgBUEDcSECQQAhCCAFQQFrQQNPBEAgBUH8////B3EhAyABQYABaiEFIAEhAANAIAAgBSgCAEH/AWw2AgAgAEEEaiAFQQhqKAIAQf8BbDYCACAAQQhqIAVBEGooAgBB/wFsNgIAIABBDGogBUEYaigCAEH/AWw2AgAgAEEQaiEAIAVBIGohBSADIAhBBGoiCEcNAAsLIAJFDQAgAUGAAWogCEEDdGohBSABIAhBAnRqIQADQCAAIAUoAgBB/wFsNgIAIAVBCGohBSAAQQRqIQAgAkEBayICDQALCyAJQQBKBEAgASEFQSQhAEEAIQJBACEIA0ACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAAkACQAJAIAAgCmoiDSgCAA4QAAECAwQFBgcICQoLDA0ODxALIAIgCmoiBkHYAGpB/wE2AgAgBkHUAGogBSgCBCIDNgIAIAZB0ABqIAM2AgAgBkHMAGogAzYCACAGQcgAakH/ATYCACAGQcQAaiAFKAIAIgM2AgAgBkFAayADNgIAIAZBPGogAzYCAAwPCyACIApqIgdB2ABqQf8BNgIAIAdByABqQf8BNgIAIAdBxABqIAUoAgQiA0HAAXEgBSgCAEECdXIiBjYCACAHQUBrIAY2AgAgB0E8aiAGNgIAIAdB1ABqQf8BIAYgA0E/cWoiAyADQf8BThsiA0EAIANBAEobIgM2AgAgB0HQAGogAzYCACAHQcwAaiADNgIADA4LAn8gBSgCACIGIAUoAgQiA0wEQCADQQR0IQcgBkEEdAwBCyAGQQR0QQhrIQcgA0EEdEEIcgshAyACIApqIgZB2ABqQYAPNgIAIAZB1ABqIAc2AgAgBkHQAGogBzYCACAGQcwAaiAHNgIAIAZByABqQYAPNgIAIAZBxABqIAM2AgAgBkFAayADNgIAIAZBPGogAzYCAAwNCyACIApqIgtB2ABqQYAPNgIAIAtByABqQYAPNgIAIAtBxABqIAUoAgQiBkEEdEGAHEGAHiAFKAIAIgNBgAFxIgkbcSADQQJBASAJGyIDdEH8A0H+ASAJG3FyIgc2AgAgC0FAayAHNgIAIAtBPGogBzYCACALQdQAakH/HyAGIAN0QfwAQR4gCRtxIAdqIgMgA0H/H08bIgM2AgAgC0HQAGogAzYCACALQcwAaiADNgIADAwLIAIgCmoiBkHYAGogBSgCDDYCACAGQdQAaiAFKAIEIgM2AgAgBkHQAGogAzYCACAGQcwAaiADNgIAIAZByABqIAUoAgg2AgAgBkHEAGogBSgCACIDNgIAIAZBQGsgAzYCACAGQTxqIAM2AgAMCwsgBSAFKAIEIgdBgAFxIAUoAgBBAXVyIgs2AgAgBSAFKAIMIgNBgAFxIAUoAghBAXVyIgk2AgggBSADQRl0QR91QUBxIANBAXZBP3FyIgY2AgwgBSAHQRl0QR91QUBxIAdBAXZBP3FyIAtqIgc2AgQgAiAKaiIQQcgAakH/ASAJIAlB/wFOGyIDQQAgA0EAShs2AgAgEEHEAGpB/wEgCyALQf8BThsiA0EAIANBAEobIgM2AgAgEEFAayADNgIAIBBBPGogAzYCACAQQdgAakH/ASAGIAlqIgMgA0H/AU4bIgNBACADQQBKGzYCACAQQdQAakH/ASAHIAdB/wFOGyIDQQAgA0EAShsiAzYCACAQQdAAaiADNgIAIBBBzABqIAM2AgAMCgsgAiAKaiILQdgAakH/ATYCACALQdQAaiAFKAIIIgc2AgAgC0HQAGogBSgCBCIGNgIAIAtBzABqIAUoAgAiAzYCACALQcgAakH/ATYCACALQcQAaiAHIAUoAgwiCWxBCHU2AgAgC0FAayAGIAlsQQh1NgIAIAtBPGogAyAJbEEIdTYCAAwJCyACIApqQTxqIQwCQAJAAkACfyAFKAIAIgtBBnUiCSAFKAIEIhFBBXZBBHEgBSgCCCISQQR2QQhxcnIiBkEMcUEMRgRAIAZBD0YNAiALQT9xIAUoAgwiA0EBdkHAAHEgA0EBdEGAAXFyckEEdCETIAlBA3EhGSARQQR0QfAPcSEGIANBBHRB8AdxIQ8gEkEEdEHwD3EMAQsgEkEfcSEHIBFBH3EhAyALQT9xIQsgBkECdSEZIAUoAgwhEAJAAkACQAJAIAlBA3FBAWsOAwABAgMLIBBBBHRBgAxxIBBBAXZBwABxIBFBAnRBgAJxIBJBAXQiA0GAAXFycnIgC3JBAXQhEyAQQQF0QT5xIQ8gEUEBdEH+AHEhBiADQf4AcQwDCyASQQF0QcABcSARQQN0QYAGcXIgC3JBAnQhEyADQQJ0IQYgEEECdEH8B3EhDyAHQQJ0DAILIBBBAXZBwABxIBFBAnRBgAJxIBJBAXRBgAFxcnIgC3JBA3QhEyAQQQN0QfgHcSEPIBFBA3RB+ANxIQYgEkEDdEH4A3EMAQsgEEEBdkHAAHEgEUEDdEGABnEgEkEFdEGACHEgEkEBdEGAAXFycnIgC3JBAXQhEyADQQF0IQYgEEEBdEH+AXEhDyAHQQF0CyEDIBMgA2shFiATIAZrIQYCQAJAIBlBAWsOAgABAwsgDCATNgIUIAxBgA82AgwgDCAGQQAgBkEAShs2AhAgDCAWIA9rIgNBACADQQBKGzYCCCAMIBMgD2siA0EAIANBAEobNgIEIAwgBiAPayIDQQAgA0EAShs2AgAgFkEAIBZBAEobIRMMAwsgDEGADzYCDCAMIAZBACAGQQBKGzYCFCAMIBZBACAWQQBKGzYCECAMIBMgD2siA0EAIANBAEobNgIIIAwgBiAPayIDQQAgA0EAShs2AgQgDCAWIA9rIgNBACADQQBKGzYCAAwCCyAFKAIMIgNBAXZBwABxIAtBP3FyQQV0IRMgEkEFdEHgH3EhFiARQQV0QeAfcSEGIANBBXRB4B9xIQ8LIAwgEzYCECAMQYAPNgIMIAwgBkEAIAZBAEobNgIUIAwgFiAPayIDQQAgA0EAShs2AgggDCAGIA9rIgNBACADQQBKGzYCBCAMIBMgD2siA0EAIANBAEobNgIAIBZBACAWQQBKGyETCyAMQYAPNgIcIAwgEzYCGAwICyACIApqIQwgBSgCECIRIAUoAgAiCWoiByAFKAIIIhBqIAUoAhQiEiAFKAIEIgZqIgMgBSgCDCILakwEQCAMQTxqIAk2AgAgDEHYAGpB/wE2AgAgDEHUAGogEjYCACAMQdAAaiALNgIAIAxBzABqIAY2AgAgDEHIAGpB/wE2AgAgDEHEAGogETYCACAMQUBrIBA2AgAMCAsgDEE8aiADQQF1NgIAIAxB2ABqQf8BNgIAIAxB1ABqIBE2AgAgDEHQAGogECARakEBdTYCACAMQcwAaiAHQQF1NgIAIAxByABqQf8BNgIAIAxBxABqIBI2AgAgDEFAayALIBJqQQF1NgIADAcLIAUgBSgCBCIHQYABcSAFKAIAQQF1ciISNgIAIAUgBSgCDCIGQYABcSAFKAIIQQF1ciIQNgIIIAUgBSgCFCIDQYABcSAFKAIQQQF1ciIMNgIQIAUgB0EZdEEfdUFAcSAHQQF2QT9xciIHNgIEIAUgBkEZdEEfdUFAcSAGQQF2QT9xciIGNgIMIAUgA0EZdEEfdUFAcSADQQF2QT9xciIDNgIUIAMgDGohESAGIBBqIQsgByASaiEJIAIgCmohFCAGIAdqIANqQQBOBEAgFEHYAGpB/wE2AgAgFEHIAGpB/wE2AgAgFEHUAGpB/wEgESARQf8BThsiA0EAIANBAEobNgIAIBRB0ABqQf8BIAsgC0H/AU4bIgNBACADQQBKGzYCACAUQcwAakH/ASAJIAlB/wFOGyIDQQAgA0EAShs2AgAgFEHEAGpB/wEgDCAMQf8BThsiA0EAIANBAEobNgIAIBRBQGtB/wEgECAQQf8BThsiA0EAIANBAEobNgIAIBRBPGpB/wEgEiASQf8BThsiA0EAIANBAEobNgIADAcLIBRB2ABqQf8BNgIAIBRByABqQf8BNgIAIBRB1ABqQf8BIAwgDEH/AU4bIgNBACADQQBKGzYCACAUQcQAakH/ASARIBFB/wFOGyIDQQAgA0EAShs2AgAgFEHQAGpB/wEgDCAQakEBdSIDIANB/wFOGyIDQQAgA0EAShs2AgAgFEHMAGpB/wEgDCASakEBdSIDIANB/wFOGyIDQQAgA0EAShs2AgAgFEFAa0H/ASALIBFqQQF1IgMgA0H/AU4bIgNBACADQQBKGzYCACAUQTxqQf8BIAkgEWpBAXUiAyADQf8BThsiA0EAIANBAEobNgIADAYLIAIgCmoiC0HYAGogBSgCFDYCACALQdQAaiAFKAIIIgc2AgAgC0HQAGogBSgCBCIGNgIAIAtBzABqIAUoAgAiAzYCACALQcgAaiAFKAIQNgIAIAtBxABqIAcgBSgCDCIJbEEIdTYCACALQUBrIAYgCWxBCHU2AgAgC0E8aiADIAlsQQh1NgIADAULIAIgCmpBPGogBUGAD0GADxABDAQLIAIgCmohDCAFKAIQIhEgBSgCACIJaiIHIAUoAggiEGogBSgCFCISIAUoAgQiBmoiAyAFKAIMIgtqTARAIAxBPGogCTYCACAMQdgAaiAFKAIcNgIAIAxB1ABqIBI2AgAgDEHQAGogCzYCACAMQcwAaiAGNgIAIAxByABqIAUoAhg2AgAgDEHEAGogETYCACAMQUBrIBA2AgAMBAsgDEE8aiADQQF1NgIAIAxB2ABqIAUoAhg2AgAgDEHUAGogETYCACAMQdAAaiAQIBFqQQF1NgIAIAxBzABqIAdBAXU2AgAgDEHIAGogBSgCHDYCACAMQcQAaiASNgIAIAxBQGsgCyASakEBdTYCAAwDCyAFIAUoAgQiCUGAAXEgBSgCAEEBdXIiDDYCACAFIAUoAgwiB0GAAXEgBSgCCEEBdXIiETYCCCAFIAUoAhQiBkGAAXEgBSgCEEEBdXIiFzYCECAFIAUoAhwiA0GAAXEgBSgCGEEBdXIiFDYCGCAFIAlBGXRBH3VBQHEgCUEBdkE/cXIiCTYCBCAFIAdBGXRBH3VBQHEgB0EBdkE/cXIiBzYCDCAFIAZBGXRBH3VBQHEgBkEBdkE/cXIiBjYCFCAFIANBGXRBH3VBQHEgA0EBdkE/cXIiAzYCHCADIBRqIRIgBiAXaiEaIAcgEWohECAJIAxqIQsgAiAKaiEVIAcgCWogBmpBAE4EQCAVQdgAakH/ASASIBJB/wFOGyIDQQAgA0EAShs2AgAgFUHUAGpB/wEgGiAaQf8BThsiA0EAIANBAEobNgIAIBVB0ABqQf8BIBAgEEH/AU4bIgNBACADQQBKGzYCACAVQcwAakH/ASALIAtB/wFOGyIDQQAgA0EAShs2AgAgFUHIAGpB/wEgFCAUQf8BThsiA0EAIANBAEobNgIAIBVBxABqQf8BIBcgF0H/AU4bIgNBACADQQBKGzYCACAVQUBrQf8BIBEgEUH/AU4bIgNBACADQQBKGzYCACAVQTxqQf8BIAwgDEH/AU4bIgNBACADQQBKGzYCAAwDCyAVQdgAakH/ASAUIBRB/wFOGyIDQQAgA0EAShs2AgAgFUHUAGpB/wEgFyAXQf8BThsiA0EAIANBAEobNgIAIBVByABqQf8BIBIgEkH/AU4bIgNBACADQQBKGzYCACAVQcQAakH/ASAaIBpB/wFOGyIDQQAgA0EAShs2AgAgFUHQAGpB/wEgESAXakEBdSIDIANB/wFOGyIDQQAgA0EAShs2AgAgFUHMAGpB/wEgDCAXakEBdSIDIANB/wFOGyIDQQAgA0EAShs2AgAgFUFAa0H/ASAQIBpqQQF1IgMgA0H/AU4bIgNBACADQQBKGzYCACAVQTxqQf8BIAsgGmpBAXUiAyADQf8BThsiA0EAIANBAEobNgIADAILIAIgCmpBPGogBSAFKAIYIAUoAhwQAQwBCyAFIAUoAhwiBkH/AHEiCTYCHCAFIAUoAhgiA0H/AHEiBzYCGCAGQQZ2QQJxIANBB3ZBAXFyIgtBA0YEQCACIApqQTxqIAUgB0EFdCAJQQV0EAEMAQsgBUEgIAt2IgNBPyALdiAGcXMgA2tBBCALayIGdCIDNgIcIAUgCSALQQFqdEGAD3EgB3IgBnQiBjYCGCACIApqQTxqIAUgBkH/HyADIAZqIgMgA0H/H04bIgNBACADQQBKGxABCyAAQQRqIQAgAkEgaiECIA0oAgBBBG1BA3QgBWpBCGohBSAIQQFqIgggCigCEEgNAAsLIAFBgANqJABBACEIQQAhAkEAIQZBACEHIwBBgAxrIgEkAANAIAEgAmoiAEEAOgAAIABBB2pBADoAACAAQQZqQQA6AAAgAEEFakEAOgAAIABBBGpBADoAACAAQQNqQQA6AAAgAEECakEAOgAAIABBAWpBADoAACACQQhqIgJBgARHDQALIA5BgAEgCigCHCICQQJ0IgBBgLQIaigCACAAQcC0CGooAgAiACAKKAIgIglBASABQYAEahAAAkBBl6cCIAJ2QQFxBEACQAJAAkACQAJAAkAgAEEBaw4FBAMCAQAFCyAJQQBMDQYgCUEBRwRAIAlB/v///wdxIQUgAUGABGohAiABIQADQCAAIAIoAgAiA0EBdCADQQR1cjYCACAAQQRqIAJBCGooAgAiA0EBdCADQQR1cjYCACAAQQhqIQAgAkEQaiECIAUgCEECaiIIRw0ACwsgCUEBcUUNBCABIAhBAnRqIAFBgARqIAhBA3RqKAIAIgBBAXQgAEEEdXI2AgAMBAsgCUEATA0FIAlBAUcEQCAJQf7///8HcSEFIAFBgARqIQIgASEAA0AgACACKAIAIgNBAnQgA0ECdXI2AgAgAEEEaiACQQhqKAIAIgNBAnQgA0ECdXI2AgAgAEEIaiEAIAJBEGohAiAFIAhBAmoiCEcNAAsLIAlBAXFFDQMgASAIQQJ0aiABQYAEaiAIQQN0aigCACIAQQJ0IABBAnVyNgIADAMLIAlBAEwNBCAJQQNxIQggCUEBa0EDTwRAIAlB/P///wdxIQUgAUGABGohAiABIQADQCAAIAIoAgAiA0EDdCADcjYCACAAQQRqIAJBCGooAgAiA0EDdCADcjYCACAAQQhqIAJBEGooAgAiA0EDdCADcjYCACAAQQxqIAJBGGooAgAiA0EDdCADcjYCACAAQRBqIQAgAkEgaiECIAUgB0EEaiIHRw0ACwsgCEUNAiABQYAEaiAHQQN0aiECIAEgB0ECdGohAANAIAAgAigCACIDQQN0IANyNgIAIAJBCGohAiAAQQRqIQAgCEEBayIIDQALDAILIAlBAEwNAyAJQQFHBEAgCUH+////B3EhAyABQYAEaiECIAEhAANAIAAgAigCACIFQQJ0IAVBBHRyIAVyNgIAIABBBGogAkEIaigCACIFQQJ0IAVBBHRyIAVyNgIAIABBCGohACACQRBqIQIgAyAHQQJqIgdHDQALCyAJQQFxRQ0BIAEgB0ECdGogAUGABGogB0EDdGooAgAiAEECdCAAQQR0ciAAcjYCAAwBCyAJQQBMDQIgCUEDcSEIIAlBAWtBA08EQCAJQfz///8HcSEDIAFBgARqIQIgASEAA0AgAEE/QQAgAigCABs2AgAgAEEEakE/QQAgAkEIaigCABs2AgAgAEEIakE/QQAgAkEQaigCABs2AgAgAEEMakE/QQAgAkEYaigCABs2AgAgAEEQaiEAIAJBIGohAiADIAdBBGoiB0cNAAsLIAhFDQAgAUGABGogB0EDdGohAiABIAdBAnRqIQADQCAAQT9BACACKAIAGzYCACACQQhqIQIgAEEEaiEAIAhBAWsiCA0ACwsgCUEATA0BQQAhACAJQQFHBEAgCUH+////B3EhCCABIQIDQCACKAIAIgNBIU4EQCACIANBAWo2AgALIAJBBGoiBSgCACIDQSFOBEAgBSADQQFqNgIACyACQQhqIQIgCCAAQQJqIgBHDQALCyAJQQFxRQ0BIAEgAEECdGoiAigCACIAQSFIDQEgAiAAQQFqNgIADAELQasGIAJ2QQFxBEAgCUEATA0BIAlBA3EhB0HIkAEgAnZBAXFBBHIhBSAJQQFrQQNPBEAgCUH8////B3EhAyABQYAEaiECIAEhAANAIAAgAkEEaigCACAFdDYCACAAQQRqIAJBDGooAgAgBXQ2AgAgAEEIaiACQRRqKAIAIAV0NgIAIABBDGogAkEcaigCACAFdDYCACAAQRBqIQAgAkEgaiECIAMgBkEEaiIGRw0ACwsgB0UNASABQYAEaiAGQQN0akEEciECIAEgBkECdGohAANAIAAgAigCACAFdDYCACACQQhqIQIgAEEEaiEAIAdBAWsiBw0ACwwBCwJAQciQASACdkEBcQRAAkACQAJAIABBAWsOAwIBAAQLIAlBAEwNBCAJQQFHBEAgCUH+////B3EhBSABQYAEaiECIAEhAANAIAAgAkEEaigCAEELbCACKAIAIgNBBHQgA0EBdnJB4wBxajYCACAAQQRqIAJBDGooAgBBC2wgAkEIaigCACIDQQR0IANBAXZyQeMAcWo2AgAgAEEIaiEAIAJBEGohAiAFIAhBAmoiCEcNAAsLIAlBAXFFDQMgASAIQQJ0aiABQYAEaiAIQQN0aiICKAIAIgBBBHQgAEEBdnJB4wBxIAIoAgRBC2xqNgIADAMLIAlBAEwNAyAJQQFHBEAgCUH+////B3EhBiABQYAEaiECIAEhAANAIAAgAkEEaigCAEEXbCIDNgIAIAItAABBAnEEQCAAIANBxQBqNgIACyAAQQRqIgUgAkEMaigCAEEXbCIDNgIAIAJBCGotAABBAnEEQCAFIANBxQBqNgIACyAAQQhqIQAgAkEQaiECIAYgCEECaiIIRw0ACwsgCUEBcUUNAiABIAhBAnRqIgMgAUGABGogCEEDdGoiAigCBEEXbCIANgIAIAItAABBAnFFDQIgAyAAQcUAajYCAAwCCyAJQQBMDQIgCUEDcSEIIAlBAWtBA08EQCAJQfz///8HcSEDIAFBgARqIQIgASEAA0AgACACQQRqKAIAQTJsNgIAIABBBGogAkEMaigCAEEybDYCACAAQQhqIAJBFGooAgBBMmw2AgAgAEEMaiACQRxqKAIAQTJsNgIAIABBEGohACACQSBqIQIgAyAHQQRqIgdHDQALCyAIRQ0BIAFBgARqIAdBA3RqQQRyIQIgASAHQQJ0aiEAA0AgACACKAIAQTJsNgIAIAJBCGohAiAAQQRqIQAgCEEBayIIDQALDAELQaDIACACdkEBcUUNAAJAAkAgAEEBaw4CAQACCyAJQQBMDQIgCUEBRwRAIAlB/v///wdxIQYgAUGABGohAiABIQADQCAAIAJBBGooAgBBDWwiAzYCACACLQAAQQJxBEAgACADQcIAajYCAAsgAEEEaiIFIAJBDGooAgBBDWwiAzYCACACQQhqLQAAQQJxBEAgBSADQcIAajYCAAsgAEEIaiEAIAJBEGohAiAGIAhBAmoiCEcNAAsLIAlBAXFFDQEgASAIQQJ0aiIDIAFBgARqIAhBA3RqIgIoAgRBDWwiADYCACACLQAAQQJxRQ0BIAMgAEHCAGo2AgAMAQsgCUEATA0BIAlBA3EhCCAJQQFrQQNPBEAgCUH8////B3EhAyABQYAEaiECIAEhAANAIAAgAkEEaigCAEEcbDYCACAAQQRqIAJBDGooAgBBHGw2AgAgAEEIaiACQRRqKAIAQRxsNgIAIABBDGogAkEcaigCAEEcbDYCACAAQRBqIQAgAkEgaiECIAMgB0EEaiIHRw0ACwsgCEUNACABQYAEaiAHQQN0akEEciECIAEgB0ECdGohAANAIAAgAigCAEEcbDYCACACQQhqIQIgAEEEaiEAIAhBAWsiCA0ACwsgCUEATA0AQQAhCCAJQQFHBEAgCUH+////B3EhBiABQYAEaiEAIAEhAgNAIAJB/wBBACAAKAIAQQFxGyIDIAIoAgBzQQJ1IANBIHFyIgMgA0EgSmo2AgAgAkEEaiIFQf8AQQAgAEEIaigCAEEBcRsiAyAFKAIAc0ECdSADQSBxciIDIANBIEpqNgIAIAJBCGohAiAAQRBqIQAgBiAIQQJqIghHDQALCyAJQQFxRQ0AIAEgCEECdGoiAkH/AEEAIAFBgARqIAhBA3RqKAIAQQFxGyIAIAIoAgBzQQJ1IABBIHFyIgAgAEEgSmo2AgALIAooAgQiCEECbUGACGogCEEBa20hFCAKKAIAIgBBAm1BgAhqIABBAWttIQwCQCAIQQBMDQAgAEEATA0AQQAhAiAKKAIUIhFBAEchGCAKQcABaiESQQAhBwNAIABBAEoEQCAHIBRsIRAgEiACQQN0aiEIQQAhBkEAIRMDQCAIQQRrIAEgCigCCCIaIBAgCigCDEEBa2xBIGoiA0EKdWwgBiAaQQFrbEEgaiIAQQp1aiIXIBh0QQJ0IgtqKAIAIANBBnZBD3EiAyAAQQZ2QQ9xIgBsQQhqQQR2IhUgACADamtBEGoiDWwgACAVayIJIAEgF0EBaiAYdEECdCIFaigCAGxqIAMgFWsiAyABIBcgGmoiACAYdEECdGooAgBsaiABIABBAWogGHRBAnRqKAIAIBVsakEIakEEdTYCACARBEAgCCABIAtqQQRqKAIAIA1sIAEgBWpBBGooAgAgCWxqIAooAgggF2oiACAYdEECdCABakEEaigCACADbGogAEEBaiAYdEECdCABakEEaigCACAVbGpBCGpBBHU2AgALIAhBCGohCCAGIAxqIQYgE0EBaiITIAooAgAiAEgNAAsgCigCBCEIIAIgE2ohAgsgB0EBaiIHIAhIDQALCyABQYAMaiQAIAQoApQJQQJOBEBBACEZQQAhHyAKKAIQIgFBCnRBgAhrIgAgDigCACIFQQ12Qf8HcXIgAEEPdnNBkZH49n5sIgBBBXYgAHNBgYAEbCIAQQd2IABzIgBBA3YgAHMiAEEGdCAAcyIIQRF2IAhzIglBD3EiACAAbEEEQQUgBUGAgAFxGyIDQQZBBSABQQNGGyICIAVBgMAAcSIBGyIFdiEpIAlBDHZBD3EiACAAbCACIAMgARsiAXYhEyAJQQh2QQ9xIgAgAGwgBXYhGCAJQQR2QQ9xIgAgAGwgAXYhFSAIQRx2IgAgAGwgAXYhDCAIQRR2QQ9xIgAgAGwgAXYhESAIQRB2QQ9xIgAgAGwgBXYhEiAIQRh2QQ9xIgAgAGwgBXYhEAJAIAooAgQiFiAKKAIAIg9sQR9OBEAgFkEATA0BIA9BAEwNASAJQQJ2IQcgCUEGdiEGIAlBCnYhCCAJQQ52IQUgCkG8CmohDQNAIA9BAEoEQCANIBlBAnRqIRZBACEcIAUhAyAIIQIgByEAIAYhAQNAQQAhDwJ/QQAgCigCECIJQQNIDQAaIAFBP3EhD0EAIAlBA0YNABogAEE/cQshFCAWAn8CQCADQT9xIgsgAkE/cSIJSQ0AIAsgD0kNACALIBRJDQBBAAwBCwJAIAkgD0kNACAJIBRJDQBBAQwBC0EDQQIgDyAUSRsLNgIAIBZBBGohFiADIClqIQMgAiAYaiECIAAgEGohACABIBJqIQEgHEEBaiIcIAooAgAiD0gNAAsgCigCBCEWIBkgHGohGQsgBSAVaiEFIAggE2ohCCAHIAxqIQcgBiARaiEGIB9BAWoiHyAWSA0ACwwBCyAWQQBMDQAgD0EATA0AIAlBAnYhByAJQQZ2IQYgCUEKdiEIIAlBDnYhBSAQQQF0IRcgDEEBdCEaIBJBAXQhFCARQQF0IQwgGEEBdCERIBNBAXQhEiApQQF0IRAgFUEBdCELIApBvApqIQ0DQCAPQQBKBEAgDSAZQQJ0aiEWQQAhHCAHIQAgBiEBIAghAyAFIQIDQEEAIQ8Cf0EAIAooAhAiCUEDSA0AGiABQT9xIQ9BACAJQQNGDQAaIABBP3ELIRggFgJ/AkAgAkE/cSIVIANBP3EiCUkNACAPIBVLDQAgFSAYSQ0AQQAMAQsCQCAJIA9JDQAgCSAYSQ0AQQEMAQtBA0ECIA8gGEkbCzYCACAAIBdqIQAgASAUaiEBIAMgEWohAyACIBBqIQIgFkEEaiEWIBxBAWoiHCAKKAIAIg9IDQALIAooAgQhFiAZIBxqIRkLIAcgGmohByAGIAxqIQYgCCASaiEIIAUgC2ohBSAfQQFqIh8gFkgNAAsLC0EAIQJBACETQQAhA0EAIQhBACEFIwBBEGsiCSQAAkAgBCIBQYQJaiINKAIUBEAgCUIANwMIIAlCADcDACAJIA0oAhhBAnRqQQE2AgAgDSgCBCANKAIAbCEAIA0oAhBBAUwEQCAAQQBMDQIgCSgCDEECdCANakG8AWohAiAJKAIIQQJ0IA1qQbwBaiEDIAkoAgRBAnQgDWpBvAFqIQ8gCSgCAEECdCANakG8AWohBwNAIAEgDSgCPCANKAJMIAcoAgAgDSgCJEECdEHgtghqKAIAEQAArSANKAJAIA0oAlAgDygCACANKAIkQQJ0QeC2CGooAgARAACtQhCGhCANKAJEIA0oAlQgAygCACANKAIkQQJ0QeC2CGooAgARAACtQiCGhCANKAJIIA0oAlggAigCACANKAIkQQJ0QaC3CGooAgARAACtQjCGhDcDACACQQhqIQIgA0EIaiEDIA9BCGohDyAHQQhqIQcgAUEIaiEBIBNBAWoiEyANKAIEIA0oAgBsSA0ACwwCCyAAQQBMDQEgDUE8aiEGIA1BJGohAiANQbwKaiEPIAkoAgxBAnQgDWpBvAFqIQcgCSgCCEECdCANakG8AWohEyAJKAIEQQJ0IA1qQbwBaiEIIAkoAgBBAnQgDWpBvAFqIQMDQCABIAYgDygCACIAQQV0aiIKKAIAIAooAhAgAygCACACIABBAnRqIgAoAgBBAnRB4LYIaigCABEAAK0gCigCBCAKKAIUIAgoAgAgACgCAEECdEHgtghqKAIAEQAArUIQhoQgCigCCCAKKAIYIBMoAgAgACgCAEECdEHgtghqKAIAEQAArUIghoQgCigCDCAKKAIcIAcoAgAgACgCAEECdEGgtwhqKAIAEQAArUIwhoQ3AwAgB0EIaiEHIBNBCGohEyAIQQhqIQggA0EIaiEDIA9BBGohDyABQQhqIQEgBUEBaiIFIA0oAgQgDSgCAGxIDQALDAELIA0oAgQgDSgCAGwhACANKAIQQQFMBEAgAEEATA0BQQAhDwNAIAEgAmogDSgCPCANKAJMIAIgDWpBvAFqIgAoAgAgDSgCJEECdEHgtghqKAIAEQAArSANKAJAIA0oAlAgACgCACANKAIkQQJ0QeC2CGooAgARAACtQhCGhCANKAJEIA0oAlQgACgCACANKAIkQQJ0QeC2CGooAgARAACtQiCGhCANKAJIIA0oAlggACgCACANKAIkQQJ0QaC3CGooAgARAACtQjCGhDcDACACQQhqIQIgD0EBaiIPIA0oAgQgDSgCAGxIDQALDAELIABBAEwNACANQTxqIQUgDUEkaiECQbwKIRMDQCABIANqIAUgDSATaigCACIAQQV0aiIHKAIAIAcoAhAgAyANakG8AWoiBigCACACIABBAnRqIgAoAgBBAnRB4LYIaigCABEAAK0gBygCBCAHKAIUIAYoAgAgACgCAEECdEHgtghqKAIAEQAArUIQhoQgBygCCCAHKAIYIAYoAgAgACgCAEECdEHgtghqKAIAEQAArUIghoQgBygCDCAHKAIcIAYoAgAgACgCAEECdEGgtwhqKAIAEQAArUIwhoQ3AwAgE0EEaiETIANBCGohAyAIQQFqIgggDSgCBCANKAIAbEgNAAsLIAlBEGokAAwBCyAdQQBMDQBBACEBICdFBEAgBCEAA0AgAEL//4OAcDcDACAAQThqQv//g4BwNwMAIABBMGpC//+DgHA3AwAgAEEoakL//4OAcDcDACAAQSBqQv//g4BwNwMAIABBGGpC//+DgHA3AwAgAEEQakL//4OAcDcDACAAQQhqQv//g4BwNwMAIABBQGshACAmIAFBCGoiAUcNAAsLIB5FDQAgBCABQQN0aiEAIB4hAQNAIABC//+DgHA3AwAgAEEIaiEAIAFBAWsiAQ0ACwsCQCAbQQBMIgANACAADQBBACEGIAQhAyAjIQIDQCAiIQAgAyEBIAIhCCAbIQUgBiAvaiArTg0BA0AgACAqSARAIAggASkDADcDACAAQQFqIQAgAUEIaiEBIAhBCGohCCAFQQFrIgUNAQsLIAMgJWohAyACIC1qIQIgBkEBaiIGIBtHDQALCyAbICJqISIgIyAlaiEjIA5BEGohDiAoQQFqIiggJEcNAAsgICAuaiEgICFBAWoiISAsRw0AC0HgwAgtAABBf3NBAXELIARBgBhqJAALC4o2WQBBhIAICwUBAAAAAgBBlIAICzUBAAAAAgAAAAEAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgBB1IAICyUBAAAAAgAAAAEAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEGEgQgLBQEAAAACAEGUgQgLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEHUgQgLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAABAAAAAAAAAAEAAAACAEGUgggLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEHUgggLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEGUgwgLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEHUgwgLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEGUhAgLNQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAAAACAAAAAAAAAAEAAAACAEHUhAgLJQEAAAACAAAAAQAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAQYSFCAsFAQAAAAIAQZSFCAs1AQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAQdSFCAs1AQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAEAAAAAAAAAAQAAAAIAQZSGCAs1AQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAQdSGCAs1AQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAQZSHCAs1AQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAIAAAAAAAAAAQAAAAIAQdSHCAspAQAAAAIAAAABAAAAAAAAAAEAAAACAAAAAgAAAAAAAAABAAAAAgAAAAIAQZCICAspAQAAAAEAAAABAAAAAAAAAAIAAAACAAAAAgAAAAAAAAACAAAAAgAAAAIAQcyICAshAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAABAEGQiQgLKQEAAAABAAAAAQAAAAAAAAACAAAAAgAAAAIAAAAAAAAAAgAAAAIAAAACAEHMiQgLLQEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAQAAAAEAAAABAAAAAQBBkIoICykBAAAAAQAAAAEAAAAAAAAAAgAAAAIAAAACAAAAAAAAAAIAAAACAAAAAgBBzIoICy0BAAAAAQAAAAEAAAABAAAAAQAAAAIAAAACAAAAAgAAAAEAAAACAAAAAgAAAAIAQZCLCAspAQAAAAEAAAABAAAAAAAAAAIAAAACAAAAAgAAAAAAAAACAAAAAgAAAAIAQcyLCAstAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAABAAAAAgAAAAIAAAACAEGQjAgLKQEAAAABAAAAAQAAAAAAAAACAAAAAgAAAAIAAAAAAAAAAgAAAAIAAAACAEHMjAgLIQEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAQBB/IwICwEBAEGQjQgLKQEAAAABAAAAAQAAAAAAAAACAAAAAgAAAAIAAAAAAAAAAgAAAAIAAAACAEHMjQgLMQEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAQAAAAEAAAABAAAAAQAAAAEAQZCOCAspAQAAAAEAAAABAAAAAAAAAAIAAAACAAAAAgAAAAAAAAACAAAAAgAAAAIAQcyOCAsxAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAABAAAAAgAAAAIAAAACAAAAAQBBkI8ICykBAAAAAQAAAAEAAAAAAAAAAgAAAAIAAAACAAAAAAAAAAIAAAACAAAAAgBBzI8ICzEBAAAAAQAAAAEAAAABAAAAAQAAAAIAAAACAAAAAgAAAAEAAAACAAAAAgAAAAIAAAABAEGMkAgLAQIAQZyQCAsBAgBBrJAIC0ECAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgBB/JAICwECAEGMkQgLAQIAQZyRCAsBAgBBrJEIC0ECAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgBB/JEICwECAEGMkggLAQIAQZySCAsBAgBBrJIIC0ECAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgBB/JIICwECAEGMkwgLAQIAQZyTCAsBAgBBrJMIC1ECAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAgAAAAIAQYyUCAsBAgBBnJQICwECAEGslAgLUQIAAAACAAAAAgAAAAIAAAACAAAAAQAAAAEAAAABAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgBBjJUICwECAEGclQgLAQIAQayVCAtRAgAAAAIAAAACAAAAAgAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAEGMlggLAQIAQZyWCAsBAgBBrJYIC1ECAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgAAAAEAAAABAAAAAQAAAAIAQYyXCAsBAgBBnJcICwECAEGslwgLUQIAAAACAAAAAgAAAAIAAAACAAAAAQAAAAEAAAABAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAgBB8JgIC40CAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAQfCbCAsNAgAAAAIAAAACAAAAAgBB8JwIC40DAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAgBB8KAICw0CAAAAAgAAAAIAAAACAEHwoQgLDQIAAAACAAAAAgAAAAIAQfCiCAupBgIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAIAAAACAAAAAgAAAAIAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAAAAAAAAEAAAACAAAAAwAAAAQAAAAAAAAABAAAAAQAAAAAAAAAAQAAAAIAAAADAAAABAAAAAEAAAAEAAAABAAAAAAAAAABAAAAAgAAAAMAAAAEAAAAAgAAAAQAAAAEAAAAAAAAAAEAAAACAAAAAwAAAAQAAAADAAAABAAAAAQAAAAAAAAAAQAAAAIAAAADAAAABAAAAAAAAAAEAEGkqQgL7QEBAAAAAgAAAAMAAAAEAAAAAQAAAAQAAAABAAAAAAAAAAEAAAACAAAAAwAAAAQAAAACAAAABAAAAAIAAAAAAAAAAQAAAAIAAAADAAAABAAAAAMAAAAEAAAAAwAAAAAAAAABAAAAAgAAAAMAAAAEAAAAAAAAAAIAAAADAAAAAAAAAAEAAAACAAAAAwAAAAQAAAABAAAAAgAAAAMAAAAAAAAAAQAAAAIAAAADAAAABAAAAAIAAAACAAAAAwAAAAAAAAABAAAAAgAAAAMAAAAEAAAAAwAAAAIAAAADAAAAAAAAAAEAAAACAAAAAwAAAAQAQZyrCAthAQAAAAAAAAABAAAAAgAAAAMAAAAEAAAAAQAAAAAAAAABAAAAAAAAAAEAAAACAAAAAwAAAAQAAAACAAAAAAAAAAEAAAAAAAAAAQAAAAIAAAADAAAABAAAAAMAAAAAAAAAAQBBlKwIC2kEAAAABAAAAAQAAAABAAAAAQAAAAEAAAABAAAAAQAAAAQAAAAEAAAABAAAAAIAAAACAAAAAgAAAAIAAAACAAAABAAAAAQAAAAEAAAAAwAAAAMAAAADAAAAAwAAAAMAAAAEAAAABAAAAAQAQZStCAtpBAAAAAAAAAAEAAAAAQAAAAEAAAABAAAAAQAAAAEAAAAEAAAAAQAAAAQAAAACAAAAAgAAAAIAAAACAAAAAgAAAAQAAAACAAAABAAAAAMAAAADAAAAAwAAAAMAAAADAAAABAAAAAMAAAAEAEGUrggLAQQAQaCuCAtdAQAAAAEAAAABAAAAAQAAAAEAAAAEAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAgAAAAQAAAACAAAAAgAAAAMAAAADAAAAAwAAAAMAAAADAAAABAAAAAMAAAADAEGUrwgLAQQAQaCvCAtdAQAAAAEAAAABAAAAAQAAAAEAAAAEAAAAAQAAAAEAAAACAAAAAgAAAAIAAAACAAAAAgAAAAQAAAACAAAAAgAAAAMAAAADAAAAAwAAAAMAAAADAAAABAAAAAMAAAADAEGcsAgLAQQAQbiwCAsFAQAAAAQAQdiwCAsFAgAAAAQAQfiwCAuFAwMAAAAEAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAABAAAAAQAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAAEAAAABAAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAQAAAAEAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAABAAAAAQAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAAEAAAABAAAAAIAAAACAAAAAgAAAAIAAAACAAAAAgAAAAQAAAAEAAAAAgAAAAIAAAACAAAAAgAAAAIAAAACAAAABAAAAAQAAAACAAAAAgAAAAIAAAACAAAAAgAAAAIAAAAEAAAABAAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAQAAAAEAAAAAwAAAAMAAAADAAAAAwAAAAMAAAADAAAABAAAAAQAAAADAAAAAwAAAAMAAAADAAAAAwAAAAMAAAAEAAAABAAAAAMAAAADAAAAAwAAAAMAAAADAAAAAwAAAAQAAAAEAEGMtAgLDQMAAAAAAAAABQAAAAMAQai0CAsRBQAAAAMAAAAAAAAABQAAAAMAQci0CAsVAQAAAAAAAAACAAAAAAAAAAEAAAADAEHotAgLWQEAAAACAAAABAAAAAIAAAADAAAABQAAAAAAAAADAAAABQAAAAAAAAADAAAABQAAAAAAAAADAAAABQAAAAAAAAADAAAABQAAAAAAAAADAAAABQAAAAAAAAADAEHQtQgLSQgAAAAGAAAABQAAAAcAAAAFAAAABAAAAAYAAAAEAAAAAwAAAAUAAAADAAAAAgAAAAQAAAACAAAAAQAAAAMAAAABAAAAAgAAAAEAQaS2CAsVzAAAAF0AAAAsAAAAFgAAAAsAAAAFAEHEtggLEXEAAAA2AAAAGgAAAA0AAAAGAEHgtggLgAoBAAAAAQAAAAIAAAACAAAAAQAAAAEAAAABAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAIAAAACAAAAAQAAAAEAAAACAAAAAgAAAAEAAAABAAAAAQAAAAIAAAABAAAAAQAAAAEAAAACAAAAAQAAAAEAAAABAAAAAgAAAAAAAACAAAAAQAAAAMAAAAAgAAAAoAAAAGAAAADgAAAAEAAAAJAAAABQAAAA0AAAADAAAACwAAAAcAAAAPAAAAAIAAAAiAAAAEgAAADIAAAAKAAAAKgAAABoAAAA6AAAABgAAACYAAAAWAAAANgAAAA4AAAAuAAAAHgAAAD4AAAABAAAAIQAAABEAAAAxAAAACQAAACkAAAAZAAAAOQAAAAUAAAAlAAAAFQAAADUAAAANAAAALQAAAB0AAAA9AAAAAwAAACMAAAATAAAAMwAAAAsAAAArAAAAGwAAADsAAAAHAAAAJwAAABcAAAA3AAAADwAAAC8AAAAfAAAAPwAAAACAAAAggAAAEIAAADCAAAAIgAAAKIAAABiAAAA4gAAABIAAACSAAAAUgAAANIAAAAyAAAAsgAAAHIAAADyAAAACgAAAIoAAABKAAAAygAAACoAAACqAAAAagAAAOoAAAAaAAAAmgAAAFoAAADaAAAAOgAAALoAAAB6AAAA+gAAAAYAAACGAAAARgAAAMYAAAAmAAAApgAAAGYAAADmAAAAFgAAAJYAAABWAAAA1gAAADYAAAC2AAAAdgAAAPYAAAAOAAAAjgAAAE4AAADOAAAALgAAAK4AAABuAAAA7gAAAB4AAACeAAAAXgAAAN4AAAA+AAAAvgAAAH4AAAD+AAAAAQAAAIEAAABBAAAAwQAAACEAAAChAAAAYQAAAOEAAAARAAAAkQAAAFEAAADRAAAAMQAAALEAAABxAAAA8QAAAAkAAACJAAAASQAAAMkAAAApAAAAqQAAAGkAAADpAAAAGQAAAJkAAABZAAAA2QAAADkAAAC5AAAAeQAAAPkAAAAFAAAAhQAAAEUAAADFAAAAJQAAAKUAAABlAAAA5QAAABUAAACVAAAAVQAAANUAAAA1AAAAtQAAAHUAAAD1AAAADQAAAI0AAABNAAAAzQAAAC0AAACtAAAAbQAAAO0AAAAdAAAAnQAAAF0AAADdAAAAPQAAAL0AAAB9AAAA/QAAAAMAAACDAAAAQwAAAMMAAAAjAAAAowAAAGMAAADjAAAAEwAAAJMAAABTAAAA0wAAADMAAACzAAAAcwAAAPMAAAALAAAAiwAAAEsAAADLAAAAKwAAAKsAAABrAAAA6wAAABsAAACbAAAAWwAAANsAAAA7AAAAuwAAAHsAAAD7AAAABwAAAIcAAABHAAAAxwAAACcAAACnAAAAZwAAAOcAAAAXAAAAlwAAAFcAAADXAAAANwAAALcAAAB3AAAA9wAAAA8AAACPAAAATwAAAM8AAAAvAAAArwAAAG8AAADvAAAAHwAAAJ8AAABfAAAA3wAAAD8AAAC/AAAAfwAAAP8AAAB/AAAAPwAAAH8AAAA/AAAAHwAAAD8AAAAfAAAAPwAAAEAAAAAgAAAAQAAAACAAAAAQAAAAIAAAABAAAAAgAAAAgP8AAMD/AACA/wAAwP8AAOD/AADA/wAA4P8AAMD/AACA////wP///4D////A////4P///8D////g////wP///wA0CXByb2R1Y2VycwEMcHJvY2Vzc2VkLWJ5AQxEZWJpYW4gY2xhbmcNMTkuMS43ICgzK2IxKQBJD3RhcmdldF9mZWF0dXJlcwQrD211dGFibGUtZ2xvYmFscysIc2lnbi1leHQrD3JlZmVyZW5jZS10eXBlcysKbXVsdGl2YWx1ZQ==")).arrayBuffer(), { instance: n } = await WebAssembly.instantiate(t, {}), r = n.exports;
		return { decode16(e, t, n, i) {
			let a = r.__heap_base.value, o = Math.ceil(a / 16) * 16, s = Math.ceil((o + e.length) / 16) * 16, c = s + t * n * 8;
			return c > r.memory.buffer.byteLength && r.memory.grow(Math.ceil((c - r.memory.buffer.byteLength) / 65536)), new Uint8Array(r.memory.buffer).set(e, o), Yt(r.decode_rgba16(o, t, n, i, s) === 1, "ASTC decode failed (invalid or HDR block)"), new Uint16Array(r.memory.buffer, s, t * n * 4).slice();
		} };
	})(), tn;
}
function rn(e, t) {
	let n = e.object(t);
	Yt(n && n.classId === Kt.Texture2D, `${e.name}: ${t} is not a Texture2D`);
	let r = n.read(), i = r.m_StreamData.path ? e.stream(r.m_StreamData.path, Number(r.m_StreamData.offset), r.m_StreamData.size) : r["image data"];
	return Yt(Xt[r.m_TextureFormat] || r.m_TextureFormat in en || r.m_TextureFormat === Qt || r.m_TextureFormat === $t, `${r.m_Name}: texture format ${r.m_TextureFormat} is not supported`), {
		name: r.m_Name,
		width: r.m_Width,
		height: r.m_Height,
		format: r.m_TextureFormat,
		data: i.slice(),
		mipCount: r.m_MipCount
	};
}
function an(e, t, n) {
	let r = 0;
	return Array.from({ length: e.mipCount ?? 1 }, (i, a) => {
		let o = Math.max(1, e.width >> a), s = Math.max(1, e.height >> a), c = r;
		return r += Math.ceil(o / t) * Math.ceil(s / t) * n, Yt(r <= e.data.length, `${e.name}: truncated compressed mip ${a}`), {
			data: e.data.subarray(c, r),
			width: o,
			height: s
		};
	});
}
function on(e) {
	let t = en[e.format];
	return an(e, 4, t ? 16 : 8).map(({ data: e, width: n, height: r }) => ({
		data: At(e, n, r, t),
		width: n,
		height: r
	}));
}
function sn(e) {
	return an(e, 1, 3).map(({ data: e, width: t, height: n }) => {
		let r = new Uint8Array(t * n * 4).fill(255);
		for (let i = 0; i < t * n; i++) r.set(e.subarray(i * 3, i * 3 + 3), i * 4);
		return {
			data: r,
			width: t,
			height: n
		};
	});
}
function cn(e) {
	if (e === 65535) return 15360;
	if (e < 4) return e << 8;
	let t = Math.clz32(e) - 16;
	return (e * 2 ** (t + 1) & 65535) >> 6 | 14 - t << 10;
}
async function ln(t, n) {
	let { width: r, height: i, data: a } = t, o = Xt[t.format], s;
	if (o) if (n.nativeAstc) s = new e.CompressedTexture(an(t, o, 16), r, i, Zt[o]);
	else {
		let n = (await nn()).decode16(an(t, o, 16)[0].data, r, i, o);
		for (let e = 0; e < n.length; e++) n[e] = cn(n[e]);
		s = new e.DataTexture(n, r, i, e.RGBAFormat, e.HalfFloatType);
	}
	else if (t.format in en || t.format === Qt) {
		let n = t.format === Qt ? sn(t) : on(t);
		s = new e.DataTexture(n[0].data, r, i), n.length > 1 && (s.mipmaps = n);
	} else {
		Yt(a.length >= r * i * 2, `${t.name}: RGB565 size mismatch`);
		let n = new Uint16Array(a.buffer, a.byteOffset, r * i), o = new Uint16Array(n.length * 4);
		for (let t = 0; t < n.length; t++) {
			let r = n[t];
			o[t * 4] = e.DataUtils.toHalfFloat((r >> 11 & 31) / 31), o[t * 4 + 1] = e.DataUtils.toHalfFloat((r >> 5 & 63) / 63), o[t * 4 + 2] = e.DataUtils.toHalfFloat((r & 31) / 31), o[t * 4 + 3] = e.DataUtils.toHalfFloat(1);
		}
		s = new e.DataTexture(o, r, i, e.RGBAFormat, e.HalfFloatType);
	}
	return s.name = t.name, s.flipY = !1, s.generateMipmaps = !1, s.colorSpace = e.NoColorSpace, s.needsUpdate = !0, s;
}
async function un(e) {
	let { width: t, height: n, data: r } = e, i = Xt[e.format];
	if (e.format in en) return on(e)[0].data;
	if (e.format === Qt) return sn(e)[0].data;
	let a = new Uint8Array(t * n * 4);
	if (i) {
		let r = (await nn()).decode16(an(e, i, 16)[0].data, t, n, i);
		for (let e = 0; e < a.length; e++) a[e] = r[e] >> 8;
		return a;
	}
	let o = new Uint16Array(r.buffer, r.byteOffset, t * n);
	for (let e = 0; e < o.length; e++) {
		let t = o[e];
		a[e * 4] = Math.round((t >> 11 & 31) * 255 / 31), a[e * 4 + 1] = Math.round((t >> 5 & 63) * 255 / 63), a[e * 4 + 2] = Math.round((t & 31) * 255 / 31), a[e * 4 + 3] = 255;
	}
	return a;
}
var dn = 192 * 1024 * 1024, fn = class {
	caps;
	payloads = /* @__PURE__ */ new Map();
	defined = /* @__PURE__ */ new Map();
	textures = /* @__PURE__ */ new Map();
	loading = /* @__PURE__ */ new Map();
	decoded = new jt(dn, (e) => Mt(e.image));
	constructor(e) {
		this.caps = e;
	}
	register(e) {
		return Object.fromEntries(Object.entries(e).map(([e, t]) => {
			let n = this.payload(e);
			return n || this.payloads.set(e, new WeakRef(t)), [e, n ?? t];
		}));
	}
	has(e) {
		return this.payload(e) !== null || !!this.defined.get(e)?.deref();
	}
	payload(e) {
		return this.payloads.get(e)?.deref() ?? null;
	}
	define(e, t, n) {
		let r = this.defined.get(e)?.deref();
		if (r) return r;
		let i = {
			bytes: t,
			create: n,
			texture: null
		};
		return this.defined.set(e, new WeakRef(i)), i;
	}
	loadAsync(e) {
		let t = this.defined.get(e)?.deref();
		if (t) {
			if (!t.texture) {
				let e = t.create();
				t.texture = e, e.catch(() => {
					t.texture = null;
				});
			}
			return t.texture;
		}
		return this.caps.nativeAstc ? this.delivered(e) : this.decoded.get(e, () => this.delivered(e));
	}
	delivered(e) {
		let t = this.textures.get(e)?.deref();
		if (t) return Promise.resolve(t);
		let n = this.loading.get(e);
		if (!n) {
			let t = this.payload(e);
			Yt(t, `original texture ${e} was not delivered with its part`), n = ln(t, this.caps), this.loading.set(e, n), n.then((t) => this.textures.set(e, new WeakRef(t)), () => {}).finally(() => this.loading.delete(e));
		}
		return n;
	}
}, pn = null;
function mn(e) {
	return pn ??= new fn(e ?? { nativeAstc: !1 }), pn;
}
function hn(e) {
	return { nativeAstc: e.extensions.has("WEBGL_compressed_texture_astc") };
}
//#endregion
//#region src/original/hairRecolor.ts
var gn = Float64Array.from({ length: 256 }, (e, t) => {
	let n = t / 255;
	return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
});
function _n(e, t, n, r, i) {
	let a = gn[e], o = gn[t], s = gn[n], c = (.4124 * a + .3576 * o + .1805 * s) / .95047, l = .2126 * a + .7152 * o + .0722 * s, u = (.0193 * a + .1192 * o + .9505 * s) / 1.08883, d = (e) => e > .008856 ? Math.cbrt(e) : 7.787 * e + 16 / 116, f = d(c), p = d(l), m = d(u);
	r[i] = 116 * p - 16, r[i + 1] = 500 * (f - p), r[i + 2] = 200 * (p - m);
}
function vn(e, t, n, r, i) {
	let a = (e + 16) / 116, o = a + t / 500, s = a - n / 200, c = (e) => e ** 3 > .008856 ? e ** 3 : (e - 16 / 116) / 7.787, l = c(o) * .95047, u = c(a), d = c(s) * 1.08883, f = (e) => {
		let t = e <= .0031308 ? 12.92 * e : 1.055 * Math.max(e, 0) ** (1 / 2.4) - .055;
		return Math.max(0, Math.min(255, Math.round(t * 255)));
	};
	r[i] = f(3.2406 * l - 1.5372 * u - .4986 * d), r[i + 1] = f(-.9689 * l + 1.8758 * u + .0415 * d), r[i + 2] = f(.0557 * l - .204 * u + 1.057 * d);
}
function yn(e, t, n, r, i, a, o) {
	let s = n[r * 2] * e, c = n[r * 2 + 1] * t, l = n[i * 2] * e, u = n[i * 2 + 1] * t, d = n[a * 2] * e, f = n[a * 2 + 1] * t, p = (l - s) * (f - c) - (u - c) * (d - s);
	if (p === 0) return;
	let m = Math.max(0, Math.floor(Math.min(s, l, d))), h = Math.min(e - 1, Math.ceil(Math.max(s, l, d))), g = Math.max(0, Math.floor(Math.min(c, u, f))), _ = Math.min(t - 1, Math.ceil(Math.max(c, u, f)));
	for (let t = g; t <= _; t++) for (let n = m; n <= h; n++) {
		let r = n + .5, i = t + .5, a = ((l - r) * (f - i) - (u - i) * (d - r)) / p, m = ((d - r) * (c - i) - (f - i) * (s - r)) / p;
		a >= 0 && m >= 0 && a + m <= 1 && o(t * e + n);
	}
}
function bn(e, t, n, r, i = new Uint8Array(e * t)) {
	for (let a = 0; a + 2 < r.length; a += 3) yn(e, t, n, r[a], r[a + 1], r[a + 2], (e) => {
		i[e] = 1;
	});
	return i;
}
var xn = 16384;
function Sn({ data: e }) {
	let t = new Int32Array(xn).fill(-1), n = new Float32Array(xn * 3);
	return (r, i, a) => {
		let o = e[r * 4], s = e[r * 4 + 1], c = e[r * 4 + 2], l = o << 16 | s << 8 | c, u = (Math.imul(l, 2654435761) >>> 18) * 3;
		t[u / 3] !== l && (t[u / 3] = l, _n(o, s, c, n, u)), i[a] = n[u], i[a + 1] = n[u + 1], i[a + 2] = n[u + 2];
	};
}
function Cn(e, t) {
	let n = 0;
	for (let e = 0; e < t.length; e++) t[e] && n++;
	let r = new Float32Array(n * 3), i = Sn(e), a = 0;
	for (let e = 0; e < t.length; e++) t[e] && i(e, r, 3 * a++);
	return r;
}
var I = {
	none: 0,
	dark: 1,
	main: 2
}, wn = 64, Tn = 192;
function En(e, t, n) {
	let r = new Uint8Array(t.length);
	if (n && n.width === e.width && n.height === e.height) {
		for (let e = 0; e < t.length; e++) {
			let i = n.data[e * 4 + 2];
			t[e] && i < Tn && (r[e] = i < wn ? I.dark : I.main);
		}
		if (r.includes(I.main)) return r;
	}
	let i = Cn(e, t), a = i.length ? Dn(i) : 0;
	for (let e = 0, n = 0; e < t.length; e++) t[e] && (r[e] = i[3 * n++] < a ? I.dark : I.main);
	return r;
}
function Dn(e) {
	let t = e.length / 3, n = new Float32Array(t);
	for (let r = 0; r < t; r++) n[r] = e[r * 3];
	n.sort();
	let r = n[Math.floor(t * .2)], i = n[Math.min(t - 1, Math.floor(t * .8))], a = (r + i) / 2;
	for (let e = 0; e < 30; e++) {
		let e = 0, o = 0, s = 0, c = 0;
		for (let r = 0; r < t; r++) n[r] < a ? (e += n[r], o++) : (s += n[r], c++);
		o && (r = e / o), c && (i = s / c);
		let l = (r + i) / 2;
		if (Math.abs(l - a) < .001) break;
		a = l;
	}
	return a;
}
var On = 4, kn = 5;
function An(e) {
	if (!e.length) return null;
	let t = /* @__PURE__ */ new Map(), n = (e, t, n) => (e + 8) * 65536 + (t + 128) * 256 + n + 128, r = (t) => [
		Math.round(e[t] / On),
		Math.round(e[t + 1] / On),
		Math.round(e[t + 2] / On)
	];
	for (let i = 0; i < e.length; i += 3) {
		let e = n(...r(i));
		t.set(e, (t.get(e) ?? 0) + 1);
	}
	let i = -1, a = {
		L: 0,
		a: 0,
		b: 0
	};
	for (let e of t.keys()) {
		let r = Math.floor(e / 65536) - 8, o = Math.floor(e % 65536 / 256) - 128, s = e % 256 - 128, c = 0;
		for (let e = -1; e <= 1; e++) for (let i = -1; i <= 1; i++) for (let a = -1; a <= 1; a++) c += t.get(n(r + e, o + i, s + a)) ?? 0;
		c += t.get(e), c > i && (i = c, a = {
			L: r * On,
			a: o * On,
			b: s * On
		});
	}
	for (let t = 0; t < 8; t++) {
		let t = 0, n = 0, r = 0, i = 0;
		for (let o = 0; o < e.length; o += 3) Vn(e[o] - a.L, e[o + 1] - a.a, e[o + 2] - a.b) > kn || (t += e[o], n += e[o + 1], r += e[o + 2], i++);
		if (!i) break;
		let o = Vn(t / i - a.L, n / i - a.a, r / i - a.b);
		if (a = {
			L: t / i,
			a: n / i,
			b: r / i
		}, o < .02) break;
	}
	return a;
}
var jn = 16, Mn = .97;
function Nn(e, t) {
	let n = (n) => Cn(e, t.map((e) => +(e === n))), r = n(I.main), i = {
		main: An(r),
		dark: An(n(I.dark))
	}, a = i.main ?? i.dark, o = i.dark ?? i.main;
	if (!a || !o) return null;
	let s = (e) => r[e] >= a.L && Vn(r[e + 1] - a.a, r[e + 2] - a.b) <= jn, c = 0, l = new Float32Array(r.length / 3);
	for (let e = 0; e < r.length; e += 3) s(e) && (l[c++] = r[e]);
	if (!c) return {
		dark: o,
		main: a,
		high: a
	};
	let u = l.subarray(0, c).sort()[Math.min(c - 1, Math.floor(c * Mn))], d = {
		L: 0,
		a: 0,
		b: 0
	}, f = 0;
	for (let e = 0; e < r.length; e += 3) r[e] < u || !s(e) || (d.L += r[e], d.a += r[e + 1], d.b += r[e + 2], f++);
	return {
		dark: o,
		main: a,
		high: {
			L: d.L / f,
			a: d.a / f,
			b: d.b / f
		}
	};
}
var Pn = [6, 14], Fn = .01, In = 3;
function Ln(e, t, n = null) {
	let r = Nn(e, t);
	if (!r) return null;
	let { width: i, height: a } = e, o = new Float32Array(t.length * 3), s = Sn(e);
	for (let e = 0; e < t.length; e++) t[e] && s(e, o, e * 3);
	let c = [
		-2 * i - 2,
		-2 * i,
		-2 * i + 2,
		-2,
		2,
		2 * i - 2,
		2 * i,
		2 * i + 2
	], l = (e, n) => {
		for (let r of c) {
			if (t[e + r] !== n) return !1;
			for (let t = 0; t < 3; t++) if (Math.abs(o[(e + r) * 3 + t] - o[e * 3 + t]) >= In) return !1;
		}
		return !0;
	}, u = 0, d = 0, f = (e, n) => {
		let r = new Float32Array(t.length).fill(NaN);
		for (let s = 2; s < a - 2; s++) for (let a = 2; a < i - 2; a++) {
			let c = s * i + a;
			if (t[c] !== e || !l(c, e)) continue;
			let f = Vn((o[c * 3] - n.L) / 2, o[c * 3 + 1] - n.a, o[c * 3 + 2] - n.b), p = Math.min(1, Math.max(0, (f - Pn[0]) / (Pn[1] - Pn[0])));
			r[c] = L(n.L, o[c * 3], p * p * (3 - 2 * p)), u++, p > .5 && d++;
		}
		return r;
	}, p = f(I.dark, r.dark), m = f(I.main, r.main);
	if (d < u * Fn) return {
		tones: r,
		dark: null,
		main: null
	};
	let h = zn(o, i);
	return {
		tones: r,
		dark: Bn(p, h, i, r.dark.L, n),
		main: Bn(m, h, i, r.main.L, n)
	};
}
var Rn = 32;
function zn(e, t) {
	let n = e.length / 3, r = (t, n) => 1 + Math.min(Rn, Math.round(Vn(e[t * 3] - e[n * 3], e[t * 3 + 1] - e[n * 3 + 1], e[t * 3 + 2] - e[n * 3 + 2]))), i = new Uint8Array(n), a = new Uint8Array(n);
	for (let e = 0; e < n; e++) (e + 1) % t && (i[e] = r(e, e + 1)), e + t < n && (a[e] = r(e, e + t));
	return {
		right: i,
		down: a
	};
}
function Bn(e, { right: t, down: n }, r, i, a) {
	let o = e.length, s = new Uint32Array(o).fill(4294967295), c = 0, l = 0, u = Array.from({ length: 34 }, () => []);
	for (let t = 0; t < o; t++) {
		if (Number.isNaN(e[t])) {
			(!a || a[t]) && l++;
			continue;
		}
		s[t] = 0;
		let n = t % r;
		(n > 0 && Number.isNaN(e[t - 1]) || n < r - 1 && Number.isNaN(e[t + 1]) || t >= r && Number.isNaN(e[t - r]) || t + r < o && Number.isNaN(e[t + r])) && (u[0].push(t), c++);
	}
	if (!c) return l ? e.fill(i) : e;
	let d = 0, f = (t, n, r) => {
		let i = d + r;
		i >= s[n] || (s[n] = i, e[n] = e[t], u[i % u.length].push(n), c++);
	};
	for (; c > 0 && l > 0; d++) {
		let e = u[d % u.length];
		for (let i = 0; i < e.length; i++) {
			let u = e[i];
			if (c--, s[u] !== d) continue;
			d && (!a || a[u]) && l--;
			let p = u % r;
			p > 0 && f(u, u - 1, t[u - 1]), p < r - 1 && f(u, u + 1, t[u]), u >= r && f(u, u - r, n[u - r]), u + r < o && f(u, u + r, n[u]);
		}
		e.length = 0;
	}
	return e;
}
var Vn = (e, t, n = 0) => Math.sqrt(e * e + t * t + n * n), L = (e, t, n) => e + (t - e) * n, Hn = 5, Un = [.6, 1.25], Wn = 3;
function Gn(e, t, n, r, i) {
	let a = Math.max(Hn, n - t), o = n - a, s = Math.min(Un[1], Math.max(Un[0], (r.main.L - r.dark.L) / a));
	if (e <= o) i[0] = r.dark.L + (e - o) * s, i[1] = r.dark.a, i[2] = r.dark.b;
	else if (e >= n) {
		let t = Math.max(Wn, r.high.L - r.main.L), a = Math.min(t, (e - n) * s), o = a / t;
		i[0] = r.main.L + a, i[1] = L(r.main.a, r.high.a, o), i[2] = L(r.main.b, r.high.b, o);
	} else {
		let t = (e - o) / a, n = t * t * (3 - 2 * t);
		i[0] = L(r.dark.L, r.main.L, n), i[1] = L(r.dark.a, r.main.a, n), i[2] = L(r.dark.b, r.main.b, n);
	}
}
var Kn = 5, qn = 8, Jn = 10;
function Yn(e, t) {
	let n = Cn(e, t), r = n.length / 3;
	if (r === 0) return null;
	let i = new Float32Array(r), a = (e) => {
		for (let t = 0; t < r; t++) i[t] = n[t * 3 + e];
		return i.sort()[r >> 1];
	};
	return {
		L: a(0),
		a: a(1),
		b: a(2)
	};
}
function Xn(e, t, n) {
	return {
		tones: Array.from({ length: 256 }, (n, r) => {
			let i = (e, t) => ({
				L: L(e.L, t.L, r / 255),
				a: L(e.a, t.a, r / 255),
				b: L(e.b, t.b, r / 255)
			});
			return {
				dark: i(e.dark, t.dark),
				main: i(e.main, t.main),
				high: i(e.high, t.high)
			};
		}),
		index: n
	};
}
var Zn = Float64Array.from({ length: 513 }, (e, t) => t < 512 ? Math.exp(-((t / 32) ** 2) / 12.5) : 0);
function Qn(e, t, n, r = null, i = null) {
	let a = n.map((t) => ({
		pixels: e.data.slice(),
		index: "index" in t ? t.index : null,
		tones: "index" in t ? t.tones : [t]
	})), { width: o, height: s } = e, c = (e, t) => Vn(e.L - t.L, e.a - t.a, e.b - t.b) < Jn, l = r && ![
		t.tones.dark,
		t.tones.main,
		t.tones.high
	].some((e) => c(e, r.from)) ? r : null, u = new Float32Array(o * s * 3), d = Sn(e);
	for (let e = 0; e < o * s; e++) d(e, u, e * 3);
	let f = /* @__PURE__ */ new Float32Array(3), p = NaN, m = NaN, h = NaN;
	for (let e = 0; e < s; e++) for (let n = 0; n < o; n++) {
		let r = e * o + n;
		if (i && !i[r]) {
			p = NaN;
			continue;
		}
		let c = u[r * 3], d = 0, g = 0;
		for (let t = -2; t <= 2; t++) {
			let r = e + t;
			if (!(r < 0 || r >= s)) for (let e = -2; e <= 2; e++) {
				let t = n + e;
				if (t < 0 || t >= o) continue;
				let i = u[(r * o + t) * 3], a = Zn[Math.min(Zn.length - 1, Math.round(Math.abs(i - c) * 32))];
				d += a * i, g += a;
			}
		}
		let _ = Math.fround(d / g), v = t.dark ? t.dark[r] : t.tones.dark.L, y = t.main ? t.main[r] : t.tones.main.L, b = _ === p && v === m && y === h && c === u[r * 3 - 3] && u[r * 3 + 1] === u[r * 3 - 2] && u[r * 3 + 2] === u[r * 3 - 1];
		p = _, m = v, h = y;
		for (let { pixels: e, tones: t, index: n } of a) {
			let i = n ? n[r] : 0;
			if (b && (!n || i === n[r - 1])) {
				for (let t = 0; t < 3; t++) e[r * 4 + t] = e[r * 4 - 4 + t];
				continue;
			}
			if (Gn(_, v, y, t[i], f), l) {
				let e = Vn(u[r * 3] - l.from.L, u[r * 3 + 1] - l.from.a, u[r * 3 + 2] - l.from.b), t = Math.min(1, Math.max(0, (qn - e) / (qn - Kn)));
				f[0] += (l.to.L - f[0]) * t, f[1] += (l.to.a - f[1]) * t, f[2] += (l.to.b - f[2]) * t;
			}
			vn(Math.min(100, Math.max(0, f[0])), f[1], f[2], e, r * 4);
		}
	}
	return a.map((e) => e.pixels);
}
var R = 4;
function $n(e, t, n) {
	let r = new Uint8Array(e.length), i = new Uint8Array(e.length);
	for (let n = 0; n < e.length; n++) {
		if (!e[n]) continue;
		let i = n % t;
		r.fill(1, n - Math.min(i, R), n + Math.min(t - 1 - i, R) + 1);
	}
	for (let e = 0; e < n; e++) for (let a = 0; a < t; a++) {
		let o = e * t + a;
		if ((a < R || e < R || a >= t - R || e >= n - R) && (i[o] = 1), r[o]) for (let r = Math.max(0, e - R); r <= Math.min(n - 1, e + R); r++) i[r * t + a] = 1;
	}
	return i;
}
//#endregion
//#region src/original/hairOrnaments.ts
var er = .06, tr = 2e-5, nr = 1 / 4096, rr = [138, 192], ir = 2, ar = [];
for (let e = -3; e <= 3; e++) for (let t = -3; t <= 3; t++) for (let n = -3; n <= 3; n++) e * e + t * t + n * n <= 9 && ar.push((e * 256 + t) * 256 + n);
var or = .015, sr = .46, cr = .02, lr = 3;
function ur(e) {
	let t = Int32Array.from({ length: e }, (e, t) => t), n = (e) => {
		for (; t[e] !== e;) e = t[e] = t[t[e]];
		return e;
	};
	return {
		find: n,
		join: (e, r) => {
			t[n(e)] = n(r);
		}
	};
}
function dr(e, t) {
	let n = /* @__PURE__ */ new Map();
	return Int32Array.from({ length: e }, (e, r) => {
		let i = t(r);
		return n.has(i) || n.set(i, n.size), n.get(i);
	});
}
function fr(e, t) {
	let n = 0;
	for (let r = 0; r < 3; r++) {
		let i = Infinity, a = -Infinity;
		for (let n of t) i = Math.min(i, e[n * 3 + r]), a = Math.max(a, e[n * 3 + r]);
		n = Math.max(n, a - i);
	}
	return n;
}
function pr(e, t) {
	let n = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Set();
	for (let a = 0; a < e.length; a += 3) {
		let [o, s, c] = [
			t[e[a]],
			t[e[a + 1]],
			t[e[a + 2]]
		].sort((e, t) => e - t);
		o === s || s === c || (n.add(o).add(s).add(c), r.add(`${o},${s}`).add(`${s},${c}`).add(`${o},${c}`), i.add(`${o},${s},${c}`));
	}
	return n.size - r.size + i.size <= 0;
}
function mr(e, t, n, r) {
	let { positions: i, uv0: a } = e;
	if (!i) return [];
	let o = a.length / 2, s = e.submeshes.flatMap((e) => Array.from(e.indices)), c = dr(o, (e) => [
		0,
		1,
		2
	].map((t) => Math.round(i[e * 3 + t] / tr)).join()), l = dr(o, (e) => `${c[e]},${Math.round(a[e * 2] / nr)},${Math.round(a[e * 2 + 1] / nr)}`), u = (e) => {
		let t = ur(o), n = /* @__PURE__ */ new Map();
		for (let n = 0; n + 2 < s.length; n += 3) for (let r of [1, 2]) t.join(e[s[n]], e[s[n + r]]);
		for (let r = 0; r + 2 < s.length; r += 3) {
			let i = t.find(e[s[r]]);
			n.has(i) || n.set(i, []), n.get(i).push(s[r], s[r + 1], s[r + 2]);
		}
		return n;
	}, d = /* @__PURE__ */ new Set(), f = new Int32Array(n * r);
	for (let e of u(c).values()) if (fr(i, e) <= er) for (let t of e) d.add(c[t]);
	return Array.from(u(l).values(), (e, o) => {
		let s = fr(i, e) <= er, l = [];
		for (let t = 0; t < e.length; t += 3) yn(n, r, a, e[t], e[t + 1], e[t + 2], (e) => {
			f[e] !== o + 1 && (f[e] = o + 1, l.push(e));
		});
		return {
			mesh: t,
			triangles: e,
			small: s,
			texels: l,
			points: new Set(e.map((e) => c[e])),
			shaped: s && (d.has(c[e[0]]) || pr(e, c))
		};
	});
}
function hr(e, t, n) {
	let r = /* @__PURE__ */ new Map(), i = 0;
	for (let n of t) r.set(e[n], (r.get(e[n]) ?? 0) + 1), i++;
	let a = /* @__PURE__ */ new Map();
	return (t) => {
		let o = e[t], s = a.get(o);
		if (s === void 0) {
			let e = 0;
			for (let t of ar) e += r.get(o + t) ?? 0;
			a.set(o, s = e > 0 && e >= i * n);
		}
		return s;
	};
}
function gr(e, t, n) {
	let { width: r, height: i } = e, a = n.flatMap((e, t) => mr(e, t, r, i)), o = /* @__PURE__ */ new Float32Array(3), s = new Int32Array(r * i), c = /* @__PURE__ */ new Map();
	for (let { texels: t } of a) for (let n of t) {
		if (s[n]) continue;
		let t = e.data[n * 4], r = e.data[n * 4 + 1], i = e.data[n * 4 + 2], a = (t * 256 + r) * 256 + i, l = c.get(a);
		if (l === void 0) {
			_n(t, r, i, o, 0), l = 0;
			for (let e of o) l = l * 256 + Math.round(e / ir) + 128;
			c.set(a, l);
		}
		s[n] = l;
	}
	let l = ({ texels: e }, t) => {
		let n = 0;
		for (let r of e) t(r) && n++;
		return n / Math.max(1, e.length);
	}, u = t && t.width === r && t.height === i ? t.data : null, d = (e) => !!u && u[e * 4 + 2] > rr[0] && u[e * 4 + 2] < rr[1], f = new Set(a.filter((e) => l(e, d) > .5)), p = /* @__PURE__ */ new Set();
	for (let e of a) if (!e.shaped && !f.has(e)) for (let t of e.texels) p.add(t);
	let m = hr(s, p, or), h = new Set(p.size ? a.filter((e) => e.small && e.texels.length && 1 - l(e, m) > sr) : []), g = new Set(a.filter((e) => f.has(e) || e.shaped && h.has(e)));
	for (let e of g) {
		let t = hr(s, e.texels, cr);
		for (let n of a) g.has(n) || n.mesh !== e.mesh || !h.has(n) || Array.from(n.points).some((t) => e.points.has(t)) && l(n, t) > .5 && g.add(n);
	}
	return n.map(({ uv0: e }, t) => {
		let n = (e) => a.filter((n) => n.mesh === t && g.has(n) === e).flatMap((e) => e.triangles);
		return {
			uv0: e,
			ornaments: n(!0),
			hair: n(!1)
		};
	});
}
function _r(e, t, n) {
	if (e.every((e) => !e.ornaments.length)) return null;
	let r = new Uint8Array(t * n), i = new Uint8Array(t * n);
	for (let a of e) bn(t, n, a.uv0, a.hair, r), bn(t, n, a.uv0, a.ornaments, i);
	for (let e = 1; e <= lr; e++) for (let n = 0; n < i.length; n++) {
		if (i[n] !== e) continue;
		let a = n % t;
		for (let o of [
			a > 0 ? n - 1 : -1,
			a < t - 1 ? n + 1 : -1,
			n - t,
			n + t
		]) o >= 0 && o < i.length && !i[o] && !r[o] && (i[o] = e + 1);
	}
	return i;
}
//#endregion
//#region src/original/faceConform.ts
var vr = .02, yr = -.045, br = 5e-4, xr = 2e-4, Sr = 1e-4, Cr = .002, wr = [.01, .025], Tr = .005, Er = .015, Dr = 1.25, Or = .025, kr = 6, Ar = 5e-4, jr = .04, Mr = 20;
function Nr(e) {
	let t = (t) => `${Math.round(e[t * 3] / 2e-5)},${Math.round(e[t * 3 + 1] / 2e-5)},${Math.round(e[t * 3 + 2] / 2e-5)}`, n = /* @__PURE__ */ new Map(), r = new Int32Array(e.length / 3);
	for (let e = 0; e < r.length; e++) {
		let i = t(e);
		n.has(i) || n.set(i, e), r[e] = n.get(i);
	}
	return r;
}
function Pr(e) {
	let t = Nr(e.positions), n = /* @__PURE__ */ new Map(), r = e.triangles;
	for (let e = 0; e + 2 < r.length; e += 3) {
		let i = [
			t[r[e]],
			t[r[e + 1]],
			t[r[e + 2]]
		];
		for (let [e, t] of [
			[i[0], i[1]],
			[i[1], i[2]],
			[i[2], i[0]]
		]) {
			if (e === t) continue;
			let r = e < t ? `${e},${t}` : `${t},${e}`;
			n.set(r, (n.get(r) ?? 0) + 1);
		}
	}
	let i = /* @__PURE__ */ new Map();
	for (let [e, t] of n) {
		if (t !== 1) continue;
		let [n, r] = e.split(",").map(Number);
		i.set(n, [...i.get(n) ?? [], r]), i.set(r, [...i.get(r) ?? [], n]);
	}
	let a = /* @__PURE__ */ new Set(), o = [];
	for (let e of i.keys()) {
		if (a.has(e)) continue;
		let t = [], n = -1, r = e;
		for (; r !== void 0 && !a.has(r);) {
			a.add(r), t.push(r);
			let e = (i.get(r) ?? []).filter((e) => e !== n && !a.has(e));
			n = r, r = e[0];
		}
		o.push(t);
	}
	return o;
}
function Fr(t) {
	let n = [], r = -1;
	for (let i of Pr(t)) {
		let a = new e.Box3();
		for (let n of i) a.expandByPoint(new e.Vector3(t.positions[n * 3], t.positions[n * 3 + 1], t.positions[n * 3 + 2]));
		let o = a.getSize(new e.Vector3()), s = o.x + o.y + o.z;
		s > r && (r = s, n = i);
	}
	return n;
}
var z = (t, n, r = new e.Vector3()) => r.set(t[n * 3], t[n * 3 + 1], t[n * 3 + 2]);
function Ir(t, n, r) {
	let i = n.map((n) => z(t, n, new e.Vector3())), a = (e) => e.clone().sub(r.center).dot(r.up), o = 0;
	for (let e = 1; e < i.length; e++) a(i[e]) > a(i[o]) && (o = e);
	let s = [...i.slice(o), ...i.slice(0, o)], c = Math.max(1, Math.floor(s.length / 4)), l = (e) => e.reduce((e, t) => e + t.clone().sub(r.center).dot(r.across), 0) / e.length;
	return l(s.slice(1, c + 1)) < l(s.slice(-c)) && (s = [s[0], ...s.slice(1).reverse()]), s;
}
function Lr(t, n) {
	let r = [], i = n.points.length;
	for (let e = 0; e < i; e++) {
		let t = n.points[e], a = n.points[(e + 1) % i], o = Math.max(1, Math.ceil(t.distanceTo(a) / Ar));
		for (let i = 0; i < o; i++) r.push({
			p: t.clone().lerp(a, i / o),
			missing: e === n.gap && i > 0
		});
	}
	let a = r.length, o = Math.max(2, Math.ceil(jr / Ar)), s = (t, n) => {
		let i = r[t % a].p, o = r[(t + n) % a].p, s = new e.Vector3().subVectors(o, i), c = new e.Vector3(), l = s.lengthSq() || 1, u = 0;
		for (let e = 1; e < n; e++) {
			let { p: n } = r[(t + e) % a], o = Math.min(1, Math.max(0, c.subVectors(n, i).dot(s) / l));
			u = Math.max(u, c.copy(i).addScaledVector(s, o).distanceToSquared(n));
		}
		return u;
	}, c = t.points.length, l = [], u = [];
	for (let e = 0; e < c; e++) l.push(new Float64Array(a).fill(Infinity)), u.push(new Int32Array(a).fill(-1));
	l[0][0] = t.points[0].distanceToSquared(r[0].p);
	for (let e = 1; e < c; e++) {
		let n = t.points[e], i = e - 1 === t.gap;
		for (let t = 0; t < a; t++) {
			let c = l[e - 1][t];
			if (Number.isFinite(c)) for (let d = 1; (i || d <= o) && t + d < a; d++) {
				let a = c + n.distanceToSquared(r[t + d].p) + (i ? 0 : Mr * s(t, d));
				a < l[e][t + d] && (l[e][t + d] = a, u[e][t + d] = t);
			}
		}
	}
	let d = -1, f = Infinity;
	for (let e = 0; e < a; e++) {
		let t = l[c - 1][e];
		if (!Number.isFinite(t) || a - e > o) continue;
		let n = t + Mr * s(e, a - e);
		n < f && (f = n, d = e);
	}
	if (d < 0) return t.points.map(() => null);
	let p = Array(c);
	for (let e = c - 1, t = d; e >= 0; t = u[e][t], e--) p[e] = t;
	return p.map((e) => r[e].missing ? null : r[e].p.clone());
}
function Rr(t) {
	let n = Nr(t.positions), r = [];
	for (let i = 0; i + 2 < t.triangles.length; i += 3) {
		let a = [
			0,
			1,
			2
		].map((e) => n[t.triangles[i + e]]), o = new e.Triangle(...a.map((e) => z(t.positions, e)));
		if (o.getArea() < 1e-12) continue;
		let s = o.getMidpoint(new e.Vector3());
		r.push({
			t: o,
			ids: a,
			center: s,
			radius: Math.max(s.distanceTo(o.a), s.distanceTo(o.b), s.distanceTo(o.c))
		});
	}
	let i = new e.Vector3(), a = new e.Vector3();
	return (t) => {
		let n = null, o = Infinity, s = new e.Vector3();
		for (let e of r) {
			if (e.center.distanceTo(t) - e.radius >= o) continue;
			let r = e.t.closestPointToPoint(t, i).distanceTo(t);
			r < o && (o = r, n = e, s.copy(i));
		}
		if (!n) return null;
		n.t.getBarycoord(s, a);
		let c = n.ids.filter((e, t) => a.getComponent(t) > 1e-4);
		return {
			point: s,
			distance: o,
			normal: n.t.getNormal(new e.Vector3()),
			corners: c
		};
	};
}
function zr(e, t, n) {
	let r = new Set(t);
	for (let t of Pr(e)) {
		if (t.some((e) => r.has(e))) continue;
		let i = t.map((t) => z(e.positions, t)), a = i.map((e) => e.clone().sub(n.center).dot(n.front));
		if (!(Math.min(...a) > 0 || Math.max(...a) < 0) && i.some((e) => e.clone().sub(n.center).dot(n.up) < yr)) return i;
	}
	return null;
}
function Br(t, n, r, i) {
	let a = [], o = [];
	for (let e = 0; e < n.length; e++) {
		if (!n[e]) continue;
		let s = z(t, e);
		s.clone().sub(r.center).dot(r.across) * i > 0 && (a.push(e), o.push(s));
	}
	if (!a.length) return {
		ids: a,
		points: o
	};
	let s = (e) => o.map((t) => t.getComponent(e)).sort((e, t) => e - t)[o.length >> 1], c = new e.Vector3(s(0), s(1), s(2)), l = o.map((e) => e.distanceTo(c) < Or);
	return {
		ids: a.filter((e, t) => l[t]),
		points: o.filter((e, t) => l[t])
	};
}
function Vr(e, t, n) {
	let r = new Set([-1, 1].flatMap((r) => Br(e.positions, t, n, r).ids)), i = [], a = [];
	for (let t = 0; t + 2 < e.triangles.length; t += 3) {
		let n = [
			e.triangles[t],
			e.triangles[t + 1],
			e.triangles[t + 2]
		];
		(n.every((e) => r.has(e)) ? i : a).push(...n);
	}
	let o = Nr(e.positions), s = new Set(i.map((e) => o[e])), c = [], l = /* @__PURE__ */ new Set();
	for (let e = 0; e < a.length; e += 3) {
		let t = a.slice(e, e + 3), n = t.filter((e) => s.has(o[e]));
		n.length && c.push(...t);
		for (let e of n) l.add(e);
	}
	return {
		ears: i,
		others: a,
		around: c,
		joint: l
	};
}
function Hr(t, n, r, i, a) {
	let o = t.slice();
	if (!n.ears || !i.ears) return o;
	let s = [
		a.across,
		a.up,
		a.front
	], c = (e, t) => {
		let n = e.map((e) => e.dot(t));
		return [Math.min(...n), Math.max(...n)];
	}, l = new e.Vector3();
	for (let e of [-1, 1]) {
		let u = Br(t, n.ears, a, e).points, d = Br(r, i.ears, a, e).points;
		if (!u.length || !d.length) continue;
		let f = s.map((e) => {
			let [t, n] = c(u, e), [r, i] = c(d, e), a = n > t ? Math.min(Dr, Math.max(1 / Dr, (i - r) / (n - t))) : 1;
			return {
				axis: e,
				from: (t + n) / 2,
				to: (r + i) / 2,
				scale: a
			};
		});
		for (let e = 0; e < t.length / 3; e++) {
			z(t, e, l);
			let n = Math.sqrt(Math.min(...u.map((e) => e.distanceToSquared(l))));
			if (n >= Er) continue;
			let r = 1 - n / Er, i = r * r * (3 - 2 * r), a = l.clone();
			for (let { axis: e, from: t, to: n, scale: r } of f) l.addScaledVector(e, i * (n + (a.dot(e) - t) * r - a.dot(e)));
			l.toArray(o, e * 3);
		}
	}
	return o;
}
function Ur(t, n, r, i, a = {}) {
	let o = Hr(t, a.face ?? {}, r.positions, a.donor ?? {}, i), s = {
		positions: o,
		triangles: n.triangles
	}, c = Fr(s), l = Fr(r);
	if (c.length < 3 || l.length < 3) return t;
	let u = Ir(s.positions, c, i), d = Ir(r.positions, l, i), f = zr(s, c, i), p = f ?? zr(r, l, i) ?? d.filter((e) => e.clone().sub(i.center).dot(i.up) < yr && u.some((t) => t.distanceTo(e) < br)), m = (e) => p.some((t) => t.distanceTo(e) < br), h = (e) => {
		let t = e.filter((e) => !m(e));
		return {
			points: t,
			gap: t.length < e.length ? e.findIndex(m) - 1 : -1
		};
	}, g = h(u), _ = Lr(g, h(d)), v = g.points.map((t, n) => ({
		p: t,
		move: _[n]?.sub(t) ?? new e.Vector3()
	}));
	for (let t of u) m(t) && v.push({
		p: t,
		move: new e.Vector3()
	});
	for (let t of f ?? []) v.push({
		p: t,
		move: new e.Vector3()
	});
	let y = o.slice(), b = new e.Vector3();
	for (let t = 0; t < o.length / 3; t++) {
		z(o, t, b);
		let n = v.map((e) => ({
			m: e,
			d2: e.p.distanceToSquared(b)
		})).sort((e, t) => e.d2 - t.d2).slice(0, kr), r = Math.sqrt(n[0].d2);
		if (r >= vr || n[0].d2 < 1e-12 && n[0].m.move.lengthSq() === 0) continue;
		let i = 1 - r / vr, a = i * i * (3 - 2 * i), s = new e.Vector3(), c = 0;
		for (let { m: e, d2: t } of n) {
			let n = 1 / (t + 1e-8);
			s.addScaledVector(e.move, n), c += n;
		}
		b.addScaledVector(s, a / c).toArray(y, t * 3);
	}
	let x = /* @__PURE__ */ new Map(), S = a.donor?.island, C = a.face?.island, w = Array.from(r.triangles), T = Rr({
		positions: r.positions,
		triangles: S ? w.filter((e, t) => [
			0,
			1,
			2
		].every((e) => S[w[t - t % 3 + e]])) : w
	}), E = c.map((e) => z(y, e)), D = Nr(o);
	for (let e of new Set(Array.from(s.triangles))) {
		if (C && !C[e]) continue;
		z(y, D[e], b);
		let t = Math.sqrt(Math.min(...E.map((e) => e.distanceToSquared(b)))), n = p.length ? Math.sqrt(Math.min(...p.map((e) => e.distanceToSquared(b)))) : Infinity;
		if (t >= wr[1] || n < br) continue;
		let r = T(b);
		if (!r || r.distance > Tr) continue;
		let i = Math.min(1, (wr[1] - t) / (wr[1] - wr[0])) * Math.min(1, n / vr * 4);
		b.lerp(r.point, i * i * (3 - 2 * i)), x.set(D[e], b.clone());
	}
	for (let e = 0; e < D.length; e++) x.get(D[e])?.toArray(y, e * 3);
	return y;
}
function Wr(t, n) {
	let r = n.map((r, i) => new e.Line3(z(t, r), z(t, n[(i + 1) % n.length]))), i = new e.Vector3();
	return (e) => r.some((t) => t.closestPointToPoint(e, !0, i).distanceTo(e) < Cr);
}
function Gr(t, n, r) {
	let i = [], a = (t, n) => new e.Triangle(z(t, n[0]), z(t, n[1]), z(t, n[2])).getNormal(new e.Vector3());
	for (let e = 0; e + 2 < r.length; e += 3) {
		let o = [
			r[e],
			r[e + 1],
			r[e + 2]
		];
		a(t, o).dot(a(n, o)) >= 0 && i.push(...o);
	}
	return i;
}
function Kr(t, n, r = t) {
	let i = Nr(t.positions), a = Fr(r).map((e) => i[e]), o = new Set(a), s = (e, t) => `${e[t]},${e[t + 1]},${e[t + 2]}`, c = /* @__PURE__ */ new Set();
	for (let e = 0; e + 2 < t.triangles.length; e += 3) c.add(s(t.triangles, e));
	for (let e = 0; e + 2 < r.triangles.length; e += 3) if (!c.has(s(r.triangles, e))) for (let t = 0; t < 3; t++) o.add(i[r.triangles[e + t]]);
	let l = Rr(t), u = n.positions.slice(), d = Nr(n.positions), f = new Set(Fr(n)), p = Wr(t.positions, a), m = /* @__PURE__ */ new Map(), h = (e) => {
		if (m.has(e)) return m.get(e);
		let t = z(n.positions, e), r = l(t), i = !!r && r.corners.length < 3 && r.corners.every((e) => o.has(e)), a = !!r && r.distance > Sr && (i || f.has(d[e]) && p(r.point));
		return r && !a && r.point.addScaledVector(r.normal, i ? 0 : -2e-4).toArray(u, e * 3), m.set(e, a), a;
	}, g = (t) => {
		let [r, i, a] = t.map((e) => z(n.positions, e)), s = l(new e.Vector3().add(r).add(i).add(a).divideScalar(3));
		return !!s && s.distance > xr && s.corners.length < 3 && s.corners.every((e) => o.has(e));
	}, _ = [];
	for (let e = 0; e + 2 < n.triangles.length; e += 3) {
		let t = [
			n.triangles[e],
			n.triangles[e + 1],
			n.triangles[e + 2]
		];
		(t.map(h).some(Boolean) || g(t)) && _.push(...t);
	}
	return {
		positions: u,
		triangles: _
	};
}
//#endregion
//#region src/original/skinRecolor.ts
var qr = 5, Jr = 9;
function Yr(e) {
	let t = Number.parseInt(e.replace(/^#/, "").slice(0, 6), 16), n = /* @__PURE__ */ new Float32Array(3);
	return _n(t >> 16 & 255, t >> 8 & 255, t & 255, n, 0), [
		n[0],
		n[1],
		n[2]
	];
}
function Xr(e, t, n) {
	let r = [
		t.default,
		t.shadow1,
		t.shadow2
	].map(Yr), i = [
		n.default,
		n.shadow1,
		n.shadow2
	].map(Yr), a = e.data.slice(), o = /* @__PURE__ */ new Float32Array(3), s = /* @__PURE__ */ new Uint8Array(3);
	for (let t = 0; t < e.width * e.height; t++) {
		_n(e.data[t * 4], e.data[t * 4 + 1], e.data[t * 4 + 2], o, 0);
		let n = Infinity, c = 0, l = 0;
		for (let e = 0; e < 2; e++) {
			let t = r[e], i = r[e + 1], a = [
				i[0] - t[0],
				i[1] - t[1],
				i[2] - t[2]
			], s = a[0] * a[0] + a[1] * a[1] + a[2] * a[2] || 1, u = Math.min(1, Math.max(0, ((o[0] - t[0]) * a[0] + (o[1] - t[1]) * a[1] + (o[2] - t[2]) * a[2]) / s)), d = Math.hypot(o[0] - (t[0] + u * a[0]), o[1] - (t[1] + u * a[1]), o[2] - (t[2] + u * a[2]));
			d < n && (n = d, c = e, l = u);
		}
		if (n >= Jr) continue;
		let u = Math.min(1, (Jr - n) / (Jr - qr)), d = r[c], f = r[c + 1], p = i[c], m = i[c + 1], h = [
			0,
			1,
			2
		].map((e) => p[e] + l * (m[e] - p[e]) - (d[e] + l * (f[e] - d[e])));
		vn(o[0] + h[0], o[1] + h[1], o[2] + h[2], s, 0);
		for (let n = 0; n < 3; n++) a[t * 4 + n] = Math.round(e.data[t * 4 + n] + u * (s[n] - e.data[t * 4 + n]));
	}
	return a;
}
//#endregion
//#region src/original/faceHairShadow.ts
var B = 720, Zr = 5e-4, Qr = 50 * Math.PI / 180, $r = 75 * Math.PI / 180, ei = -.0015, ti = .0015, ni = 5e-4, ri = .002, ii = 3, ai = 2;
function oi(e, t) {
	let n = [
		[],
		[],
		[]
	];
	for (let r = 0; r < t.length; r++) if (t[r]) for (let t = 0; t < 3; t++) n[t].push(e.data[r * 4 + t]);
	if (n[0].length === 0) throw Error("no texel to take a colour from");
	return n.map((e) => e.sort((e, t) => e - t)[e.length >> 1]);
}
function si(e, t, n, r, i, a, o) {
	for (let s = 0; s + 2 < r.length; s += 3) {
		let c = r[s], l = r[s + 1], u = r[s + 2], d = n[c * 2] * e, f = n[c * 2 + 1] * t, p = n[l * 2] * e, m = n[l * 2 + 1] * t, h = n[u * 2] * e, g = n[u * 2 + 1] * t, _ = (p - d) * (g - f) - (m - f) * (h - d);
		if (_ === 0) continue;
		let v = Math.max(0, Math.floor(Math.min(d, p, h))), y = Math.min(e - 1, Math.ceil(Math.max(d, p, h))), b = Math.max(0, Math.floor(Math.min(f, m, g))), x = Math.min(t - 1, Math.ceil(Math.max(f, m, g)));
		for (let t = b; t <= x; t++) for (let n = v; n <= y; n++) {
			let r = n + .5, s = t + .5, v = ((p - r) * (g - s) - (m - s) * (h - r)) / _, y = ((h - r) * (f - s) - (g - s) * (d - r)) / _, b = 1 - v - y;
			if (v < 0 || y < 0 || b < 0) continue;
			let x = t * e + n;
			o[x] = 1;
			for (let e = 0; e < 3; e++) a[x * 3 + e] = v * i[c * 3 + e] + y * i[l * 3 + e] + b * i[u * 3 + e];
		}
	}
}
function ci(t, n, r, i, a = new e.Vector3()) {
	a.set(n, r, i).sub(t.center);
	let o = a.dot(t.up), s = a.dot(t.across), c = a.dot(t.front);
	return {
		angle: Math.atan2(s, c),
		h: o,
		r: Math.hypot(s, c)
	};
}
function li(t, n, r, i, a) {
	let o = new Float32Array(B * a), s = new e.Vector3(), c = (e) => {
		let r = ci(t, n[e * 3], n[e * 3 + 1], n[e * 3 + 2], s);
		return {
			x: (r.angle + Math.PI) / (2 * Math.PI) * B,
			y: (r.h - i) / Zr,
			r: r.r
		};
	};
	for (let e = 0; e + 2 < r.length; e += 3) {
		let t = c(r[e]), n = c(r[e + 1]), i = c(r[e + 2]);
		if (Math.max(t.x, n.x, i.x) - Math.min(t.x, n.x, i.x) > B / 2) continue;
		let s = (n.x - t.x) * (i.y - t.y) - (n.y - t.y) * (i.x - t.x), l = Math.max(0, Math.floor(Math.min(t.x, n.x, i.x))), u = Math.min(B - 1, Math.ceil(Math.max(t.x, n.x, i.x))), d = Math.max(0, Math.floor(Math.min(t.y, n.y, i.y))), f = Math.min(a - 1, Math.ceil(Math.max(t.y, n.y, i.y)));
		for (let e = d; e <= f; e++) for (let r = l; r <= u; r++) {
			let a;
			if (Math.abs(s) < 1e-9) a = Math.max(t.r, n.r, i.r);
			else {
				let o = r + .5, c = e + .5, l = ((n.x - o) * (i.y - c) - (n.y - c) * (i.x - o)) / s, u = ((i.x - o) * (t.y - c) - (i.y - c) * (t.x - o)) / s, d = 1 - l - u;
				if (l < -.5 || u < -.5 || d < -.5) continue;
				a = Math.max(0, l) * t.r + Math.max(0, u) * n.r + Math.max(0, d) * i.r;
			}
			let c = e * B + r;
			a > o[c] && (o[c] = a);
		}
	}
	return o;
}
function ui(t) {
	let { color: n, shadow: r, skin: i, frame: a, faceAt: o, region: s, hairMap: c, h0: l, rows: u } = t, d = n.data.slice(), f = new e.Vector3(), p = (e) => {
		let t = 0, a = 0;
		for (let o = 0; o < 3; o++) {
			let s = r.data[e * 4 + o] - i[o];
			t += (n.data[e * 4 + o] - i[o]) * s, a += s * s;
		}
		return a < 1 ? 0 : Math.min(1, Math.max(0, t / a));
	}, m = [];
	for (let e = 0; e < s.length; e++) s[e] && m.push({
		i: e,
		...ci(a, o[e * 3], o[e * 3 + 1], o[e * 3 + 2], f)
	});
	if (m.length === 0) return d;
	let h = m.filter((e) => Math.abs(e.angle) < Qr), g = h.length ? Math.min(...h.map((e) => e.h)) : 0, _ = h.length ? Math.max(...h.map((e) => e.h)) : 0, v = Math.max(1, Math.ceil((_ - g) / .001) + 1), y = Array.from({ length: v }, () => []);
	for (let e of h) y[Math.floor((e.h - g) / .001)].push(p(e.i));
	let b = y.map((e) => e.length ? e.sort((e, t) => e - t)[Math.floor(e.length * .9)] : NaN), x = b.map((e, t) => {
		let n = [
			b[t - 1],
			b[t],
			b[t + 1]
		].filter((e) => e !== void 0 && Number.isFinite(e));
		return n.length ? n.reduce((e, t) => e + t, 0) / n.length : 0;
	}), S = (e) => e < g || e > _ || !h.length ? 0 : x[Math.floor((e - g) / .001)], C = (e) => Math.min(B - 1, Math.max(0, Math.floor((e + Math.PI) / (2 * Math.PI) * B))), w = new Float32Array(B * u);
	for (let e of m) {
		let t = Math.floor((e.h - l) / Zr);
		if (t < 0 || t >= u) continue;
		let n = t * B + C(e.angle);
		e.r > w[n] && (w[n] = e.r);
	}
	let T = new Float64Array(B).fill(NaN), E = Math.ceil(ri / Zr);
	for (let e = 0; e < B; e++) {
		let t = Infinity, n = !1;
		for (let r = 0; r < u; r++) {
			let i = w[r * B + e];
			if (!i || (n = !0, c[r * B + e] < i + ni)) continue;
			let a = !0;
			for (let t = 1; t <= E && r + t < u; t++) {
				let n = w[(r + t) * B + e];
				if (n && c[(r + t) * B + e] < n + ni) {
					a = !1;
					break;
				}
			}
			if (a) {
				t = l + r * Zr;
				break;
			}
		}
		n && (T[e] = t);
	}
	let D = _ + ei + ti, O = Array.from(T, (e) => Number.isNaN(e) ? NaN : Math.min(e, D)), k = O.map((e, t) => {
		if (Number.isNaN(e)) return e;
		let n = [];
		for (let e = -4; e <= 4; e++) {
			let r = O[t + e];
			r !== void 0 && !Number.isNaN(r) && n.push(r);
		}
		return n.sort((e, t) => e - t), n[n.length >> 1];
	}), ee = k.map((e, t) => {
		if (Number.isNaN(e)) return e;
		let n = 0, r = 0;
		for (let e = -3 * ii; e <= 3 * ii; e++) {
			let i = k[t + e];
			if (i === void 0 || Number.isNaN(i)) continue;
			let a = Math.exp(-(e * e) / (2 * ii * ii));
			n += a * i, r += a;
		}
		return n / r;
	}), te = new Float32Array(s.length);
	for (let e of m) {
		let t = Math.min(1, Math.max(0, (Math.abs(e.angle) - Qr) / ($r - Qr))), n = ee[C(e.angle)];
		if (Number.isNaN(n) || t >= 1) continue;
		let r = Math.min(1, Math.max(0, (e.h - (n - ei)) / ti + .5));
		te[e.i] = r * r * (3 - 2 * r) * S(e.h) * (1 - t);
	}
	let { width: ne, height: re } = n, ie = (e, t, n) => {
		let r = new Float32Array(e.length);
		for (let i of m) {
			let a = i.i % ne, o = (i.i - a) / ne, c = 0, l = 0;
			for (let r = -2; r <= ai; r++) {
				let i = a + r * t, u = o + r * n;
				if (i < 0 || u < 0 || i >= ne || u >= re) continue;
				let d = u * ne + i;
				s[d] && (c += e[d], l++);
			}
			r[i.i] = l ? c / l : e[i.i];
		}
		return r;
	}, A = ie(ie(te, 1, 0), 0, 1);
	for (let e of m) {
		let t = A[e.i];
		for (let n = 0; n < 3; n++) d[e.i * 4 + n] = Math.round(i[n] + t * (r.data[e.i * 4 + n] - i[n]));
	}
	return d;
}
var di = (e, t) => Math.max(1, Math.ceil((t - e) / Zr)), fi = "borrowed-hair:", pi = "borrowed-body:", mi = ["_MainTex", "_ShadowTex"], hi = .008, gi = .012, _i = [.006, .015], vi = /* @__PURE__ */ new WeakMap(), yi = (e) => e.startsWith(fi), bi = (e) => e.startsWith(pi);
function V(e, t) {
	if (!e) throw Error(t);
}
var xi = (e) => -e;
async function Si(e, t, n, r, i = null, a = null) {
	let o = t.role;
	V(o, "a borrowed part needs the part set's role"), V(r !== o.characterId, "a character cannot borrow its own parts");
	let s = await e.roleIndex(r, a ?? await e.characterUnit(r)), c = i ?? (n === "hair" ? s.role.hairCostume3dId : n === "body" ? s.role.bodyCostume3dId : null);
	V(c != null, `character ${r}: a borrowed head needs its costume3dId`);
	let l = xi(c), u = t.registry.find((e) => e.partType === n && e.costume3dId === l);
	if (u) return u;
	let d = s.registry.find((e) => e.partType === n && e.costume3dId === c);
	V(d?.bundlePath, `character ${r} has no ${n} ${c}`), n === "head" && V(d.headCostume3dAssetbundleType?.toLowerCase() === "head_and_hair", `head ${c} of character ${r} is not a complete head (head_and_hair)`);
	let f = t.registry.find((e) => e.partType === "hair" && e.costume3dId === o.hairCostume3dId);
	V(f?.bundlePath, `role ${o.characterId} has no default hair bundle`);
	let p = vi.get(t) ?? /* @__PURE__ */ new Map();
	vi.set(t, p);
	let m = n === "body" ? pi : fi, h = (e) => `${m}${o.characterId}:${r}:${e}`, g = n === "body" && s.role.skinColors && o.skinColors ? {
		from: s.role.skinColors,
		to: o.skinColors
	} : null;
	p.set(h(d.packagePath), {
		source: d,
		palette: f,
		roleCharacterId: o.characterId,
		skin: g
	});
	let _ = d.headTypeVariants ? Object.fromEntries(Object.entries(d.headTypeVariants).flatMap(([e, t]) => t ? (p.set(h(t.packagePath), {
		source: {
			...d,
			bundlePath: t.bundlePath,
			packagePath: t.packagePath
		},
		palette: f,
		roleCharacterId: o.characterId
	}), [[e, {
		bundlePath: t.bundlePath,
		packagePath: h(t.packagePath)
	}]]) : [])) : null, v = {
		...d,
		characterId: o.characterId,
		unit: o.unit,
		costume3dId: l,
		packagePath: h(d.packagePath),
		headTypeVariants: _
	};
	return t.registry = [...t.registry, v], v;
}
async function Ci(e, t, n) {
	let r = vi.get(t)?.get(n.packagePath);
	V(r, `no source for borrowed body ${n.packagePath}`);
	let i = await e.build(r.source), a = r.skin, o = i.materialSlots ?? [], s = /* @__PURE__ */ new Map(), c = [i.textures], l = a ? o.map((e) => ({
		...e,
		rawMaterial: {
			...e.rawMaterial,
			textureProperties: e.rawMaterial.textureProperties.map((e) => {
				if (!e.uri || !mi.includes(e.name)) return e;
				let t = s.get(e.uri);
				if (!t) {
					let n = e.uri;
					t = `original:skin/${r.roleCharacterId}/${n.slice(9)}`;
					let i = mn().payload(n);
					V(i, `borrowed body texture ${n} was not delivered`), c.push(mn().define(t, i.width * i.height * 4, async () => Fi(Xr({
						width: i.width,
						height: i.height,
						data: await un(i)
					}, a.from, a.to), i.width, i.height, `${i.name} (skin)`))), s.set(n, t);
				}
				return {
					...e,
					uri: t,
					textureKey: `${e.textureKey ?? ""}#skin/${r.roleCharacterId}`
				};
			})
		}
	})) : o;
	return {
		...i,
		textures: c,
		materialSlots: l,
		packagePath: n.packagePath,
		part: {
			...i.part,
			costume3dId: n.costume3dId,
			characterId: n.characterId,
			unit: n.unit ?? null
		}
	};
}
var wi = "_ValueTex";
function Ti(e) {
	let t = e.nativeMeshes?.meshes ?? [], n = t.filter((e) => e.meshName === "Hair"), r = n.length ? n : t, i = new Set(r.flatMap((e) => e.submeshes.map((t) => `${e.meshName}|${t.materialKey}`))), a = (e.materialSlots ?? []).filter((e) => i.has(`${e.meshName}|${e.materialKey}`)), o = {};
	for (let e of [...mi, wi]) {
		let t = a.flatMap((e) => e.rawMaterial.textureProperties).find((t) => t.name === e && t.uri)?.uri;
		t && (o[e] = t);
	}
	return {
		meshes: r,
		uris: o
	};
}
function Ei(e, t, n) {
	let r = new Uint8Array(e * t);
	for (let i of n.meshes) for (let { indices: n } of i.submeshes) bn(e, t, i.uv0, n, r);
	return r;
}
function Di(e, t, n, r) {
	if (!e) return null;
	let i = new Uint8Array(n * r);
	for (let a of e.submeshes) t.has(a.materialKey) && bn(n, r, e.uv0, a.indices, i);
	return Hi(i, n, r);
}
function Oi(t, n, r, i) {
	let a = n && Li(n);
	if (!a) return null;
	let o = Ri(a), s = new Uint8Array(r * i), c = new Float32Array(s.length * 3), l = new e.Vector3(), u = Infinity, d = -Infinity;
	for (let e of t) {
		let t = Zi(e);
		if (!t) return null;
		for (let e = 0; e < t.length; e += 3) {
			l.fromArray(t, e), t[e] = l.dot(o.across);
			let n = t[e + 1] = l.dot(o.up);
			u = Math.min(u, n), d = Math.max(d, n);
		}
		for (let n of e.submeshes) si(r, i, e.uv0, n.indices, t, c, s);
	}
	return d > u ? {
		mask: s,
		across: (e) => c[e * 3],
		lengthAt: (e) => (d - c[e * 3 + 1]) / (d - u)
	} : null;
}
function ki(e, t, n, r) {
	let i = En(e, Ei(e.width, e.height, n), t), a = Nn(e, i);
	V(a, "the wearer's hair covers no texel");
	let o = {
		all: a,
		left: null,
		right: null,
		root: null,
		tip: null
	}, s = Oi(n.meshes, r, 256, 256);
	if (!s) return o;
	let c = new Uint8Array(256 * 256 * 4), l = Array.from({ length: 4 }, () => new Uint8Array(256 * 256));
	for (let t = 0; t < s.mask.length; t++) {
		if (!s.mask[t]) continue;
		let n = Math.floor((t % 256 + .5) * e.width / 256), r = Math.floor((Math.floor(t / 256) + .5) * e.height / 256) * e.width + n;
		for (let n = 0; n < 3; n++) c[t * 4 + n] = e.data[r * 4 + n];
		let a = s.across(t), o = s.lengthAt(t);
		Math.abs(a) > .015 && o < .55 && (l[a < 0 ? 0 : 1][t] = i[r]), (o < .3 || o > .75) && (l[o < .3 ? 2 : 3][t] = i[r]);
	}
	let [u, d, f, p] = l.map((e) => e.reduce((e, t) => e + +!!t, 0) >= 400 ? Nn({
		width: 256,
		height: 256,
		data: c
	}, e) : null);
	return {
		all: a,
		left: u,
		right: d,
		root: f,
		tip: p
	};
}
function Ai(t, n) {
	let r = n && Li(n), i = Zi(t);
	if (!r || !i || t.submeshes.length !== 1) return null;
	let { across: a } = Ri(r), o = t.submeshes[0], s = new e.Vector3(), c = (e) => s.fromArray(i, o.indices[e] * 3).dot(a), l = [], u = [];
	for (let e = 0; e < o.indices.length; e += 3) (c(e) + c(e + 1) + c(e + 2) < 0 ? l : u).push(o.indices[e], o.indices[e + 1], o.indices[e + 2]);
	return !l.length || !u.length ? null : [l, u].map((e, t) => ({
		...o,
		indices: new Uint32Array(e),
		slotIndex: t,
		start: t ? l.length : 0,
		count: e.length,
		materialKey: t ? o.materialKey + "#right" : o.materialKey
	}));
}
var ji = .0012;
function Mi(e, t, n, r, i, a) {
	let { width: o, height: s } = n, c = Oi(r, i, o, s);
	if (!c) return null;
	let l = new Uint8Array(o * s);
	a === 1 && l.fill(255);
	for (let e = 0; e < l.length; e++) {
		if (!c.mask[e]) continue;
		let t = a === void 0 ? (c.lengthAt(e) - .3) / .6 : .5 + c.across(e) / ji;
		l[e] = Math.round(255 * Math.min(1, Math.max(0, t)));
	}
	for (let e = 0; e < l.length; e++) {
		if (c.mask[e]) continue;
		let t = e % o;
		for (let n = -1; n <= 1; n++) for (let r = -1; r <= 1; r++) {
			let i = e + n * o + r;
			t + r >= 0 && t + r < o && c.mask[i] && (l[e] = l[i]);
		}
	}
	return Xn(e, t, l);
}
async function Ni(e) {
	let t = mn().payload(e);
	V(t, `borrowed hair texture ${e} was not delivered`);
	let { width: n, height: r, name: i } = t;
	return {
		width: n,
		height: r,
		name: i,
		data: await un(t)
	};
}
async function Pi(e, t, n, r, i, a, o, s, c) {
	let l = await Ni(e), { width: u, height: d } = l, f = _r(await c(e, l), u, d), p = Ei(u, d, t), m = $n(p, u, d);
	if (f) for (let e = 0; e < p.length; e++) f[e] && (p[e] = 0);
	let h = s && i.root && i.tip ? Mi(i.root, i.tip, l, t.meshes, n.donor.face) : null, g = o && i.left && i.right ? o.map((e, r) => {
		let a = [{
			...t.meshes[0],
			submeshes: [e]
		}];
		return Mi(i.left, i.right, l, a, n.donor.face, r) ?? (r ? i.right : i.left);
	}) : [h ?? i.all], _ = Di(n.donor.face, n.donor.keys, u, d), v = Di(n.role.face, n.role.keys, r.width, r.height), y = _ ? Yn(l, _) : null, b = v ? Yn(r, v) : null, x = Ln(l, En(l, p, a), m);
	V(x, "the borrowed hair covers no texel");
	let S = Qn(l, x, g, y && b ? {
		from: y,
		to: b
	} : null, m);
	if (f) {
		for (let e of S) for (let t = 0; t < f.length; t++) if (f[t]) for (let n = 0; n < 3; n++) e[t * 4 + n] = l.data[t * 4 + n];
	}
	return S.map((e) => Fi(e, u, d, `${l.name} (recoloured)`));
}
function Fi(t, n, r, i) {
	let a = new e.DataTexture(t, n, r, e.RGBAFormat, e.UnsignedByteType);
	return a.name = i, a.flipY = !1, a.generateMipmaps = !1, a.colorSpace = e.NoColorSpace, a.needsUpdate = !0, a;
}
function Ii(t) {
	let n = (t.bonePaths ?? []).findIndex((e) => e === "Head" || e.endsWith("/Head")), r = t.boneInverseBindMatrices;
	return n < 0 || !r || r.length < (n + 1) * 16 ? null : new e.Matrix4().fromArray(Array.from({ length: 16 }, (e, t) => r[n * 16 + t]));
}
function Li(t) {
	let n = Ii(t), r = t.positions;
	if (!n || !r || r.length < 3) return null;
	let i = [
		[],
		[],
		[]
	], a = new e.Vector3();
	for (let e = 0; e + 2 < r.length; e += 3) a.set(r[e], r[e + 1], r[e + 2]).applyMatrix4(n), i[0].push(a.x), i[1].push(a.y), i[2].push(a.z);
	return i.map((e) => (e.sort((e, t) => e - t), [e[Math.floor(e.length * .005)], e[Math.floor(e.length * .995)]]));
}
function Ri(t) {
	let n = (e) => Math.abs(t[e][0] + t[e][1]) / (t[e][1] - t[e][0]), r = [
		0,
		1,
		2
	].reduce((e, t) => n(t) < n(e) ? t : e, 0), [i, a] = [
		0,
		1,
		2
	].filter((e) => e !== r), o = (e) => t[e][1] - t[e][0], s = o(i) >= o(a) ? i : a, c = s === i ? a : i, l = (e) => Math.abs(t[e][0]) > Math.abs(t[e][1]) ? -1 : 1, u = (t, n) => new e.Vector3().setComponent(t, n), d = l(s) < 0 ? t[s][0] : t[s][1];
	return {
		center: u(s, 1).multiplyScalar(d / 2),
		up: u(s, l(s)),
		across: u(r, 1),
		front: u(c, l(c))
	};
}
function zi(t, n, r, i, a = null) {
	let o = Rr(r), s = new e.Vector3(), c = [], l = /* @__PURE__ */ new Map();
	for (let t of Ji(n.triangles)) if (!(a && t.some((e) => !a[e]))) for (let [r, i] of [
		[t[0], t[0]],
		[t[1], t[1]],
		[t[2], t[2]],
		[t[0], t[1]],
		[t[1], t[2]],
		[t[2], t[0]]
	]) {
		let t = r < i ? `${r},${i}` : `${i},${r}`;
		l.has(t) || l.set(t, new e.Vector3().fromArray(n.positions, r * 3).add(s.fromArray(n.positions, i * 3)).multiplyScalar(.5));
	}
	for (let e of l.values()) {
		let t = o(e);
		if (!t || t.corners.length < 3) continue;
		let n = Math.max(-.012, Math.min(gi, s.subVectors(e, t.point).dot(t.normal)));
		Math.abs(n) > 1e-4 && c.push({
			p: n > 0 ? e : t.point,
			push: n
		});
	}
	let u = t.slice();
	if (!c.length) return u;
	let d = Fr(r).map((t) => new e.Vector3().fromArray(r.positions, t * 3));
	for (let e = 0; e + 2 < u.length; e += 3) {
		s.fromArray(t, e);
		let n = 0, r = 0;
		for (let { p: e, push: t } of c) {
			let i = e.distanceToSquared(s);
			if (i >= 16 * hi * hi) continue;
			let a = t > 0 ? Math.sqrt(i) : Math.max(0, Math.sqrt(i) - hi), o = t * Math.exp(-(a * a) / (2 * hi * hi));
			n = Math.max(n, o), r = Math.min(r, o);
		}
		let a = n + r;
		if (!a) continue;
		let o = Math.sqrt(Math.min(...d.map((e) => e.distanceToSquared(s))));
		a *= Math.min(1, Math.max(0, (o - _i[0]) / (_i[1] - _i[0])));
		let l = s.distanceTo(i);
		l > 0 && s.sub(i).multiplyScalar((l + a) / l).add(i), s.toArray(u, e);
	}
	return u;
}
var Bi = (e) => /^mtl_chr_\d+/.test(e.materialName ?? ""), Vi = (e) => /^mtl_chr_eye_/i.test(e.materialName ?? "");
function Hi(e, t, n) {
	let r = new Int32Array(e.length).fill(-1), i = -1, a = 0, o = 0, s = [];
	for (let c = 0; c < e.length; c++) {
		if (!e[c] || r[c] !== -1) continue;
		let l = o++, u = 0;
		for (r[c] = l, s.push(c); s.length;) {
			let i = s.pop();
			u++;
			let a = i % t, o = (i - a) / t;
			for (let c of [
				a > 0 ? i - 1 : -1,
				a < t - 1 ? i + 1 : -1,
				o > 0 ? i - t : -1,
				o < n - 1 ? i + t : -1
			]) c >= 0 && e[c] && r[c] === -1 && (r[c] = l, s.push(c));
		}
		u > a && (a = u, i = l);
	}
	let c = new Uint8Array(e.length);
	for (let t = 0; t < e.length; t++) r[t] === i && (c[t] = 1);
	return c;
}
function Ui(e, t) {
	let n = e.submeshes.filter((e) => t.has(e.materialKey));
	if (n.length === 0) return null;
	let r = new Uint8Array(256 * 256);
	for (let t of n) bn(256, 256, e.uv0, t.indices, r);
	let i = Hi(r, 256, 256), a = 256, o = -1, s = 256, c = -1;
	for (let e = 0; e < i.length; e++) {
		if (!i[e]) continue;
		let t = e % 256, n = (e - t) / 256;
		a = Math.min(a, t), o = Math.max(o, t), s = Math.min(s, n), c = Math.max(c, n);
	}
	if (o < 0) return null;
	let l = new Uint8Array(e.uv0.length / 2);
	for (let t of n) for (let n of Array.from(t.indices)) {
		let t = e.uv0[n * 2] * 256, r = e.uv0[n * 2 + 1] * 256;
		t >= a - 1 && t <= o + 2 && r >= s - 1 && r <= c + 2 && (l[n] = 1);
	}
	return l;
}
var Wi = {
	u: [.19, .28],
	v: [.87, 1]
};
function Gi(e, t) {
	let n = new Uint8Array(e.uv0.length / 2);
	for (let r of e.submeshes) if (t.has(r.materialKey)) for (let t of Array.from(r.indices)) {
		let r = e.uv0[t * 2], i = e.uv0[t * 2 + 1];
		r >= Wi.u[0] && r <= Wi.u[1] && i >= Wi.v[0] && i <= Wi.v[1] && (n[t] = 1);
	}
	return n;
}
function Ki(t, n) {
	let r = Ii(t).invert(), i = new Float32Array(n.length), a = new e.Vector3();
	for (let e = 0; e + 2 < i.length; e += 3) a.fromArray(n, e).applyMatrix4(r).toArray(i, e);
	return i;
}
function qi(t, n, r, i) {
	let a = t.submeshes.filter((e) => r.has(e.materialKey)).sort((e, t) => t.indices.length - e.indices.length)[0];
	if (!a) return t;
	let o = [.../* @__PURE__ */ new Set([...i.triangles, ...i.ears])], s = t.uv0.length / 2, c = new Map(o.map((e, t) => [e, s + t])), l = [...i.triangles, ...i.ears].map((e) => c.get(e)), u = [...new Set(i.around)], d = new Map(u.map((e, t) => [e, s + o.length * 2 + t])), f = [...i.triangles.map((e) => c.get(e) + o.length), ...i.around.map((e) => d.get(e))].reverse(), p = Ii(t).invert().multiply(Ii(n)), m = new e.Vector3(), h = Ki(t, i.positions), g = (n.bonePaths ?? []).map((e) => {
		let n = (t.bonePaths ?? []).indexOf(e);
		return n >= 0 ? n : (t.bonePaths ?? []).findIndex((e) => e === "Head" || e.endsWith("/Head"));
	}), _ = {}, v = n.uv0.length / 2;
	for (let e of [
		"positions",
		"normals",
		"tangents",
		"uv0",
		"uv1",
		"uv2",
		"colors",
		"skinIndices",
		"skinWeights"
	]) {
		let r = t[e];
		if (!r?.length) continue;
		let i = r.length / s, a = e === "positions" ? h : n[e], c = new r.constructor(r.length + (o.length * 2 + u.length) * i);
		c.set(r);
		let l = e === "normals" || e === "tangents";
		u.forEach((e, t) => {
			let n = r.length + (o.length * 2 + t) * i;
			for (let t = 0; t < i; t++) c[n + t] = l && t < 3 ? -r[e * i + t] : r[e * i + t];
		}), a && a.length === v * i && [...o, ...o].forEach((t, n) => {
			let s = r.length + n * i;
			for (let n = 0; n < i; n++) c[s + n] = e === "skinIndices" ? g[a[t * i + n]] ?? 0 : a[t * i + n];
			l && (m.fromArray(c, s).transformDirection(p), n >= o.length && m.negate(), m.toArray(c, s));
		}), _[e] = c;
	}
	let y = 0, b = t.submeshes.map((e) => {
		let t = e === a ? Uint32Array.from([
			...Array.from(e.indices),
			...l,
			...f
		]) : e.indices, n = {
			...e,
			indices: t,
			start: y,
			count: t.length
		};
		return y += t.length, n;
	});
	return {
		...t,
		..._,
		submeshes: b
	};
}
var Ji = (e) => Array.from({ length: Math.floor(e.length / 3) }, (t, n) => [
	e[n * 3],
	e[n * 3 + 1],
	e[n * 3 + 2]
]), Yi = (e) => Ji(e).map((e) => e.join());
function Xi(e, t, n, r) {
	let i = {
		face: e,
		fitted: (e) => e
	}, a = Zi(e), o = Zi(t), s = Li(t);
	if (!a || !o || !s) return i;
	let c = (e, t) => e.submeshes.filter((e) => t.has(e.materialKey)).flatMap((e) => Array.from(e.indices)), l = c(e, n), u = {
		positions: o,
		triangles: c(t, r)
	};
	if (!l.length || !u.triangles.length) return i;
	let d = Ri(s), f = Ui(e, n), p = {
		face: Gi(e, n),
		donor: Gi(t, r)
	}, m = Ur(a, {
		positions: a,
		triangles: l
	}, u, d, {
		face: {
			island: f,
			ears: p.face
		},
		donor: {
			island: Ui(t, r),
			ears: p.donor
		}
	}), h = Vr(u, p.donor, d), g = {
		positions: m,
		triangles: Gr(a, m, l)
	}, _ = h.ears.length ? Vr(g, p.face, d) : null, v = _?.others ?? g.triangles, y = {
		positions: m,
		triangles: v
	}, b = new Set(Yi(v)), x = e.submeshes.map((e) => {
		if (!n.has(e.materialKey)) return e;
		let t = Yi(e.indices);
		return {
			...e,
			indices: Uint32Array.from(e.indices).filter((e, n) => b.has(t[Math.floor(n / 3)]))
		};
	}), S = Kr(y, u, {
		positions: a,
		triangles: l
	});
	for (let e of [...h.ears, ...h.joint]) for (let t = e * 3; t < e * 3 + 3; t++) S.positions[t] = o[t];
	let C = new Set(Yi(h.ears)), w = new Map([...Ji(S.triangles), ...Ji(h.around)].map((e) => [e.join(), e])), T = {
		positions: S.positions,
		triangles: [...w].flatMap(([e, t]) => C.has(e) ? [] : t),
		ears: h.ears,
		around: _?.around ?? []
	};
	return {
		face: qi({
			...e,
			submeshes: x,
			positions: Ki(e, m)
		}, t, n, T),
		fitted: (e) => {
			let t = Zi(e);
			return t ? {
				...e,
				positions: Ki(e, zi(t, y, u, d.center, f))
			} : e;
		}
	};
}
function Zi(t) {
	let n = Ii(t), r = t.positions;
	if (!n || !r) return null;
	let i = new Float32Array(r.length), a = new e.Vector3();
	for (let e = 0; e + 2 < r.length; e += 3) a.set(r[e], r[e + 1], r[e + 2]).applyMatrix4(n), i[e] = a.x, i[e + 1] = a.y, i[e + 2] = a.z;
	return i;
}
async function Qi(t, n, r, i, a) {
	let { width: o, height: s, name: c, data: l } = t, u = n.data, d = Li(r), f = Zi(r);
	if (!d || !f || n.width !== o || n.height !== s) return Fi(l, o, s, c);
	let p = Ri(d), m = (t, n) => new e.Vector3(t[n * 3], t[n * 3 + 1], t[n * 3 + 2]).sub(p.center).dot(p.up), h = r.submeshes.filter((e) => a.eye.has(e.materialKey)).flatMap((e) => Array.from(e.indices));
	if (h.length === 0) return Fi(l, o, s, c);
	let g = Math.max(...h.map((e) => m(f, e))), _ = new Float32Array(o * s * 3), v = new Uint8Array(o * s);
	for (let e of r.submeshes) a.skin.has(e.materialKey) && si(o, s, r.uv0, e.indices, f, _, v);
	let y = new Uint8Array(o * s), b = new Uint8Array(o * s), x = Hi(v, o, s), S = g, C = g, w = new e.Vector3();
	for (let e = 0; e < v.length; e++) {
		if (!x[e]) continue;
		w.set(_[e * 3], _[e * 3 + 1], _[e * 3 + 2]).sub(p.center);
		let t = w.dot(p.up), n = Math.abs(Math.atan2(w.dot(p.across), w.dot(p.front)));
		t >= g || n >= Qr ? (y[e] = 1, S = Math.max(S, t), C = Math.min(C, t)) : t < g - .01 && n < Qr - .2 && (b[e] = 1);
	}
	let T = C - .01, E = di(T, S + .03), D = new Float32Array(E * 720);
	for (let e of i) {
		let t = Zi(e);
		if (!t) continue;
		let n = li(p, t, e.submeshes.flatMap((e) => Array.from(e.indices)), T, E);
		for (let e = 0; e < n.length; e++) n[e] > D[e] && (D[e] = n[e]);
	}
	let O = (e) => ({
		width: o,
		height: s,
		data: e
	});
	return Fi(ui({
		color: O(l),
		shadow: O(u),
		skin: oi(O(l), b),
		frame: p,
		faceAt: _,
		region: y,
		hairMap: D,
		h0: T,
		rows: E
	}), o, s, `${c} (hair shadow)`);
}
async function $i(e, t, n) {
	let r = vi.get(t)?.get(n.packagePath);
	V(r, `no source for borrowed hair ${n.packagePath}`);
	let [i, a] = await Promise.all([e.build(r.source), e.build(r.palette)]), o = Ti(i), s = Ti(a), c = /* @__PURE__ */ new Map(), l = [i.textures, a.textures], u = (e) => {
		let t = mn().payload(e);
		return t ? t.width * t.height * 4 : 0;
	}, d = (e) => (e.nativeMeshes?.meshes ?? []).find((e) => e.meshName === "Face"), f = (e) => new Set((e.materialSlots ?? []).filter((e) => e.meshName === "Face" && Bi(e)).map((e) => e.materialKey)), p = {
		donor: {
			face: d(i),
			keys: f(i)
		},
		role: {
			face: d(a),
			keys: f(a)
		}
	}, m = async (e) => e.uris[wi] ? Ni(e.uris[wi]) : null, [h, g] = await Promise.all([m(o), m(s)]), _ = await Promise.all(mi.map(async (e) => {
		let t = o.uris[e], n = s.uris[e];
		if (!n) return null;
		let r = await Ni(n);
		return {
			name: e,
			from: t,
			image: r,
			samples: ki(r, g, s, p.role.face)
		};
	})), v = _[0]?.from ? _[0].samples : null, y = _.every((e) => !e || e.samples.left && e.samples.right) && v?.left && v.right && Math.abs(v.left.main.L - v.right.main.L) > 24 && o.meshes.length === 1 && o.meshes[0].meshName === "Hair" ? Ai(o.meshes[0], p.donor.face) : null, b = !y && !!v?.root && !!v.tip && Math.hypot(v.root.main.a - v.tip.main.a, v.root.main.b - v.tip.main.b) > 24, x = o.uris._MainTex, S = null, C = (e, t) => S ??= (async () => {
		try {
			return gr(!x || e === x ? t : await Ni(x), h, o.meshes);
		} catch (e) {
			throw S = null, e;
		}
	})();
	for (let e of _) {
		if (!e?.from) continue;
		let { from: t, image: i, samples: a } = e, d = `original:recolor/${r.roleCharacterId}/${s.uris[e.name].slice(9)}/${n.packagePath}/${t.slice(9)}`, f = mn(), m = null, g = (e) => async () => {
			m ??= Pi(t, o, p, i, a, h, y, b, C);
			try {
				return (await m)[e];
			} catch (e) {
				throw m = null, e;
			}
		};
		l.push(f.define(d, u(t), g(0))), y && l.push(f.define(d + "#right", u(t), g(1))), c.set(t, d);
	}
	let w = (e) => e === "Hair", T = (e) => e === "Face", E = (i.materialSlots ?? []).filter((e) => !T(e.meshName)).map((e) => w(e.meshName) ? {
		...e,
		rawMaterial: {
			...e.rawMaterial,
			textureProperties: e.rawMaterial.textureProperties.map((e) => {
				let t = e.uri ? c.get(e.uri) : void 0;
				return t ? {
					...e,
					uri: t,
					textureKey: t
				} : e;
			})
		}
	} : e);
	if (y) {
		let e = E.find((e) => w(e.meshName) && e.materialKey === y[0].materialKey);
		V(e, "missing split hair material");
		let t = new Set(c.values());
		E.push({
			...e,
			slotIndex: 1,
			materialKey: y[1].materialKey,
			rawMaterial: {
				...e.rawMaterial,
				textureProperties: e.rawMaterial.textureProperties.map((e) => e.uri && t.has(e.uri) ? {
					...e,
					uri: e.uri + "#right",
					textureKey: e.textureKey + "#right"
				} : e)
			}
		});
	}
	let D = (a.materialSlots ?? []).filter((e) => T(e.meshName)), O = i.springBone?.prefabGraph?.transforms ?? [], k = new Map(O.filter((e) => e.transformPath).map((e) => [e.transformPath, e.pathId])), ee = O.map((e) => e.transformPath).find((e) => e?.endsWith("/Head"));
	V(ee, "the donor's hierarchy has no Head");
	let te = (e) => k.has(e) ? e : ee, ne = i.nativeMeshes?.meshes ?? [], re = (a.nativeMeshes?.meshes ?? []).filter((e) => T(e.meshName)).map((e) => {
		let t = e.rendererTransformPath ?? null;
		V(t && k.has(t), `the donor's hierarchy has no ${t ?? "renderer node"} for the role's ${e.meshName}`);
		let n = (e.bonePaths ?? []).map((e) => e === "" ? "" : te(e));
		return {
			...e,
			rendererTransformPathId: k.get(t),
			bonePaths: n,
			bonePathIds: n.map((e) => e === "" ? 0 : k.get(e)),
			rootBonePath: e.rootBonePath ? te(e.rootBonePath) : e.rootBonePath ?? null,
			rootBonePathId: e.rootBonePath ? k.get(te(e.rootBonePath)) : e.rootBonePathId ?? null
		};
	}), ie = i.nativeMeshes ?? {}, A = ne.find((e) => e.meshName === "Face"), ae = new Set(D.filter(Bi).map((e) => e.materialKey)), oe = new Set((i.materialSlots ?? []).filter((e) => e.meshName === "Face" && Bi(e)).map((e) => e.materialKey)), se = re.findIndex((e) => e.meshName === "Face"), j = se >= 0 && A ? Xi(re[se], A, ae, oe) : null;
	j && (re[se] = j.face);
	let ce = j?.face ?? re[se], le = ne.filter((e) => !T(e.meshName)).map((e) => j?.fitted(e) ?? e);
	if (y) {
		let e = le.findIndex((e) => w(e.meshName));
		le[e] = {
			...le[e],
			submeshes: y
		};
	}
	let ue = {
		color: s.uris._MainTex,
		shadow: s.uris._ShadowTex
	}, de = {
		skin: new Set(D.filter(Bi).map((e) => e.materialKey)),
		eye: new Set(D.filter(Vi).map((e) => e.materialKey))
	}, fe = null;
	if (ue.color && ue.shadow && ce && de.skin.size && de.eye.size) {
		fe = `original:hairshadow/${r.roleCharacterId}/${n.packagePath}/${ue.color.slice(9)}`;
		let e = _[0].image, t = _[1].image;
		l.push(mn().define(fe, u(ue.color), () => Qi(e, t, ce, le, de)));
	}
	let pe = D.map((e) => fe ? {
		...e,
		rawMaterial: {
			...e.rawMaterial,
			textureProperties: e.rawMaterial.textureProperties.map((e) => e.uri === ue.color ? {
				...e,
				uri: fe,
				textureKey: fe
			} : e)
		}
	} : e), me = {
		...i.characterControllers ?? {},
		eye: a.characterControllers?.eye
	};
	return {
		...i,
		textures: l,
		packagePath: n.packagePath,
		part: {
			...i.part,
			costume3dId: n.costume3dId,
			characterId: n.characterId,
			unit: n.unit ?? null
		},
		nativeMeshes: {
			...ie,
			meshes: [...re, ...le]
		},
		materialSlots: [...pe, ...E],
		characterControllers: me
	};
}
//#endregion
//#region src/runtime/runtimePackageLoader.ts
async function ea(e, t) {
	let n = ra(t.roleId), r = await e.roleIndex(n.characterId, n.unit);
	if (r.registry.length === 0) throw Error(`The master rows have no parts for role ${t.roleId}.`);
	let i = {
		registry: r.registry,
		role: r.role,
		masterVersion: r.masterVersion,
		compatibility: r.compatibility,
		packages: /* @__PURE__ */ new Map(),
		contentId: e.id
	}, a = new vt({ loadPartRuntime: (t) => na(e, i, t) });
	return a.loadPartPackageSet(i), {
		combinedCharacter: t.deferDefaultSelection ? null : await a.setCustomSelection(ta(r.role)),
		partSet: i,
		wardrobe: a
	};
}
function ta(e) {
	return {
		characterId: e.characterId,
		unit: e.unit,
		bodyCostume3dId: e.bodyCostume3dId,
		headCostume3dId: e.headCostume3dId,
		headPackagePath: null,
		hairCostume3dId: e.hairCostume3dId,
		headOptionalCostume3dId: null
	};
}
async function na(e, t, n) {
	let r = t.packages.get(n.packagePath);
	if (r) return r;
	let i = `${n.characterId}:${n.unit ?? ""}|${n.packagePath}`, a = yi(n.packagePath) ? await e.derive(i, () => $i(e, t, n)) : bi(n.packagePath) ? await e.derive(i, () => Ci(e, t, n)) : await e.build(n);
	return t.packages.set(n.packagePath, a), a;
}
function ra(e) {
	if (!e) throw Error("Runtime role id is required.");
	let [t, ...n] = e.split(":"), r = Number(t);
	if (!Number.isInteger(r) || r <= 0) throw Error(`Invalid runtime role id: ${e}`);
	return {
		characterId: r,
		unit: n.join(":") || null
	};
}
//#endregion
//#region src/engine/unityCoordinateConversion.ts
var ia = {
	right: new e.Vector3(1, 0, 0),
	left: new e.Vector3(-1, 0, 0),
	up: new e.Vector3(0, 1, 0),
	down: new e.Vector3(0, -1, 0),
	forward: new e.Vector3(0, 0, 1),
	back: new e.Vector3(0, 0, -1)
};
function aa(t, n) {
	if (!t) return n.clone();
	let r = ya(t.x ?? t.X), i = ya(t.y ?? t.Y), a = ya(t.z ?? t.Z);
	return r === null || i === null || a === null ? n.clone() : new e.Vector3(r, i, a);
}
function oa(t) {
	if (!t) return new e.Quaternion();
	let n = ya(t.x ?? t.X), r = ya(t.y ?? t.Y), i = ya(t.z ?? t.Z), a = ya(t.w ?? t.W);
	return n === null || r === null || i === null || a === null ? new e.Quaternion() : sa(new e.Quaternion(n, r, i, a));
}
function sa(e) {
	let t = Math.fround, n = t(e.x), r = t(e.y), i = t(e.z), a = t(e.w), o = t(n * n), s = t(r * r), c = t(i * i), l = t(a * a), u = t(t(o + s) + t(c + l)), d = t(t(s + c) + t(l + o)), f = t(Math.sqrt(u)), p = t(Math.sqrt(d));
	return e.set(u > t(1e-30) ? t(n / f) : 0, d > t(1e-30) ? t(r / p) : 0, u > t(1e-30) ? t(i / f) : 0, d > t(1e-30) ? t(a / p) : 1);
}
function ca(t) {
	return new e.Vector3(-t.x, t.y, t.z);
}
function la(e) {
	return ca(e);
}
function ua(t) {
	return new e.Quaternion(t.x, -t.y, -t.z, t.w);
}
function da(e) {
	return la(ia[e]);
}
function H(e, t) {
	let n = Math.fround;
	t.identity();
	for (let r = e; r; r = r.parent) {
		let e = n(r.quaternion.x), i = n(r.quaternion.y), a = n(r.quaternion.z), o = n(r.quaternion.w), s = r.scale.x < 0 ? -1 : 1, c = r.scale.y < 0 ? -1 : 1, l = r.scale.z < 0 ? -1 : 1, u = t.x * c * l, d = t.y * s * l, f = t.z * s * c, p = t.w;
		t.set(n(n(n(n(i * f) - n(a * d)) + n(o * u)) + n(e * p)), n(n(n(n(a * u) - n(e * f)) + n(o * d)) + n(i * p)), n(n(n(n(o * f) - n(i * u)) + n(a * p)) + n(e * d)), n(n(n(n(o * p) - n(e * u)) - n(a * f)) - n(i * d)));
	}
	return t;
}
var fa = new e.Quaternion();
function U(e, t) {
	let n = Math.fround;
	t.set(n(e.position.x), n(e.position.y), n(e.position.z));
	for (let r = e.parent; r; r = r.parent) t.set(n(t.x * n(r.scale.x)), n(t.y * n(r.scale.y)), n(t.z * n(r.scale.z))), ha(t, r.quaternion), t.set(n(t.x + n(r.position.x)), n(t.y + n(r.position.y)), n(t.z + n(r.position.z)));
	return t;
}
function pa(e, t) {
	let n = [];
	for (let t = e; t; t = t.parent) n.push(t);
	let r = Math.fround;
	t.set(r(t.x), r(t.y), r(t.z));
	for (let e = n.length - 1; e >= 0; e--) {
		let i = n[e];
		t.set(r(t.x - r(i.position.x)), r(t.y - r(i.position.y)), r(t.z - r(i.position.z))), ha(t, i.quaternion, !0), t.set(r(t.x * ma(i.scale.x)), r(t.y * ma(i.scale.y)), r(t.z * ma(i.scale.z)));
	}
	return t;
}
function ma(e) {
	let t = Math.fround, n = t(e), r = Math.abs(n);
	if (r < t(1e-9)) return 0;
	if (!Number.isFinite(n)) return 1 / n;
	let i = 2 ** Math.floor(Math.log2(r)), a = Math.floor((r / i - 1) * 2048), o = t(Math.sign(n) * Math.round(8192 / (1 + (a + .5) / 2048)) / 8192 / i), s = t(o * t(2.000000476837158 - t(o * n)));
	return s = t(s * t(2 - t(s * n))), Number.isNaN(s) ? o : s;
}
function ha(e, t, n = !1) {
	let r = Math.fround, i = e.x, a = e.y, o = e.z, s = n ? -1 : 1, c = s * r(t.x), l = s * r(t.y), u = s * r(t.z), d = r(t.w), f = r(r(-2 * l * l) - r(2 * u * u)), p = r(r(-2 * u * d) - r(-2 * c * l)), m = r(r(2 * c * u) - r(-2 * l * d)), h = r(r(2 * l * c) - r(-2 * u * d)), g = r(r(-2 * u * u) - r(2 * c * c)), _ = r(r(-2 * c * d) - r(-2 * l * u)), v = r(r(-2 * l * d) - r(-2 * u * c)), y = r(r(2 * u * l) - r(-2 * c * d)), b = r(r(-2 * c * c) - r(2 * l * l));
	e.set(r(r(r(f * i) + i) + r(r(p * a) + r(m * o))), r(r(r(h * i) + a) + r(r(g * a) + r(_ * o))), r(r(r(v * i) + o) + r(r(y * a) + r(b * o))));
}
function ga(e, t) {
	return t.copy(_a(t, H(e, fa)));
}
function _a(t, n) {
	let r = Math.fround, i = r(n.x * 2), a = r(n.y * 2), o = r(n.z * 2), s = r(n.x * i), c = r(n.y * a), l = r(n.z * o), u = r(n.x * a), d = r(n.x * o), f = r(n.y * o), p = r(n.w * i), m = r(n.w * a), h = r(n.w * o);
	return new e.Vector3(r((1 - (c + l)) * t.x + (u - h) * t.y + (d + m) * t.z), r((u + h) * t.x + (1 - (s + l)) * t.y + (f - p) * t.z), r((d - m) * t.x + (f + p) * t.y + (1 - (s + c)) * t.z));
}
function va(t, n, r) {
	let i = Math.fround, a = i(e.MathUtils.clamp(r, 0, 1)), o = i(t.x), s = i(t.y), c = i(t.z), l = i(t.w), u = i(n.x), d = i(n.y), f = i(n.z), p = i(n.w);
	i(i(i(i(o * u) + i(s * d)) + i(c * f)) + i(l * p)) < 0 && (u = -u, d = -d, f = -f, p = -p);
	let m = i(o + i(i(u - o) * a)), h = i(s + i(i(d - s) * a)), g = i(c + i(i(f - c) * a)), _ = i(l + i(i(p - l) * a)), v = i(Math.sqrt(i(i(i(i(m * m) + i(h * h)) + i(g * g)) + i(_ * _))));
	return v > 0 ? new e.Quaternion(i(m / v), i(h / v), i(g / v), i(_ / v)) : new e.Quaternion();
}
function ya(e) {
	return typeof e == "number" && Number.isFinite(e) ? e : null;
}
//#endregion
//#region src/engine/utjSpringBoneRuntime.ts
var ba = /* @__PURE__ */ function(e) {
	return e[e.NoCollision = 0] = "NoCollision", e[e.HeadIsEmbedded = 1] = "HeadIsEmbedded", e[e.TailCollision = 2] = "TailCollision", e;
}({}), W = 1e-5, xa = .001, Sa = new e.Vector3(1, 0, 0);
function Ca(t, n) {
	return {
		currTipPos: n.clone(),
		prevTipPos: n.clone(),
		hitNormal: new e.Vector3(0, 0, 0),
		cachedPosition: t.clone(),
		cachedMovement: new e.Vector3(0, 0, 0)
	};
}
function wa(e) {
	let t = Ka(e.parentRotation.clone().multiply(e.initialLocalRotation)), n = _a(e.boneAxis, t);
	return G(n.multiplyScalar(Math.fround(e.springLength))), G(e.headPosition.clone().add(n));
}
function Ta(e, t) {
	let n = Math.fround;
	G(e.currTipPos), G(e.prevTipPos);
	let r = e.currTipPos.clone(), i = G(G(wa(t).sub(e.currTipPos)).multiplyScalar(n(t.stiffnessForce))), a = G(G(G(t.springForce.clone().add(t.externalForce)).add(i)).multiplyScalar(n(.5 * n(t.deltaTime) * n(t.deltaTime)))), o = G(G(e.currTipPos.clone().sub(e.prevTipPos)).multiplyScalar(n(1 - n(t.dragForce))));
	G(e.currTipPos.add(G(a.add(o)))), e.prevTipPos.copy(r);
	let s = G(t.headPosition.clone()), c = G(e.currTipPos.clone().sub(s));
	Math.fround(c.length()) <= xa && c.copy(t.lengthFallbackDirection ?? t.boneAxis), qa(c), G(c.multiplyScalar(n(t.springLength))), e.currTipPos.copy(G(c.add(s)));
}
function Ea(e, t) {
	let n = G(t.clone());
	G(e.cachedMovement.copy(n).sub(e.cachedPosition)), e.cachedPosition.copy(n);
}
function Da(t, n, r, i, a, o = Sa) {
	let s = r.clone().sub(n), c = s.length();
	if (c <= xa) {
		s.copy(o).normalize(), t.copy(n).addScaledVector(s, i);
		return;
	}
	let l = e.MathUtils.clamp(c, i, a);
	t.copy(n).addScaledVector(s, l / c);
}
function Oa(t) {
	if (t.targets.length === 0) return;
	let n = t.springConstant * t.deltaTime * t.deltaTime, r = new e.Vector3();
	for (let e of t.targets) {
		let i = t.currTipPos.clone().sub(e.position), a = i.length();
		if (a <= W) continue;
		let o = a - e.initialLength;
		r.addScaledVector(i, -(n * o) / a);
	}
	t.currTipPos.add(r);
}
function ka(e, t) {
	let n = 0, r = null, i = e.currTipPos.clone();
	for (let i of Qa(t.colliders)) {
		if (i.enabled === !1) continue;
		let a = Ma(i, t.headPosition, e.currTipPos, t.tailRadius, t.springLength);
		t.onColliderCheck?.(i, {
			status: a.status,
			beforeTailPosition: e.currTipPos.clone(),
			afterTailPosition: a.tailPosition.clone(),
			hitNormal: a.hitNormal.clone(),
			details: Aa(i, t.headPosition, e.currTipPos, a.tailPosition, t.tailRadius)
		}), a.status !== 0 && (e.currTipPos.copy(a.tailPosition), e.hitNormal.copy(a.hitNormal), r = a.hitNormal, n = a.status, t.onCollision?.(i, a));
	}
	return r && Ua(e, r, t.bounce, t.friction, i), n;
}
function Aa(e, t, n, r, i) {
	return e.kind === "sphere" ? {
		kind: e.kind,
		localHeadPosition: t.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionBefore: n.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionAfter: r.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailRadius: i,
		localSphereOrigin: e.localOffset.clone(),
		localSphereRadius: Math.abs(e.lossyScaleX) * e.radius
	} : e.kind === "capsuleLocal" ? {
		kind: e.kind,
		localHeadPosition: t.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionBefore: n.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionAfter: r.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailRadius: i,
		localCapsuleStart: e.localStart.clone(),
		localCapsuleEnd: e.localEnd.clone(),
		capsuleRadius: e.radius
	} : e.kind === "panel" ? {
		kind: e.kind,
		localHeadPosition: t.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionBefore: n.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailPositionAfter: r.clone().applyMatrix4(e.worldToLocalMatrix),
		localTailRadius: i,
		panelWidth: e.width,
		panelHeight: e.height
	} : {
		kind: e.kind,
		localHeadPosition: t.clone(),
		localTailPositionBefore: n.clone(),
		localTailPositionAfter: r.clone(),
		localTailRadius: i,
		localCapsuleStart: e.start.clone(),
		localCapsuleEnd: e.end.clone(),
		capsuleRadius: e.radius
	};
}
function ja(e, t) {
	let n = t.headPosition.clone();
	n.y -= t.groundHeight;
	let r = e.currTipPos.clone();
	return r.y -= t.groundHeight, Pa(n, e.currTipPos.distanceTo(t.headPosition), r, t.tailRadius, 1) === 0 ? !1 : (r.y += t.groundHeight, Da(e.currTipPos, t.headPosition, r, t.springLength * .5, t.springLength, t.lengthFallbackDirection), e.prevTipPos.copy(e.currTipPos), e.hitNormal.set(0, 1, 0), !0);
}
function Ma(e, t, n, r, i) {
	return e.kind === "sphere" ? Ia(t, n, r, e) : e.kind === "capsule" ? La(t, n, r, e.start, e.end, e.radius) : e.kind === "panel" ? Na(t, n, r, i, e) : Ra(t, n, r, e);
}
function Na(t, n, r, i, a) {
	let o = n.clone().applyMatrix4(a.worldToLocalMatrix), s = r;
	if (o.z >= s) return K(n);
	let c = a.width * .5, l = a.height * .5;
	if (Math.abs(o.x) >= c + s || Math.abs(o.y) >= l + s) return K(n);
	let u = t.clone().applyMatrix4(a.worldToLocalMatrix), d = i, f = 0, p = o.clone();
	if (o.z > 0 || u.z > 0) if (Math.abs(o.y) <= l && Math.abs(o.x) <= c) {
		if (f = Pa(u, d, p, s, 2), f === 0) return K(n);
	} else if (Math.abs(o.y) > l) {
		let t = o.y >= 0 ? l : -l, n = new e.Vector3(0, o.y - t, o.z);
		n.lengthSq() <= W * W ? n.set(0, 0, 0) : n.normalize(), p.set(o.x + n.x * s, t + n.y * s, n.z * s), f = 2;
	} else {
		let t = o.x >= 0 ? c : -c, n = new e.Vector3(o.x - t, 0, o.z);
		n.lengthSq() <= W * W ? n.set(0, 0, 0) : n.normalize(), p.set(t + n.x * s, o.y + n.y * s, n.z * s), f = 2;
	}
	else Math.abs(u.y) <= l ? Math.abs(u.x) <= c ? (f = 1, p.set(u.x, u.y, s)) : (f = 2, p.set(o.x < 0 ? -c : c, o.y, o.z)) : (f = 2, p.set(o.x, o.y >= 0 ? l : -l, o.z));
	return {
		status: f,
		tailPosition: p.applyMatrix4(a.localToWorldMatrix),
		hitNormal: to(new e.Vector3(0, 0, 1), a.localToWorldMatrix)
	};
}
function Pa(e, t, n, r, i) {
	if (no(n, i) >= r) return 0;
	let a = no(e, i);
	if (a + t <= r) return n.copy(e), ro(n, i, a + t), 1;
	let o = (i + 1) % 3, s = (i + 2) % 3, c = no(n, o) - no(e, o), l = no(n, s) - no(e, s), u = Math.sqrt(c * c + l * l);
	if (u > .001) {
		let d = a - r, f = Math.sqrt(t * t - d * d) / u;
		ro(n, o, no(e, o) + c * f), ro(n, s, no(e, s) + l * f), ro(n, i, r);
	} else n.copy(e);
	return 2;
}
function Fa(t, n, r, i, a, o = a, s = {}) {
	let c = r + a, l = n.clone().sub(i);
	if (l.lengthSq() >= c * c) return K(n);
	if (t.distanceToSquared(i) <= o * o) {
		let n = s.headEmbeddedFallback === !1 ? l.clone().multiplyScalar(1 / Math.sqrt(l.lengthSq())) : eo(l, s.headEmbeddedFallback instanceof e.Vector3 ? s.headEmbeddedFallback : t.clone().sub(i).lengthSq() <= W * W ? new e.Vector3(0, 1, 0) : t.clone().sub(i));
		return {
			status: 1,
			tailPosition: i.clone().addScaledVector(n, c),
			hitNormal: n
		};
	}
	let u = Va(t, n.distanceTo(t), i, c);
	if (!u) return s.noIntersectionStatus === 2 ? {
		status: 2,
		tailPosition: n.clone(),
		hitNormal: eo(n.clone().sub(i), l)
	} : K(n);
	let d = Ha(u, n);
	return {
		status: 2,
		tailPosition: d,
		hitNormal: eo(d.clone().sub(i), l)
	};
}
function Ia(e, t, n, r) {
	let i = e.clone().applyMatrix4(r.worldToLocalMatrix), a = t.clone().applyMatrix4(r.worldToLocalMatrix), o = n, s = Math.abs(r.lossyScaleX) * r.radius, c = Fa(i, a, o, r.localOffset, s, s, {
		headEmbeddedFallback: !1,
		noIntersectionStatus: 2
	});
	return c.status === 0 ? K(t) : {
		status: c.status,
		tailPosition: c.tailPosition.clone().applyMatrix4(r.localToWorldMatrix),
		hitNormal: to(c.hitNormal.clone(), r.localToWorldNormalMatrix)
	};
}
function La(t, n, r, i, a, o) {
	let s = a.clone().sub(i), c = s.lengthSq();
	if (c <= W * W) return Fa(t, n, r, i, o);
	let l = e.MathUtils.clamp(n.clone().sub(i).dot(s) / c, 0, 1), u = i.clone().addScaledVector(s, l), d = r + o, f = n.clone().sub(u);
	if (f.lengthSq() >= d * d) return K(n);
	if (l <= W) return Fa(t, n, r, i, o);
	if (l >= 1 - W) return Fa(t, n, r, a, o);
	let p = eo(f, t.clone().sub(u)), m = e.MathUtils.clamp(t.clone().sub(i).dot(s) / c, 0, 1), h = i.clone().addScaledVector(s, m);
	return {
		status: t.distanceToSquared(h) <= o * o ? 1 : 2,
		tailPosition: u.addScaledVector(p, d),
		hitNormal: p
	};
}
function Ra(e, t, n, r) {
	let i = za(e.clone().applyMatrix4(r.worldToLocalMatrix), t.clone().applyMatrix4(r.worldToLocalMatrix), n, r.localStart, r.localEnd, r.radius, r.lossyScaleX);
	if (i.status === 0) return K(t);
	let a = i.tailPosition.clone().applyMatrix4(r.localToWorldMatrix), o = to(i.hitNormal, r.localToWorldNormalMatrix);
	return {
		status: i.status,
		tailPosition: a,
		hitNormal: o
	};
}
function za(t, n, r, i, a, o, s = 1) {
	if (o <= 1e-4) return K(n);
	let c = i.y <= a.y ? i : a, l = i.y <= a.y ? a : i, u = c.y, d = l.y;
	return n.y <= u || n.y >= d ? Fa(t, n, r, n.y < d ? c : l, o, Math.abs(s) * o, {
		headEmbeddedFallback: new e.Vector3(0, 0, 0),
		noIntersectionStatus: 2
	}) : Ba(t, n, r, o, s);
}
function Ba(t, n, r, i, a = 1) {
	let o = i + r, s = n.x * n.x + n.z * n.z;
	if (s > o * o) return K(n);
	let c = Math.sqrt(s), l = c > W ? n.x / c : 0, u = c > W ? n.z / c : 0, d = new e.Vector3(o * l, n.y, o * u), f = new e.Vector3(l, 0, u), p = t.x * t.x + t.z * t.z, m = Math.abs(a) * i;
	return {
		status: p <= m * m ? 1 : 2,
		tailPosition: d,
		hitNormal: f
	};
}
function Va(e, t, n, r) {
	let i = n.clone().sub(e), a = i.lengthSq(), o = Math.sqrt(a);
	if (o <= 0) return null;
	let s = i.multiplyScalar(1 / o), c = t * t, l = c + a - r * r, u = .5 / o, d = a * 4 * c - l * l;
	if (d < 0) return null;
	let f = l * u;
	return {
		origin: e.clone().addScaledVector(s, f),
		upVector: s,
		radius: u * Math.sqrt(d)
	};
}
function Ha(e, t) {
	let n = t.clone().sub(e.origin), r = e.origin.clone().addScaledVector(e.upVector, n.dot(e.upVector)), i = t.clone().sub(r), a = i.length();
	return a <= W || e.radius <= W ? e.origin.clone() : e.origin.clone().addScaledVector(i, e.radius / a);
}
function Ua(e, t, n, r, i = e.currTipPos) {
	let a = eo(t, Sa), o = e.prevTipPos.clone(), s = i.clone().sub(o), c = a.clone().multiplyScalar(s.dot(a)), l = s.sub(c).multiplyScalar(1 - r).sub(c.multiplyScalar(n));
	if (l.lengthSq() <= 1e-4) {
		e.prevTipPos.copy(e.currTipPos);
		return;
	}
	e.prevTipPos.copy(e.currTipPos).sub(l);
	let u = e.currTipPos.distanceTo(o), d = l.length(), f = Math.max(d - u, 0);
	f > 0 && e.currTipPos.addScaledVector(l, f / d);
}
function Wa(e) {
	if (!e.limit.active) return !1;
	let t = Math.fround, n = e.vector, r = G(e.basisUp.clone()), i = G(e.basisSide.clone()), a = G(e.basisForward.clone());
	G(n);
	let o = t(r.dot(n)), s = G(r.multiplyScalar(o)), c = G(n.clone().sub(s)), l = t(c.length()), u = l <= W ? c.set(0, 0, 0) : c.set(t(c.x / l), t(c.y / l), t(c.z / l)), d = t(i.dot(u)), f = t(Math.asin(d < -1 ? -1 : Number.isNaN(d) ? 1 : Math.min(d, 1))) * t(180 / Math.PI), p = t(f - f * t(e.springStrength) * t(e.deltaTime) * t(e.deltaTime)), m = p <= e.limit.max ? p : e.limit.max, h = p < e.limit.min ? e.limit.min : m, g = h >= 0 ? e.limit.max : e.limit.min, _ = 0;
	if (g < -1e-4 || g > 1e-4) {
		let e = t(h / g);
		e >= 0 && (_ = Math.min(e, 1));
	}
	let v = t(g * _), y = t(g * _ * t(Math.PI / 180)), b = G(i.multiplyScalar(t(Math.sin(y))));
	return G(b.add(G(a.multiplyScalar(t(Math.cos(y)))))), G(b.multiplyScalar(l)), G(n.copy(s).add(b)), v !== p;
}
function Ga(t, n, r, i, a) {
	let o = Math.fround, s = r.clone().multiply(i);
	Ka(s);
	let c = _a(new e.Vector3(o(o(n.x) - o(t.x)), o(o(n.y) - o(t.y)), o(o(n.z) - o(t.z))), s.invert());
	if (c.lengthSq() <= W * W) return i.clone();
	qa(c);
	let l = Ja(a, c);
	return i.clone().multiply(l);
}
function G(e) {
	return e.set(Math.fround(e.x), Math.fround(e.y), Math.fround(e.z));
}
function Ka(e) {
	return e.set(Math.fround(e.x), Math.fround(e.y), Math.fround(e.z), Math.fround(e.w));
}
function qa(e) {
	G(e);
	let t = Math.fround(e.length());
	return t > 1e-5 ? e.set(Math.fround(e.x / t), Math.fround(e.y / t), Math.fround(e.z / t)) : e.set(0, 0, 0);
}
function Ja(t, n) {
	let r = Math.fround, i = Za(t.clone()), a = Za(n.clone()), o = Xa(i, a);
	if (i.lengthSq() === 0 || a.lengthSq() === 0 || o > .999999) return new e.Quaternion();
	let s = Array(9);
	if (o < -.999999) {
		let t = new e.Vector3(0, i.z, -i.y);
		Xa(t, t) < 1e-6 && t.set(-i.z, 0, i.x);
		let n = r(1 / r(Math.sqrt(Xa(t, t))));
		G(t.multiplyScalar(n));
		let a = Ya(t, i), o = i.toArray(), c = t.toArray(), l = a.toArray();
		for (let e = 0; e < 3; e++) for (let t = 0; t < 3; t++) s[e * 3 + t] = r(r(r(l[t] * l[e]) - r(o[t] * o[e])) - r(c[t] * c[e]));
	} else {
		let e = Ya(i, a), t = r(r(1 - o) / Xa(e, e)), n = r(e.x * t), c = r(e.y * t), l = r(e.z * t), u = r(e.y * n), d = r(e.z * n), f = r(e.y * l);
		s[0] = r(o + r(e.x * n)), s[1] = r(e.z + u), s[2] = r(d - e.y), s[3] = r(u - e.z), s[4] = r(o + r(c * e.y)), s[5] = r(e.x + f), s[6] = r(e.y + d), s[7] = r(f - e.x), s[8] = r(o + r(e.z * l));
	}
	let c = [
		0,
		0,
		0,
		0
	], l = r(r(s[0] + s[4]) + s[8]);
	if (l > 0) {
		let e = r(Math.sqrt(r(l + 1))), t = r(.5 / e);
		c[3] = r(e * .5), c[0] = r(r(s[5] - s[7]) * t), c[1] = r(r(s[6] - s[2]) * t), c[2] = r(r(s[1] - s[3]) * t);
	} else {
		let e = +(s[4] > s[0]);
		s[8] > s[e * 4] && (e = 2);
		let t = (e + 1) % 3, n = (t + 1) % 3, i = r(Math.sqrt(r(r(r(s[e * 4] - s[t * 4]) - s[n * 4]) + 1))), a = r(.5 / i);
		c[e] = r(i * .5), c[3] = r(r(s[t * 3 + n] - s[n * 3 + t]) * a), c[t] = r(r(s[e * 3 + t] + s[t * 3 + e]) * a), c[n] = r(r(s[e * 3 + n] + s[n * 3 + e]) * a);
	}
	let u = r(Math.sqrt(r(r(r(r(c[0] * c[0]) + r(c[1] * c[1])) + r(c[2] * c[2])) + r(c[3] * c[3]))));
	return new e.Quaternion(r(c[0] / u), r(c[1] / u), r(c[2] / u), r(c[3] / u));
}
function Ya(t, n) {
	let r = Math.fround;
	return new e.Vector3(r(r(t.y * n.z) - r(t.z * n.y)), r(r(t.z * n.x) - r(t.x * n.z)), r(r(t.x * n.y) - r(t.y * n.x)));
}
function Xa(e, t) {
	let n = Math.fround;
	return n(n(n(e.x * t.x) + n(e.y * t.y)) + n(e.z * t.z));
}
function Za(e) {
	let t = Math.fround;
	e.set(t(e.x), t(e.y), t(e.z));
	let n = t(Math.sqrt(Xa(e, e)));
	return n >= Math.fround(1e-5) ? e.set(t(e.x / n), t(e.y / n), t(e.z / n)) : e.set(0, 0, 0);
}
function K(t) {
	return {
		status: 0,
		tailPosition: t.clone(),
		hitNormal: new e.Vector3(0, 0, 0)
	};
}
function Qa(e) {
	return [...e].sort((e, t) => $a(e) - $a(t));
}
function $a(e) {
	return e.kind === "capsule" || e.kind === "capsuleLocal" ? 0 : e.kind === "sphere" ? 1 : 2;
}
function eo(e, t) {
	return e.lengthSq() <= W * W && e.copy(t), e.lengthSq() <= W * W && e.copy(Sa), e.normalize();
}
function to(e, t) {
	let n = t.elements, r = e.x, i = e.y, a = e.z;
	return e.set(n[0] * r + n[4] * i + n[8] * a, n[1] * r + n[5] * i + n[9] * a, n[2] * r + n[6] * i + n[10] * a), eo(e, Sa);
}
function no(e, t) {
	return t === 0 ? e.x : t === 1 ? e.y : e.z;
}
function ro(e, t, n) {
	t === 0 ? e.x = n : t === 1 ? e.y = n : e.z = n;
}
//#endregion
//#region src/engine/unityPrefabSpringRuntimeAdapter.ts
var io = 1401298464324817e-60, ao = da("right"), oo = da("left"), so = da("back"), co = da("down"), lo = class t {
	bones;
	managerBatches;
	missingNodes;
	skinnedBones;
	setupDiagnostics;
	externalForce = new e.Vector3(0, 0, 0);
	parentRotation = new e.Quaternion();
	headPosition = new e.Vector3();
	localRotation = new e.Quaternion();
	colliderLocalToWorld = new e.Matrix4();
	colliderWorldToLocal = new e.Matrix4();
	frameColliderCache = /* @__PURE__ */ new Map();
	angleVector = new e.Vector3();
	debugAnimatedTip = new e.Vector3();
	providerForce = new e.Vector3();
	providerRotation = new e.Quaternion();
	providerWorldToLocal = new e.Matrix4();
	waveAxis = new e.Vector3();
	providerRight = new e.Vector3();
	providerUp = new e.Vector3();
	mainWindDirection = new e.Vector3();
	localBonePosition = new e.Vector3();
	additionalDirection = new e.Vector3();
	traceFilters = [];
	traceMaxEvents = 240;
	traceSequence = 0;
	updateManagerPathId = null;
	traceEvents = [];
	constructor(e, t, n, r, i) {
		this.bones = e, this.managerBatches = t, this.missingNodes = n, this.skinnedBones = r, this.setupDiagnostics = i;
	}
	static fromPjskRuntimeExtension(e, n) {
		let r = rs(e);
		if (!r) return null;
		n.updateMatrixWorld(!0);
		let i = Oo(n), a = Do(r), o = Po(n), s = [], c = Bo(r), l = _o(r, i, s, c), u = Io(r), d = Lo(r), f = Ro(r, l), p = Fo(r), m = yo(r), h = vo(r, c, m), g = /* @__PURE__ */ new Map(), _ = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Map(), y = /* @__PURE__ */ new Map();
		n.traverse((e) => y.set(e, y.size));
		let b = /* @__PURE__ */ new Map();
		for (let e of p.values()) b.set(e, Ao(i, e.nodePath, e.runtimePartIndex));
		let x = (r.managers ?? []).filter((e) => Vo(e.nodePath ?? e.poseRoot, c)).map((e) => ({
			source: e,
			node: Ao(i, e.nodePath, e.runtimePartIndex),
			nodes: []
		})).sort((e, t) => (y.get(e.node) ?? 0) - (y.get(t.node) ?? 0));
		for (let e of x) {
			let t = e.source, n = po(i, t, v), o = e.node ? [...b].filter(([n, r]) => r ? ks(r, e.node) : n.pathId !== void 0 && t.bonePathIds?.includes(n.pathId)).sort((e, t) => (y.get(e[1]) ?? Infinity) - (y.get(t[1]) ?? Infinity)).map(([e]) => e) : (t.bonePathIds ?? []).map((e) => p.get(e));
			for (let p of o) {
				if (!p || !Vo(p.nodePath, c)) continue;
				let o = p.pathId;
				if (!xo(p, m)) {
					h.rejectedUnverifiedBoneSourceCount += 1;
					continue;
				}
				let v = b.get(p);
				if (!v) {
					s.push(p.nodePath ?? p.nodeName ?? `bone:${o}`);
					continue;
				}
				e.nodes.push(v), _.set(v, p);
				let y = Co(p, v, a, i), x = Ao(i, p.pivotNodePath, p.runtimePartIndex), S = So(r, t, p, o === void 0 ? void 0 : u.get(o), o === void 0 ? void 0 : d.get(o), t.pathId === void 0 ? void 0 : f.get(t.pathId), l), C = fo(t, p, v, y, x, Ho(i, p), n, S);
				C && g.set(v, C);
			}
		}
		let S = [...g.values()];
		S.sort((e, t) => Os(e.node) - Os(t.node));
		let C = x.map((e) => {
			let t = [...new Set(e.nodes)].map((e) => g.get(e)).sort((e, t) => Os(e.node) - Os(t.node));
			return {
				source: e.source,
				bones: t,
				animatedBones: new Set(t.filter((t) => es(_.get(t.node), t.node, e.source))),
				gravity: ps(e.source.rawGravity),
				forceProviders: po(i, e.source, v),
				slowMotionScale: X(e.source.slowMotionScale) ?? 1,
				isPaused: e.source.isPaused === !0
			};
		});
		return S.length > 0 ? new t(S, C, s, o, h) : null;
	}
	getControlledTrackNodeNames() {
		return new Set(this.bones.map((e) => e.node.name).filter(Boolean));
	}
	setTraceBoneFilters(e, t = 240) {
		this.traceFilters = e.map((e) => e.trim().toLowerCase()).filter(Boolean), this.traceMaxEvents = Math.max(1, Math.trunc(t) || 240), this.traceSequence = 0, this.traceEvents.length = 0;
	}
	getTraceSnapshot() {
		return {
			filters: [...this.traceFilters],
			eventCount: this.traceEvents.length,
			events: this.traceEvents.map((e) => ({
				...e,
				collisionChecks: e.collisionChecks.map((e) => ({ ...e }))
			}))
		};
	}
	setTimelineControl(e) {
		for (let t of this.managerBatches) t.slowMotionScale = xs(e.slowMotionScale, 1), t.isPaused = e.paused ?? !1;
		for (let t of this.bones) t.stiffnessForce = xs(e.stiffnessForce, t.originalStiffnessForce), t.dragForce = xs(e.dragForce, t.originalDragForce), t.windInfluence = xs(e.windInfluence, t.originalWindInfluence), t.slowMotionScale = xs(e.slowMotionScale, 1), t.isPaused = e.paused ?? !1;
	}
	clearTimelineControl() {
		this.setTimelineControl({});
	}
	update(t) {
		let n = this.collectWindVolumeOneSelfProviders(), r = new Set(n.filter((e) => e.isActive && e.springManagerPathId !== null).map((e) => e.springManagerPathId)), i = new Set(n.filter((e) => !e.isActive && e.springManagerPathId !== null).map((e) => e.springManagerPathId));
		for (let n of this.managerBatches) {
			let a = n.source;
			if (a.enabled === !1 || a.automaticUpdates === !1) continue;
			this.updateManagerPathId = X(a.pathId), n.isPaused || this.preUpdateColliders(n.bones);
			let o = this.updateManagerPathId !== null && i.has(this.updateManagerPathId) ? !0 : a.isSumOfForcesOnBone !== !1;
			for (let i of n.bones) {
				if (!i.enabled) continue;
				H(i.node.parent, this.parentRotation), U(i.node, this.headPosition);
				let s = n.animatedBones.has(i) ? e.MathUtils.clamp(X(a.dynamicRatio) ?? .5, 0, 1) : 1;
				if (n.isPaused) {
					i.skinAnimationLocalRotation.copy(i.node.quaternion), this.applyBoneRotation(i, s);
					continue;
				}
				!o || this.updateManagerPathId !== null && r.has(this.updateManagerPathId) || (this.computeExternalForce(i, t, n), this.updateBoneSpringAndRotation(i, ns(t, X(a.simulationFrameRate) ?? 60, n.slowMotionScale), this.externalForce, s));
			}
		}
		for (let e of n) e.isActive && this.updateWindVolumeOneSelfLateUpdate(e, t);
	}
	collectWindVolumeOneSelfProviders() {
		let e = /* @__PURE__ */ new Set();
		for (let t of this.managerBatches) for (let n of t.forceProviders) n.kind === "WindVolumeOneSelf" && e.add(n);
		return [...e];
	}
	updateWindVolumeOneSelfLateUpdate(e, t) {
		if (e.springManagerPathId === null) return;
		let n = e.simulationFrameRate > 0 ? 1 / e.simulationFrameRate : t, r = this.managerBatches.find((t) => t.source.pathId === e.springManagerPathId);
		if (!(!r || r.source.enabled === !1 || r.source.automaticUpdates === !1 || r.isPaused)) {
			this.updateManagerPathId = e.springManagerPathId, this.preUpdateColliders(r.bones);
			for (let i of r.bones) i.enabled && (this.computeWindVolumeOneSelfForce(e, i, t), this.externalForce.copy(r.gravity).add(this.providerForce), this.updateBoneSpringAndRotation(i, n, this.externalForce, r.animatedBones.has(i) ? e.dynamicRatio : 1));
		}
	}
	computeExternalForce(e, t, n) {
		this.externalForce.copy(n.gravity);
		for (let r of n.forceProviders) this.externalForce.add(this.computeForceProvider(r, e, t));
		return this.externalForce;
	}
	computeForceProvider(e, t, n) {
		return e.kind === "ForceVolume" ? (e.node.updateMatrixWorld(!0), H(e.node, this.providerRotation), this.providerForce.set(0, 0, 1).applyQuaternion(this.providerRotation).multiplyScalar(e.strength)) : e.kind === "WindVolume" ? this.computeWindVolume(e, t) : this.computeWindVolumeOneSelfForce(e, t, n);
	}
	computeWindVolume(e, t) {
		let n = e.weight * e.strength;
		if (n <= io || e.period <= .001) return this.providerForce.set(0, 0, 0);
		e.node.updateMatrixWorld(!0), H(e.node, this.providerRotation), t.node.getWorldPosition(this.localBonePosition).applyMatrix4(this.providerWorldToLocal.copy(e.node.matrixWorld).invert());
		let r = -this.localBonePosition.x, i = Math.sin(e.timeFactor + Math.sin(r * e.positionalMultiplier) + Math.cos(this.localBonePosition.z * e.positionalMultiplier));
		return this.providerForce.set(0, 0, 1).applyQuaternion(this.providerRotation).addScaledVector(e.offsetVector, i).normalize().multiplyScalar(n * t.windInfluence);
	}
	computeWindVolumeOneSelfForce(t, n, r) {
		let i = t.weight * t.strength;
		if (i <= io || t.period <= io) return this.providerForce.set(0, 0, 0);
		t.currentTime = bs(t.currentTime, r, t.period);
		let a = t.currentTime * Math.PI * 2 / t.period;
		if (t.node.updateMatrixWorld(!0), H(t.node, this.providerRotation), this.waveAxis.set(0, 1, 0).applyQuaternion(this.providerRotation), Math.abs(t.spinPeriod) > .001) {
			t.spinTime = bs(t.spinTime, r, t.spinPeriod);
			let e = t.spinTime * Math.PI * 2 / t.spinPeriod;
			this.providerRight.copy(ao).applyQuaternion(this.providerRotation), this.providerUp.set(0, 1, 0).applyQuaternion(this.providerRotation), this.waveAxis.copy(this.providerRight).multiplyScalar(Math.cos(e)).addScaledVector(this.providerUp, Math.sin(e));
		}
		let o = Math.max(t.peakDistance, io);
		n.node.getWorldPosition(this.localBonePosition).applyMatrix4(this.providerWorldToLocal.copy(t.node.matrixWorld).invert());
		let s = Math.PI * 2 / o, c = -this.localBonePosition.x, l = Math.sin(a + Math.sin(s * c) + Math.cos(s * this.localBonePosition.z));
		return this.mainWindDirection.set(0, 0, 1).applyQuaternion(this.providerRotation).addScaledVector(this.waveAxis, t.amplitude * l).normalize(), this.additionalDirection.set(-Math.cos(e.MathUtils.degToRad(t.additionalWindAngle)), 0, -Math.sin(e.MathUtils.degToRad(t.additionalWindAngle))).normalize(), this.providerForce.copy(this.mainWindDirection).multiplyScalar(i).addScaledVector(this.additionalDirection, t.additionalWindStrength).multiplyScalar(n.windInfluence);
	}
	settleCurrentPose(e = 60, t = 1 / 60) {
		let n = Math.max(0, Math.floor(e));
		for (let e = 0; e < n; e += 1) this.update(t);
	}
	resetPose() {
		for (let e of this.bones) e.node.quaternion.copy(e.initialLocalRotation), e.skinAnimationLocalRotation.copy(e.initialLocalRotation), e.node.scale.copy(e.initialLocalScale), e.node.updateMatrix(), e.node.updateMatrixWorld(!0);
	}
	resetStateToCurrentPose() {
		for (let e of this.bones) H(e.node.parent, this.parentRotation), U(e.node, this.headPosition), e.skinAnimationLocalRotation.copy(e.node.quaternion), this.debugAnimatedTip.copy(wa({
			headPosition: this.headPosition,
			parentRotation: this.parentRotation,
			initialLocalRotation: e.initialLocalRotation,
			boneAxis: e.boneAxis,
			springLength: e.springLength
		})), e.state.currTipPos.copy(this.debugAnimatedTip), e.state.prevTipPos.copy(this.debugAnimatedTip), e.state.cachedPosition.copy(this.headPosition), e.state.cachedMovement.set(0, 0, 0), e.state.hitNormal.set(0, 0, 0);
	}
	getSnapshot(t = !0, n = {}) {
		let r = /* @__PURE__ */ new Set(), i = [], a = [], o = 0, s = 0, c = 0, l = 0;
		for (let t of this.bones) {
			for (let e of t.colliders) r.add(e);
			H(t.node.parent, this.parentRotation), U(t.node, this.headPosition), this.debugAnimatedTip.copy(wa({
				headPosition: this.headPosition,
				parentRotation: this.parentRotation,
				initialLocalRotation: t.initialLocalRotation,
				boneAxis: t.boneAxis,
				springLength: t.springLength
			}));
			let n = this.debugAnimatedTip.distanceTo(t.state.currTipPos), u = t.node.name.toLowerCase(), d = t.state.currTipPos.clone().sub(this.debugAnimatedTip), f = t.state.currTipPos.clone().sub(t.state.prevTipPos), p = this.skinnedBones.has(t.node);
			u.includes("sleeve") && (o = Math.max(o, n)), u.includes("skirt") && (s = Math.max(s, n)), p ? c += 1 : l += 1, i.push({
				name: t.node.name,
				path: Z(t.node),
				springName: t.springName,
				sourceBoneName: t.sourceBoneName,
				sourceBonePath: t.sourceBonePath,
				sourceBonePathId: t.sourceBonePathId,
				resolvedIsSkinnedBone: p,
				pivotSourceName: t.pivotSourceName,
				pivotSourcePath: t.pivotSourcePath,
				pivotResolvedPath: t.pivotResolvedPath,
				tailBinding: us(t.tailBinding),
				offset: n,
				colliderCount: t.colliders.length,
				lastCollisionStatus: t.lastCollisionStatus,
				lastCollisionColliderName: t.lastCollisionInfo?.name ?? null,
				lastCollisionColliderPath: t.lastCollisionInfo?.path ?? null,
				lastCollisionColliderKind: t.lastCollisionInfo?.kind ?? null,
				lastCollisionColliderSourcePathId: t.lastCollisionInfo?.sourcePathId ?? null,
				lastAngleLimitApplied: t.lastAngleLimitApplied,
				hasSpringForce: t.springForce.lengthSq() > 1e-8,
				forceProviderCount: t.forceProviders.length,
				stiffnessForce: t.stiffnessForce,
				managerDynamicRatio: t.dynamicRatio,
				dynamicRatio: $o(t),
				isAnimated: t.isAnimated,
				automaticUpdates: t.automaticUpdates,
				boneEnabled: t.enabled,
				bonePaused: t.isPaused,
				isSumOfForcesOnBone: t.isSumOfForcesOnBone,
				simulationFrameRate: t.simulationFrameRate,
				slowMotionScale: t.slowMotionScale,
				updateSkipReason: as(t),
				animatedTipDelta: q(d),
				velocity: q(f),
				springForce: q(t.springForce),
				colliderBindings: t.colliderBindingDiagnostics.map(Jo)
			}), u.includes("skirt") && a.push({
				name: t.node.name,
				path: Z(t.node),
				springName: t.springName,
				sourceBoneName: t.sourceBoneName,
				sourceBonePath: t.sourceBonePath,
				sourceBonePathId: t.sourceBonePathId,
				resolvedIsSkinnedBone: p,
				pivotSourceName: t.pivotSourceName,
				pivotSourcePath: t.pivotSourcePath,
				pivotResolvedPath: t.pivotResolvedPath,
				tailBinding: us(t.tailBinding),
				offset: n,
				appliedRotationDegrees: e.MathUtils.radToDeg(t.skinAnimationLocalRotation.clone().normalize().angleTo(t.node.quaternion.clone().normalize())),
				colliderCount: t.colliders.length,
				lastCollisionStatus: t.lastCollisionStatus,
				lastCollisionColliderName: t.lastCollisionInfo?.name ?? null,
				lastCollisionColliderPath: t.lastCollisionInfo?.path ?? null,
				lastCollisionColliderKind: t.lastCollisionInfo?.kind ?? null,
				lastCollisionColliderSourcePathId: t.lastCollisionInfo?.sourcePathId ?? null,
				lastCollisionHitNormal: t.lastCollisionInfo ? q(t.lastCollisionInfo.hitNormal) : null,
				lastAngleLimitApplied: t.lastAngleLimitApplied,
				hasSpringForce: t.springForce.lengthSq() > 1e-8,
				forceProviderCount: t.forceProviders.length,
				stiffnessForce: t.stiffnessForce,
				dragForce: t.dragForce,
				managerDynamicRatio: t.dynamicRatio,
				dynamicRatio: $o(t),
				isAnimated: t.isAnimated,
				automaticUpdates: t.automaticUpdates,
				boneEnabled: t.enabled,
				bonePaused: t.isPaused,
				isSumOfForcesOnBone: t.isSumOfForcesOnBone,
				simulationFrameRate: t.simulationFrameRate,
				slowMotionScale: t.slowMotionScale,
				updateSkipReason: as(t),
				animatedTipDelta: q(d),
				velocity: q(f),
				headMovement: q(t.state.cachedMovement),
				gravity: q(t.gravity),
				springForce: q(t.springForce),
				colliderBindings: t.colliderBindingDiagnostics.map(Jo)
			});
		}
		i.sort((e, t) => t.offset - e.offset), a.sort((e, t) => t.offset - e.offset);
		let u = is(i, n), d = uo(this.bones, this.skinnedBones);
		return {
			runtimeMode: "unity-prefab",
			enabled: t,
			springCount: this.managerBatches.length,
			boneCount: this.bones.length,
			colliderCount: r.size,
			missingNodeCount: this.missingNodes.length,
			missingNodeSamples: this.missingNodes.slice(0, 96),
			setupDiagnostics: {
				...this.setupDiagnostics,
				activeRoots: [...this.setupDiagnostics.activeRoots]
			},
			maxSleeveOffset: o,
			maxSkirtOffset: s,
			topOffsets: i.slice(0, 8),
			debugOffsets: u,
			controlledPartCounts: d.counts,
			controlledHairSamples: d.hairSamples,
			skirtOffsets: a,
			bindingDiagnostics: this.bones.flatMap((e) => e.colliderBindingDiagnostics).map(Jo),
			skinnedBoneMatches: c,
			skinnedBoneMisses: l
		};
	}
	updateBoneSpringAndRotation(t, n, r, i) {
		H(t.node.parent, this.parentRotation), U(t.node, this.headPosition);
		let a = this.shouldTraceBone(t) ? this.createTraceEvent(t, n, r, i) : null;
		t.skinAnimationLocalRotation.copy(t.node.quaternion), a && (a.skinAnimationLocalRotation = ss(t.skinAnimationLocalRotation)), Ea(t.state, this.headPosition), a && (a.stateAfterCache = J(t.state)), Ta(t.state, {
			headPosition: this.headPosition,
			parentRotation: this.parentRotation,
			initialLocalRotation: t.initialLocalRotation,
			boneAxis: t.boneAxis,
			lengthFallbackDirection: t.boneAxis.clone().applyQuaternion(H(t.node, new e.Quaternion())),
			springLength: t.springLength,
			stiffnessForce: t.stiffnessForce,
			dragForce: t.dragForce,
			springForce: t.springForce,
			externalForce: r,
			deltaTime: n
		}), a && (a.stateAfterUpdateSpring = J(t.state)), this.applyLengthLimits(t, n), a && (a.stateAfterLengthLimits = J(t.state));
		let o = Math.abs(t.radius);
		a && (a.tailRadius = o);
		let s = t.collideWithGround ? ja(t.state, {
			headPosition: this.headPosition,
			springLength: t.springLength,
			tailRadius: o,
			groundHeight: t.groundHeight,
			lengthFallbackDirection: t.boneAxis.clone().applyQuaternion(H(t.node, new e.Quaternion())),
			bounce: t.bounce,
			friction: t.friction
		}) : !1;
		a && (a.groundHit = s, a.stateAfterGround = J(t.state)), t.lastCollisionInfo = null;
		let c = [], l = t.enableCollision ? this.buildWorldColliders(t.colliders) : [];
		t.lastCollisionStatus = !s && t.enableCollision ? ka(t.state, {
			headPosition: this.headPosition,
			springLength: t.springLength,
			tailRadius: o,
			colliders: l,
			bounce: t.bounce,
			friction: t.friction,
			onColliderCheck: a ? (e, t) => {
				c.push(ls(e, t));
			} : void 0,
			onCollision: (e, n) => {
				t.lastCollisionInfo = {
					kind: e.kind,
					name: e.debugName ?? null,
					path: e.debugPath ?? null,
					sourcePathId: e.debugSourcePathId ?? null,
					hitNormal: n.hitNormal.clone()
				};
			}
		}) : 0, a && (a.collisionChecks = c, a.collisionStatus = t.lastCollisionStatus, a.stateAfterCollisions = J(t.state));
		let u = a ? cs(t) : void 0;
		t.lastAngleLimitApplied = t.enableAngleLimits ? this.applyAngleLimits(t, n, u) : !1, a && u && (a.angleLimit = u, a.stateAfterAngleLimits = J(t.state)), this.resetInvalidTipPosition(t), this.applyBoneRotation(t, i), a && (a.finalLocalRotation = ss(t.node.quaternion), this.pushTraceEvent(a));
	}
	applyLengthLimits(t, n) {
		if (!t.enableLengthLimits || t.lengthLimitTargets.length === 0) return;
		let r = t.lengthLimitTargets.map((t) => ({
			position: U(t.node, new e.Vector3()),
			initialLength: t.initialLength
		}));
		Oa({
			currTipPos: t.state.currTipPos,
			springConstant: t.springConstant,
			deltaTime: n,
			targets: r
		});
	}
	applyAngleLimits(e, t, n) {
		if (!e.yAngleLimit && !e.zAngleLimit) return !1;
		let r = e.pivotNode ?? e.node.parent ?? e.node;
		r.updateMatrixWorld(!0), this.angleVector.copy(e.state.currTipPos).sub(e.state.cachedPosition), this.angleVector.set(Math.fround(this.angleVector.x), Math.fround(this.angleVector.y), Math.fround(this.angleVector.z));
		let i = ga(r, oo.clone()), a = ga(r, so.clone()), o = ga(r, co.clone());
		n && (n.enabled = !0, n.hasPivot = !0, n.pivotName = r.name || null, n.pivotPath = Z(r) || null, n.vectorBefore = q(this.angleVector), n.forward = q(i), n.back = q(a), n.down = q(o));
		let s = !1;
		if (e.yAngleLimit) {
			let r = Wa({
				basisSide: o,
				basisUp: a,
				basisForward: i,
				springStrength: e.angularStiffness,
				deltaTime: t,
				limit: e.yAngleLimit,
				vector: this.angleVector
			});
			n && (n.yApplied = r, n.afterY = q(this.angleVector)), s = r || s;
		}
		if (e.zAngleLimit) {
			let r = Wa({
				basisSide: a,
				basisUp: o,
				basisForward: i,
				springStrength: e.angularStiffness,
				deltaTime: t,
				limit: e.zAngleLimit,
				vector: this.angleVector
			});
			n && (n.zApplied = r, n.afterZ = q(this.angleVector)), s = r || s;
		}
		return e.state.currTipPos.copy(e.state.cachedPosition).add(this.angleVector), e.state.currTipPos.set(Math.fround(e.state.currTipPos.x), Math.fround(e.state.currTipPos.y), Math.fround(e.state.currTipPos.z)), n && (n.vectorAfter = q(this.angleVector)), s;
	}
	applyBoneRotation(e, t = e.dynamicRatio) {
		this.resetInvalidTipPosition(e), this.localRotation.copy(Ga(this.headPosition, e.state.currTipPos, this.parentRotation, e.initialLocalRotation, e.boneAxis)), e.node.quaternion.copy(sa(va(e.skinAnimationLocalRotation, this.localRotation, t))), e.node.updateMatrix(), e.node.updateMatrixWorld(!0);
	}
	resetInvalidTipPosition(e) {
		Number.isFinite(e.state.currTipPos.x) && Number.isFinite(e.state.currTipPos.y) && Number.isFinite(e.state.currTipPos.z) || (this.debugAnimatedTip.copy(wa({
			headPosition: this.headPosition,
			parentRotation: this.parentRotation,
			initialLocalRotation: e.initialLocalRotation,
			boneAxis: e.boneAxis,
			springLength: e.springLength
		})), e.state.currTipPos.copy(this.debugAnimatedTip), e.state.prevTipPos.copy(this.debugAnimatedTip));
	}
	shouldTraceBone(e) {
		if (this.traceFilters.length === 0) return !1;
		let t = e.node.name.toLowerCase(), n = Z(e.node).toLowerCase(), r = e.springName.toLowerCase();
		return this.traceFilters.some((e) => t.includes(e) || n.includes(e) || r.includes(e));
	}
	createTraceEvent(e, t, n, r) {
		return {
			sequence: this.traceSequence,
			springName: e.springName,
			boneName: e.node.name,
			bonePath: Z(e.node),
			sourceBoneName: e.sourceBoneName,
			sourceBonePath: e.sourceBonePath,
			sourceBonePathId: e.sourceBonePathId,
			pivotSourceName: e.pivotSourceName,
			pivotSourcePath: e.pivotSourcePath,
			pivotResolvedPath: e.pivotResolvedPath,
			tailBinding: us(e.tailBinding),
			managerPathId: e.managerPathId,
			updateManagerPathId: this.updateManagerPathId,
			deltaTime: t,
			dynamicRatio: r,
			automaticUpdates: e.automaticUpdates,
			enabled: e.enabled,
			enableCollision: e.enableCollision,
			enableAngleLimits: e.enableAngleLimits,
			enableLengthLimits: e.enableLengthLimits,
			colliderCount: e.colliders.length,
			forceProviderCount: e.forceProviders.length,
			headPosition: q(this.headPosition),
			parentRotation: ss(this.parentRotation),
			initialLocalRotation: ss(e.initialLocalRotation),
			skinAnimationLocalRotation: ss(e.skinAnimationLocalRotation),
			boneAxis: q(e.boneAxis),
			boneAxisSource: e.boneAxisSource,
			springLength: e.springLength,
			radius: e.radius,
			tailRadius: 0,
			stiffnessForce: e.stiffnessForce,
			dragForce: e.dragForce,
			springForce: q(e.springForce),
			gravity: q(e.gravity),
			externalForce: q(n),
			stateBefore: J(e.state),
			stateAfterCache: J(e.state),
			animatedTip: q(wa({
				headPosition: this.headPosition,
				parentRotation: this.parentRotation,
				initialLocalRotation: e.initialLocalRotation,
				boneAxis: e.boneAxis,
				springLength: e.springLength
			})),
			stateAfterUpdateSpring: J(e.state),
			stateAfterLengthLimits: J(e.state),
			groundHit: !1,
			stateAfterGround: J(e.state),
			collisionStatus: 0,
			collisionChecks: [],
			stateAfterCollisions: J(e.state),
			angleLimit: cs(e),
			stateAfterAngleLimits: J(e.state),
			finalLocalRotation: ss(e.node.quaternion)
		};
	}
	pushTraceEvent(e) {
		for (this.traceSequence += 1, this.traceEvents.push({ ...e }); this.traceEvents.length > this.traceMaxEvents;) this.traceEvents.shift();
	}
	buildWorldColliders(e) {
		let t = [];
		for (let n of e) {
			let e = this.frameColliderCache.get(n) ?? this.createWorldCollider(n);
			e && t.push(e);
		}
		return t;
	}
	preUpdateColliders(e = this.bones) {
		this.frameColliderCache.clear();
		let t = /* @__PURE__ */ new Set();
		for (let n of e) for (let e of n.colliders) t.add(e);
		let n = [...t].sort((e, t) => Ts(e.source) - Ts(t.source));
		for (let e of n) {
			let t = this.createWorldCollider(e);
			t && this.frameColliderCache.set(e, t);
		}
	}
	createWorldCollider(t) {
		let n = t.source.shape, r = t.source.enabled !== !1, i = r && t.source.linkedRendererEnabled !== !1;
		return n?.sphere ? (t.node.updateMatrixWorld(!0), this.colliderLocalToWorld.copy(t.node.matrixWorld), this.colliderWorldToLocal.copy(t.node.matrixWorld).invert(), {
			kind: "sphere",
			enabled: r,
			debugName: t.source.nodeName ?? t.source.scriptName ?? t.node.name,
			debugPath: t.source.nodePath ?? Z(t.node),
			debugSourcePathId: t.source.pathId,
			localOffset: ps(n.sphere.offset),
			radius: Math.max(0, n.sphere.radius ?? .01),
			localToWorldMatrix: this.colliderLocalToWorld.clone(),
			worldToLocalMatrix: this.colliderWorldToLocal.clone(),
			worldToLocalRadiusScale: Ds(this.colliderWorldToLocal),
			localToWorldNormalMatrix: new e.Matrix4().makeRotationFromQuaternion(H(t.node, new e.Quaternion())),
			lossyScaleX: Es(t.node)
		}) : n?.capsule ? (t.node.updateMatrixWorld(!0), this.colliderLocalToWorld.copy(t.node.matrixWorld), this.colliderWorldToLocal.copy(t.node.matrixWorld).invert(), {
			kind: "capsuleLocal",
			enabled: i,
			debugName: t.source.nodeName ?? t.source.scriptName ?? t.node.name,
			debugPath: t.source.nodePath ?? Z(t.node),
			debugSourcePathId: t.source.pathId,
			localStart: ps(n.capsule.offset),
			localEnd: ps(n.capsule.tail),
			radius: Math.max(0, n.capsule.radius ?? .01),
			localToWorldMatrix: this.colliderLocalToWorld.clone(),
			worldToLocalMatrix: this.colliderWorldToLocal.clone(),
			worldToLocalRadiusScale: Ds(this.colliderWorldToLocal),
			localToWorldNormalMatrix: new e.Matrix4().makeRotationFromQuaternion(H(t.node, new e.Quaternion())),
			lossyScaleX: Es(t.node)
		}) : n?.panel ? (t.node.updateMatrixWorld(!0), this.colliderLocalToWorld.copy(t.node.matrixWorld), this.colliderWorldToLocal.copy(t.node.matrixWorld).invert(), {
			kind: "panel",
			enabled: i,
			debugName: t.source.nodeName ?? t.source.scriptName ?? t.node.name,
			debugPath: t.source.nodePath ?? Z(t.node),
			debugSourcePathId: t.source.pathId,
			width: Math.max(0, n.panel.width ?? 0),
			height: Math.max(0, n.panel.height ?? 0),
			localToWorldMatrix: this.colliderLocalToWorld.clone(),
			worldToLocalMatrix: this.colliderWorldToLocal.clone(),
			worldToLocalRadiusScale: Ds(this.colliderWorldToLocal),
			worldToLocalLengthScale: Ds(this.colliderWorldToLocal),
			localToWorldNormalMatrix: new e.Matrix4().makeRotationFromQuaternion(H(t.node, new e.Quaternion()))
		}) : null;
	}
};
function uo(e, t) {
	let n = /* @__PURE__ */ new Map(), r = [];
	for (let i of e) {
		let e = ds(i.sourceBonePath), a = `${i.runtimePartIndex ?? "null"}|${i.runtimePartType ?? "null"}|${e ?? "null"}`, o = n.get(a);
		o || (o = {
			runtimePartIndex: i.runtimePartIndex,
			runtimePartType: i.runtimePartType,
			sourceRoot: e,
			count: 0,
			sampleNames: [],
			samplePaths: []
		}, n.set(a, o)), o.count += 1, o.sampleNames.length < 6 && (o.sampleNames.push(i.node.name), o.samplePaths.push(Z(i.node))), r.length < 12 && (i.runtimePartType === "hair" || i.node.name.toLowerCase().includes("hair") || (i.sourceBonePath ?? "").toLowerCase().includes("hair")) && r.push({
			name: i.node.name,
			path: Z(i.node),
			sourceBonePath: i.sourceBonePath,
			runtimePartIndex: i.runtimePartIndex,
			runtimePartType: i.runtimePartType,
			resolvedIsSkinnedBone: t.has(i.node)
		});
	}
	return {
		counts: [...n.values()].sort((e, t) => (e.runtimePartIndex ?? -1) - (t.runtimePartIndex ?? -1) || String(e.runtimePartType ?? "").localeCompare(String(t.runtimePartType ?? "")) || String(e.sourceRoot ?? "").localeCompare(String(t.sourceRoot ?? ""))),
		hairSamples: r
	};
}
function fo(t, n, r, i, a, o, s, c) {
	let l = i.tailPosition, u = U(r, new e.Vector3()), d = l.clone().sub(u);
	d.set(Math.fround(d.x), Math.fround(d.y), Math.fround(d.z));
	let f = Math.fround(d.length()), p = r.quaternion.clone(), m = ms(r, l), h = e.MathUtils.clamp(X(t.dynamicRatio) ?? .5, 0, 1), g = o.map((t) => ({
		node: t.node,
		initialLength: U(t.node, new e.Vector3()).distanceTo(l)
	})), _ = n.rawStiffnessForce ?? 300, v = n.rawDragForce ?? n.dragForce ?? .4, y = Math.max(0, n.rawWindInfluence ?? 1), b = X(t.slowMotionScale) ?? 1, x = t.isPaused === !0;
	return {
		managerPathId: X(t.pathId),
		runtimePartIndex: X(n.runtimePartIndex) ?? X(t.runtimePartIndex),
		runtimePartType: n.runtimePartType ?? t.runtimePartType ?? n.partKind ?? t.partKind ?? null,
		springName: `${t.partKind ?? n.partKind ?? "Part"}:${t.nodeName ?? t.pathId ?? "manager"}`,
		sourceBoneName: n.nodeName ?? null,
		sourceBonePath: n.nodePath ?? null,
		sourceBonePathId: X(n.pathId),
		pivotSourceName: n.pivotNodeName ?? null,
		pivotSourcePath: n.pivotNodePath ?? null,
		pivotResolvedPath: a ? Z(a) : null,
		tailBinding: i,
		automaticUpdates: t.automaticUpdates !== !1,
		enabled: n.enabled !== !1,
		enableLengthLimits: t.enableLengthLimits !== !1,
		enableAngleLimits: t.enableAngleLimits !== !1,
		enableCollision: t.enableCollision !== !1,
		collideWithGround: t.collideWithGround === !0,
		groundHeight: t.groundHeight ?? 0,
		isSumOfForcesOnBone: t.isSumOfForcesOnBone !== !1,
		isPaused: x,
		gravity: ps(t.rawGravity),
		forceProviders: s,
		node: r,
		state: Ca(u, l),
		initialLocalRotation: p,
		initialLocalScale: r.scale.clone(),
		skinAnimationLocalRotation: p.clone(),
		boneAxis: m.axis,
		boneAxisSource: m.source,
		springLength: f,
		dynamicRatio: h,
		isAnimated: es(n, r, t),
		simulationFrameRate: X(t.simulationFrameRate) ?? 60,
		slowMotionScale: b,
		bounce: X(t.bounce) ?? 0,
		friction: X(t.friction) ?? 1,
		radius: Math.max(0, n.hitRadius ?? .05),
		stiffnessForce: _,
		dragForce: v,
		windInfluence: y,
		originalStiffnessForce: _,
		originalDragForce: v,
		originalWindInfluence: y,
		springForce: ps(n.rawSpringForce),
		springConstant: n.rawSpringConstant ?? .5,
		lengthLimitTargets: g,
		angularStiffness: Math.max(0, n.rawAngularStiffness ?? 100),
		pivotNode: a,
		yAngleLimit: Qo(n.rawAngleLimits?.y),
		zAngleLimit: Qo(n.rawAngleLimits?.z),
		colliders: c.colliders,
		colliderBindingDiagnostics: c.diagnostics,
		lastCollisionStatus: 0,
		lastCollisionInfo: null,
		lastAngleLimitApplied: !1
	};
}
function po(e, t, n) {
	return (t.forceProviders ?? []).map((t) => {
		let r = mo(t), i = r ? n.get(r) : void 0;
		if (i) return i;
		let a = ho(e, t);
		return a && r && n.set(r, a), a;
	}).filter((e) => !!e);
}
function mo(e) {
	let t = typeof e.runtimePartIndex == "number" ? `${e.runtimePartIndex}:` : "";
	return typeof e.sourcePathId == "number" ? `${t}path:${e.sourcePathId}` : e.nodePath ? `${t}nodePath:${e.nodePath}` : null;
}
function ho(t, n) {
	let r = n.scriptName ?? "", i = r.endsWith("WindVolumeOneSelf"), a = r.endsWith("WindVolume") && !i, o = r.endsWith("ForceVolume") && !a;
	if (!o && !a && !i) return null;
	let s = Ao(t, n.nodePath, n.runtimePartIndex) ?? go(t, n.nodeName), c = n.raw ?? {};
	if (!s || !_s(c, "m_Enabled", !0) || n.activeSelf === !1 || n.activeInHierarchy === !1) return null;
	let l = {
		sourcePathId: X(n.sourcePathId),
		node: s,
		springManagerPathId: X(n.springManagerPathId) ?? vs(c, "<SpringManager>k__BackingField") ?? vs(c, "_SpringManager_k__BackingField") ?? vs(c, "springManager")
	};
	return o ? {
		kind: "ForceVolume",
		...l,
		strength: Y(c, "strength", 0)
	} : a ? {
		kind: "WindVolume",
		...l,
		weight: Y(c, "weight", 0),
		strength: Y(c, "strength", 0),
		period: Y(c, "period", 0),
		positionalMultiplier: Y(c, "positionalMultiplier", 0),
		timeFactor: Y(c, "timeFactor", 0),
		offsetVector: gs(c, "offsetVector")
	} : {
		kind: "WindVolumeOneSelf",
		...l,
		isActive: _s(c, "isActive", !1),
		dynamicRatio: e.MathUtils.clamp(Y(c, "dynamicRatio", .5), 0, 1),
		simulationFrameRate: Math.max(0, Y(c, "simulationFrameRate", 60)),
		weight: Y(c, "weight", 0),
		strength: Y(c, "strength", 0),
		period: Y(c, "period", 0),
		currentTime: Y(c, "currentTime", 0),
		spinPeriod: Y(c, "spinPeriod", 0),
		spinTime: Y(c, "spinTime", 0),
		amplitude: Y(c, "amplitude", 0),
		peakDistance: Y(c, "peakDistance", 0),
		additionalWindAngle: Y(c, "additionalWindAngle", 0),
		additionalWindStrength: Y(c, "additionalWindStrength", 0)
	};
}
function go(e, t) {
	if (!t) return null;
	let n = [...new Set(e.nodeByPath.values())].filter((e) => e.name === t);
	return n.length === 1 ? n[0] : null;
}
function _o(e, t, n, r) {
	let i = /* @__PURE__ */ new Map();
	for (let a of e.colliders ?? []) {
		if (typeof a.index != "number" || !Vo(a.nodePath, r)) continue;
		let e = Ao(t, a.nodePath, a.runtimePartIndex);
		if (!e) {
			n.push(a.nodePath ?? a.nodeName ?? `collider:${a.index}`);
			continue;
		}
		i.set(a.index, {
			source: a,
			node: e
		});
	}
	return i;
}
function vo(e, t, n) {
	return {
		managerCount: e.managers?.length ?? 0,
		boneSourceCount: e.bones?.length ?? 0,
		colliderSourceCount: e.colliders?.length ?? 0,
		bindingDecisionCount: e.bindingDecisions?.length ?? 0,
		managerColliderCacheCount: e.managerColliderCaches?.length ?? 0,
		officialSpringComponentCount: n.pathIds.size,
		rejectedUnverifiedBoneSourceCount: 0,
		activeRootCount: t.size,
		activeRoots: [...t].sort()
	};
}
function yo(e) {
	let t = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Set(), r = !1;
	for (let i of e.prefabGraphs ?? []) {
		Array.isArray(i.monoBehaviours) && (r = !0);
		for (let e of i.monoBehaviours ?? []) bo(e.scriptName) && (typeof e.pathId == "number" && t.add(e.pathId), e.transformPath && n.add(Mo(e.runtimePartIndex ?? -1, e.transformPath)));
	}
	return {
		hasComponentMetadata: r,
		pathIds: t,
		partPaths: n
	};
}
function bo(e) {
	let t = e?.trim().toLowerCase();
	return t === "springbone" || t === "sekaispringbone";
}
function xo(e, t) {
	return !t.hasComponentMetadata || typeof e.pathId == "number" && t.pathIds.has(e.pathId) ? !0 : !!(e.nodePath && t.partPaths.has(Mo(e.runtimePartIndex ?? -1, e.nodePath)));
}
function So(e, t, n, r, i, a, o) {
	if (!r && !i) return {
		colliders: [],
		diagnostics: a ? [qo(t, n, r, i, null, null, null, `no per-bone collider binding; manager cache not used as fallback; ${Zo(a)}`, [])] : []
	};
	let s = i?.sourceKind ?? r?.sourceKind ?? "direct", c = Uo(i?.candidateRoots ?? r?.collidersByRoot, o);
	if (s === "colliderFlag" && c.size > 0) {
		let o = Go(c, a), s = Ko(e, t, n, i, r, o), l = s.root ? o.get(s.root) ?? [] : [];
		return {
			colliders: l,
			diagnostics: [qo(t, n, r, i, c, i?.defaultRoot ?? r?.defaultRoot, s.root, `${s.reason}; manager cache constrained; ${Zo(a)}`, l)]
		};
	}
	let l = Yo((i?.selectedColliderIndexes ?? r?.colliders ?? []).map((e) => o.get(e)).filter((e) => !!e), t, n);
	return {
		colliders: l,
		diagnostics: [qo(t, n, r, i, null, i?.defaultRoot ?? r?.defaultRoot, null, `${i?.selectedColliderIndexes ? "bindingDecision.selectedColliderIndexes" : r?.colliders ? "colliderBinding.colliders" : "no direct collider indexes"} / direct serialized collider references / pose root preference; ${Zo(a)}`, l)]
	};
}
function Co(t, n, r, i) {
	n.updateMatrixWorld(!0);
	let a = U(n, new e.Vector3()), o = ga(n, da("right")), s = Math.fround, c = new e.Vector3(s(a.x - s(o.x * s(.1))), s(a.y - s(o.y * s(.1))), s(a.z - s(o.z * s(.1)))), l = t.nodePath ? jo(r, t.nodePath, t.runtimePartIndex) : void 0, u = l ? To(l, r, i, t.runtimePartIndex) : [], d = u.map((e) => e.source.name ?? e.node.name), f = u.map((e) => e.source.transformPath ?? Z(e.node));
	if (u.length === 0) return {
		mode: "fallback",
		childCount: 0,
		childNames: d,
		childPaths: f,
		childSources: [],
		tailPosition: c
	};
	if (u.length === 1) return {
		mode: "singleChild",
		childCount: 1,
		childNames: d,
		childPaths: f,
		childSources: u.map((e) => e.source),
		tailPosition: U(u[0].node, new e.Vector3())
	};
	let p = new e.Vector3(), m = 0;
	for (let t of u) {
		let n = U(t.node, new e.Vector3());
		p.add(n), p.set(s(p.x), s(p.y), s(p.z));
		let r = n.clone().sub(a);
		r.set(s(r.x), s(r.y), s(r.z)), m = s(m + s(r.length()));
	}
	p.set(s(p.x / u.length), s(p.y / u.length), s(p.z / u.length)), m = s(m / u.length);
	let h = wo(a, p, m);
	return {
		mode: "averageChildren",
		childCount: u.length,
		childNames: d,
		childPaths: f,
		childSources: u.map((e) => e.source),
		tailPosition: h
	};
}
function wo(t, n, r) {
	let i = Math.fround, a = n.clone().sub(t);
	if (a.set(i(a.x), i(a.y), i(a.z)), a.lengthSq() <= 1e-5 * 1e-5) a.copy(ao);
	else {
		let e = i(a.length());
		a.set(i(a.x / e), i(a.y / e), i(a.z / e));
	}
	return new e.Vector3(i(t.x + i(a.x * i(r))), i(t.y + i(a.y * i(r))), i(t.z + i(a.z * i(r))));
}
function To(e, t, n, r) {
	let i = [];
	for (let a of e.childPathIds ?? []) {
		let e = t.transformByPathId.get(a);
		if (!e || !Eo(e, t)) continue;
		let o = Ao(n, e.transformPath, r ?? e.runtimePartIndex);
		o && i.push({
			source: e,
			node: o
		});
	}
	return i;
}
function Eo(e, t) {
	return typeof e.pathId == "number" && t.pivotTransformPathIds.has(e.pathId) ? !1 : !e.transformPath || !t.pivotTransformPaths.has(e.transformPath);
}
function Do(e) {
	let t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set(), a = /* @__PURE__ */ new Set();
	for (let i of e.prefabGraphs ?? []) for (let e of i.transforms ?? []) typeof e.pathId == "number" && t.set(e.pathId, e), e.transformPath && (n.set(e.transformPath, e), typeof e.runtimePartIndex == "number" && r.set(Mo(e.runtimePartIndex, e.transformPath), e));
	for (let t of e.prefabGraphs ?? []) for (let e of t.monoBehaviours ?? []) if (e.scriptName?.toLowerCase() === "springbonepivot" && e.transformPath) {
		a.add(e.transformPath);
		let t = n.get(e.transformPath);
		typeof t?.pathId == "number" && i.add(t.pathId);
	}
	return {
		transformByPathId: t,
		transformByPath: n,
		transformByPartPath: r,
		pivotTransformPathIds: i,
		pivotTransformPaths: a
	};
}
function Oo(e) {
	let t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
	return e.traverse((i) => {
		let a = Z(i, e);
		if (!a) return;
		t.set(a, i);
		let o = Cs(i, e);
		o && o !== a && r.set(o, i);
		let s = No(i), c = i.userData.pjskTransformPath;
		for (let e of typeof c == "string" && c.length > 0 ? [c] : []) typeof s == "number" && n.set(Mo(s, e), i), t.has(e) || t.set(e, i);
	}), {
		nodeByPath: t,
		nodeByPartPath: n,
		canonicalNodeByPath: r
	};
}
function ko(e, t) {
	return t ? e.nodeByPath.get(t) ?? e.canonicalNodeByPath.get(t) ?? null : null;
}
function Ao(e, t, n) {
	if (!t) return null;
	if (typeof n == "number") {
		let r = e.nodeByPartPath.get(Mo(n, t));
		if (r) return r;
	}
	return ko(e, t);
}
function jo(e, t, n) {
	return typeof n == "number" ? e.transformByPartPath.get(Mo(n, t)) ?? e.transformByPath.get(t) : e.transformByPath.get(t);
}
function Mo(e, t) {
	return `${e}:${t}`;
}
function No(e) {
	let t = e.userData.pjskRuntimePartIndex;
	return typeof t == "number" ? t : void 0;
}
function Po(e) {
	let t = /* @__PURE__ */ new Set();
	return e.traverse((e) => {
		let n = e;
		if (n.isSkinnedMesh) for (let e of n.skeleton.bones) t.add(e);
	}), t;
}
function Fo(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e.bones ?? []) typeof n.pathId == "number" && t.set(n.pathId, n);
	return t;
}
function Io(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e.colliderBindings ?? []) typeof n.sourceSpringBonePathId == "number" && t.set(n.sourceSpringBonePathId, n);
	return t;
}
function Lo(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e.bindingDecisions ?? []) typeof n.sourceSpringBonePathId == "number" && t.set(n.sourceSpringBonePathId, n);
	return t;
}
function Ro(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let r of e.managerColliderCaches ?? []) {
		if (typeof r.managerPathId != "number") continue;
		let e = /* @__PURE__ */ new Set();
		for (let n of [
			...r.sphereColliderIndexes ?? [],
			...r.capsuleColliderIndexes ?? [],
			...r.panelColliderIndexes ?? []
		]) {
			let i = typeof n == "number" ? t.get(n) : void 0;
			typeof n == "number" && i && zo(r, i) && e.add(n);
		}
		n.set(r.managerPathId, {
			source: r,
			colliderIndexes: e
		});
	}
	return n;
}
function zo(e, t) {
	let n = e.managerNodePath ?? "", r = t.source.nodePath ?? "", i = t.source.shape;
	return n.endsWith("/Position/PositionOffset/Hip") ? i?.sphere ? /\/(?:Left_Thigh|Right_Thigh)\/CL_/.test(r) || /\/Hip\/CL_HipSphereCollider$/.test(r) : !1 : !0;
}
function Bo(e) {
	return new Set((e.activeRootProfile?.activeRoots ?? []).map((e) => fs(e)).filter((e) => !!e));
}
function Vo(e, t) {
	if (t.size === 0) return !0;
	let n = fs(ds(e));
	return n !== null && t.has(n);
}
function Ho(e, t) {
	let n = [];
	for (let r of t.lengthLimitTargets ?? []) {
		let i = Ao(e, r.nodePath ?? r.path, r.runtimePartIndex ?? t.runtimePartIndex);
		i && n.push({
			node: i,
			initialLength: 0
		});
	}
	return n;
}
function Uo(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let [r, i] of Object.entries(e ?? {})) {
		let e = i.map((e) => t.get(e)).filter((e) => !!e);
		e.length > 0 && n.set(r, e);
	}
	return n;
}
function Wo(e, t) {
	return !t || t.colliderIndexes.size === 0 ? e : e.filter((e) => typeof e.source.index == "number" && t.colliderIndexes.has(e.source.index));
}
function Go(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let [r, i] of e.entries()) {
		let e = Wo(i, t);
		e.length > 0 && n.set(r, e);
	}
	return n;
}
function Ko(e, t, n, r, i, a) {
	if (a.size === 1) return {
		root: a.keys().next().value,
		reason: "single manager-cache root"
	};
	let o = fs(ds(n.nodePath));
	if (o && a.has(o)) return {
		root: o,
		reason: "joint root matched candidate root"
	};
	if (t.partKind === "Head" || o === "face") {
		let t = fs(e.rootSelectionProfile?.defaultBodyRoot ?? e.activeRootProfile?.defaultBodyRoot);
		if (t && a.has(t)) return {
			root: t,
			reason: "head/face uses runtime defaultBodyRoot"
		};
		if (a.has("body")) return {
			root: "body",
			reason: "head/face body fallback"
		};
	}
	let s = fs(r?.defaultRoot);
	if (s && a.has(s)) return {
		root: s,
		reason: "bindingDecision.defaultRoot"
	};
	for (let t of e.activeRootProfile?.activeRoots ?? []) {
		let e = fs(t);
		if (e && a.has(e)) return {
			root: e,
			reason: "activeRootProfile active root"
		};
	}
	let c = fs(i?.defaultRoot);
	return c && a.has(c) ? {
		root: c,
		reason: "binding.defaultRoot"
	} : {
		root: null,
		reason: c ? `binding.defaultRoot ${c} not available after manager cache` : "no matching root"
	};
}
function qo(e, t, n, r, i, a, o, s, c) {
	return {
		sourceKind: r?.sourceKind ?? n?.sourceKind ?? "direct",
		colliderFlag: r?.colliderFlag ?? n?.colliderFlag ?? null,
		colliderGroupIndex: null,
		springName: `${e.partKind ?? t.partKind ?? "Part"}:${e.nodeName ?? e.pathId ?? "manager"}`,
		boneName: t.nodeName ?? null,
		bonePath: t.nodePath ?? null,
		sourceSpringBonePathId: X(t.pathId),
		candidateRoots: i ? [...i.entries()].map(([e, t]) => ({
			root: e,
			colliderCount: t.length,
			colliderSourcePathIds: t.map((e) => e.source.pathId).filter((e) => typeof e == "number")
		})) : [],
		defaultRoot: fs(a),
		selectedRoot: o,
		selectedColliderCount: c.length,
		selectedColliderSourcePathIds: c.map((e) => e.source.pathId).filter((e) => typeof e == "number"),
		selectionReason: s
	};
}
function Jo(e) {
	return {
		...e,
		candidateRoots: e.candidateRoots.map((e) => ({
			...e,
			colliderSourcePathIds: [...e.colliderSourcePathIds]
		})),
		selectedColliderSourcePathIds: [...e.selectedColliderSourcePathIds]
	};
}
function Yo(e, t, n) {
	let r = Xo(t, n);
	if (!r) return e;
	let i = /* @__PURE__ */ new Map();
	for (let t of e) {
		let e = t.source.nodeName ?? t.source.scriptName ?? "", n = i.get(e);
		n ? n.push(t) : i.set(e, [t]);
	}
	return e.filter((e) => {
		let t = e.source.nodeName ?? e.source.scriptName ?? "", n = i.get(t);
		return !n || n.length <= 1 || !n.some((e) => e.source.nodePath?.startsWith(r)) || e.source.nodePath?.startsWith(r);
	});
}
function Xo(e, t) {
	return t.nodePath?.startsWith("sit_body/") ? "sit_body/" : t.nodePath?.startsWith("body/") || e.partKind === "Head" || t.nodePath?.startsWith("face/") ? "body/" : null;
}
function Zo(e) {
	return e ? `${e.source.managerNodeName ?? "manager"} manager cache (${e.source.sphereColliderIndexes?.length ?? 0} sphere, ${e.source.capsuleColliderIndexes?.length ?? 0} capsule, ${e.source.panelColliderIndexes?.length ?? 0} panel)` : "no manager cache available";
}
function Qo(e) {
	return e?.active ? {
		active: !0,
		min: e.min ?? 0,
		max: e.max ?? 0
	} : null;
}
function $o(e) {
	return e.isAnimated ? e.dynamicRatio : 1;
}
function es(e, t, n) {
	let r = ts(n.animatedBoneNames);
	return r.size === 0 ? !1 : r.has(t.name) || typeof e.nodeName == "string" && r.has(e.nodeName);
}
function ts(e) {
	return Array.isArray(e) ? new Set(e.filter((e) => typeof e == "string")) : /* @__PURE__ */ new Set();
}
function ns(e, t, n) {
	let r = t > 0 ? 1 / t : e;
	return n === 1 ? r : r * n;
}
function rs(e) {
	let t = Ss(Ss(Ss(e)?.pjskSpringBone)?.runtimeUnitySetup), n = t?.version;
	return n === "0414" || n === 414 ? t : null;
}
function q(e) {
	return {
		x: e.x,
		y: e.y,
		z: e.z,
		length: e.length()
	};
}
function is(e, t) {
	if (t.springDebugAllOffsets) return e;
	let n = (t.springDebugBones ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean);
	return n.length === 0 ? [] : e.filter((e) => {
		let t = [
			e.name,
			e.path,
			e.springName,
			e.sourceBoneName,
			e.sourceBonePath,
			e.pivotSourceName,
			e.pivotSourcePath,
			e.pivotResolvedPath
		].filter((e) => typeof e == "string").join("\n").toLowerCase();
		return n.some((e) => t.includes(e));
	});
}
function as(e) {
	return e.automaticUpdates ? e.enabled ? e.isPaused ? "isPaused=true" : e.isSumOfForcesOnBone ? null : "isSumOfForcesOnBone=false" : "enabled=false" : "automaticUpdates=false";
}
function os(e) {
	return e ? q(e) : null;
}
function ss(e) {
	return {
		x: e.x,
		y: e.y,
		z: e.z,
		w: e.w
	};
}
function J(e) {
	return {
		currTipPos: q(e.currTipPos),
		prevTipPos: q(e.prevTipPos),
		hitNormal: q(e.hitNormal),
		cachedPosition: q(e.cachedPosition),
		cachedMovement: q(e.cachedMovement)
	};
}
function cs(e) {
	return {
		enabled: e.enableAngleLimits,
		hasPivot: !!e.pivotNode,
		pivotName: e.pivotNode?.name || null,
		pivotPath: e.pivotNode && Z(e.pivotNode) || null,
		vectorBefore: null,
		forward: null,
		back: null,
		down: null,
		yApplied: !1,
		zApplied: !1,
		afterY: null,
		afterZ: null,
		vectorAfter: null
	};
}
function ls(e, t) {
	return {
		kind: e.kind,
		name: e.debugName ?? null,
		path: e.debugPath ?? null,
		sourcePathId: e.debugSourcePathId ?? null,
		enabled: e.enabled !== !1,
		status: t.status,
		beforeTailPosition: q(t.beforeTailPosition),
		afterTailPosition: q(t.afterTailPosition),
		hitNormal: q(t.hitNormal),
		localHeadPosition: os(t.details.localHeadPosition),
		localTailPositionBefore: os(t.details.localTailPositionBefore),
		localTailPositionAfter: os(t.details.localTailPositionAfter),
		localTailRadius: t.details.localTailRadius ?? null,
		localSphereOrigin: os(t.details.localSphereOrigin),
		localSphereRadius: t.details.localSphereRadius ?? null,
		localCapsuleStart: os(t.details.localCapsuleStart),
		localCapsuleEnd: os(t.details.localCapsuleEnd),
		capsuleRadius: t.details.capsuleRadius ?? null,
		panelWidth: t.details.panelWidth ?? null,
		panelHeight: t.details.panelHeight ?? null
	};
}
function us(e) {
	return {
		mode: e.mode,
		childCount: e.childCount,
		childNames: [...e.childNames],
		childPaths: [...e.childPaths],
		tailPosition: q(e.tailPosition)
	};
}
function ds(e) {
	if (!e) return null;
	let t = e.indexOf("/");
	return t < 0 ? e : e.slice(0, t);
}
function fs(e) {
	return e ? e.endsWith("/") ? e.slice(0, -1) : e : null;
}
function ps(t) {
	return la(Array.isArray(t) ? new e.Vector3(t[0] ?? 0, t[1] ?? 0, t[2] ?? 0) : aa(t, new e.Vector3()));
}
function ms(e, t) {
	e.updateMatrixWorld(!0);
	let n = hs(pa(e, t.clone()));
	return n ? {
		axis: n,
		source: "computed-local-tip"
	} : {
		axis: ao.clone(),
		source: "fallback-local-tip"
	};
}
function hs(t) {
	let n = Math.fround(t.length());
	return n <= 1e-5 ? null : new e.Vector3(Math.fround(t.x / n), Math.fround(t.y / n), Math.fround(t.z / n));
}
function Y(e, t, n) {
	return X(e[t] ?? e[ys(t)]) ?? n;
}
function gs(t, n) {
	let r = t[n] ?? t[ys(n)];
	return Array.isArray(r) || typeof r == "object" && r ? ps(r) : new e.Vector3();
}
function _s(e, t, n) {
	let r = e[t] ?? e[ys(t)];
	return typeof r == "boolean" ? r : typeof r == "number" ? r !== 0 : n;
}
function vs(e, t) {
	let n = Ss(e[t] ?? e[ys(t)]);
	return X(n?.m_PathID ?? n?.m_pathID ?? n?.pathId);
}
function ys(e) {
	return e.length > 0 ? e[0].toUpperCase() + e.slice(1) : e;
}
function bs(t, n, r) {
	return r > 0 ? e.MathUtils.euclideanModulo(t + n, r) : t + n;
}
function xs(e, t) {
	return typeof e == "number" && Number.isFinite(e) ? e : t;
}
function X(e) {
	return typeof e == "number" && Number.isFinite(e) ? e : null;
}
function Ss(e) {
	return e && typeof e == "object" ? e : null;
}
function Z(e, t) {
	let n = [], r = e;
	for (; r && r !== t;) r.name && !r.name.startsWith("Loaded:") && n.unshift(r.name), r = r.parent;
	return n.join("/");
}
function Cs(e, t) {
	let n = [], r = e;
	for (; r && r !== t;) r.name && !r.name.startsWith("Loaded:") && n.unshift(ws(r.name)), r = r.parent;
	return n.join("/");
}
function ws(e) {
	return e.replace(/_([1-9]\d*)$/, "");
}
function Ts(e) {
	return e.shape?.sphere ? 0 : e.shape?.capsule ? 1 : 2;
}
function Es(t) {
	return t.getWorldScale(new e.Vector3()).x;
}
function Ds(e) {
	let t = e.elements;
	return Math.sqrt(t[0] * t[0] + t[1] * t[1] + t[2] * t[2]);
}
function Os(e) {
	let t = 0, n = e;
	for (; n;) t += 1, n = n.parent;
	return t;
}
function ks(e, t) {
	for (let n = e; n; n = n.parent) if (n === t) return !0;
	return !1;
}
//#endregion
//#region src/engine/prefabNodeLookup.ts
function As(e) {
	let t = /* @__PURE__ */ new Map();
	return e.traverse((n) => {
		if (n === e || !n.name) return;
		let r = [], i = [], a = n;
		for (; a && a !== e;) a.name && (r.push(a.name), i.push(a.name.replace(/_\d+$/, ""))), a = a.parent;
		r.reverse(), i.reverse();
		for (let e = 0; e < r.length; e += 1) {
			let a = r.slice(e).join("/");
			a && t.set(a, n);
			let o = i.slice(e).join("/");
			o && t.set(o, n);
		}
	}), t;
}
//#endregion
//#region src/engine/unityConstraintRuntime.ts
var js = 7, Ms = class {
	graph;
	setup;
	constraints;
	constructor(e, t, n) {
		this.graph = e, this.setup = t, e.root.updateMatrixWorld(!0);
		let r = Array.isArray(t.constraints) ? t.constraints : [];
		this.constraints = r.map((t) => Fs(e, t, n));
	}
	update() {
		this.graph.root.updateMatrixWorld(!0);
		let e = this.constraints.map(Is);
		return this.graph.root.updateMatrixWorld(!0), Ps(this.setup, e);
	}
};
function Ns(e, t, n) {
	if (!t) return null;
	let r = Array.isArray(t.constraints) ? t.constraints : [];
	e.root.updateMatrixWorld(!0);
	let i = r.map((t) => Fs(e, t, n)).map(Is);
	return e.root.updateMatrixWorld(!0), Ps(t, i);
}
function Ps(e, t) {
	let n = t.filter((e) => e.resolvedOwner && e.sources.length > 0 && e.sources.every((e) => e.resolvedSource)).length;
	return {
		version: e.version ?? null,
		sourceKind: e.sourceKind ?? null,
		constraintCount: t.length,
		resolvedCount: n,
		unresolvedCount: t.length - n,
		appliedCount: t.filter((e) => e.applied).length,
		warnings: Array.isArray(e.warnings) ? e.warnings.filter((e) => typeof e == "string") : [],
		constraints: t
	};
}
function Fs(e, t, n) {
	let r = lc(t.type) ?? "unknown", i = lc(t.ownerPath), a = lc(t.ownerName), o = Vs(e, i, a), s = Vs(e, lc(t.worldUpObjectPath), lc(t.worldUpObjectName)).node, c = (Array.isArray(t.sources) ? t.sources : []).map((t) => Rs(e, t, n, r !== "position"));
	return {
		source: t,
		type: r,
		ownerPath: i,
		ownerName: a,
		owner: o,
		worldUpObject: s,
		sources: c,
		sourceDebug: c.map((e) => e.debug)
	};
}
function Is(e) {
	let { source: t, type: n, ownerPath: r, ownerName: i, owner: a, worldUpObject: o, sources: s, sourceDebug: c } = e, l = (e, t) => ({
		type: n,
		status: e,
		reason: t,
		ownerPath: r,
		ownerName: i,
		resolvedOwner: !!a.node,
		applied: !1,
		sources: c
	});
	if (t.enabled === !1 || t.active === !1) return l("skipped", "constraint component is disabled");
	if (!a.node) return l("unresolved", a.reason);
	if (s.length === 0) return l("unresolved", "constraint has no source transforms");
	let u = s.find((e) => !e.node);
	if (u) return l("unresolved", u.debug.sourceName ? `source transform ${u.debug.sourceName} was not uniquely resolved` : "constraint source transform was not resolved");
	let d = s.filter(Bs);
	return n === "parent" ? ec(a.node, d, t) ? Ls(n, r, i, c, "parent constraint applied with height-scaled translation offsets") : l("skipped", "parent constraint has no positive source weight") : n === "rotation" ? nc(a.node, d, t) ? Ls(n, r, i, c, "rotation constraint applied with weighted source rotations") : l("skipped", "rotation constraint has no positive source weight") : n === "position" ? tc(a.node, d, t) ? Ls(n, r, i, c, "position constraint applied in the parent space") : l("skipped", "position constraint has no positive source weight") : n === "aim" ? rc(a.node, d, t, o) ? Ls(n, r, i, c, "aim constraint applied with exported aim/up vectors") : l("skipped", "aim constraint target direction or source weight was invalid") : l("skipped", `unsupported constraint type ${n}`);
}
function Ls(e, t, n, r, i) {
	return {
		type: e,
		status: "applied",
		reason: i,
		ownerPath: t,
		ownerName: n,
		resolvedOwner: !0,
		applied: !0,
		sources: r
	};
}
function Rs(e, t, n, r) {
	let i = lc(t.sourcePath), a = lc(t.sourceName), o = r ? zs(e, i, a) : Vs(e, i, null), s = uc(t.weight) ?? 1, c = sc(t.translationOffset, n), l = cc(t.rotationOffset);
	return {
		node: o.node,
		weight: s,
		translationOffset: c,
		rotationOffset: l,
		debug: {
			sourcePath: i,
			sourceName: a,
			weight: s,
			resolvedSource: !!o.node,
			translationOffset: c ? {
				x: c.x,
				y: c.y,
				z: c.z
			} : null,
			rotationOffset: l ? {
				x: l.x,
				y: l.y,
				z: l.z
			} : null
		}
	};
}
function zs(e, t, n) {
	if (n) {
		let t = null;
		if (e.root.traverse((e) => {
			!t && e.name === n && (t = e);
		}), t) return {
			node: t,
			reason: "rebound by transform name in the combined model"
		};
	}
	return Vs(e, t, n);
}
function Bs(e) {
	return !!e.node;
}
function Vs(e, t, n) {
	if (t) {
		let n = e.nodeByPath.get(t);
		if (n) return {
			node: n,
			reason: "resolved by transform path"
		};
	}
	if (!n) return {
		node: null,
		reason: "constraint transform path and name are missing"
	};
	let r = [];
	for (let t of e.nodeByPath.values()) t.name === n && r.push(t);
	return r.length === 1 ? {
		node: r[0],
		reason: "resolved by exact transform name"
	} : r.length > 1 ? {
		node: null,
		reason: `transform name ${n} matched ${r.length} nodes`
	} : {
		node: null,
		reason: `transform name ${n} was not found`
	};
}
var Hs = (t) => new e.Vector3(-t.x, t.y, t.z), Us = (t) => new e.Quaternion(t.x, -t.y, -t.z, t.w), Ws = Hs, Gs = Us;
function Ks(t) {
	return t.updateMatrixWorld(!0), Hs(t.getWorldPosition(new e.Vector3()));
}
function qs(t) {
	return Us(H(t, new e.Quaternion()));
}
function Js(t) {
	return new e.Quaternion().setFromEuler(new e.Euler(e.MathUtils.degToRad(t.x), e.MathUtils.degToRad(t.y), e.MathUtils.degToRad(t.z), "YXZ"));
}
function Ys(t) {
	let n = new e.Euler().setFromQuaternion(t, "YXZ");
	return new e.Vector3(e.MathUtils.radToDeg(n.x), e.MathUtils.radToDeg(n.y), e.MathUtils.radToDeg(n.z));
}
function Xs(t, n) {
	let r = t.clone().normalize(), i = new e.Vector3().crossVectors(n, r);
	if (i.lengthSq() < 1e-12) return new e.Quaternion().setFromUnitVectors(new e.Vector3(0, 0, 1), r);
	i = i.normalize();
	let a = new e.Vector3().crossVectors(r, i);
	return new e.Quaternion().setFromRotationMatrix(new e.Matrix4().makeBasis(i, a, r));
}
function Zs(t, n) {
	let r = t.reduce((e, t) => e + Math.max(0, t.weight), 0);
	if (r <= 0) return null;
	let i = new e.Vector3();
	for (let e of t) {
		let t = Math.max(0, e.weight);
		if (t <= 0) continue;
		let a = Ks(e.node);
		n && a.add(n(e, qs(e.node))), i.addScaledVector(a, t / r);
	}
	return i;
}
function Qs(e, t) {
	let n = null, r = 0;
	for (let i of e) {
		let e = Math.max(0, i.weight);
		e <= 0 || (n = oc(n, t(i), r, e), r += e);
	}
	return n;
}
function $s(t, n, r, i, a = null) {
	let o = e.MathUtils.clamp(uc(n.weight) ?? 1, 0, 1), s = qs(t.parent);
	if (i) {
		let r = s.clone().invert().multiply(i).normalize(), a = uc(n.rotationAxis) ?? js, c = n.rotationAtRest ? ac(n.rotationAtRest) : Ys(Us(t.quaternion)), l = Ys(r), u = Js(new e.Vector3(ic(a, 1) ? l.x : c.x, ic(a, 2) ? l.y : c.y, ic(a, 4) ? l.z : c.z)), d = Js(c).slerp(u, o).normalize();
		t.quaternion.copy(Gs(d));
	}
	if (r && t.parent) {
		t.parent.updateMatrixWorld(!0);
		let i = Hs(t.parent.worldToLocal(Ws(r)));
		a && i.add(a);
		let s = uc(n.translationAxis) ?? js, c = n.translationAtRest ? ac(n.translationAtRest) : Hs(t.position), l = new e.Vector3(ic(s, 1) ? i.x : c.x, ic(s, 2) ? i.y : c.y, ic(s, 4) ? i.z : c.z);
		t.position.copy(Ws(c.clone().lerp(l, o)));
	}
	t.updateMatrix(), t.updateMatrixWorld(!0);
}
function ec(t, n, r) {
	let i = Zs(n, (t, n) => t.translationOffset ? Hs(t.translationOffset).applyQuaternion(n) : new e.Vector3()), a = Qs(n, (t) => qs(t.node).multiply(t.rotationOffset ? Js(t.rotationOffset) : new e.Quaternion()));
	return !i || !a ? !1 : ($s(t, r, i, a), !0);
}
function tc(t, n, r) {
	let i = Zs(n);
	return i ? ($s(t, r, i, null, r.translationOffset ? ac(r.translationOffset) : new e.Vector3()), !0) : !1;
}
function nc(e, t, n) {
	let r = Qs(t, (e) => qs(e.node));
	if (!r) return !1;
	let i = cc(n.rotationOffset);
	return i && r.multiply(Js(i)), $s(e, n, null, r), !0;
}
function rc(t, n, r, i) {
	let a = Zs(n);
	if (!a) return !1;
	let o = Ks(t), s = a.clone().sub(o);
	if (s.lengthSq() < 1e-12) return !1;
	let c = ac(r.aimVector ?? {
		x: 0,
		y: 0,
		z: 1
	}), l = ac(r.upVector ?? {
		x: 0,
		y: 1,
		z: 0
	}), u = ac(r.worldUpVector ?? {
		x: 0,
		y: 1,
		z: 0
	}), d;
	switch (uc(r.worldUpType) ?? 0) {
		case 1:
			d = i ? Ks(i).sub(o) : new e.Vector3(0, 1, 0);
			break;
		case 2:
			d = i ? u.clone().applyQuaternion(qs(i)) : u.clone();
			break;
		case 3:
			d = u.clone();
			break;
		case 4:
			d = null;
			break;
		default: d = new e.Vector3(0, 1, 0);
	}
	let f = d ? Xs(s, d).multiply(Xs(c, l).invert()) : new e.Quaternion().setFromUnitVectors(c.clone().normalize(), s.clone().normalize()), p = cc(r.rotationOffset);
	return p && f.multiply(Js(p)), $s(t, r, null, f.normalize()), !0;
}
function ic(e, t) {
	return (e & t) !== 0;
}
function ac(t) {
	return aa(t, new e.Vector3());
}
function oc(e, t, n, r) {
	if (!e) return t.clone();
	let i = t.clone();
	return e.dot(i) < 0 && i.set(-i.x, -i.y, -i.z, -i.w), e.slerp(i, r / (n + r)).normalize();
}
function sc(t, n) {
	return !t || typeof t != "object" ? null : ca(aa(t, new e.Vector3())).multiplyScalar(n);
}
function cc(t) {
	return !t || typeof t != "object" ? null : aa(t, new e.Vector3());
}
function lc(e) {
	return typeof e == "string" ? e : null;
}
function uc(e) {
	return typeof e == "number" && Number.isFinite(e) ? e : null;
}
//#endregion
//#region src/engine/unityPrefabRuntime.ts
function dc(e, t) {
	let n = t, r = e.nodeByPath.get("body/Position");
	if (!r) throw Error("Official CharacterModel PositionNote 'body/Position' was not found.");
	return r.scale.setScalar(n), r.updateMatrix(), e.root.updateMatrixWorld(!0), r;
}
function fc(e) {
	return e && typeof e == "object" ? e : {};
}
function pc(e) {
	let t = fc(fc(fc(e).pjskSpringBone).runtimeUnitySetup);
	return t.version === "0414" ? t : null;
}
function mc(e) {
	let t = fc(fc(e).nativeMeshes);
	return t.version === "0414" ? t : null;
}
function Q(e, t) {
	for (let n of t) {
		if (!n) continue;
		let t = e.get(n);
		if (t) return {
			path: n,
			node: t
		};
	}
	return null;
}
function hc(e) {
	return e?.parentingMode === "model_combine_setup";
}
function gc(e, t) {
	e.parent && e.parent.remove(e), t.add(e), e.updateMatrix();
}
function _c(e, t) {
	for (; e.children.length > 0;) gc(e.children[0], t);
}
function vc(e, t, n) {
	let r = [], i = /* @__PURE__ */ new Set();
	for (let a of t) {
		let t = e.get(a);
		t && !i.has(t) && (gc(t, n), i.add(t), r.push(a));
	}
	return r;
}
function yc(e, t, n) {
	e.parent && e.parent.remove(e);
	let r = /* @__PURE__ */ new Set();
	e.traverse((e) => {
		e.userData.pjskModelCombineDestroyed = !0, r.add(e);
	});
	for (let [e, n] of t.entries()) r.has(n) && t.delete(e);
	for (let [e, t] of n.entries()) r.has(t) && n.delete(e);
}
function bc(e, t, n) {
	for (let [r, i] of e.entries()) i === t && e.set(r, n);
}
function xc(e, t, n, r, i) {
	let a = r.childMoveSuffix ?? "_target", o = r.parentRootPath, s = r.childRootPath, c = Q(t, [r.parentCombineNodeAPath ?? r.parentAttachPath]), l = Q(t, [r.parentCombineNodeBPath]), u = Q(t, [r.childCombineNodeAPath ?? r.childOriginPath]), d = Q(t, [r.childCombineNodeBPath]), f = Q(t, [s]);
	if (!o || !s || !c || !l || !u || !d || !f) throw Error("Official model_combine_setup paths were not fully resolved.");
	_c(l.node, d.node);
	let p = c.node.parent, m = u.node.parent;
	if (p && m) {
		for (let e of [...p.children]) e.name.endsWith(a) && gc(e, m);
		let e = vc(t, i, t.get(o) ?? p), n = i.filter((t) => !e.includes(t));
		if (n.length > 0) throw Error(`Official model_combine_setup head renderers were not moved: ${n.join(", ")}.`);
		let c = `${s}/${r.faceRendererName ?? "Face"}`;
		if (!e.includes(c)) throw Error(`Official model_combine_setup face renderer '${c}' was not moved.`);
		gc(u.node, p);
	}
	return u.node.position.copy(c.node.position), u.node.quaternion.copy(c.node.quaternion), u.node.scale.copy(c.node.scale), u.node.updateMatrix(), d.node.position.copy(l.node.position), d.node.quaternion.copy(l.node.quaternion), d.node.scale.copy(l.node.scale), d.node.updateMatrix(), bc(n, c.node, u.node), bc(n, l.node, d.node), yc(l.node, t, n), yc(c.node, t, n), yc(f.node, t, n), t.set(c.path, u.node), t.set(l.path, d.node), r.parentAttachPath && t.set(r.parentAttachPath, u.node), r.parentCombineNodeBPath && t.set(r.parentCombineNodeBPath, d.node), e.updateMatrixWorld(!0), {
		bodyNodeA: c,
		bodyNodeB: l,
		faceNodeA: u,
		faceNodeB: d
	};
}
function Sc(e, t) {
	return [...new Set((pc(e)?.prefabGraphs ?? []).flatMap((e) => e.renderers ?? []).filter((e) => e.typeName === "SkinnedMeshRenderer").map((e) => e.transformPath).filter((e) => !!(e && e.startsWith(`${t}/`))))];
}
function Cc(e, t) {
	let n = pc(e), r = n?.bodyHeadAssembly?.childRootPath, i = t.rendererTransformPath;
	if (!r || !i?.startsWith(`${r}/`)) return !1;
	let a = (n.prefabGraphs ?? []).flatMap((e) => e.renderers ?? []).filter((e) => e.transformPath === i);
	return a.length > 0 && a.every((e) => e.typeName !== "SkinnedMeshRenderer");
}
function wc(e, t) {
	return (mc(e)?.meshes ?? []).find((e) => e.rendererTransformPath?.startsWith(`${t}/`) && typeof e.rootBonePath == "string")?.rootBonePath ?? null;
}
function Tc(e, t) {
	let n = e, r = /* @__PURE__ */ new Set();
	for (; typeof n.parentPathId == "number";) {
		if (typeof n.pathId == "number" && !r.add(n.pathId)) throw Error(`Runtime prefab graph contains a parent cycle at PathID ${n.pathId}.`);
		let e = t.get(n.parentPathId);
		if (!e) break;
		n = e;
	}
	return n;
}
function Ec(e) {
	let t = e.transformPath?.split("/")[0];
	return t ? `${e.runtimePartIndex ?? -1}:${t}` : null;
}
function Dc(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let r of mc(e)?.meshes ?? []) {
		if (typeof r.rendererTransformPathId != "number") continue;
		let e = t.get(r.rendererTransformPathId);
		if (!e) continue;
		let i = Tc(e, t), a = Ec(e);
		if (!a || typeof i.pathId != "number") continue;
		let o = n.get(a);
		if (o !== void 0 && o !== i.pathId) throw Error(`Runtime native meshes reference multiple Unity prefab instances for '${a}' (${o}, ${i.pathId}).`);
		n.set(a, i.pathId);
	}
	return n;
}
function Oc(t, n) {
	let r = n.prefabGraphs ?? [], i = new e.Group();
	i.name = "UnityPrefabSourceRoot", i.userData.pjskUnityPrefabSourceGraph = !0;
	let a = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map();
	for (let e of r) for (let t of e.transforms ?? []) typeof t.pathId != "number" || !t.transformPath || (o.set(t.pathId, t), c.set(t.transformPath, (c.get(t.transformPath) ?? 0) + 1));
	let l = new Set([...c.entries()].filter(([, e]) => e > 1).map(([e]) => e)), u = Dc(t, o);
	for (let t of r) for (let n of t.transforms ?? []) {
		if (typeof n.pathId != "number" || !n.transformPath) continue;
		let t = new e.Object3D();
		t.name = n.name ?? n.transformPath.split("/").pop() ?? `path_${n.pathId}`, t.userData.pjskTransformPath = n.transformPath, t.userData.pjskRuntimePartIndex = n.runtimePartIndex, t.userData.pjskPoseRoot = n.poseRoot ?? null, t.position.copy(ca(aa(n.localPosition, new e.Vector3()))), t.quaternion.copy(ua(oa(n.localRotation))), t.scale.copy(aa(n.localScale, new e.Vector3(1, 1, 1))), t.updateMatrix(), a.set(n.pathId, t);
		let r = Tc(n, o), i = u.get(Ec(n) ?? "");
		(i === void 0 || i === r.pathId || !s.has(n.transformPath)) && s.set(n.transformPath, t);
	}
	for (let [e, t] of a.entries()) {
		let n = o.get(e)?.parentPathId;
		((typeof n == "number" ? a.get(n) : null) ?? i).add(t);
	}
	return i.updateMatrixWorld(!0), {
		root: i,
		nodeByPath: s,
		nodeByPathId: a,
		ambiguousPaths: l
	};
}
function kc(e, t) {
	let n = pc(e);
	if (!n?.prefabGraphs?.length) return null;
	let { root: r, nodeByPath: i, nodeByPathId: a, ambiguousPaths: o } = Oc(e, n);
	r.updateMatrixWorld(!0);
	let s = jc(r), c = n.bodyHeadAssembly;
	if (!hc(c)) throw Error("Runtime package must provide the official model_combine_setup body/head assembly.");
	let l = Q(i, [c.parentAttachPath]), u = Q(i, [c.childRootPath]), d = Q(i, [c.childOriginPath]);
	if (!l || !u || !d) throw Error("Official model_combine_setup body/head roots were not fully resolved.");
	let f = Sc(e, u.path), p = xc(r, i, a, c, f), m = wc(e, l.path.split("/")[0]), h = m ? i.get(m) ?? null : null, g = jc(r), _ = s - g, v = [];
	if (t) {
		let e = As(t);
		for (let [t, n] of i.entries()) {
			let r = e.get(t);
			r && v.push({
				source: n,
				target: r
			});
		}
	}
	let y = {
		active: !0,
		sourcePath: p.bodyNodeA.path,
		targetPath: p.faceNodeA.path,
		reason: null,
		setupVersion: String(n.version ?? ""),
		mountedHeadRootCount: 1,
		mountedHeadOriginPaths: [p.faceNodeA.path],
		assemblyCounts: {
			inputTransforms: s,
			retainedTransforms: g,
			removedTransforms: _,
			capturedCommonRemovedTransforms: 14,
			removedAtLeastCapturedCommonCount: _ >= 14
		},
		targetCount: v.length,
		targetPaths: v.slice(0, 24).map((e) => String(e.source.userData.pjskTransformPath ?? e.source.name)),
		keyNodes: {
			runtimeMount: null,
			modelCombineBodyNeck: Kc(p.bodyNodeA.node, r),
			modelCombineFaceNeck: Kc(p.faceNodeA.node, r)
		}
	};
	return {
		root: r,
		nodeByPath: i,
		nodeByPathId: a,
		ambiguousPaths: o,
		meshCarrierBindings: v,
		bodyAttach: p.faceNodeA.node,
		bodyAttachPath: l.path,
		headRoot: p.faceNodeA.node,
		headRootPath: p.faceNodeA.path,
		headOrigin: p.faceNodeA.node,
		headOriginPath: p.faceNodeA.path,
		bodyRootBone: h,
		bodyRootBonePath: m,
		headRendererPaths: f,
		debug: y
	};
}
function Ac(e) {
	let t = pc(e);
	if (!t?.prefabGraphs?.length) return null;
	let { root: n, nodeByPath: r, nodeByPathId: i, ambiguousPaths: a } = Oc(e, t), o = jc(n);
	return {
		root: n,
		nodeByPath: r,
		nodeByPathId: i,
		ambiguousPaths: a,
		meshCarrierBindings: [],
		bodyAttach: null,
		bodyAttachPath: null,
		headRoot: null,
		headRootPath: null,
		headOrigin: null,
		headOriginPath: null,
		bodyRootBone: null,
		bodyRootBonePath: null,
		headRendererPaths: [],
		debug: {
			active: !1,
			sourcePath: null,
			targetPath: null,
			reason: "single part prefab (no model_combine_setup)",
			setupVersion: String(t.version ?? ""),
			mountedHeadRootCount: 0,
			mountedHeadOriginPaths: [],
			assemblyCounts: {
				inputTransforms: o,
				retainedTransforms: o,
				removedTransforms: 0,
				capturedCommonRemovedTransforms: 0,
				removedAtLeastCapturedCommonCount: !1
			},
			targetCount: 0,
			targetPaths: [],
			keyNodes: {
				runtimeMount: null,
				modelCombineBodyNeck: null,
				modelCombineFaceNeck: null
			}
		}
	};
}
function jc(e) {
	let t = 0;
	return e.traverse((n) => {
		n !== e && (t += 1);
	}), t;
}
function Mc(t, n) {
	let r = mc(n), i = r?.meshes ?? [];
	if (!r || i.length === 0) return {
		meshCount: 0,
		boneCount: t.nodeByPath.size,
		skinnedMeshCount: 0,
		skinBindings: [],
		error: "Unity runtime nativeMeshes version 0414 is missing or empty.",
		warnings: r?.warnings ?? []
	};
	let a = 0, o = 0, s = [], c = [...r.warnings ?? []], l = [];
	t.root.updateMatrixWorld(!0);
	for (let r of i) {
		if (Cc(n, r)) continue;
		let i = r.rendererTransformPath, u = r.bonePaths ?? [], d = r.bonePathIds ?? [], f = [
			...typeof r.rendererTransformPathId == "number" ? [] : [i],
			...d.length === 0 ? u : [],
			...typeof r.rootBonePathId == "number" ? [] : [r.rootBonePath]
		].filter((e) => !!(e && t.ambiguousPaths.has(e)));
		if (f.length > 0) {
			let e = `Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' has an ambiguous legacy PathID-less skin binding (${[...new Set(f)].join(", ")}); regenerate it with a current Haruki-3D-Exporter.`;
			c.push(e), l.push(e);
			continue;
		}
		if (d.length > 0 && d.length !== u.length) {
			let e = `Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' has ${u.length} bone paths but ${d.length} bone PathIDs; regenerate it with a current Haruki-3D-Exporter.`;
			c.push(e), l.push(e);
			continue;
		}
		let p = typeof r.rendererTransformPathId == "number" ? t.nodeByPathId.get(r.rendererTransformPathId) : i ? t.nodeByPath.get(i) : null;
		if (!p) {
			let e = `Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' skipped: renderer transform '${i ?? "<null>"}' was not found.`;
			c.push(e), l.push(e);
			continue;
		}
		let m = Ic(r);
		if (!m) {
			let e = `Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' skipped: invalid geometry payload.`;
			c.push(e), l.push(e);
			continue;
		}
		let h = r.submeshes ?? [];
		if (h.length === 0 || m.groups.length !== h.length) {
			m.dispose();
			let e = `Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' has no exact submesh/material-slot mapping.`;
			c.push(e), l.push(e);
			continue;
		}
		let g = h.map((t, n) => {
			if (!t.materialKey || typeof t.slotIndex != "number") throw Error(`Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' has a submesh without material identity; regenerate it with Haruki-3D-Exporter materialKey runtime support.`);
			if (t.slotIndex !== n) throw Error(`Native mesh '${r.meshPath ?? r.meshName ?? "<unnamed>"}' material slot ${t.slotIndex} is out of order; expected ${n}.`);
			let i = new e.MeshBasicMaterial({
				color: 16777215,
				vertexColors: m.hasAttribute("color")
			});
			return i.name = t.materialName ?? r.meshName ?? r.meshPath ?? "native_material", i.userData.pjskMaterialKey = t.materialKey, i.userData.pjskMaterialSlotIndex = t.slotIndex, i.userData.pjskPlaceholderMaterial = !0, i;
		}), _ = r.meshName ?? r.meshPath?.split("/").pop() ?? "UnityNativeMesh", v = u.map((e, n) => e === "" ? p : d.length > 0 ? t.nodeByPathId.get(d[n]) : t.nodeByPath.get(e)).filter((e) => !!e), y, b = null, x = [];
		if (u.length > 0) {
			if (v.length !== u.length) {
				let e = `Native mesh '${r.meshPath ?? _}' skipped: ${u.length - v.length} skin bones were unresolved.`;
				c.push(e), l.push(e), m.dispose();
				continue;
			}
			let t = new e.SkinnedMesh(m, g);
			y = t, b = t, x = v, o += 1;
		} else y = new e.Mesh(m, g);
		if (y.name = _, y.userData.pjskNativeUnityMesh = !0, y.userData.pjskPartKind = r.partKind ?? null, y.userData.pjskRendererPathId = r.rendererPathId ?? null, y.frustumCulled = !1, p.add(y), b) {
			t.root.updateMatrixWorld(!0), b.updateMatrixWorld(!0);
			let n = Fc(r, x.length, c), a = b.matrixWorld.clone();
			if (n.length > 0) {
				let e = a.clone().invert();
				for (let t of n) t.multiply(e);
			}
			let o = new e.Skeleton(x, n.length > 0 ? n : void 0);
			n.length === 0 && o.calculateInverses(), b.bind(o, a);
			let l = Nc(x[0], o.boneInverses[0]), u = Pc(x, o.boneInverses), d = i && t.headRendererPaths.includes(i) ? t.bodyRootBone ?? null : typeof r.rootBonePathId == "number" ? t.nodeByPathId.get(r.rootBonePathId) ?? null : r.rootBonePath ? t.nodeByPath.get(r.rootBonePath) ?? null : null;
			y.userData.pjskUnityRootBone = d, s.push({
				meshName: _,
				partKind: r.partKind ?? null,
				rendererTransformPath: i ?? null,
				rootBonePath: r.rootBonePath ?? null,
				rootBoneResolved: typeof r.rootBonePathId == "number" ? t.nodeByPathId.has(r.rootBonePathId) : r.rootBonePath ? t.nodeByPath.has(r.rootBonePath) : !1,
				effectiveRootBonePath: i && t.headRendererPaths.includes(i) ? t.bodyRootBonePath : r.rootBonePath ?? null,
				effectiveRootBoneResolved: i && t.headRendererPaths.includes(i) ? !!t.bodyRootBone : typeof r.rootBonePathId == "number" ? t.nodeByPathId.has(r.rootBonePathId) : r.rootBonePath ? t.nodeByPath.has(r.rootBonePath) : !1,
				boneCount: x.length,
				...l,
				...u
			});
		}
		a += 1;
	}
	return t.root.updateMatrixWorld(!0), {
		meshCount: a,
		boneCount: t.nodeByPath.size,
		skinnedMeshCount: o,
		skinBindings: s,
		error: l.length > 0 ? l.join(" ") : a > 0 ? null : "Unity runtime nativeMeshes did not produce any renderable mesh.",
		warnings: c
	};
}
function Nc(t, n) {
	let r = new e.Matrix4().multiplyMatrices(t.matrixWorld, n), i = new e.Vector3(), a = new e.Quaternion(), o = new e.Vector3();
	return r.decompose(i, a, o), {
		restTranslation: Wc(i),
		restScale: Wc(o)
	};
}
function Pc(t, n) {
	if (t.length < 2 || n.length !== t.length) return {
		restMatrixSpread: 0,
		restMatrixSpreadBonePath: null
	};
	let r = new e.Matrix4().multiplyMatrices(t[0].matrixWorld, n[0]), i = new e.Matrix4(), a = 0, o = null;
	for (let e = 1; e < t.length; e += 1) {
		i.multiplyMatrices(t[e].matrixWorld, n[e]);
		for (let n = 0; n < 16; n += 1) {
			let s = Math.abs(i.elements[n] - r.elements[n]);
			s > a && (a = s, o = String(t[e].userData.pjskTransformPath ?? t[e].name));
		}
	}
	let s = Number(a.toFixed(6));
	return {
		restMatrixSpread: s,
		restMatrixSpreadBonePath: s > 0 ? o : null
	};
}
function Fc(t, n, r) {
	let i = t.boneInverseBindMatrices ?? [];
	if (n === 0 || i.length === 0) {
		if (n === 0 && i.length === 0) return [];
		throw Error(`Native mesh inverse bind matrices are missing for ${n} bones.`);
	}
	if (i.length !== n * 16) throw Error(`Native mesh '${t.meshPath ?? t.meshName ?? "<unnamed>"}' has ${i.length} inverse bind matrix floats for ${n} bones; expected ${n * 16}.`);
	let a = [];
	for (let t = 0; t < i.length; t += 16) a.push(new e.Matrix4().fromArray(i, t));
	return a;
}
function Ic(t) {
	let n = t.positions ?? [];
	if (n.length === 0 || n.length % 3 != 0) return null;
	let r = n.length / 3, i = new e.BufferGeometry();
	if (i.setAttribute("position", new e.Float32BufferAttribute(n, 3)), $(t, "normals", r * 3), $(t, "tangents", r * 4), $(t, "uv0", r * 2), $(t, "uv1", r * 2), $(t, "uv2", r * 2), $(t, "colors", r * 4), $(t, "skinIndices", r * 4), $(t, "skinWeights", r * 4), (t.skinIndices?.length ?? 0) !== (t.skinWeights?.length ?? 0)) throw Error(`Native mesh '${t.meshPath ?? t.meshName ?? "<unnamed>"}' has incomplete skin indices/weights.`);
	(t.normals?.length ?? 0) > 0 && i.setAttribute("normal", new e.Float32BufferAttribute(t.normals, 3)), (t.tangents?.length ?? 0) > 0 && i.setAttribute("tangent", new e.Float32BufferAttribute(t.tangents, 4)), (t.uv0?.length ?? 0) > 0 && i.setAttribute("uv", new e.Float32BufferAttribute(t.uv0, 2)), (t.uv1?.length ?? 0) > 0 && i.setAttribute("uv1", new e.Float32BufferAttribute(t.uv1, 2)), (t.uv2?.length ?? 0) > 0 && i.setAttribute("uv2", new e.Float32BufferAttribute(t.uv2, 2)), (t.colors?.length ?? 0) > 0 && i.setAttribute("color", new e.Float32BufferAttribute(t.colors, 4)), (t.skinIndices?.length ?? 0) > 0 && i.setAttribute("skinIndex", new e.Uint16BufferAttribute(t.skinIndices, 4)), (t.skinWeights?.length ?? 0) > 0 && i.setAttribute("skinWeight", new e.Float32BufferAttribute(t.skinWeights, 4));
	let a = [];
	for (let e of t.submeshes ?? []) {
		let n = a.length, o = e.indices ?? [];
		if (o.length === 0 || o.some((e) => !Number.isInteger(e) || e < 0 || e >= r)) throw Error(`Native mesh '${t.meshPath ?? t.meshName ?? "<unnamed>"}' has invalid submesh indices.`);
		a.push(...o), i.addGroup(n, o.length, i.groups.length);
	}
	a.length > 0 && i.setIndex(a);
	let o = [], s = [], c = [], l = /* @__PURE__ */ new Set();
	for (let n of t.morphTargets ?? []) {
		let i = n.name;
		if (typeof i != "string" || i.trim().length === 0) throw Error(`Native mesh '${t.meshPath ?? t.meshName ?? "<unnamed>"}' has a morph target without a name.`);
		if (l.has(i)) throw Error(`Native mesh '${t.meshPath ?? t.meshName ?? "<unnamed>"}' has duplicate target name '${i}'.`);
		if (l.add(i), n.hasPositionDeltas !== !0) throw Error(`Native morph target '${i}' must explicitly declare position deltas present with hasPositionDeltas=true.`);
		if (typeof n.hasNormalDeltas != "boolean") throw Error(`Native morph target '${i}' must explicitly declare hasNormalDeltas.`);
		if (typeof n.hasTangentDeltas != "boolean") throw Error(`Native morph target '${i}' must explicitly declare hasTangentDeltas.`);
		let a = n.indices, u = n.positionDeltas, d = n.normalDeltas, f = n.tangentDeltas;
		if (!a || a.length === 0) throw Error(`Native morph target '${i}' must contain a non-empty indices array.`);
		if (!u || u.length !== a.length * 3) throw Error(`Native morph target '${i}' has invalid positionDeltas length.`);
		if (!d || d.length !== (n.hasNormalDeltas ? a.length * 3 : 0)) throw Error(`Native morph target '${i}' has invalid normalDeltas length for hasNormalDeltas=${n.hasNormalDeltas}.`);
		if (!f || f.length !== (n.hasTangentDeltas ? a.length * 3 : 0)) throw Error(`Native morph target '${i}' has invalid tangentDeltas length for hasTangentDeltas=${n.hasTangentDeltas}.`);
		if (!Array.from(u).every(Number.isFinite) || !Array.from(d).every(Number.isFinite) || !Array.from(f).every(Number.isFinite)) throw Error(`Native morph target '${i}' delta arrays must contain only finite numbers.`);
		let p = new Float32Array(r * 3), m = n.hasNormalDeltas ? new Float32Array(r * 3) : null, h = n.hasTangentDeltas ? new Float32Array(r * 3) : null, g = /* @__PURE__ */ new Set();
		for (let e = 0; e < a.length; e += 1) {
			let t = a[e];
			if (!Number.isInteger(t) || t < 0 || t >= r) throw Error(`Native morph target '${i}' has invalid vertex index ${t}.`);
			if (g.has(t)) throw Error(`Native morph target '${i}' has duplicate vertex index ${t}.`);
			g.add(t), p[t * 3] = u[e * 3], p[t * 3 + 1] = u[e * 3 + 1], p[t * 3 + 2] = u[e * 3 + 2], m && (m[t * 3] = d[e * 3], m[t * 3 + 1] = d[e * 3 + 1], m[t * 3 + 2] = d[e * 3 + 2]), h && (h[t * 3] = f[e * 3], h[t * 3 + 1] = f[e * 3 + 1], h[t * 3 + 2] = f[e * 3 + 2]);
		}
		let _ = new e.BufferAttribute(p, 3);
		if (_.name = i, o.push(_), m) {
			let t = new e.BufferAttribute(m, 3);
			t.name = i, s.push(t);
		}
		if (h) {
			let t = new e.BufferAttribute(h, 3);
			t.name = i, c.push(t);
		}
	}
	if (o.length > 0 && (i.morphAttributes.position = o, i.morphTargetsRelative = !0), s.length > 0 && s.length !== o.length) throw Error(`Native mesh '${t.meshPath ?? t.meshName ?? "<unnamed>"}' has mixed normal delta presence across morph targets.`);
	if (s.length > 0 && (i.morphAttributes.normal = s), c.length > 0 && c.length !== o.length) throw Error(`Native mesh '${t.meshPath ?? t.meshName ?? "<unnamed>"}' has mixed tangent delta presence across morph targets.`);
	if (c.length > 0) {
		let e = i.morphAttributes;
		e.tangent = c;
	}
	return i.computeBoundingSphere(), i;
}
function $(e, t, n) {
	let r = e[t] ?? [];
	if (r.length !== 0 && r.length !== n) throw Error(`Native mesh '${e.meshPath ?? e.meshName ?? "<unnamed>"}' attribute '${t}' has ${r.length} values; expected ${n}.`);
}
function Lc(e, t, n, r) {
	e.root.updateMatrixWorld(!0);
	let i = r ? r.update() : Ns(e, pc(t)?.constraintSetup, n);
	for (let t of e.meshCarrierBindings) t.target.position.copy(t.source.position), t.target.quaternion.copy(t.source.quaternion), t.target.scale.copy(t.source.scale), t.target.updateMatrix();
	return e.root.updateMatrixWorld(!0), i;
}
function Rc(e, t, n) {
	let r = pc(t)?.constraintSetup;
	return r ? new Ms(e, r, n) : null;
}
function zc(e, t, n) {
	let r = {
		...e?.debug ?? n,
		setupVersion: Bc(t)
	};
	if (!e) return r;
	let i = e.root;
	i.updateMatrixWorld(!0);
	let a = pc(t)?.bodyHeadAssembly, o = As(i), s = (t) => {
		let n = Q(e.nodeByPath, t) ?? Vc(o, t);
		return n ? Kc(n.node, i) : null;
	}, c = s([
		a?.parentCombineNodeAPath ?? "",
		e.debug.sourcePath ?? "",
		"body/Position/PositionOffset/Hip/Waist/Spine/Chest/Neck",
		"body/Position/Hip/Waist/Spine/Chest/Neck"
	]), l = s([
		a?.parentCombineNodeBPath ?? "",
		e.debug.sourcePath ? `${e.debug.sourcePath}/Head` : "",
		"body/Position/PositionOffset/Hip/Waist/Spine/Chest/Neck/Head",
		"body/Position/Hip/Waist/Spine/Chest/Neck/Head"
	]), u = s(["face/Position"]), d = s([
		a?.childCombineNodeAPath ?? "",
		e.debug.targetPath ?? "",
		"face/Position/Hip/Waist/Spine/Chest/Neck"
	]), f = s([
		a?.childCombineNodeBPath ?? "",
		e.debug.targetPath ? `${e.debug.targetPath}/Head` : "",
		"face/Position/Hip/Waist/Spine/Chest/Neck/Head"
	]), p = s(["mdl_chr_IDL_A_00/Position", "mdl_chr_IDL_A_00/Position_4"]);
	return {
		...r,
		positionRoots: qc(i),
		assemblyDistances: {
			bodyNeckToFaceNeck: null,
			bodyHeadToFaceHead: null
		},
		keyNodes: {
			...r.keyNodes ?? {},
			bodyNeck: c,
			bodyHead: l,
			facePosition: u,
			faceNeck: d,
			faceHead: f,
			meshContainerPosition: p
		}
	};
}
function Bc(e) {
	return pc(e) ? "0414" : "";
}
function Vc(e, t) {
	for (let n of t) {
		let t = e.get(n);
		if (t) return {
			node: t,
			path: n
		};
	}
	return null;
}
function Hc(e) {
	return e.replace(/_\d+$/, "");
}
function Uc(e, t, n = !1) {
	let r = [], i = e;
	for (; i && i !== t;) i.name && r.push(n ? Hc(i.name) : i.name), i = i.parent;
	return r.reverse().join("/");
}
function Wc(e) {
	return {
		x: Number(e.x.toFixed(5)),
		y: Number(e.y.toFixed(5)),
		z: Number(e.z.toFixed(5))
	};
}
function Gc(e) {
	return {
		x: Number(e.x.toFixed(5)),
		y: Number(e.y.toFixed(5)),
		z: Number(e.z.toFixed(5)),
		w: Number(e.w.toFixed(5))
	};
}
function Kc(t, n) {
	t.updateMatrixWorld(!0);
	let r = new e.Vector3(), i = new e.Quaternion(), a = new e.Vector3(0, 0, 1);
	return t.getWorldPosition(r), H(t, i), a.applyQuaternion(i).normalize(), {
		path: Uc(t, n),
		canonicalPath: Uc(t, n, !0),
		parentPath: t.parent && t.parent !== n ? Uc(t.parent, n) : null,
		destroyed: t.userData.pjskModelCombineDestroyed === !0,
		localPosition: Wc(t.position),
		localQuaternion: Gc(t.quaternion),
		worldPosition: Wc(r),
		worldQuaternion: Gc(i),
		worldForward: Wc(a)
	};
}
function qc(e) {
	let t = [], n = /* @__PURE__ */ new Set();
	return e.updateMatrixWorld(!0), e.traverse((r) => {
		if (r === e || !r.name || n.has(r)) return;
		let i = Uc(r, e, !0), a = i === "face/Position", o = i === "body/Position", s = i.endsWith("/Position") && i.split("/").some((e) => e.startsWith("mdl_chr_"));
		!a && !o && !s || (n.add(r), t.push(Kc(r, e)));
	}), t;
}
//#endregion
export { Mt as A, n as B, Si as C, Kt as D, mn as E, w as F, h as I, s as L, _t as M, gt as N, Jt as O, Be as P, r as R, ta as S, hn as T, ua as _, Mc as a, na as b, As as c, ba as d, Oa as f, Wa as g, Ga as h, Rc as i, vt as j, jt as k, lo as l, Ia as m, Ac as n, zc as o, Ra as p, kc as r, Lc as s, dc as t, wo as u, H as v, rn as w, ea as x, sa as y, i as z };
