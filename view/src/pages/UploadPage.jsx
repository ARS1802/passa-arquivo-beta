import { useRef, useState } from "react";
import { Alert, Button } from "react-bootstrap";
import fetcher from "../../../controller/fetchers/Fetcher.js";
import NativeFilePicker from "../components/NativeFilePicker.jsx";
import { prepareUpload } from "../utils/files.js";

export default function UploadPage({ selectedId, localDirectory, onNavigate, onBusyChange, onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);
  const ready = Boolean(selectedId && localDirectory.path && localDirectory.status === "ready");

  async function upload(file) {
    if (!ready || sending.current) return;
    sending.current = true;
    setUploading(true);
    onBusyChange(true);
    setError("");
    try {
      const prepared = await prepareUpload(file);
      // A navegação fica bloqueada durante a transferência; o destino não pode mudar.
      await fetcher.uploadFile(prepared);
      onUploaded();
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      sending.current = false;
      setUploading(false);
      onBusyChange(false);
    }
  }

  return (
    <section className="upload-page" aria-labelledby="upload-title">
      <div className="upload-heading">
        <h1 id="upload-title">Arquivos Compartilhados</h1>
        <h2 className="section-label">Enviar arquivos</h2>
      </div>
      {!selectedId && <Alert variant="info">Nenhum dispositivo selecionado.</Alert>}
      {!ready && selectedId && <Alert variant="warning">Configure e confirme o diretório compartilhado local antes de enviar arquivos.</Alert>}
      {ready && <p className="upload-help">Escolha um arquivo da pasta local <strong>{localDirectory.path}</strong>. O envio será para a raiz compartilhada do dispositivo selecionado.</p>}
      <NativeFilePicker disabled={!ready || uploading} onFileSelected={upload} />
      {uploading && <p className="mt-3" role="status">Enviando arquivo...</p>}
      {error && <Alert variant="danger" className="mt-3">{error}</Alert>}
      <Button variant="outline-secondary" className="mt-4" disabled={uploading} onClick={() => onNavigate("files")}>Voltar aos arquivos</Button>
    </section>
  );
}
