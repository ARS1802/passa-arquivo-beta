export function isValidLocalName(name) {
  return typeof name === "string" && name.trim().length > 0 &&
    [...name].length <= 15 && !/\s/u.test(name);
}

export function relativeChildPath(parent, name) {
  return parent ? `${parent}/${name}` : name;
}

export function parentPath(path) {
  return path.split("/").slice(0, -1).join("/");
}

export function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KiB", "MiB", "GiB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit += 1; }
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${units[unit]}`;
}

export function formatModified(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("pt-BR");
}

// Mesma conversão em blocos usada no envio anterior; não importa Models do Node.
export async function prepareUpload(file) {
  if (file.size > 100 * 1024 * 1024) throw new Error("Arquivo excede o limite de 100 MiB.");
  if (file.name.length > 255 || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(file.name)) {
    throw new Error("Nome de arquivo inválido. Use até 255 caracteres: letras sem acentos, números, ponto, hífen ou sublinhado; comece com letra ou número.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  // São verificações preliminares; a API valida o conteúdo e os conflitos.
  return { filename: file.name, mimeType: file.type || "application/octet-stream", data: btoa(binary) };
}
