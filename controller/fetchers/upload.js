import { fileRequest } from "./fileRequest.js";

export async function uploadFile(apiUrl, file, peerId) {
  const response = await fileRequest(`${apiUrl}/files/upload`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Peer-Id": peerId,
    },
    body: JSON.stringify(file),
  });

  return response.json();
}
