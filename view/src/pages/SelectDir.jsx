import { useEffect, useState } from "react";
import { Alert, Button, Form } from "react-bootstrap";

export default function SelectDir({ directory, onBusyChange }) {
  const [inputPath, setInputPath] = useState(directory.path || "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const { refresh } = directory;

  useEffect(() => { refresh(); }, [refresh]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving || directory.status === "loading" || !inputPath.trim()) return;
    setSaving(true);
    onBusyChange(true);
    setFeedback(null);
    try {
      const saved = await directory.save(inputPath);
      setInputPath(saved);
      setFeedback({ variant: "success", text: "Diretório compartilhado com sucesso." });
    } catch (error) {
      // Não alteramos a pasta confirmada quando a API rejeita o novo caminho.
      setFeedback({ variant: "danger", text: error.message });
    } finally {
      setSaving(false);
      onBusyChange(false);
    }
  }

  return (
    <section className="form-page" aria-labelledby="directory-title">
      <div className="form-heading">
        <h1 id="directory-title">Diretório Compartilhado</h1>
        <p className="page-subtitle">Escolha a pasta deste dispositivo que deseja compartilhar</p>
      </div>
      <p className="shared-directory" role="status">
        Pasta compartilhada: <strong>{directory.path || "Nenhum diretório compartilhado"}</strong>
      </p>
      {directory.status === "loading" && <p role="status">Consultando o diretório local...</p>}
      {directory.error && <Alert variant="warning">Não foi possível consultar ou restaurar a pasta local: {directory.error}</Alert>}
      <Form onSubmit={handleSubmit} className="spaced-form directory-form">
        <Form.Group controlId="shared-directory-path">
          <Form.Label className="visually-hidden">Caminho absoluto do diretório</Form.Label>
          <Form.Control
            value={inputPath}
            onChange={(event) => setInputPath(event.target.value)}
            disabled={saving || directory.status === "loading"}
            required
            placeholder="Caminho absoluto da pasta"
            aria-describedby="shared-directory-help"
          />
          <Form.Text id="shared-directory-help">
            Ex.: /home/user/Compartilhado ou C:\Users\User\Documents\Compartilhado
          </Form.Text>
        </Form.Group>
        {feedback && <Alert variant={feedback.variant} className="mt-3" role={feedback.variant === "danger" ? "alert" : "status"}>{feedback.text}</Alert>}
        <div className="form-actions centered-actions">
          <Button type="submit" variant="outline-success" disabled={saving || directory.status === "loading" || !inputPath.trim()}>
            {saving ? "Compartilhando..." : "Compartilhar diretório"}
          </Button>
        </div>
      </Form>
    </section>
  );
}
