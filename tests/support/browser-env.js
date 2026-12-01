// Loader exclusivo de testes, compatível com Node 20.19+ e 22.12+.
let environment;

export function initialize(data) {
  environment = data;
}

export async function load(url, context, nextLoad) {
  const result = await nextLoad(url, context);
  if (url.includes("/controller/fetchers/")) {
    return { ...result, source: String(result.source).replaceAll("import.meta.env", JSON.stringify(environment)) };
  }
  return result;
}
