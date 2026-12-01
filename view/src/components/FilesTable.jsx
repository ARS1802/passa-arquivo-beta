import { Button, Table } from "react-bootstrap";
import { formatModified, formatSize } from "../utils/files.js";

export default function FilesTable({ files, directories, disabled, onOpenDirectory, onDownload }) {
  return (
    <Table bordered responsive className="files-table">
      <thead><tr><th scope="col">Nome</th><th scope="col">Tamanho</th><th scope="col">Última modificação</th><th scope="col">Tipo</th></tr></thead>
      <tbody>
        {directories.map((directory) => (
          <tr key={`directory:${directory.name}`}>
            <td><Button variant="link" disabled={disabled} onClick={() => onOpenDirectory(directory.name)} aria-label={`Abrir pasta ${directory.name}`}>{directory.name}/</Button></td>
            <td>—</td><td>—</td><td>Pasta</td>
          </tr>
        ))}
        {files.map((file) => (
          <tr key={`file:${file.filename}`}>
            <td><Button variant="link" disabled={disabled} onClick={() => onDownload(file.filename)} aria-label={`Baixar ${file.filename}`}>{file.filename}</Button></td>
            <td>{formatSize(file.size)}</td>
            <td>{formatModified(file.lastModified)}</td>
            <td>{file.mimeType}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
