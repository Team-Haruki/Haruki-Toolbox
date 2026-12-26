// src/unity/cores.ts
function e() {
	let { hardwareConcurrency: e, userAgent: t = "", maxTouchPoints: n = 0 } = globalThis.navigator ?? {}, r = /Android|iPhone|iPad|Mobile/.test(t) || /Macintosh/.test(t) && n > 1;
	return Math.min(e || 2, r ? 4 : 1e400);
}
// src/unity/workerPool.ts
var t = class {
	create;
	here;
	most;
	rest;
	spent;
	pack;
	waiting = [];
	behind = [];
	working = 0;
	idle = /* @__PURE__ */ new Map();
	workers = 0;
	constructor(e, t, n = 4, r = 1e4, i = () => !1, a = (e) => [e, []]) {
		this.create = e, this.here = t, this.most = n, this.rest = r, this.spent = i, this.pack = a;
	}
	get limit() {
		return Math.min(this.most, Math.max(1, e() - 1));
	}
	warm() {
		if (typeof Worker < "u" && typeof document < "u") for (; this.workers < this.limit;) this.workers++, this.start(this.create());
	}
	async run(e, t = !1) {
		return typeof Worker > "u" || typeof document > "u" ? this.here(e) : await new Promise((n, r) => {
			(t ? this.behind : this.waiting).push({
				job: e,
				later: t,
				resolve: n,
				reject: r
			}), this.next();
		});
	}
	next() {
		let [e] = this.idle;
		e ? (clearTimeout(e[1]), this.idle.delete(e[0]), this.start(e[0])) : this.workers < this.limit && (this.workers++, this.start(this.create()));
	}
	take() {
		return this.waiting.shift() ?? (this.working < Math.max(1, this.limit - (this.limit >> 2)) ? this.behind.shift() : void 0);
	}
	start(e) {
		let t = this.take();
		if (t) t.later && this.working++, e.onmessage = ({ data: n }) => {
			if (t.later && this.working--, typeof n == "string") t.reject(Error(n));
			else {
				let r = this.spent(n);
				if (t.resolve(n), r) {
					e.terminate(), this.workers--, (this.waiting.length || this.behind.length) && this.next();
					return;
				}
			}
			this.start(e);
		}, e.onerror = (n) => {
			n.preventDefault(), e.terminate(), this.workers--, t.later && this.working--, new Promise((e) => e(this.here(t.job))).then(t.resolve, t.reject), (this.waiting.length || this.behind.length) && this.next();
		}, e.postMessage(...this.pack(t.job));
		else {
			let t = () => {
				clearTimeout(this.idle.get(e)), this.idle.delete(e), e.terminate(), this.workers--;
			};
			this.idle.set(e, setTimeout(t, this.rest)), e.onerror = (e) => {
				e.preventDefault(), t();
			};
		}
	}
};
export { e as n, t };
