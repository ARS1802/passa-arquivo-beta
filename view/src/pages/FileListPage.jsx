import { useEffect, useRef, useState } from "react";
import { Alert, Button } from "react-bootstrap";
import fetcher from "../../../controller/fetchers/Fetcher.js";
import FilesTable from "../components/FilesTable.jsx";
import { parentPath, relativeChildPath } from "../utils/files.js";

export default function FileListPage({ selectedId, localDirectory, onNavigate, onBusyChange }) {
  const [request, setRequest] = useState({ path: "", revision: 0 });
  const [listing, setListing] = useState({ path: "", files: [], directories: [], status: "loading", error: "" });
  const [downloading, setDownloading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const pending = useRef(null);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    const key = JSON.stringify([selectedId, request.path, request.revision]);
    // Uma única consulta inicial, mesmo com a repetição de efeitos do StrictMode.
    if (pending.current?.key !== key) {
      pending.current = { key, promise: fetcher.listFiles(request.path) };
    }
    pending.current.promise
      .then((result) => {
        if (active) setListing({ ...result, path: request.path, status: "ready", error: "" });
      })
      .catch((error) => {
        if (active) setListing((previous) => ({ ...previous, status: "error", error: error.message }));
      });
    // Ao sair da tela ou trocar o alvo, respostas antigas deixam de atualizar a tabela.
    return () => { active = false; };
  }, [selectedId, request]);

  function openDirectory(path) {
    if (downloading || listing.status === "loading") return;
    setFeedback("");
    setListing((previous) => ({ ...previous, files: [], directories: [], status: "loading", error: "" }));
    setRequest((previous) => ({ path, revision: previous.revision + 1 }));
  }

  async function download(filename) {
    if (downloading) return;
    setDownloading(true);
    onBusyChange(true);
    setFeedback("");
    try {
      await fetcher.downloadFile(relativeChildPath(listing.path, filename));
    } catch (error) {
      setFeedback(error.message);
    } finally {
      setDownloading(false);
      onBusyChange(false);
    }
  }

  function openUpload() {
    if (localDirectory.status === "loading" || localDirectory.status === "idle") {
      setFeedback("Aguarde a consulta do diretório compartilhado local para enviar arquivos.");
    } else if (localDirectory.status !== "ready" || !localDirectory.path) {
      setFeedback("Para enviar arquivos, configure o diretório compartilhado local. A listagem e o download continuam disponíveis.");
    } else {
      onNavigate("upload");
    }
  }

  if (!selectedId) {
    return (
      <section>
        <h1>Arquivos Compartilhados</h1>
        <Alert variant="info">Nenhum dispositivo selecionado.</Alert>
        <Button variant="outline-success" onClick={() => onNavigate("devices")}>Selecionar dispositivo</Button>
      </section>
    );
  }

  const loading = listing.status === "loading";
  return (
    <section className="files-page" aria-labelledby="files-title">
      <div className="files-heading">
        <h1 id="files-title">Arquivos Compartilhados</h1>
        <p className="current-directory"><span aria-hidden="true">Localização:</span> <strong>{listing.path ? "/" + listing.path : "/ (raiz compartilhada)"}</strong></p>
      </div>
      <div className="file-actions">
        <Button variant="outline-secondary" disabled={loading || downloading || !request.path} onClick={() => openDirectory("")}>Raiz</Button>
        <Button variant="outline-secondary" disabled={loading || downloading || !listing.path} onClick={() => openDirectory(parentPath(listing.path))}>Voltar</Button>
        <Button variant="outline-secondary" disabled={loading || downloading} onClick={() => openDirectory(request.path)}>Atualizar</Button>
      </div>
      {loading && <p role="status">Carregando arquivos...</p>}
      {listing.status === "error" && <Alert variant="danger">{listing.error}</Alert>}
      {listing.status === "ready" && <>
        {listing.files.length === 0 && listing.directories.length === 0 && <p role="status">O diretório remoto está vazio.</p>}
        <FilesTable
          files={listing.files}
          directories={listing.directories}
          disabled={downloading}
          onOpenDirectory={(name) => openDirectory(relativeChildPath(listing.path, name))}
          onDownload={download}
        />
      </>}
      {downloading && <p role="status">Baixando arquivo...</p>}
      {feedback && <Alert variant="warning">{feedback}</Alert>}
      <div className="file-actions">
        <Button variant="outline-success" disabled={loading || downloading} onClick={openUpload}>Enviar arquivos</Button>
        {(localDirectory.status === "error" || (localDirectory.status === "ready" && !localDirectory.path)) && (
          <Button variant="outline-secondary" disabled={downloading} onClick={() => onNavigate("directory")}>Configurar diretório local</Button>
        )}
      </div>
    </section>
  );
}
