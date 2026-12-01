import { useEffect, useRef, useState } from "react";
import { Alert, Button } from "react-bootstrap";
import fetcher from "../../controller/fetchers/Fetcher.js";
import Sidebar from "./components/Sidebar.jsx";
import HomePage from "./pages/HomePage.jsx";
import NamingScreen from "./pages/NamingScreen.jsx";
import SelectDir from "./pages/SelectDir.jsx";
import DevicesPage from "./pages/DevicesPage.jsx";
import FileListPage from "./pages/FileListPage.jsx";
import UploadPage from "./pages/UploadPage.jsx";
import useSharedDirectory from "./hooks/useSharedDirectory.js";
import { isValidLocalName } from "./utils/files.js";
import "./App.css";

function App() {
  const [page, setPage] = useState("home");
  const [identity, setIdentity] = useState(null);
  const [identityLoading, setIdentityLoading] = useState(true);
  const [identityError, setIdentityError] = useState("");
  const [identityAttempt, setIdentityAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const identityRequest = useRef(null);
  const named = isValidLocalName(identity?.nome);
  const localDirectory = useSharedDirectory(named);

  useEffect(() => {
    let active = true;
    // O StrictMode pode repetir o efeito. Reutilizamos a mesma consulta.
    if (identityRequest.current?.attempt !== identityAttempt) {
      identityRequest.current = { attempt: identityAttempt, promise: fetcher.getLocalIdentity() };
    }
    identityRequest.current.promise
      .then((saved) => { if (active) setIdentity(saved); })
      .catch((error) => { if (active) setIdentityError(error.message); })
      .finally(() => { if (active) setIdentityLoading(false); });
    return () => { active = false; };
  }, [identityAttempt]);

  function navigate(nextPage) {
    if (busy) return;
    setNotice("");
    if (!["home", "name"].includes(nextPage) && !named) {
      setNotice("Salve o nome deste dispositivo antes de continuar.");
      setPage("name");
      return;
    }
    if (nextPage === "files" && !selectedId) {
      setNotice("Selecione um dispositivo para acessar seus arquivos.");
      setPage("devices");
      return;
    }
    setPage(nextPage);
  }

  return (
    <div className="app-shell">
      <header className="app-header">Passa Arquivo</header>
      <Sidebar page={page} onNavigate={navigate} disabled={busy} />
      <main className="app-content" id="main-content">
        {notice && <Alert variant="info" role="status">{notice}</Alert>}
        {identityLoading && <p role="status">Consultando a identidade deste dispositivo...</p>}
        {identityError && (
          <Alert variant="danger">
            <p>{identityError}</p>
            <Button variant="outline-secondary" onClick={() => {
              setIdentityError("");
              setIdentityLoading(true);
              setIdentityAttempt((value) => value + 1);
            }}>Tentar novamente</Button>
          </Alert>
        )}
        {page === "home" && <HomePage />}
        {page === "name" && (
          <NamingScreen
            key={identity?.id || "pending"}
            initialName={identity?.nome || ""}
            disabled={identityLoading || Boolean(identityError)}
            onBusyChange={setBusy}
            onSaved={(saved) => { setIdentity(saved); setNotice(""); }}
          />
        )}
        {named && page === "directory" && <SelectDir directory={localDirectory} onBusyChange={setBusy} />}
        {named && page === "devices" && (
          <DevicesPage
            localId={identity.id}
            selectedId={selectedId}
            onSelected={setSelectedId}
            onBusyChange={setBusy}
            onOpenFiles={() => navigate("files")}
          />
        )}
        {named && page === "files" && (
          <FileListPage
            key={selectedId}
            selectedId={selectedId}
            localDirectory={localDirectory}
            onNavigate={navigate}
            onBusyChange={setBusy}
          />
        )}
        {named && page === "upload" && (
          <UploadPage
            selectedId={selectedId}
            localDirectory={localDirectory}
            onNavigate={navigate}
            onBusyChange={setBusy}
            onUploaded={() => {
              setNotice("Arquivo enviado com sucesso à raiz do dispositivo selecionado.");
              setPage("files");
            }}
          />
        )}
      </main>
    </div>
  );
}

export default App;
