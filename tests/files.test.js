import test from "node:test";
import assert from "node:assert/strict";
import { isValidLocalName, parentPath, prepareUpload, relativeChildPath } from "../view/src/utils/files.js";

test("nomeação aceita até 15 caracteres, sem espaços", () => {
  for (const name of [null, "", " ", "Meu PC", "x".repeat(16)]) assert.equal(isValidLocalName(name), false);
  for (const name of ["MeuPC", "a".repeat(15), "á".repeat(15)]) assert.equal(isValidLocalName(name), true);
});

test("navegação usa caminhos relativos e retorna até a raiz", () => {
  assert.equal(relativeChildPath("", "Pasta"), "Pasta");
  assert.equal(relativeChildPath("Pasta", "Subpasta"), "Pasta/Subpasta");
  assert.equal(parentPath("Pasta/Subpasta"), "Pasta");
  assert.equal(parentPath("Pasta"), "");
  assert.equal(parentPath(""), "");
});

test("conversão de File mantém todos os bytes, inclusive após o limite do bloco", async () => {
  const bytes = Uint8Array.from({ length: 70001 }, (_, index) => index % 256);
  const prepared = await prepareUpload(new File([bytes], "arquivo.bin"));
  assert.equal(prepared.filename, "arquivo.bin");
  assert.equal(prepared.mimeType, "application/octet-stream");
  assert.deepEqual(Buffer.from(prepared.data, "base64"), Buffer.from(bytes));
  assert.equal((await prepareUpload(new File([], "vazio.txt"))).data, "");
});

test("nome inválido e arquivo grande são recusados antes da leitura", async () => {
  const arrayBuffer = () => { throw new Error("Não deveria ler o arquivo"); };
  await assert.rejects(prepareUpload({ name: "grande.bin", size: 100 * 1024 * 1024 + 1, arrayBuffer }), /100 MiB/);
  await assert.rejects(prepareUpload({ name: "in válido.txt", size: 1, arrayBuffer }), /Nome de arquivo inválido/);
  await assert.rejects(prepareUpload({ name: "../fora.txt", size: 1, arrayBuffer }), /Nome de arquivo inválido/);
});
