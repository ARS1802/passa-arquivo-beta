import { useState } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import fetcher from "../../../controller/fetchers/Fetcher.js";
import { isValidLocalName } from "../utils/files.js";

export default function NamingScreen({ initialName, disabled, onSaved, onBusyChange }) {
  const [nome, setNome] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (disabled || saving || !isValidLocalName(nome)) return;
    setSaving(true);
    onBusyChange(true);
    setFeedback(null);
    try {
      const identity = await fetcher.setLocalName(nome);
      onSaved(identity);
      setFeedback({ variant: "success", text: "Nome salvo com sucesso." });
    } catch (error) {
      setFeedback({ variant: "danger", text: error.message });
    } finally {
      setSaving(false);
      onBusyChange(false);
    }
  }

  return (
    <section className="form-page" aria-labelledby="name-title">
      <div className="form-heading">
        <h1 id="name-title">Nome deste dispositivo</h1>
        <p className="page-subtitle">Insira o nome que identifica este dispositivo na rede:</p>
      </div>
      <Form onSubmit={handleSubmit} className="spaced-form">
        <Form.Group controlId="device-name">
          <Form.Label className="visually-hidden">Nome do dispositivo</Form.Label>
          <Form.Control
            value={nome}
            onChange={(event) => setNome(event.target.value)}
            required
            disabled={disabled || saving}
            autoComplete="off"
            aria-describedby="device-name-help"
          />
          <Form.Text id="device-name-help">Use de 1 a 15 caracteres, sem espaços.</Form.Text>
        </Form.Group>
        {feedback && <Alert variant={feedback.variant} className="mt-3" role={feedback.variant === "danger" ? "alert" : "status"}>{feedback.text}</Alert>}
        <div className="form-actions">
          <Button type="submit" className="btn-purple" disabled={disabled || saving || !isValidLocalName(nome)}>
            {saving ? "Salvando..." : "Salvar nome"}
          </Button>
        </div>
      </Form>
    </section>
  );
}
