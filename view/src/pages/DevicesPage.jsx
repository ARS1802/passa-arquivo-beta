import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import fetcher from "../../../controller/fetchers/Fetcher.js";

export default function DevicesPage({ localId, selectedId, onSelected, onBusyChange, onOpenFiles }) {
  const [peers, setPeers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const discoveryController = useRef(null);
  const mounted = useRef(false);
  const initialRequest = useRef(null);
  const refreshVersion = useRef(0);

  useEffect(() => {
    mounted.current = true;
    let active = true;
    initialRequest.current ||= fetcher.getPeer();
    initialRequest.current
      .then((saved) => { if (active) setPeers(saved.filter((peer) => peer.id !== localId)); })
      .catch((error) => { if (active) setFeedback({ variant: "danger", text: error.message }); })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      mounted.current = false;
      discoveryController.current?.abort();
    };
  }, [localId]);

  const refreshPeers = useCallback(async () => {
    const version = ++refreshVersion.current;
    const saved = await fetcher.getPeer();
    if (mounted.current && version === refreshVersion.current) {
      setPeers(saved.filter((peer) => peer.id !== localId));
    }
  }, [localId]);

  useEffect(() => {
    if (!discovering) return;
    let active = true;
    let timer;
    async function poll() {
      try {
        await refreshPeers();
      } catch (error) {
        if (active) setFeedback({ variant: "danger", text: error.message });
      } finally {
        // Espera a resposta antes de agendar a próxima consulta ao cadastro.
        if (active) timer = setTimeout(poll, 1000);
      }
    }
    poll();
    return () => { active = false; clearTimeout(timer); };
  }, [discovering, refreshPeers]);

  async function select(id) {
    if (busy || discovering || loading) return;
    setBusy(true);
    onBusyChange(true);
    setFeedback(null);
    try {
      const peer = await fetcher.selectPeer({ id });
      onSelected(peer.id);
    } catch (error) {
      setFeedback({ variant: "danger", text: error.message });
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  async function remove(id) {
    if (busy || discovering || loading) return;
    setBusy(true);
    onBusyChange(true);
    setFeedback(null);
    try {
      await fetcher.deletePeer(id);
      if (selectedId === id) onSelected("");
      await refreshPeers();
      setFeedback({ variant: "success", text: "Dispositivo excluído." });
    } catch (error) {
      setFeedback({ variant: "danger", text: error.message });
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  async function discover() {
    if (discoveryController.current || busy || loading) return;
    const controller = new AbortController();
    discoveryController.current = controller;
    setDiscovering(true);
    setFeedback(null);
    let result;
    try {
      const found = await fetcher.discoverPeers({ signal: controller.signal });
      const count = found.filter((peer) => peer.id !== localId).length;
      result = { variant: count ? "success" : "info", text: count
        ? "Busca concluída. Selecione um dos dispositivos salvos."
        : "Nenhum dispositivo remoto disponível foi encontrado na rede." };
    } catch (error) {
      result = { variant: "danger", text: error.message };
    } finally {
      if (mounted.current) {
        setDiscovering(false);
        if (controller.signal.aborted) {
          result = { variant: "info", text: "Busca interrompida. Os dispositivos já salvos foram preservados." };
        }
        // Mesmo cancelada ou com erro, a busca pode ter cadastrado dispositivos.
        try { await refreshPeers(); }
        catch (error) { result = { variant: "danger", text: error.message }; }
        if (mounted.current) setFeedback(result);
      }
      discoveryController.current = null;
    }
  }

  return (
    <section className="devices-page" aria-labelledby="devices-title">
      <div className="devices-heading">
        <h1 id="devices-title">Dispositivos Salvos</h1>
        <p className="page-subtitle">Selecione um dispositivo cadastrado ou procure novos computadores na rede.</p>
      </div>
      <h2 className="section-label">Obter arquivos de:</h2>
      <div className="discovery-actions">
        <Button className="btn-purple" disabled={loading || busy || discovering} onClick={discover}>
          {discovering ? "Procurando dispositivos..." : "Procurar dispositivos na rede"}
        </Button>
        {discovering && <Button variant="outline-secondary" onClick={() => discoveryController.current?.abort()}>Interromper busca</Button>}
      </div>
      {loading && <p role="status">Carregando dispositivos salvos...</p>}
      {!loading && peers.length === 0 && <p role="status">Nenhum dispositivo salvo. Procure dispositivos na rede.</p>}
      <fieldset disabled={loading || busy || discovering} className="peer-list">
        <legend className="visually-hidden">Selecione um dispositivo</legend>
        {peers.map((peer) => (
          <div key={peer.id} className="peer-row">
            <Form.Check.Input
              id={`peer-${peer.id}`}
              type="radio"
              name="remote-device"
              checked={selectedId === peer.id}
              onChange={() => select(peer.id)}
            />
            <Form.Check.Label htmlFor={`peer-${peer.id}`}>{peer.nome}</Form.Check.Label>
            <Button variant="outline-danger" aria-label={`Excluir ${peer.nome}`} onClick={() => remove(peer.id)}>EXCLUIR</Button>
          </div>
        ))}
      </fieldset>
      {feedback && <Alert variant={feedback.variant} role={feedback.variant === "danger" ? "alert" : "status"}>{feedback.text}</Alert>}
      <div className="centered-actions">
        <Button variant="outline-success" disabled={loading || busy || discovering || !peers.some((peer) => peer.id === selectedId)} onClick={onOpenFiles}>
          Buscar arquivos
        </Button>
      </div>
    </section>
  );
}
