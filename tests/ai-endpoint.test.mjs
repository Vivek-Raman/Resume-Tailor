import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { convertToModelMessages, DirectChatTransport, generateText, streamText, tool, stepCountIs, ToolLoopAgent, wrapLanguageModel } from "ai";
import { z } from "zod";
import { mockIPC, clearMocks } from "@tauri-apps/api/mocks";

// Resolve the app's extensionless TypeScript imports without another test runner.
const sourceRoot = new URL("../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, nextResolve) {
    const candidate = specifier.startsWith("@/")
      ? new URL(specifier.slice(2), sourceRoot)
      : specifier.startsWith(".") && context.parentURL?.startsWith(sourceRoot.href)
        ? new URL(specifier, context.parentURL)
        : null;
    if (candidate && existsSync(new URL(`${candidate.href}.ts`))) {
      return nextResolve(`${candidate.href}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { createProvider, reasoningProviderOptions } = await import("../src/lib/ai/provider.ts");
const { extractCompanyName } = await import("../src/lib/ai/ai-prompt.ts");
const { resumeVisionFallback, resumeVisionMessage } = await import("../src/lib/ai/resume-vision.ts");
const { fetchModels, testConnection } = await import("../src/lib/ai-models.ts");
const { DEFAULT_AI_BASE_URL, normalizeBaseURL, isAiConfigured } =
  await import("../src/lib/ai/settings.ts");
const { getAiSettings, saveAiSettings, resetAiSettings, aiConfigured } =
  await import("../src/lib/config/store.ts");

const localSettings = {
  baseURL: "http://localhost:1234/custom/v1/",
  apiKey: "",
  modelId: "local-model",
};
const completion = {
  id: "test-completion",
  model: "local-model",
  created: 0,
  choices: [{ index: 0, message: { role: "assistant", content: "Acme" }, finish_reason: "stop" }],
};

function streamResponse(deltas, finishReason) {
  const chunks = [...deltas.map((delta) => ({
    choices: [{ index: 0, delta, finish_reason: null }],
  })), { choices: [{ index: 0, delta: {}, finish_reason: finishReason }] }];
  return new Response(
    chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("") + "data: [DONE]\n\n",
    { headers: { "Content-Type": "text/event-stream" } },
  );
}

test("custom endpoint sends Chat Completions without auth or OpenRouter headers", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(String(url), "http://localhost:1234/custom/v1/chat/completions");
    const headers = new Headers(init.headers);
    assert.equal(headers.has("authorization"), false);
    assert.equal(headers.has("http-referer"), false);
    assert.equal(headers.has("x-openrouter-title"), false);
    const body = JSON.parse(init.body);
    assert.equal(body.model, "local-model");
    assert.equal(body.messages[0].content, "Company?");
    return Response.json(completion);
  });
  const result = await generateText({
    model: createProvider(localSettings).chat(localSettings.modelId),
    prompt: "Company?",
    maxRetries: 0,
  });
  assert.equal(result.text, "Acme");
});

test("custom endpoint sends the configured bearer key", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(String(url), "https://example.test/api/v1/chat/completions");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer custom-key");
    return Response.json(completion);
  });
  await generateText({
    model: createProvider({ baseURL: "https://example.test/api/v1", apiKey: " custom-key " }).chat("custom-model"),
    prompt: "Company?",
    maxRetries: 0,
  });
});

test("custom endpoint streams tool calls and accepts tool results on the next step", async (t) => {
  let requests = 0;
  let executions = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(String(url), "http://localhost:1234/custom/v1/chat/completions");
    const body = JSON.parse(init.body);
    assert.equal(body.stream, true);
    if (++requests === 1) {
      assert.equal(body.tools[0].function.name, "readResume");
      return streamResponse([{
        role: "assistant",
        tool_calls: [{ index: 0, id: "call_1", type: "function", function: { name: "readResume", arguments: "{}" } }],
      }], "tool_calls");
    }
    const result = body.messages.find((message) => message.role === "tool");
    assert.equal(result.tool_call_id, "call_1");
    assert.match(result.content, /Resume source/);
    return streamResponse([{ role: "assistant", content: "Updated resume." }], "stop");
  });
  const result = streamText({
    model: createProvider(localSettings).chat(localSettings.modelId),
    prompt: "Tailor my resume",
    tools: {
      readResume: tool({
        inputSchema: z.object({}),
        execute: async () => {
          executions++;
          return { content: "Resume source" };
        },
      }),
    },
    stopWhen: stepCountIs(2),
    maxRetries: 0,
  });
  let text = "";
  for await (const chunk of result.textStream) text += chunk;
  assert.equal(text, "Updated resume.");
  assert.equal(requests, 2);
  assert.equal(executions, 1);
});

const pageImage = "iVBORw0KGgo=";

test("composer model and effort reach both providers, including when sending only an image", async (t) => {
  const baseURLs = [localSettings.baseURL, DEFAULT_AI_BASE_URL];
  const imageURL = `data:image/png;base64,${pageImage}`;
  const message = {
    id: "user-image",
    role: "user",
    parts: [{ type: "file", filename: "job.png", mediaType: "image/png", url: imageURL }],
  };
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const body = JSON.parse(init.body);
    const user = body.messages.find((part) => part.role === "user");
    assert.equal(body.model, "chosen-model");
    assert.deepEqual(user.content[0], { type: "image_url", image_url: { url: imageURL } });
    const openRouter = new URL(url).hostname === "openrouter.ai";
    assert.deepEqual(body.reasoning, openRouter && body.stream ? { effort: "high" } : undefined);
    assert.equal(body.reasoning_effort, !openRouter && body.stream ? "high" : undefined);
    requests.push({ openRouter, stream: body.stream === true });
    return body.stream ? streamResponse([{ role: "assistant", content: "Tailored." }], "stop") : Response.json(completion);
  });

  for (const baseURL of baseURLs) {
    const settings = { baseURL, apiKey: "test-key", modelId: "chosen-model" };
    const company = await extractCompanyName(await convertToModelMessages([message]), settings);
    assert.equal(company, "Acme");
    const transport = new DirectChatTransport({
      agent: new ToolLoopAgent({
        model: createProvider(settings).chat(settings.modelId),
        providerOptions: reasoningProviderOptions(baseURL, "high"),
        maxRetries: 0,
      }),
    });
    const stream = await transport.sendMessages({ messages: [message] });
    let text = "";
    for await (const chunk of stream) {
      if (chunk.type === "text-delta") text += chunk.delta;
    }
    assert.equal(text, "Tailored.");
    assert.equal(reasoningProviderOptions(baseURL, "default"), undefined);
  }
  assert.deepEqual(requests, [
    { openRouter: false, stream: false }, { openRouter: false, stream: true },
    { openRouter: true, stream: false }, { openRouter: true, stream: true },
  ]);
});

test("both chat providers send rendered resume pages as image inputs", async (t) => {
  const settings = [localSettings, { ...localSettings, baseURL: DEFAULT_AI_BASE_URL, apiKey: "router-key" }];
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    requests.push(new URL(url).host);
    const { messages } = JSON.parse(init.body);
    assert.equal(messages[0].role, "user");
    assert.match(messages[0].content[0].text, /one or two words/);
    assert.deepEqual(messages[0].content[1], {
      type: "image_url",
      image_url: { url: `data:image/png;base64,${pageImage}` },
    });
    return Response.json(completion);
  });
  for (const config of settings) {
    await generateText({
      model: createProvider(config).chat(config.modelId),
      messages: [resumeVisionMessage([pageImage])],
      maxRetries: 0,
    });
  }
  assert.deepEqual(requests, ["localhost:1234", "openrouter.ai"]);
});

test("a text-only endpoint can finish the compile review with an explicit layout limitation", async (t) => {
  let requests = 0;
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    const { messages } = JSON.parse(init.body);
    if (++requests === 1) {
      assert.equal(messages[0].content[1].type, "image_url");
      return Response.json({ error: { message: "This model does not support image input." } }, { status: 400 });
    }
    assert.match(messages[0].content, /could not check the layout visually/);
    assert.doesNotMatch(init.body, /image_url/);
    return streamResponse([{ role: "assistant", content: "Compiled. Visual review unavailable." }], "stop");
  });
  const result = streamText({
    model: wrapLanguageModel({
      model: createProvider(localSettings).chat(localSettings.modelId),
      middleware: resumeVisionFallback,
    }),
    messages: [resumeVisionMessage([pageImage])],
    maxRetries: 0,
  });
  assert.equal(await result.text, "Compiled. Visual review unavailable.");
  assert.equal(requests, 2);
});

test("model discovery uses custom URL and key without OpenRouter filters", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(String(url), "http://localhost:1234/custom/v1/models");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer model-key");
    return Response.json({ data: [{ id: "local-model" }] });
  });
  assert.deepEqual(await fetchModels({ ...localSettings, apiKey: "model-key" }), [
    { id: "local-model", name: "local-model", isFree: false },
  ]);
});

test("missing model discovery does not prevent manual configuration", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("Not found", { status: 404 }));
  await assert.rejects(testConnection(localSettings), /404/);
  assert.equal(isAiConfigured(localSettings), true);
});

test("OpenRouter keeps its catalog filters, key check, and provider headers", async (t) => {
  const settings = { baseURL: DEFAULT_AI_BASE_URL, apiKey: "router-key", modelId: "provider/model" };
  const paths = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const parsed = new URL(url);
    paths.push(parsed.pathname);
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer router-key");
    if (parsed.pathname.endsWith("/models")) {
      assert.equal(parsed.searchParams.get("supported_parameters"), "tools");
      return Response.json({ data: [{
        id: "provider/model",
        pricing: { prompt: "0", completion: "0" },
        architecture: { input_modalities: ["text", "image"] },
        supported_parameters: ["tools", "reasoning"],
      }] });
    }
    if (parsed.pathname.endsWith("/key")) return Response.json({ data: {} });
    assert.equal(new Headers(init.headers).get("x-openrouter-title"), "Resume Tailor");
    return Response.json(completion);
  });
  const [model] = await fetchModels(settings);
  assert.equal(model.isFree, true);
  assert.equal(model.supportsImages, true);
  assert.equal(model.supportsReasoning, true);
  await testConnection(settings);
  await generateText({ model: createProvider(settings).chat(settings.modelId), prompt: "Company?", maxRetries: 0 });
  assert.deepEqual(paths, ["/api/v1/models", "/api/v1/key", "/api/v1/chat/completions"]);
});

test("invalid base URLs cannot be saved or used as configured endpoints", () => {
  for (const baseURL of ["", "localhost:1234/v1", "file:///tmp", "https://example.test/v1?key=secret", "https://user:pass@example.test/v1", "https://example.test/v1/chat/completions"]) {
    assert.throws(() => normalizeBaseURL(baseURL));
    assert.equal(isAiConfigured({ ...localSettings, baseURL }), false);
  }
  assert.equal(isAiConfigured({ ...localSettings, modelId: " " }), false);
  assert.equal(isAiConfigured({ ...localSettings, baseURL: DEFAULT_AI_BASE_URL }), false);
});

test("saved OpenRouter settings migrate, custom settings persist together, reset clears both", async () => {
  globalThis.window = {};
  const data = new Map([
    ["openrouter_api_key", "legacy-key"],
    ["openrouter_selected_model", "legacy/model"],
    ["openrouter_api_key_configured", "1"],
  ]);
  let saves = 0;
  mockIPC((command, payload) => {
    switch (command) {
      case "plugin:store|load": return 1;
      case "plugin:store|get": return [data.get(payload.key), data.has(payload.key)];
      case "plugin:store|set": data.set(payload.key, payload.value); return;
      case "plugin:store|delete": return data.delete(payload.key);
      case "plugin:store|save": saves++; return;
      default: throw new Error(`Unexpected IPC command ${command}`);
    }
  });
  try {
    assert.deepEqual(await getAiSettings(), {
      baseURL: DEFAULT_AI_BASE_URL, apiKey: "legacy-key", modelId: "legacy/model",
    });
    assert.equal(await aiConfigured(), true);
    await saveAiSettings({ ...localSettings, modelId: " local-model " });
    assert.deepEqual(await getAiSettings(), { ...localSettings, baseURL: "http://localhost:1234/custom/v1" });
    assert.equal(await aiConfigured(), true);
    assert.equal(saves, 1);
    await resetAiSettings();
    assert.equal(data.size, 0);
    assert.equal(saves, 2);
    assert.equal(await aiConfigured(), false);
  } finally {
    clearMocks();
    delete globalThis.window;
  }
});
