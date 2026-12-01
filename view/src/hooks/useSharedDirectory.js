import { useCallback, useEffect, useRef, useState } from "react";
import fetcher from "../../../controller/fetchers/Fetcher.js";

// Este estado serve à interface. A persistência e a restauração continuam no Fetcher.
export default function useSharedDirectory(enabled) {
  const [path, setPath] = useState(null);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const pending = useRef(null);

  const refresh = useCallback(() => {
    if (pending.current) return pending.current;
    setStatus("loading");
    setError("");
    pending.current = fetcher.getSharedDir()
      .then((saved) => { setPath(saved); setStatus("ready"); })
      .catch((requestError) => { setError(requestError.message); setStatus("error"); })
      .finally(() => { pending.current = null; });
    return pending.current;
  }, []);

  useEffect(() => {
    // Sua falha nunca bloqueia descoberta, listagem ou downloads.
    if (enabled) refresh();
  }, [enabled, refresh]);

  async function save(value) {
    const saved = await fetcher.setSharedDir(value);
    setPath(saved);
    setStatus("ready");
    setError("");
    return saved;
  }

  return { path, status, error, refresh, save };
}
