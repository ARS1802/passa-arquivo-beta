import { fileRequest } from "./fileRequest.js";

function base64ToBlob(data, mimeType) {
  const binary = atob(data);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));

  return new Blob([bytes], { type: mimeType });
}

export async function downloadFile(apiUrl, filePath, peerId) {
  const response = await fileRequest(
    `${apiUrl}/files/download/${encodeURIComponent(filePath)}`,
    { headers: { "X-Peer-Id": peerId } },
  );

  const file = await response.json();

  if (
    !file ||
    typeof file.filename !== "string" ||
    typeof file.data !== "string" ||
    typeof file.mimeType !== "string"
  ) {
    throw new Error("A resposta da API não contém um arquivo válido.");
  }

  const blob = base64ToBlob(file.data, file.mimeType);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = file.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return file;
}
