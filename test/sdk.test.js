const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SOURCE = fs.readFileSync(
  path.join(__dirname, "..", "embedded-intragation.js"),
  "utf8"
);

const reply = (status, body) => ({ status, body });
const authOk = (expiresIn = 1800) =>
  reply(200, { success: true, data: { accessToken: "SECRET-TOKEN", expiresIn } });
const linkOk = (n = 1) =>
  reply(200, { success: true, data: { embedUrl: `https://pay.test/e?n=${n}` } });

function happyServer(expiresIn) {
  let links = 0;
  return (url) =>
    url.includes("authenticate") ? authOk(expiresIn) : linkOk(++links);
}

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

/** Carga el SDK en un sandbox con reloj, fetch y DOM falsos. */
function load(handler, { env = "web" } = {}) {
  const calls = [];
  const logs = [];
  const timers = new Map();
  let now = 0;
  let nextId = 0;

  const clock = {
    async tick(ms) {
      const end = now + ms;
      for (;;) {
        await flush();
        const due = [...timers]
          .filter(([, t]) => t.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = end;
      await flush();
    },
  };

  class HTMLElement {}
  const container = new HTMLElement();
  container.kids = [];
  container.autoLoad = true;
  Object.defineProperty(container, "innerHTML", {
    get: () => container.html,
    set(value) {
      container.html = value;
      container.kids.forEach((kid) => (kid.isConnected = false));
      container.kids = [];
    },
  });
  container.appendChild = (child) => {
    child.isConnected = true;
    container.kids.push(child);
    if (container.autoLoad) {
      ctx.setTimeout(() => child.isConnected && child.listeners.load(), 5);
    }
  };

  const ctx = {
    AbortController,
    console: {
      log: (...args) => logs.push(args),
      warn: (...args) => logs.push(args),
      error: (...args) => logs.push(args),
    },
    setTimeout: (fn, ms) => {
      timers.set(++nextId, { fn, at: now + (ms || 0), ms });
      return nextId;
    },
    clearTimeout: (id) => timers.delete(id),
    fetch: async (url, options) => {
      calls.push({ url, options });
      const res = await handler(url, options);
      return {
        ok: res.status < 400,
        status: res.status,
        statusText: "x",
        text: async () => JSON.stringify(res.body),
      };
    },
  };

  if (env === "web") {
    ctx.HTMLElement = HTMLElement;
    ctx.window = ctx.self = ctx;
    ctx.document = {
      readyState: "complete",
      createElement: () => ({
        style: {},
        listeners: {},
        setAttribute() {},
        addEventListener(event, fn) {
          this.listeners[event] = fn;
        },
      }),
      querySelectorAll: () => [],
      getElementById: () => null,
      querySelector: () => null,
    };
  } else {
    ctx.module = { exports: {} };
    ctx.exports = ctx.module.exports;
    if (env === "node") ctx.process = { versions: { node: "20.0.0" } };
    if (env === "react-native") ctx.navigator = { product: "ReactNative" };
  }

  vm.createContext(ctx);
  vm.runInContext(SOURCE, ctx);
  const sdk = env === "web" ? ctx.SintesisPasarela : ctx.module.exports;
  const create = (config) =>
    sdk.create({ apiKey: "key", autoInit: false, ...config });

  return { sdk, ctx, create, calls, logs, timers, clock, container };
}

async function initialized(t, config) {
  const pasarela = t.create(config);
  await pasarela.init();
  return pasarela;
}

test("los valores undefined no pisan los defaults", async () => {
  const t = load(happyServer());
  await initialized(t, { baseUrl: undefined, timeout: undefined });
  assert.match(t.calls[0].url, /^https:\/\/.+\/auth\/authenticate$/);
});

test("autoInit queda desactivado fuera de web", async () => {
  const t = load(happyServer(), { env: "react-native" });
  t.create({ autoInit: true });
  await flush();
  assert.strictEqual(t.calls.length, 0);
});

test("expiresIn corto no genera un bucle de renovación", async () => {
  const t = load(happyServer(60));
  await initialized(t);
  await t.clock.tick(29000);
  assert.strictEqual(t.calls.length, 2);
  await t.clock.tick(1000);
  assert.strictEqual(t.calls.length, 4);
});

test("un init fallido no deja timers de renovación", async () => {
  const t = load((url) =>
    url.includes("authenticate") ? authOk(160) : reply(500, {})
  );
  const result = assert.rejects(t.create().init(), /HTTP 500/);
  await t.clock.tick(60000);
  await result;
  assert.strictEqual(t.timers.size, 0);
  const total = t.calls.length;
  await t.clock.tick(600000);
  assert.strictEqual(t.calls.length, total);
});

test("un 401 no se reintenta", async () => {
  const t = load(() => reply(401, {}));
  const result = assert.rejects(t.create().init(), /HTTP 401/);
  await t.clock.tick(60000);
  await result;
  assert.strictEqual(t.calls.length, 1);
});

test("los errores 5xx y de red se reintentan con backoff exponencial", async () => {
  for (const fail of [() => reply(503, {}), () => Promise.reject(new TypeError("offline"))]) {
    const t = load(fail);
    const result = assert.rejects(t.create().init(), /Error de red/);
    await t.clock.tick(999);
    assert.strictEqual(t.calls.length, 1);
    await t.clock.tick(501);
    assert.strictEqual(t.calls.length, 2);
    await t.clock.tick(60000);
    await result;
    assert.strictEqual(t.calls.length, 4);
  }
});

test("debug no registra tokens, URL embebida ni datos del cliente", async () => {
  const t = load(happyServer());
  const pasarela = await initialized(t, {
    debug: true,
    customerInfo: { email: "ana@test.bo", identityNumber: "8569751" },
  });
  await pasarela.setCustomerInfo({ email: "eva@test.bo" });
  const dump = JSON.stringify(t.logs);
  assert.ok(t.logs.length > 0);
  for (const secret of ["SECRET-TOKEN", "pay.test", "ana@test", "eva@test", "8569751"]) {
    assert.ok(!dump.includes(secret), `el log contiene ${secret}`);
  }
});

test("destroy() cancela un init en curso", async () => {
  let release;
  const gate = new Promise((r) => (release = r));
  const errors = [];
  let successes = 0;
  const t = load(async () => (await gate, authOk()));
  const pasarela = t.create({
    onError: (e) => errors.push(e),
    onSuccess: () => successes++,
  });
  const result = assert.rejects(pasarela.init(), /destruida/);
  await flush();
  pasarela.destroy();
  release();
  await result;
  assert.strictEqual(pasarela.accessToken, null);
  assert.strictEqual(pasarela.isInitialized, false);
  assert.strictEqual(pasarela.isLoading, false);
  assert.strictEqual(t.timers.size, 0);
  assert.strictEqual(t.calls.length, 1);
  assert.strictEqual(errors.length + successes, 0);
});

test("dos render() simultáneos no borran el iframe válido", async () => {
  const t = load(happyServer());
  const pasarela = await initialized(t);
  const renders = Promise.all([
    pasarela.render(t.container),
    pasarela.render(t.container),
  ]);
  await t.clock.tick(40000);
  await renders;
  assert.strictEqual(t.container.kids.length, 1);
  assert.doesNotMatch(String(t.container.html), /sintesis-error/);
});

test("un render fallido no bloquea el siguiente", async () => {
  const t = load(happyServer());
  const pasarela = await initialized(t, { timeout: 100 });
  t.container.autoLoad = false;
  const failed = assert.rejects(pasarela.render(t.container), /Timeout/);
  await t.clock.tick(200);
  await failed;
  t.container.autoLoad = true;
  const next = pasarela.render(t.container);
  await t.clock.tick(200);
  assert.strictEqual((await next).type, "iframe");
});

test("en Node usa el fetch nativo", async () => {
  const t = load(happyServer(), { env: "node" });
  await initialized(t);
  assert.strictEqual(t.calls.length, 2);
});

for (const env of ["web", "node", "react-native"]) {
  test(`aplica timeout a las llamadas HTTP (${env})`, async () => {
    const t = load(() => new Promise(() => {}), { env });
    const result = assert.rejects(t.create({ timeout: 500 }).init(), /Timeout/);
    await t.clock.tick(60000);
    await result;
    assert.strictEqual(t.calls.length, 4);
    assert.ok(t.calls[0].options.signal.aborted);
  });
}

test("setCustomerInfo() durante un init no pierde los datos", async () => {
  let release;
  const gate = new Promise((r) => (release = r));
  const server = happyServer();
  const t = load(async (url) => {
    if (url.includes("generate-link")) await gate;
    return server(url);
  });
  const pasarela = t.create();
  const init = pasarela.init();
  await flush();
  const update = pasarela.setCustomerInfo({ email: "eva@test.bo" });
  release();
  await Promise.all([init, update]);
  assert.match(t.calls[t.calls.length - 1].options.body, /eva@test\.bo/);
});

test("setCustomerInfo() actualiza el iframe ya renderizado", async () => {
  const t = load(happyServer());
  const pasarela = await initialized(t);
  const render = pasarela.render(t.container);
  await t.clock.tick(10);
  await render;
  await pasarela.setCustomerInfo({ email: "eva@test.bo" });
  assert.strictEqual(t.container.kids[0].src, "https://pay.test/e?n=2");
});

const RENEWAL = 1740000; // token de 1800 s menos 60 s de margen

/** Servidor que responde `status` en la autenticación mientras esté definido. */
function flakyServer() {
  const server = happyServer();
  const state = { status: 0 };
  state.handler = (url) =>
    state.status ? reply(state.status, {}) : server(url);
  return state;
}

async function renewable(config) {
  const server = flakyServer();
  const t = load(server.handler);
  const errors = [];
  const renewed = [];
  let successes = 0;
  const pasarela = await initialized(t, {
    onSuccess: () => successes++,
    onError: (e) => errors.push(e.context),
    onTokenExpired: (e) => renewed.push(e),
    ...config,
  });
  return { t, server, pasarela, errors, renewed, successes: () => successes };
}

test("onSuccess no se repite al renovar ni al llamar a refresh()", async () => {
  const r = await renewable();
  await r.t.clock.tick(RENEWAL);
  await r.pasarela.refresh();
  assert.strictEqual(r.renewed.length, 1);
  assert.strictEqual(r.successes(), 1);

  // destroy() cierra el ciclo: el siguiente init() vuelve a notificar
  r.pasarela.destroy();
  await r.pasarela.init();
  assert.strictEqual(r.successes(), 2);
});

test("una renovación rechazada notifica onError una sola vez", async () => {
  const r = await renewable();
  r.server.status = 401;
  await r.t.clock.tick(RENEWAL);
  assert.strictEqual(r.errors.join(), "Error refrescando token");
  assert.strictEqual(r.t.timers.size, 0);
});

test("una renovación con fallo transitorio se recupera sola", async () => {
  const r = await renewable();
  r.server.status = 503;
  await r.t.clock.tick(RENEWAL + 10000);
  assert.strictEqual(r.errors.length, 1);
  assert.strictEqual(r.pasarela.isInitialized, false);

  r.server.status = 0;
  await r.t.clock.tick(30000);
  assert.strictEqual(r.pasarela.isInitialized, true);
  assert.strictEqual(r.renewed.length, 1);
  assert.strictEqual(r.successes(), 1);
});

test("los reintentos de renovación tienen un límite", async () => {
  const r = await renewable();
  r.server.status = 503;
  await r.t.clock.tick(RENEWAL * 3);
  assert.strictEqual(r.errors.length, 6); // la renovación y 5 reintentos
  assert.strictEqual(r.t.timers.size, 0);
});

test("destroy() cancela un reintento de renovación pendiente", async () => {
  const r = await renewable();
  r.server.status = 503;
  await r.t.clock.tick(RENEWAL + 10000);
  r.pasarela.destroy();
  assert.strictEqual(r.t.timers.size, 0);
});

test("autoInit captura los errores de render()", async () => {
  const t = load(() => reply(401, {}));
  const attributes = { "data-api-key": "key" };
  t.ctx.document.querySelectorAll = () => [
    {
      getAttribute: (name) => attributes[name] || null,
      hasAttribute: () => false,
    },
  ];
  const unhandled = [];
  const listener = (reason) => unhandled.push(reason);
  process.on("unhandledRejection", listener);
  try {
    t.sdk.autoInit();
    await t.clock.tick(1000);
  } finally {
    process.removeListener("unhandledRejection", listener);
  }
  assert.strictEqual(unhandled.length, 0);
});
