import { fileRequest } from "./fileRequest.js";

export async function listFiles(apiUrl, directoryPath = "", peerId) {
  const response = await fileRequest(`${apiUrl}/files/list/${encodeURIComponent(directoryPath)}`, {
    headers: { "X-Peer-Id": peerId },
  });

  const result = await response.json();

  if (
    !result ||
    !Array.isArray(result.directories) ||
    !result.directories.every((directory) => directory && typeof directory.name === "string") ||
    !Array.isArray(result.files) ||
    !result.files.every(
      (file) =>
        file &&
        typeof file === "object" &&
        typeof file.filename === "string" &&
        typeof file.mimeType === "string" &&
        Number.isInteger(file.size) &&
        file.size >= 0 &&
        typeof file.lastModified === "string",
    )
  ) {
    throw new Error(
      "A resposta da API não contém uma lista de arquivos e diretórios válida.",
    );
  }

  return result;
}
