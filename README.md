# Calculadora

Uma calculadora que funciona normalmente e esconde uma conversa privada para duas pessoas.

- Digite a senha (padrão **7777**) e aperte **=** para abrir a conversa. Cada aparelho pode trocar a sua.
- Mensagens, fotos e arquivos vão direto de um celular para o outro (WebRTC, criptografado). Nada passa por servidor nem fica gravado.
- Quando alguém toca em **Sair**, fecha ou minimiza o app, a conversa é apagada nos dois aparelhos e a calculadora volta.
- O app Android bloqueia print de tela.

## Como funciona o "servidor"

- **GitHub Actions** compila o APK a cada mudança e publica em *Releases*.
- **GitHub Pages** (pasta `docs`) hospeda a versão web, que abre em qualquer navegador.
- Para os dois aparelhos se encontrarem, o app usa relays públicos do Nostr só no primeiro contato (dados cifrados com o código da sala). Depois disso, a conversa é direta.

## Configurar

Edite `docs/config.js`: senha padrão, tamanho máximo de arquivo e servidores TURN (necessários quando a conexão direta é bloqueada por algumas redes móveis).
