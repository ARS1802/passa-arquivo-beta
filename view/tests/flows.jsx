// Testes de interação no navegador real, sem dependências extras de DOM.
// Abra /tests/flows.html com o Vite. Os mocks existem somente nesta página de teste.
import { act, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "bootstrap/dist/css/bootstrap.min.css";
import "../src/index.css";
import App from "../src/App.jsx";
import fetcher from "../../controller/fetchers/Fetcher.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const host = document.getElementById("root");
let root;
let state;
let calls;
const local = { id: "local", nome: "MeuPC", ip: "192.0.2.10" };
const first = { id: "first", nome: "Notebook", ip: "192.0.2.1" };
const second = { id: "second", nome: "Desktop", ip: "192.0.2.2" };
const third = { id: "third", nome: "NovoPC", ip: "192.0.2.3" };
const file = (filename) => ({ filename, size: 12, lastModified: "2026-11-26T12:00:00Z", mimeType: "text/plain" });
const empty = { files: [], directories: [] };
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const text = () => host.textContent;
const button = (label) => [...host.querySelectorAll("button")].find((element) => element.textContent === label);
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };

async function click(label) {
  const element = button(label);
  assert(element && !element.disabled && element.getAttribute("aria-disabled") !== "true", `Botão indisponível: ${label}`);
  await act(async () => { element.click(); });
}

async function fill(selector, value) {
  await act(async () => {
    const input = host.querySelector(selector);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function select(id) {
  await act(async () => { host.querySelector(`#peer-${id}`).click(); });
}

async function choose(selectedFile) {
  await act(async () => {
    const input = host.querySelector('input[type="file"]');
    const data = new DataTransfer();
    if (selectedFile) data.items.add(selectedFile);
    input.files = data.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function mount(overrides = {}) {
  if (root) await act(async () => { root.unmount(); });
  state = { identity: { ...local }, directory: null, peers: [local, first, second], ...overrides };
  calls = { lists: [], uploads: [], downloads: [], directories: 0, identities: 0 };
  fetcher.targetPeer = null;
  fetcher.getLocalIdentity = async () => { calls.identities++; return state.identity; };
  fetcher.setLocalName = async (nome) => {
    if (state.nameError) throw new Error("Falha ao salvar o nome.");
    state.identity = { ...state.identity, nome };
    return state.identity;
  };
  fetcher.getSharedDir = async () => {
    calls.directories++;
    if (state.directoryError) throw new Error("Pasta antiga indisponível.");
    return state.directory;
  };
  fetcher.setSharedDir = async (path) => {
    if (path === "invalido") throw new Error("Diretório não encontrado.");
    state.directory = path;
    return path;
  };
  fetcher.getPeer = async () => [...state.peers];
  fetcher.selectPeer = async ({ id }) => {
    if (state.selection) await state.selection.promise;
    fetcher.targetPeer = state.peers.find((peer) => peer.id === id);
    return fetcher.targetPeer;
  };
  fetcher.deletePeer = async (id) => {
    if (state.deleteError) throw new Error("Falha ao excluir.");
    state.peers = state.peers.filter((peer) => peer.id !== id);
    if (fetcher.targetPeer?.id === id) fetcher.targetPeer = null;
  };
  fetcher.discoverPeers = ({ signal }) => new Promise((resolve) => {
    state.peers.push(third);
    signal.addEventListener("abort", () => resolve([third]), { once: true });
  });
  fetcher.listFiles = async (path = "") => {
    calls.lists.push({ id: fetcher.targetPeer.id, path });
    if (state.slow && fetcher.targetPeer.id === first.id) return state.slow.promise;
    if (state.remoteError) throw new Error(state.remoteError);
    return path === "Vazia" ? empty : path
      ? { files: [file("interno.txt")], directories: [] }
      : { files: [file(fetcher.targetPeer.nome + ".txt")], directories: [{ name: "Pasta" }, { name: "Vazia" }] };
  };
  fetcher.downloadFile = async (path) => { calls.downloads.push(path); };
  fetcher.uploadFile = async (prepared) => {
    calls.uploads.push(prepared);
    if (state.uploadError) throw new Error("O arquivo já existe.");
    return { filename: prepared.filename };
  };
  root = createRoot(host);
  await act(async () => { root.render(<StrictMode><App /></StrictMode>); });
}

const cases = [
  ["Nome obrigatório, falha de salvamento e persistência ao remontar", async () => {
    await mount({ identity: { ...local, nome: null }, nameError: true });
    assert(text().includes("Bem-vindos"), "Início não está acessível");
    assert(calls.directories === 0, "Consultou pasta sem nome");
    await click("Arquivos");
    assert(text().includes("Nome deste dispositivo"), "Não protegeu operações sem nome");
    await fill("#device-name", "NovoNome");
    await click("Salvar nome");
    assert(host.querySelector("#device-name").value === "NovoNome", "Perdeu nome após falha");
    state.nameError = false;
    await click("Salvar nome");
    assert(text().includes("Nome salvo com sucesso"), "Não confirmou nome");
    assert(text().includes("Nome deste dispositivo"), "Redirecionou depois de salvar");
    const saved = state.identity;
    await mount({ identity: saved });
    await click("Nomear dispositivo");
    assert(host.querySelector("#device-name").value === "NovoNome", "Não restaurou identidade");
  }],
  ["Sem pasta local: seleção, consulta única, navegação, vazio e download", async () => {
    await mount();
    await click("Buscar dispositivos");
    assert(host.querySelectorAll('input[type="radio"]').length === 2, "Exibiu o próprio dispositivo");
    assert(!text().includes("192.0.2."), "Exibiu IP na lista");
    assert(!host.querySelector('input[type="radio"]:checked'), "Selecionou automaticamente");
    state.selection = deferred();
    await select(first.id);
    assert(button("Buscar arquivos").disabled, "Liberou arquivos durante seleção");
    assert(button("Arquivos").disabled || button("Arquivos").getAttribute("aria-disabled") === "true", "Menu não bloqueou seleção pendente");
    await act(async () => { state.selection.resolve(); });
    const directoryCalls = calls.directories;
    await click("Buscar arquivos");
    assert(calls.lists.length === 1 && calls.lists[0].path === "", "Duplicou listagem inicial");
    assert(calls.directories === directoryCalls, "Listagem depende de consulta de pasta local");
    await click("Pasta/");
    await click("interno.txt");
    assert(calls.downloads[0] === "Pasta/interno.txt", "Download não recebeu caminho relativo");
    await click("Voltar");
    await click("Vazia/");
    assert(text().includes("diretório remoto está vazio"), "Não identificou pasta vazia");
    await click("Raiz");
    await click("Enviar arquivos");
    assert(text().includes("configure o diretório compartilhado local"), "Envio não explicou requisito local");
    assert(!host.querySelector('input[type="file"]'), "Abriu envio sem pasta local");
  }],
  ["Falha da pasta local não bloqueia arquivos remotos", async () => {
    await mount({ directoryError: true });
    await click("Buscar dispositivos");
    await select(first.id);
    await click("Buscar arquivos");
    assert(text().includes("Notebook.txt"), "Falha local bloqueou listagem");
  }],
  ["Troca de dispositivo ignora resposta antiga e retorna à raiz", async () => {
    const slow = deferred();
    await mount({ slow });
    await click("Buscar dispositivos");
    await select(first.id);
    await click("Buscar arquivos");
    assert(text().includes("Carregando arquivos"), "Não mostrou carregamento");
    await click("Buscar dispositivos");
    await select(second.id);
    await click("Buscar arquivos");
    await act(async () => { slow.resolve({ files: [file("antigo.txt")], directories: [] }); });
    assert(text().includes("Desktop.txt") && !text().includes("antigo.txt"), "Aplicou resposta do alvo anterior");
    assert(calls.lists.at(-1).path === "", "Novo alvo não começou na raiz");
  }],
  ["Pasta validada, cancelamento, nova seleção do mesmo arquivo e atualização após envio", async () => {
    await mount({ directory: "/pasta-valida" });
    await click("Diretório compartilhado");
    await fill("#shared-directory-path", "invalido");
    await click("Compartilhar diretório");
    assert(host.querySelector(".shared-directory").textContent.includes("/pasta-valida"), "Perdeu pasta confirmada");
    await fill("#shared-directory-path", "/nova-pasta");
    await click("Compartilhar diretório");
    await click("Buscar dispositivos");
    await select(first.id);
    await click("Buscar arquivos");
    await click("Pasta/");
    await click("Enviar arquivos");
    assert(host.querySelector('input[type="file"]') && !host.querySelector('input[type="file"]').multiple, "Seletor não está montado para um arquivo");
    await choose(null);
    assert(calls.uploads.length === 0, "Cancelamento iniciou upload");
    state.uploadError = true;
    const selectedFile = new File(["oi"], "teste.txt", { type: "text/plain" });
    await choose(selectedFile);
    assert(text().includes("O arquivo já existe"), "Falha não apareceu");
    assert(host.querySelector('input[type="file"]').value === "", "Não limpou input");
    state.uploadError = false;
    const before = calls.lists.length;
    await choose(selectedFile);
    assert(calls.uploads.length === 2 && calls.uploads[1].data === "b2k=", "Nova seleção falhou");
    assert(calls.lists.length === before + 1 && calls.lists.at(-1).path === "", "Não atualizou raiz uma vez após envio");
    assert(text().includes("Arquivo enviado com sucesso"), "Não confirmou upload");
  }],
  ["Descoberta progressiva e cancelamento preservam cadastros", async () => {
    await mount({ peers: [local] });
    await click("Buscar dispositivos");
    await click("Procurar dispositivos na rede");
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 1100)); });
    assert(text().includes("NovoPC"), "Não mostrou descoberta progressiva");
    await click("Interromper busca");
    assert(text().includes("NovoPC") && text().includes("Busca interrompida"), "Cancelamento perdeu cadastro");
    assert(!host.querySelector('input[type="radio"]:checked'), "Descoberta selecionou alvo");
  }],
  ["Falha de exclusão preserva seleção; confirmação invalida arquivos", async () => {
    await mount({ deleteError: true });
    await click("Buscar dispositivos");
    await select(first.id);
    await act(async () => { host.querySelector('[aria-label="Excluir Notebook"]').click(); });
    assert(host.querySelector("#peer-first").checked, "Removeu seleção antes da confirmação");
    state.deleteError = false;
    await act(async () => { host.querySelector('[aria-label="Excluir Notebook"]').click(); });
    assert(!host.querySelector("#peer-first") && button("Buscar arquivos").disabled, "Exclusão não invalidou alvo");
    await click("Arquivos");
    assert(text().includes("Dispositivos Salvos"), "Arquivos abriu sem alvo");
  }],
];

let failures = 0;
for (const [name, run] of cases) {
  const item = document.createElement("li");
  try { await run(); item.textContent = "PASSOU: " + name; }
  catch (error) { failures++; item.textContent = "FALHOU: " + name + " — " + error.message; console.error(error); }
  document.getElementById("results").appendChild(item);
}
document.getElementById("summary").textContent = `${cases.length - failures}/${cases.length} testes passaram. Teste manual do seletor disponível à esquerda.`;
// Deixa o componente real pronto para conferir o diálogo nativo e seu cancelamento.
await mount({ directory: "/pasta-de-teste" });
await click("Buscar dispositivos");
await select(first.id);
await click("Buscar arquivos");
await click("Enviar arquivos");
globalThis.IS_REACT_ACT_ENVIRONMENT = false;
