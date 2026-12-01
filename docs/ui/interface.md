# Interface e integração do Passa Arquivo

[README](../../README.md) · [MVC](../architecture/MVC.md) · [API](../api/routes.md)

## Telas e fetchers

`App.jsx` chama `fetcher.getLocalIdentity()` na inicialização e guarda sua resposta.
Sem nome válido, o menu permite Início e Nomear dispositivo; tentar uma operação
direciona à nomeação. O nome segue a regra da API: 1 a 15 caracteres, sem espaços.
O backend existente permite renomear, conforme a especificação desta interface.

| Tela / arquivo em `view/src/pages/` | Integração |
| --- | --- |
| `HomePage.jsx` — Início | Informativa, sem requisições próprias. |
| `NamingScreen.jsx` — Nomear dispositivo | Reutiliza a identidade de `App`; salva por `setLocalName(nome)` e só confirma com a resposta. |
| `SelectDir.jsx` — Diretório compartilhado | `getSharedDir()` e `setSharedDir(caminho)` por `useSharedDirectory`; o Fetcher restaura o cache quando necessário. |
| `DevicesPage.jsx` — Buscar dispositivos | `getPeer()`, `discoverPeers({ signal })`, `selectPeer({ id })` e `deletePeer(id)`. |
| `FileListPage.jsx` — Arquivos | `listFiles(caminhoRelativo)` e `downloadFile(caminhoRelativo)`. |
| `UploadPage.jsx` — Envio | Recebe um `File`, prepara `{ filename, mimeType, data }` e chama `uploadFile(objeto)`. Depois monta a listagem na raiz. |

Todas as operações usam a instância de `controller/fetchers/Fetcher.js`.
A View não monta URLs, manipula cabeçalhos, lê arquivos de persistência nem importa
Models. Os endpoints e suas assinaturas foram preservados.

## Navegação e estados

O menu fixo fica à esquerda, com a seção atual em azul. As duas telas de arquivos
usam o mesmo item. Não há sequência obrigatória entre as seções após salvar o nome.

- Com pasta local: Início → Nomear → Diretório → Dispositivos → Arquivos → Envio.
- Sem pasta local: Início → Nomear → Dispositivos → Arquivos, incluindo navegação e download.
- Sem alvo selecionado: o item Arquivos direciona a Buscar dispositivos.

Identidade, pasta local, cadastro exibido, UUID selecionado, caminho remoto,
listagem, descoberta e transferências têm estados distintos. A seleção persistente
não é inventada: ao recarregar a página, é necessário selecionar novamente.
`Fetcher.targetPeer` continua responsável pelo destino de comunicação.

A consulta da pasta local ocorre independentemente da listagem. Falhar ao restaurar
uma pasta não bloqueia descoberta, seleção, navegação ou download. O campo de pasta
confirmada só muda após sucesso da API; um caminho rejeitado preserva o anterior.

A descoberta usa `AbortController` e atualiza o cadastro progressivamente, sem
selecionar automaticamente. Interromper ou sair da página cancela a busca. Ao
terminar, mesmo com falha ou cancelamento, relê os cadastros já concluídos.
A exclusão só altera a lista após a resposta da API; excluir o alvo limpa a seleção.

O menu fica temporariamente desabilitado durante salvamento, seleção, exclusão,
upload e download. É possível sair de uma listagem pendente; sua resposta será
ignorada. Ao selecionar outro dispositivo, a listagem anterior é desmontada e
o novo alvo inicia na raiz. O efeito de listagem é o único ponto da consulta inicial
e reaproveita a Promise caso o StrictMode repita o efeito em desenvolvimento.

Tamanho, modificação e MIME vêm da API. Pastas têm `—` nos metadados que a API não
fornece. A interface diferencia carregamento, vazio, falha remota, ausência de
pasta remota, acesso não autorizado e ausência de seleção.

## Seletor nativo: investigação e mudança

O componente antigo de upload já chamava `inputRef.current.click()` sincronamente
a partir do botão. O input estava montado e não havia abertura em `useEffect`,
temporizador, Promise ou condição por sistema operacional. Portanto, a leitura
do código não comprova a causa do problema relatado no Linux.

Havia outro seletor, de **pastas**, em `SelectDir.jsx`, baseado em
`window.showDirectoryPicker`, com tratamento de indisponibilidade. Ele não é o
seletor de arquivos do upload. A nova tela de diretório utiliza apenas o caminho
absoluto solicitado pela especificação e validado pelo backend.

O novo `NativeFilePicker.jsx` usa um `input type="file"` montado na Tela 6 e um
botão roxo que chama `click()` diretamente. Não depende de uma abertura automática
durante a navegação, não aguarda APIs antes do clique e seleciona um arquivo por vez.
O input fica visualmente oculto por CSS, sem o atributo `hidden`. A escolha usa
`event.currentTarget.files[0]`, nunca `value` como caminho. `value` é limpo apenas
para permitir nova seleção do mesmo arquivo. Cancelar não inicia upload nem erro.

A pasta local deve estar validada antes de entrar no fluxo de envio. O navegador
**não garante a pasta inicial do seletor nem a origem física do arquivo**. Para
impor a origem, seria necessário um novo fluxo pelo backend que selecione e leia
arquivos confinados à raiz local e os transfira ao alvo, ou integração nativa
apropriada. Essa ampliação não foi implementada nem simulada.

O envio mantém Base64, limite de 100 MiB, validação de nome e confirmação pela API.
Conflitos não sobrescrevem arquivos. A listagem volta à raiz após sucesso. A
conversão mantém o consumo de memória inerente ao contrato Base64 existente.

## Verificação

Comandos na raiz:

```sh
npm test
npm run lint
npm run build
```

`tests/` usa o executor nativo do Node, sem dependências novas:

- `fetchers.test.js`: destinos locais/remotos, `X-Peer-Id`, funcionamento sem pasta
  local, restauração falha, confirmação de exclusão, cancelamento e erros distintos.
- `files.test.js`: validação preliminar de nome/tamanho, caminhos relativos e
  conversão de `File`, incluindo arquivo vazio e conteúdo maior que um bloco.
- `routes.test.js`: Express real em loopback com cadastro de teste em memória e
  pasta temporária; verifica autorização, ausência de raiz, metadados, navegação,
  download, upload, conflito e bloqueio de acesso fora da raiz.
- `support/browser-env.js`: fornece ao Node as variáveis de ambiente que o Vite
  injeta nos fetchers. Não é usado na aplicação.

Os 11 testes de Node passaram no Windows. A conexão ao servidor temporário precisou
ser executada fora do sandbox. Lint e build passaram. Nenhum cadastro real foi
usado como fixture desses testes.

Para verificar a interface, execute `npm run dev` e abra `/tests/flows.html` na
origem exibida pelo Vite. Essa página separada monta os componentes reais com um
Fetcher simulado e identifica explicitamente os dados de teste. Cobre sete cenários:
nomeação e falha de salvamento, operações sem pasta local, restauração falha,
resposta atrasada de outro alvo, upload/repetição/cancelamento, descoberta
progressiva/cancelamento e exclusão confirmada. Ela não faz parte da build normal.

**Pendente:** execução dos sete cenários no navegador, inspeção visual das telas,
abertura/seleção/cancelamento do diálogo nativo no Windows e no Linux e teste P2P
entre dois computadores reais. A abertura do preview foi recusada pelo controle
de permissões do navegador nesta sessão; esses resultados não foram presumidos.

Para o teste manual em cada sistema, abra o fluxo de envio, clique em Selecionar
arquivo, cancele, reabra, escolha um arquivo, provoque um conflito e selecione o
mesmo arquivo novamente. Registre navegador e versão, abertura do diálogo,
confirmação do upload, erros e retorno à raiz. Compare preferencialmente os mesmos
navegadores nos dois sistemas.
