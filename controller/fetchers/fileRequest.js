// Centraliza os erros das APIs remotas sem alterar seus contratos HTTP.
export async function fileRequest(url, options = {}) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(60000) });
  } catch (cause) {
    throw Object.assign(new Error("Dispositivo remoto indisponível. Verifique se ele está conectado à rede e com a aplicação aberta.", { cause }), { code: "REMOTE_UNAVAILABLE" });
  }
  if (response.ok) return response;

  const result = await response.json().catch(() => null);
  let message = result?.error || `A operação no dispositivo remoto falhou (${response.status}).`;
  let code = "REMOTE_ERROR";
  if (response.status === 409 && message === "Selecione um diretório para compartilhar.") {
    message = "O dispositivo remoto não possui um diretório compartilhado. Configure a pasta naquele dispositivo.";
    code = "REMOTE_DIRECTORY_MISSING";
  } else if (response.status === 403 && message === "Acesso permitido apenas a peers cadastrados.") {
    message = "Acesso não autorizado. Realize a descoberta também no dispositivo remoto para cadastrar este dispositivo.";
    code = "PEER_NOT_REGISTERED";
  }
  // Mantém, por exemplo, o 409 de arquivo existente e o 403 de permissão de pasta.
  throw Object.assign(new Error(message), { status: response.status, code });
}
