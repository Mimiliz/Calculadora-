// Configurações do app. Pode editar este arquivo direto no GitHub.
window.CONFIG = {
  // Senha padrão para abrir a conversa: digite na calculadora e aperte "=".
  // Cada aparelho pode trocar a sua dentro do app.
  senhaPadrao: '7777',

  // Tamanho máximo de arquivo (em MB).
  maxMB: 25,

  // Servidor TURN: repassa a conversa quando os dois estão em redes diferentes
  // e a ligação direta é bloqueada (muito comum em operadoras brasileiras).
  // Cole aqui o link de credenciais da Metered (conta grátis, 20 GB/mês):
  // https://SEUAPP.metered.live/api/v1/turn/credentials?apiKey=SUA_CHAVE
  turnUrl: '',

  // Ou servidores fixos: [{ urls: 'turn:servidor:3478', username: 'usuario', credential: 'senha' }]
  turn: []
};
