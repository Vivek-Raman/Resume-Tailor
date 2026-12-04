import assert from "node:assert/strict";
import { test } from "node:test";
import { AppLifecycle } from "../src/lib/app-lifecycle.ts";
import { UpdateController } from "../src/lib/updates/controller.ts";
import { startUpdateSchedule } from "../src/lib/updates/schedule.ts";

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function fixture(overrides = {}) {
  const calls = [];
  const resource = {
    version: "1.4.0", body: "## Changes\nSafer updates",
    download: async progress => { calls.push("download"); progress({ event: "Started", data: {} }); progress({ event: "Progress", data: { chunkLength: 1024 } }); progress({ event: "Finished" }); },
    install: async () => { calls.push("install"); },
    close: async () => { calls.push("close"); },
  };
  const controller = new UpdateController({
    check: async () => { calls.push("check"); return resource; },
    prepare: async () => { calls.push("prepare"); return () => calls.push("unlock"); },
    restart: async () => { calls.push("restart"); },
    ...overrides,
  });
  return { controller, resource, calls };
}

test("install waits for explicit download and preparation; progress works without length", async () => {
  const { controller, calls } = fixture();
  await controller.install();
  assert.deepEqual(calls, []);
  await controller.check();
  assert.equal(controller.snapshot().stage, "available");
  await controller.download();
  assert.equal(controller.snapshot().stage, "downloaded");
  assert.equal(controller.snapshot().downloaded, 1024);
  assert.equal(controller.snapshot().total, undefined);
  await controller.install();
  assert.deepEqual(calls, ["check", "download", "prepare", "install", "close", "restart"]);
  assert.equal(controller.snapshot().stage, "restart-required");
});

test("duplicate checks and installs cannot race", async () => {
  const result = deferred();
  let checks = 0;
  const { controller, resource, calls } = fixture({ check: () => { checks++; return result.promise; } });
  const checking = controller.check();
  await controller.check();
  assert.equal(checks, 1);
  result.resolve(resource);
  await checking;
  await controller.download();
  await Promise.all([controller.install(), controller.install()]);
  assert.equal(calls.filter(call => call === "install").length, 1);
});

test("timeout, offline and malformed feed are retryable and never report up to date", async () => {
  for (const message of ["timeout", "offline", "invalid JSON"]) {
    const { controller } = fixture({ check: async () => { throw new Error(message); } });
    await controller.check();
    assert.equal(controller.snapshot().stage, "idle");
    assert.match(controller.snapshot().error, new RegExp(message));
    await controller.check(true);
    assert.equal(controller.snapshot().error, undefined);
  }
  const { controller } = fixture({ check: async () => null });
  await controller.check();
  assert.equal(controller.snapshot().stage, "up-to-date");
});

test("download/signature failure does not install; retry can succeed", async () => {
  const { controller, resource, calls } = fixture();
  await controller.check();
  const download = resource.download;
  resource.download = async () => { throw new Error("invalid signature"); };
  await controller.download();
  assert.equal(controller.snapshot().stage, "available");
  assert.match(controller.snapshot().error, /signature/);
  assert.ok(!calls.includes("install"));
  resource.download = download;
  await controller.download();
  assert.equal(controller.snapshot().stage, "downloaded");
});

test("save or active-work preparation failure leaves downloaded update available", async () => {
  const { controller, calls } = fixture({ prepare: async () => { throw new Error("Unsaved draft"); } });
  await controller.check(); await controller.download(); await controller.install();
  assert.equal(controller.snapshot().stage, "downloaded");
  assert.match(controller.snapshot().error, /Unsaved draft/);
  assert.ok(!calls.includes("install"));
});

test("install failure unlocks work; restart failure retains installed state", async () => {
  const { controller, resource, calls } = fixture({ restart: async () => { throw new Error("restart failed"); } });
  await controller.check(); await controller.download();
  resource.install = async () => { throw new Error("permission denied"); };
  await controller.install();
  assert.ok(calls.includes("unlock"));
  assert.equal(controller.snapshot().stage, "downloaded");
  resource.install = async () => {};
  await controller.install();
  assert.equal(controller.snapshot().stage, "restart-required");
  assert.match(controller.snapshot().error, /restart failed/);
});

test("dispose closes late checks and holds an in-flight download until it completes", async () => {
  const result = deferred();
  const { controller, resource, calls } = fixture({ check: () => result.promise });
  const checking = controller.check(); controller.dispose(); result.resolve(resource); await checking;
  assert.deepEqual(calls, ["close"]);
  const f = fixture(); const download = deferred();
  await f.controller.check(); f.resource.download = () => download.promise;
  const pending = f.controller.download(); f.controller.dispose();
  assert.ok(!f.calls.includes("close"));
  download.resolve(); await pending;
  assert.equal(f.calls.filter(call => call === "close").length, 1);
});

test("durable drafts save the latest revision in order and survive failed route cleanup", async () => {
  const lifecycle = new AppLifecycle();
  const first = deferred(); const saved = [];
  lifecycle.stage("persona", "old", async value => { await first.promise; saved.push(value); });
  const saving = lifecycle.flush("persona");
  await Promise.resolve();
  lifecycle.stage("persona", "new", async value => { saved.push(value); });
  first.resolve(); await saving;
  assert.deepEqual(saved, ["old", "new"]);
  let fail = true;
  lifecycle.stage("resume", "latest draft", async () => { if (fail) throw new Error("disk full"); });
  await assert.rejects(lifecycle.flush("resume"), /disk full/);
  assert.equal(lifecycle.draft("resume"), "latest draft");
  await assert.rejects(lifecycle.prepare(), /not installed/);
  lifecycle.assertEditable();
  fail = false; const unlock = await lifecycle.prepare();
  assert.equal(lifecycle.draft("resume"), undefined);
  assert.throws(() => lifecycle.begin("AI request")); unlock();
});

test("preparation refuses active AI/compile work and prevents new work while flushing", async () => {
  const lifecycle = new AppLifecycle();
  const finish = lifecycle.begin("PDF compilation");
  await assert.rejects(lifecycle.prepare(), /PDF compilation/); finish();
  const save = deferred();
  lifecycle.stage("source", "draft", () => save.promise);
  const preparing = lifecycle.prepare();
  assert.throws(() => lifecycle.begin("AI request"));
  assert.throws(() => lifecycle.stage("source", "new edit", async () => {}));
  save.resolve(); const unlock = await preparing;
  await assert.rejects(lifecycle.write(async () => {}), /Restart/); unlock();
  await lifecycle.work("AI request", async () => {});
});

test("preparation awaits pending database writes before locking", async () => {
  const lifecycle = new AppLifecycle(); const write = deferred();
  const pending = lifecycle.write(() => write.promise);
  let prepared = false;
  const preparing = lifecycle.prepare().then(unlock => { prepared = true; return unlock; });
  await Promise.resolve(); assert.equal(prepared, false);
  write.resolve(); await pending; (await preparing)();
});

test("scheduler defers startup, repeats after failure, and cancels during in-flight check", async () => {
  let callback, delay, cleared = 0, checks = 0;
  const wait = deferred();
  const stop = startUpdateSchedule(async () => { checks++; await wait.promise; throw new Error("offline"); }, {
    setTimeout: (cb, ms) => { callback = cb; delay = ms; return 1; },
    clearTimeout: () => cleared++, random: () => 0.5,
  });
  assert.equal(checks, 0); assert.equal(delay, 5000);
  callback(); await Promise.resolve(); stop(); wait.resolve();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(cleared, 1); assert.equal(delay, 5000);
});

test("scheduler retries quiet failures on its three-hour interval with jitter", async () => {
  let callback, delay, scheduled = 0;
  const stop = startUpdateSchedule(async () => { throw new Error("offline"); }, {
    setTimeout: (cb, ms) => { scheduled++; callback = cb; delay = ms; return 1; },
    clearTimeout: () => {}, random: () => 0.5,
  });
  callback();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(scheduled, 2);
  assert.equal(delay, 3 * 60 * 60 * 1000 + 5000);
  stop();
});
