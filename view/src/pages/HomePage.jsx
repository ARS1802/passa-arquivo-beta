import { Card } from "react-bootstrap";

export default function HomePage() {
  return (
    <section className="home-page" aria-labelledby="home-title">
      <h1 id="home-title">Bem-vindos ao Passa Arquivo</h1>
      <h2>Como funciona?</h2>
      <ol className="steps-grid">
        <Card as="li" className="step-card">1. Nomear o dispositivo para reconhecimento na busca e envio de arquivos.</Card>
        <li className="step-arrow" aria-hidden="true">⟶</li>
        <Card as="li" className="step-card">2. Opcionalmente, selecionar o diretório local a ser compartilhado.</Card>
        <Card as="li" className="step-card">3. Buscar os dispositivos conectados à aplicação.</Card>
        <li className="step-arrow" aria-hidden="true">⟶</li>
        <Card as="li" className="step-card">4. Selecionar um dispositivo para buscar ou enviar arquivos.</Card>
      </ol>
    </section>
  );
}
