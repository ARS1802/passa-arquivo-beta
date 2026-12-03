import { Nav } from "react-bootstrap";

const sections = [
  ["home", "Início - Como funciona?"],
  ["name", "Nomear dispositivo"],
  ["directory", "Diretório compartilhado"],
  ["devices", "Buscar dispositivos"],
  ["files", "Arquivos"],
];

export default function Sidebar({ page, onNavigate, disabled }) {
  const activePage = page === "upload" ? "files" : page;
  return (
    <aside className="app-sidebar">
      <div className="sidebar-caption" aria-hidden="true">Menu principal</div>
      <Nav as="nav" className="flex-column" aria-label="Navegação principal">
        {sections.map(([id, label]) => (
          <Nav.Link
            as="button"
            type="button"
            key={id}
            active={activePage === id}
            aria-current={activePage === id ? "page" : undefined}
            disabled={disabled}
            onClick={() => onNavigate(id)}
          >{label}</Nav.Link>
        ))}
      </Nav>
    </aside>
  );
}
