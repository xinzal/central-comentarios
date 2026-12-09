# Central de Comentários · Studio v2.0

## Sem instalar nada — GitHub Pages
1. Abra https://github.com/new e crie um repositório público para a versão estática (nenhum comentário ou segredo será incluído no repositório).
2. No GitHub, use Add file > Create new file. Nomeie `index.html`, cole o conteúdo correspondente e faça Commit changes.
3. Abra Settings > Pages > Deploy from a branch > main / (root) > Save. Acesse a URL mostrada pelo GitHub.
4. Em Configurações, carregue exemplos fictícios. Importe comentários manualmente. Rascunhos de modelos locais, categorias, prioridade, tema e gráficos funcionam sem API.

## Integrações online — GitHub + Vercel (opcional)
1. Para integração real, prefira repositório privado no GitHub e Vercel para hospedar a interface e o servidor no mesmo domínio. Crie `index.html` e `api/central.mjs` usando o editor web do GitHub. Não coloque chaves no código.
2. Acesse https://vercel.com/new, conecte GitHub, importe o repositório e selecione Other (sem build customizado).
3. Em Project Settings > Environment Variables adicione PANEL_ACCESS_SECRET (senha aleatória forte com pelo menos 32 caracteres). Para IA, GEMINI_API_KEY e opcional GEMINI_MODEL (padrão gemini-2.5-flash). Para TikTok, TIKTOK_TOKEN e TIKTOK_BUSINESS_ID (credenciais e aprovação da Organic API). Não compartilhe esses valores.
4. Faça Deploy/Redeploy. Abra a URL da Vercel, não a do Pages, para usar APIs. Em Configurações, digite a senha do painel e clique em Conectar APIs. O acesso fica na sessão do navegador; desconecte em dispositivo compartilhado.
5. Para importar um vídeo próprio, forneça ID/link completo. A função consulta páginas da Organic API; a integração depende das permissões e precisa ser validada com uma conta real. O status configurado não significa autenticado no TikTok.

## Limites e privacidade
- Não publica respostas automaticamente. Confirme manualmente no TikTok antes de marcar como respondido. Comentários importados da API exigem conferência de respostas anteriores.
- Dados armazenados no localStorage do navegador e não sincronizados entre dispositivos; exporte backup quando necessário. Não use em navegador compartilhado sem remover os dados. Modo Pages não é um sistema privado com login, apenas uma interface pública com dados locais.
- A API usa segredo de acesso no servidor e não recebe nome de usuário nas solicitações de IA. O segredo da API não é incluído no HTML. Não há autenticação individual, banco de dados remoto, agendamento ou monitoramento 24 horas. Para exposição pública prolongada, configure proteção adicional/rate limiting no provedor.
- Classificação local por palavras-chave, editável; modelos locais não são IA. Rascunhos de IA requerem revisão e não devem inventar fatos. Custos e cotas de API e hospedagem dependem dos planos.
