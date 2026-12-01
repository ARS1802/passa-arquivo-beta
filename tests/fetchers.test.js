import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// Apenas no teste: substitui as variáveis que o Vite fornece ao navegador.
const env = { LOCAL_API_URL: "http://local:3000", LOCAL_NETWORK_CIDRS: ["192.0.2.1/32", "192.0.2.2/32"] };
register("./support/browser-env.js", import.meta.url, { data: env });
const { Fetcher } = await import("../controller/fetchers/Fetcher.js");
const { listFiles } = await import("../controller/fetchers/list.js");
const { uploadFile } = await import("../controller/fetchers/upload.js");
const local = { id: "local-id", nome: "MeuPC", ip: "192.0.2.10", publicKey: "test-key" };
const remote = { id: "remote-id", nome: "OutroPC", ip: "192.0.2.1", publicKey: "remote-key" };
const empty = { files: [], directories: [] };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

test("seleção, listagem, upload e download usam o alvo e X-Peer-Id, sem exigir pasta local", async (t) => {
  const calls = [];
  const downloaded = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    calls.push({ url, options });
    if (url === "http://local:3000/peer") return json({ peers: [local, remote] });
    if (url === "http://local:3000/identity") return json(local);
    if (url.includes("/files/list/")) return json(empty);
    if (url.endsWith("/files/upload")) return json({ filename: "a.txt" }, 201);
    if (url.includes("/files/download/")) return json({ filename: "a.txt", mimeType: "text/plain", data: "b2k=" });
    throw new Error(`Requisição inesperada: ${url}`);
  });
  const previousDocument = globalThis.document;
  globalThis.document = {
    body: { appendChild() {} },
    createElement() { return { click() { downloaded.push(this.download); }, remove() {} }; },
  };
  t.after(() => { globalThis.document = previousDocument; });
  const client = new Fetcher();
  assert.equal(client.targetPeer, null);
  await client.selectPeer({ id: remote.id });
  await client.listFiles("Pasta/Subpasta");
  await client.uploadFile({ filename: "a.txt", data: "b2k=" });
  await client.downloadFile("Pasta/a.txt");
  assert.deepEqual(downloaded, ["a.txt"]);
  const transfers = calls.filter(({ url }) => url.includes("/files/"));
  assert.equal(transfers.length, 3);
  for (const { url, options } of transfers) {
    assert.ok(url.startsWith("http://192.0.2.1:3000/"));
    assert.equal(options.headers["X-Peer-Id"], local.id);
  }
  assert.ok(transfers[0].url.endsWith("/Pasta%2FSubpasta"));
  assert.equal(calls.some(({ url }) => url.endsWith("/dir")), false);
});

test("operações locais permanecem locais após selecionar um dispositivo", async (t) => {
  const urls = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    urls.push(url);
    if (url.endsWith("/peer")) return json({ peers: [local, remote] });
    if (url.endsWith("/identity")) return json(options.method ? { ...local, nome: "NovoNome" } : local);
    if (url.endsWith("/dir")) return json({ SHARED_DIR: options.method ? "/pasta" : null });
    throw new Error(url);
  });
  const client = new Fetcher();
  await client.selectPeer({ id: remote.id });
  await client.getLocalIdentity();
  assert.equal((await client.setLocalName("NovoNome")).nome, "NovoNome");
  assert.equal(await client.getSharedDir(), null);
  assert.equal(await client.setSharedDir("/pasta"), "/pasta");
  assert.ok(urls.every((url) => url.startsWith(env.LOCAL_API_URL)));
});

test("falha ao restaurar pasta local não bloqueia a listagem remota", async (t) => {
  let stored = JSON.stringify({ peers: [], SHARED_DIR: "/pasta-antiga" });
  const oldStorage = globalThis.localStorage;
  globalThis.localStorage = { getItem: () => stored, setItem: (_key, value) => { stored = value; } };
  t.after(() => { globalThis.localStorage = oldStorage; });
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    if (url.endsWith("/peer")) return json({ peers: [local, remote] });
    if (url.endsWith("/identity")) return json(local);
    if (url.endsWith("/dir")) return options.method ? json({ error: "Diretório não encontrado." }, 404) : json({ SHARED_DIR: null });
    return json(empty);
  });
  const client = new Fetcher();
  await assert.rejects(client.getSharedDir(), /Diretório não encontrado/);
  await client.selectPeer({ id: remote.id });
  assert.deepEqual(await client.listFiles(), empty);
  assert.equal(client.sharedDir, "/pasta-antiga");
});

test("exclusão só invalida a seleção depois da confirmação da API", async (t) => {
  let fail = true;
  t.mock.method(globalThis, "fetch", async (_url, options = {}) => {
    if (options.method === "DELETE") return new Response(null, { status: fail ? 500 : 204 });
    return json({ peers: [local, remote] });
  });
  const client = new Fetcher();
  await client.selectPeer({ id: remote.id });
  await assert.rejects(client.deletePeer(remote.id));
  assert.equal(client.targetPeer.id, remote.id);
  fail = false;
  await client.deletePeer(remote.id);
  assert.equal(client.targetPeer, null);
  assert.throws(() => client.listFiles(), /Selecione/);
});

test("cancelar descoberta preserva o cadastro concluído sem selecionar automaticamente", async (t) => {
  const controller = new AbortController();
  const saved = [];
  t.mock.method(console, "log", () => {});
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    if (url.endsWith("/identity")) return json(local);
    if (url.endsWith("/identity/key")) return json({ encrypted: "fixture" });
    if (url.endsWith("/identity/key/decrypt")) return json(remote);
    if (url.endsWith("/peer") && options.method === "POST") {
      saved.push(JSON.parse(options.body));
      controller.abort();
      return new Response(null, { status: 204 });
    }
    if (url.endsWith("/peer")) return json({ peers: [local, ...saved] });
    return new Response(null, { status: 200 });
  });
  const client = new Fetcher();
  const found = await client.discoverPeers({ signal: controller.signal });
  assert.equal(saved.length, 1);
  assert.deepEqual(found, [remote]);
  assert.equal(client.targetPeer, null);
});

test("erros de pasta remota, cadastro, conflito e indisponibilidade são distintos", async (t) => {
  let response;
  t.mock.method(globalThis, "fetch", async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  response = json({ error: "Selecione um diretório para compartilhar." }, 409);
  await assert.rejects(listFiles("http://remote", "", local.id), { code: "REMOTE_DIRECTORY_MISSING", status: 409 });
  response = json({ error: "Acesso permitido apenas a peers cadastrados." }, 403);
  await assert.rejects(listFiles("http://remote", "", local.id), (error) => error.code === "PEER_NOT_REGISTERED" && /descoberta também/.test(error.message));
  response = json({ error: "O arquivo já existe." }, 409);
  await assert.rejects(uploadFile("http://remote", {}, local.id), { code: "REMOTE_ERROR", message: "O arquivo já existe." });
  response = json({ error: "Sem permissão para acessar o diretório." }, 403);
  await assert.rejects(listFiles("http://remote", "", local.id), { code: "REMOTE_ERROR", message: "Sem permissão para acessar o diretório." });
  response = new TypeError("Failed to fetch");
  await assert.rejects(listFiles("http://remote", "", local.id), { code: "REMOTE_UNAVAILABLE" });
});
