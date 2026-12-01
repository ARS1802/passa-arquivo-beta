import { useRef } from "react";
import { Button } from "react-bootstrap";

export default function NativeFilePicker({ disabled, onFileSelected }) {
  const inputRef = useRef(null);
  return (
    <div className="native-file-picker">
      <Button
        className="btn-purple"
        disabled={disabled}
        onClick={() => {
          // O input já está montado. Nenhuma espera interrompe a ativação do clique.
          inputRef.current?.click();
        }}
      >Selecionar arquivo</Button>
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        aria-label="Arquivo para enviar"
        tabIndex={-1}
        disabled={disabled}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // Permite escolher novamente o mesmo arquivo, inclusive após uma falha.
          event.currentTarget.value = "";
          if (file) onFileSelected(file);
        }}
      />
    </div>
  );
}
