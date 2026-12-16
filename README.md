# FALAI Studio 12.0

## Atualização (GitHub / Vercel)
1. Antes de atualizar, exporte os dados locais se possível.
2. Extraia o ZIP e envie `index.html`, `README.md`, `assets/` e `api/` para a raiz do repositório atual, substituindo os arquivos de mesmo nome. Não envie a pasta externa.
3. Faça commit na branch que a Vercel utiliza. Aguarde a publicação na própria Vercel; o endereço continua https://central-comentarios-chi.vercel.app/.
4. Preserve as variáveis de ambiente existentes. Não inclua senhas ou tokens no repositório. Como a senha do painel apareceu na conversa, recomenda-se trocá-la na Vercel (PANEL_ACCESS_SECRET, mínimo 32 caracteres), realizar novo deploy e entrar com a nova senha.
5. Conecte as APIs nas configurações e atualize as métricas. A análise generativa usa a chave GEMINI_API_KEY e o modelo GEMINI_MODEL já configurados.

## O que mudou
- 12 seções do Analytics: visão geral, Intelligence, conteúdo, crescimento, Viral, Audience, Radar, metas, Content Lab, horários, Planner inteligente e relatórios.
- Menu recolhível, filtros globais, dashboard com indicadores primeiro, comparação por rede e período, gráficos com pontos consultáveis, três layouts de analytics (Studio, Editorial, Focus), modo compacto e inversão dos painéis de comparação/ganhos. Temas de cores e miniaturas existentes preservados.
- Intelligence: insights calculados localmente e análise agregada opcional no Gemini. Nenhum comentário individual ou nome de usuário é enviado pela função de análise.
- Viral: histórico por horário (até 120 coletas por post nos últimos 30 dias), views/h entre duas coletas, destaque acima de 2x mediana de pelo menos três posts da mesma rede, recorte das primeiras 48h. Não há detecção em tempo real sem coleta.
- Audience: categorias, palavras, perguntas e indicadores afetivos heurísticos de comentários importados. Sem demografia inferida.
- Radar: registro manual de referências públicas de outros criadores, com data, link e métricas fornecidas pelo usuário; sem scraping e sem monitoramento remoto.
- Goals: metas por rede; projeção linear de seguidores quando há histórico suficiente.
- Content Lab: comparação por duração/hashtags e etiquetas manuais de assunto, formato e abertura. Planner inteligente indica horários com amostra mínima de três posts e mantém acesso ao calendário original.
- Sincronização incremental parcial: evita repetir consultas recentes de insights do Instagram por 60 segundos; registra observações de views somente quando há retorno real. Opção de coleta manual ou a cada 15/30/60 min apenas enquanto Analytics está aberto e visível. TikTok mantém listagem original. Autorização e diagnósticos originais mantidos.
- Exportação CSV, impressão/PDF via navegador e backup/restauração JSON de chaves locais selecionadas. O backup não inclui senha de sessão ou tokens; contém comentários e dados locais e deve ser guardado de forma privada. Restaure apenas arquivos próprios e confiáveis. Não foi adicionado banco de dados remoto.

## Limitações dos dados
- O histórico permanece no navegador; nenhuma coleta funciona com o site fechado. As métricas históricas antigas podem ter cobertura variável. Filtros selecionam posts pela publicação; totais são acumulados, não ganhos oficiais do período. Ganhos observados usam pares de coletas e não são dados oficiais diários. Alcance e seguidores somados não significam pessoas únicas.
- As APIs atuais não fornecem dados demográficos completos, origem de tráfego, métricas privadas de concorrentes ou curva detalhada de retenção. Não são inventados dados ausentes. Algumas funcionalidades são locais/manuais, e o layout extra se aplica à área Analytics, não às telas legadas.
- A análise Gemini depende da chave, modelo e cota; as contas reais e o deploy ainda precisam ser validados pelo proprietário.

## Verificação
Sintaxe dos scripts e endpoints verificada via Node. Teste Chromium com armazenamento simulado: todas as 12 seções, ranking Viral, cadastro Radar, metas, tags, layouts, filtro de rede e alternância para caixa de entrada. Sem erro de JavaScript observado. Não houve teste autenticado das APIs reais. Dados fictícios usados para teste não integram o pacote.

## Studio 10.0 — Experiência de análise

- Gráficos de histórico mostram a primeira observação em vez de uma área vazia; tendências exigem coletas em dias diferentes. O gráfico de publicações por data agrega as visualizações acumuladas dos posts publicados em cada dia, não as visualizações recebidas naquele dia. Não extrapola valores históricos.
- Métricas de conclusão são exibidas/exportadas em porcentagem quando o retorno é uma fração entre 0 e 1. Novas consultas usam `full_video_watched_rate`; valores legados podem ter sido coletados pelo alias anterior e devem ser atualizados para confirmação.
- Feedback separado de comentários e métricas por rede: andamento, sucesso, parcial, falha, interrupção ou rede não autorizada. Os resultados são da sessão atual; a animação de importação cessa ao finalizar.
- Tooltips por mouse e teclado, com definições de indicadores e controles. A biblioteca exporta todos os resultados da busca e ordenação atuais, inclusive os que estão além da paginação visual.
- Mantém as chaves de armazenamento e as integrações da v9. Não requer banco de dados adicional. Para atualizar, substituir todos os arquivos do pacote no repositório, incluindo `assets/ux.js`.
- Validação local: navegação das 12 seções com dados fictícios, cenário de uma e múltiplas datas de coleta, taxa de conclusão, tooltip e estados visuais simulados de sincronização. Acesso às APIs reais não testado; confirme após deploy.

## Studio 11 — atualização pontual
Ícones SVG próprios em todos os grupos e itens de navegação. Zero explícito e ausência (—) são distintos; CSV mantém vazio para métricas ausentes. Comparação usa coletas verificadas por campo, nas três datas de referência, com a mesma amostra e igual número de dias encerrados. Hoje é excluído. Coletas antigas são preservadas, mas não usadas no cálculo novo por não registrarem a origem temporal de cada métrica. A variação é líquida observada entre coletas, não um relatório oficial de eventos por dia. Novos posts sem baseline são excluídos. O histórico verificado é incluído no backup.

## Studio 12 — desempenho de hoje
- Acesse Desempenho → Hoje (ou o atalho no Dashboard). Escolha o vídeo e a métrica. O filtro global de rede continua funcionando; o intervalo histórico não se aplica a esta seção.
- A seção registra observações reais por métrica e horário de Brasília, diferencia zero de indisponibilidade, apresenta gráficos, crescimento desde a primeira coleta, ritmo da última janela e tabela dos horários. Uma observação verificada anterior à atualização, do próprio dia, pode servir como referência inicial; não se inventa o histórico que não foi registrado.
- Clique em Atualizar hoje para buscar as publicações de hoje dentro do limite de listagem configurado. No Instagram, solicita insights apenas dos posts de hoje; no TikTok, usa a listagem existente e registra somente posts do dia. A comparação de períodos encerrados permanece intacta.
- Coleta automática opcional de 5, 15, 30 ou 60 minutos, com preferência independente das outras seções. Só funciona com a seção Hoje aberta e visível, sessão autorizada e sem operações concorrentes. Não há agendamento remoto ou coleta com o site fechado. A API pode atualizar os números com atraso e impor limites; não é transmissão em tempo real.
- Histórico local por campo (até 300 observações por métrica/post, retenção de até sete dias com limpeza em novas coletas), incluído no backup. A tela Hoje exibe apenas o dia atual.
- Validação: sintaxe JS e endpoints via Node; testes da lógica de armazenamento, gráfico, ritmo, zero e ausência com dados sintéticos. Navegação em Chromium bloqueada pelo ambiente; deploy e APIs autenticadas ainda precisam ser validados pelo proprietário. Nenhum dado fictício foi incluído no pacote.

## Studio 13 — etapa 1: Cloud
- Use as variáveis SUPABASE_URL e SUPABASE_SECRET_KEY somente no servidor Vercel, além da existente PANEL_ACCESS_SECRET. Requer as seis tabelas SQL criadas no Supabase.
- No Analytics: Testar conexão, Enviar histórico local e Restaurar da nuvem. Novas coletas verificadas entram numa fila local e são enviadas automaticamente quando o painel está aberto e autenticado. O envio não cria métricas artificiais.
- Nesta etapa somente o histórico verificado de publicações é integrado; comentários, seguidores e coletas com navegador fechado não foram migrados. O cron e a autorização persistente das redes serão configurados separadamente.
- Antes da atualização exporte o backup local. Não limpe os dados do navegador.

## Studio 13.1 — AutoSync servidor
- Mantém as tabelas da fase Cloud. Adicione CRON_SECRET (mínimo 32 caracteres) à Vercel, somente Production. Não compartilhe segredos. Faça backup local antes de atualizar.
- Antes de testar, execute no SQL Editor: `create unique index if not exists falai_sync_slot_unique on public.falai_sync_logs (platform, started_at);` (a tabela estava vazia na instalação). Habilite pg_net e pg_cron no Supabase. Crie um segredo no Vault chamado `falai_cron_secret` com o MESMO valor de CRON_SECRET. Não o coloque no GitHub ou nas queries de agendamento.
- No Analytics, clique Autorizar TikTok 24h enquanto a sessão TikTok estiver autorizada. A sessão passa a ser armazenada criptografada no servidor e compartilhada com o painel; desconectar remove a autorização armazenada. Se expirar, desconecte, autorize novamente e repita. Não altere PANEL_ACCESS_SECRET sem reconectar. A autorização real e a renovação precisam ser testadas.
- Endpoint POST `/api/autosync` com Authorization Bearer CRON_SECRET e JSON `{ "platform": "instagram" }` ou `{ "platform": "tiktok" }`. Para teste manual com AutoSync desativado, acrescente `"test": true`. Registra dados reais; deduplica execuções por rede e janela de 15 min. Teste em ambas as redes antes de habilitar autosync_enabled. Consulte falai_sync_logs; partial pode indicar campos de insights indisponíveis.
- Agende via Supabase Cron a cada 15 minutos. O coletor grava posts recentes a cada 15 minutos, de 1 a 3 dias a cada 30 min, de 3 a 7 dias a cada 2h, antigos uma vez ao dia (por janela UTC). Limite inicial de 100 posts por rede, sujeito à paginação, cotas e tempo de execução. Perfis a cada hora quando IDs/métricas retornados pela API. Não apaga histórico. O agendador recomendado inclui proteção de capacidade conservadora; não é compactação automática. O painel consulta as últimas 48h automaticamente quando aberto e conectado; Restaurar da nuvem consulta até 190 dias. Histórico prévio permanece armazenado.
- Testes locais: sintaxe Node; mock das duas APIs e Supabase, autenticação, modo desativado, escrita, distinção zero/null e logs. Não houve execução autenticada com suas contas, teste no navegador ou validação do Cron real. A Vercel Hobby depende das cotas de uso pessoal e Fluid Compute para a duração configurada.

## Studio 13.1.2 — Correção de autorização TikTok
- Use apenas `api/tiktok.mjs`. Se existir `api/api/tiktok.mjs` no GitHub, exclua esse arquivo duplicado (o upload do ZIP não remove arquivos antigos).
- O botão do Analytics abre a página oficial `/api/tiktok` na mesma aba. Digite a senha PANEL_ACCESS_SECRET, clique Verificar conexão e autorize a conta se necessário. Em seguida clique Autorizar TikTok 24h. A ação Testar autorização 24h confirma acesso à ferramenta de leitura no servidor sem expor tokens. O teste não executa uma coleta completa.
- A senha validada é mantida no sessionStorage da mesma aba, não em localStorage. Volte pelo link Voltar à Central. A proteção de origem e a autenticação continuam obrigatórias.
- Não altere as variáveis nem execute novamente a criação das tabelas. Mantenha autosync_enabled=false até confirmar as coletas reais e configurar o Cron.
