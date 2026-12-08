# Calculadora

Uma calculadora que funciona normalmente e esconde uma conversa privada para duas pessoas.

- Digite a senha (padrão **7777**) e aperte **=** para abrir a conversa. Cada aparelho pode trocar a sua.
- Só mensagens de texto, criptografadas no celular (AES-256). Passam por servidores públicos Nostr como mensagens efêmeras, que são repassadas e não ficam guardadas. Funciona em qualquer rede, sem cadastro.
- Quando alguém toca em **Sair** ou fecha o app de vez, a conversa é apagada nos dois aparelhos e a calculadora volta.
- O app Android bloqueia print de tela.

## Como funciona o "servidor"

- **GitHub Actions** compila o APK a cada mudança e publica em *Releases*.
- **GitHub Pages** (pasta `docs`) hospeda a versão web, que abre em qualquer navegador.

## Configurar

Edite `docs/config.js` para mudar a senha padrão ou a lista de servidores.
